import {getDb} from '../../../../db';import {pcplUsers,pcplSessions,loginAttempts} from '../../../../db/schema';import {eq} from 'drizzle-orm';
import {ensureAdmin,csrf,digest,random,pinHash,same,limited,jsonError,publicUser} from '../../../../lib/pcpl-auth';
export async function POST(req:Request){
 if(!csrf(req))return jsonError('Open the PCPL app directly to sign in.',403);
 try{const {login,pin}=await req.json() as any;if(typeof login!=='string'||typeof pin!=='string'||!/^(admin|[0-9]{10})$/.test(login)||!/^\d{6,8}$/.test(pin))return jsonError('Enter your mobile number / admin ID and 6–8 digit PIN.',400);
 const accountKey=await digest('account:'+login);const ipKey=await digest('ip:'+(req.headers.get('cf-connecting-ip')||'unknown'));
 if(await limited(accountKey,5)||await limited(ipKey,30))return jsonError('Too many login attempts. Try again after 15 minutes.',429);
 await ensureAdmin();const [user]=await getDb().select().from(pcplUsers).where(eq(pcplUsers.login,login));const h=await pinHash(pin,user?.salt||'pcpl-unknown-user-placeholder');
 if(!user||!user.active||!same(h,user.pinHash))return jsonError('Mobile number / ID or PIN is incorrect.',401);
 const token=random();await getDb().insert(pcplSessions).values({tokenHash:await digest(token),userId:user.id,expires:Date.now()+30*86400000});await getDb().delete(loginAttempts).where(eq(loginAttempts.key,accountKey));
 return Response.json(publicUser(user),{headers:{'Set-Cookie':'pcpl_session='+token+'; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000','Cache-Control':'no-store'}});
 }catch{return jsonError('Login is temporarily unavailable. Try again shortly.',503)}
}
