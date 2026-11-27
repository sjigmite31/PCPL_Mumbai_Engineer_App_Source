import {getDb} from '../../../../db';
import {pcplUsers,pcplSessions,loginAttempts} from '../../../../db/schema';
import {eq,and} from 'drizzle-orm';
import {csrf,jsonError,random,pinHash,limited,digest,ensureAdmin} from '../../../../lib/pcpl-auth';
import {recoveryOwner} from '../../../../lib/recovery-owner';
export async function POST(req:Request){
 try{
  if(!csrf(req))return jsonError('Open the recovery page directly.',403);
  const {user,allowed}=await recoveryOwner();if(!allowed||!user)return jsonError('Verify the PCPL app owner with ChatGPT first.',403);
  if(await limited(await digest('admin-recovery:'+user.userId),3))return jsonError('Too many recovery attempts. Try again after 15 minutes.',429);
  const body=await req.json() as any;if(typeof body.newPin!=='string'||!/^\d{6,8}$/.test(body.newPin))return jsonError('Use a 6–8 digit PIN.',400);
  await ensureAdmin();const db=getDb();const [admin]=await db.select().from(pcplUsers).where(and(eq(pcplUsers.login,'admin'),eq(pcplUsers.role,'admin'))).limit(1);
  if(!admin)return jsonError('The office account is not configured. Contact the app owner.',409);
  const salt=random(),hash=await pinHash(body.newPin,salt);
  await db.batch([
   db.update(pcplUsers).set({salt,pinHash:hash,active:1}).where(eq(pcplUsers.id,admin.id)),
   db.delete(pcplSessions).where(eq(pcplSessions.userId,admin.id)),
   db.delete(loginAttempts).where(eq(loginAttempts.key,await digest('account:admin'))),
   db.delete(loginAttempts).where(eq(loginAttempts.key,await digest('pin-change:'+admin.id)))
  ]);
  return Response.json({ok:true},{headers:{'Cache-Control':'no-store','Set-Cookie':'pcpl_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0'}});
 }catch{return jsonError('PIN recovery could not complete. Please retry.',503)}
}
