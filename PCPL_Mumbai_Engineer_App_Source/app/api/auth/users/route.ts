import {getDb} from '../../../../db';import {pcplUsers,pcplSessions} from '../../../../db/schema';import {eq} from 'drizzle-orm';import {currentUser,csrf,random,pinHash,jsonError} from '../../../../lib/pcpl-auth';
export async function GET(req:Request){const u=await currentUser(req);if(u?.role!=='admin')return jsonError('Office access required.',403);return Response.json(await getDb().select({id:pcplUsers.id,login:pcplUsers.login,name:pcplUsers.name,role:pcplUsers.role,active:pcplUsers.active}).from(pcplUsers),{headers:{'Cache-Control':'no-store'}})}
export async function POST(req:Request){if(!csrf(req))return jsonError('Request rejected',403);const u=await currentUser(req);if(u?.role!=='admin')return jsonError('Office access required.',403);const p=await req.json() as any;
 if(typeof p.login!=='string'||!/^\d{10}$/.test(p.login)||typeof p.name!=='string'||p.name.trim().length<2||p.name.length>100)return jsonError('Enter a 10-digit mobile number and name.',400);
 const [existing]=await getDb().select().from(pcplUsers).where(eq(pcplUsers.login,p.login));const salt=random();const id=existing?.id||crypto.randomUUID();
 if(p.action==='disable'&&existing){await getDb().update(pcplUsers).set({active:0}).where(eq(pcplUsers.id,id));await getDb().delete(pcplSessions).where(eq(pcplSessions.userId,id));return Response.json({ok:true})}
 if(typeof p.pin!=='string'||!/^\d{6,8}$/.test(p.pin))return jsonError('Set a 6–8 digit PIN.',400);const hash=await pinHash(p.pin,salt);
 if(existing){await getDb().update(pcplUsers).set({name:p.name.trim(),pinHash:hash,salt,active:1}).where(eq(pcplUsers.id,id));await getDb().delete(pcplSessions).where(eq(pcplSessions.userId,id))}
 else await getDb().insert(pcplUsers).values({id,login:p.login,name:p.name.trim(),role:'engineer',pinHash:hash,salt,active:1});return Response.json({ok:true});
}
