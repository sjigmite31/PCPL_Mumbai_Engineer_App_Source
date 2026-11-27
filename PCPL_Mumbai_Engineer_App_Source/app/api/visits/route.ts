import {currentUser,jsonError,csrf,reserveVisit} from '../../../lib/pcpl-auth';
import {env} from 'cloudflare:workers';
import {getDb} from '../../../db';
import {visits,assignments} from '../../../db/schema';
import {desc,eq} from 'drizzle-orm';
export async function GET(req:Request){
 try { const user=await currentUser(req);if(!user)return jsonError('Sign in with your PCPL ID and PIN.');const rows=await getDb().select().from(visits).where(user.role==='admin'?undefined:eq(visits.ownerId,user.id)).orderBy(desc(visits.updatedAt)).limit(500);
 return Response.json(rows.map(r=>({...JSON.parse(r.payload),serverAt:r.updatedAt})),{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({error:'Office storage is unavailable. Your phone copy is retained.'},{status:503});}
}
export async function POST(req:Request){
 try{
 if(!csrf(req))return jsonError('Request rejected',403);const user=await currentUser(req);if(!user)return jsonError('Sign in with your PCPL ID and PIN.');
 const v=await req.json() as any;
 if(!/^[a-zA-Z0-9_-]{8,80}$/.test(v.id)||!Number.isSafeInteger(v.revision)||v.revision<1||!v.fields||!v.fields.customer||!v.fields.bank||!v.fields.engineer||!v.fields.visitDate||!v.fields.address||!Array.isArray(v.photos)||v.photos.length>30||JSON.stringify(v).length>200000) return Response.json({error:'Required visit details are missing or invalid.'},{status:400});
 const [assignment]=await getDb().select().from(assignments).where(eq(assignments.id,v.id));if(assignment){const f=JSON.parse(assignment.payload);v.fields.caseId=f.caseId;v.fields.bank=f.bank;v.fields.customer=f.customer;v.fields.officeAddress=f.address;}
 if(!await reserveVisit(v.id,user))return jsonError('This visit belongs to another engineer.',403);if(user.role!=='admin')v.fields.engineer=user.name;
 if(!v.photos.length)return Response.json({error:'Attach at least one visit photo.'},{status:400});
 for(const p of v.photos){if(!/^[a-zA-Z0-9_-]{8,80}$/.test(p.id)||!env.BUCKET||!await env.BUCKET.head('visits/'+v.id+'/'+p.id))return Response.json({error:'A photo has not finished uploading. Retry safely.'},{status:409});}
 const payload=JSON.stringify({...v,localStatus:'sent',sample:!!v.sample});const now=new Date().toISOString();
 await getDb().insert(visits).values({id:v.id,ownerId:user.id,payload,revision:v.revision,updatedAt:now}).onConflictDoUpdate({target:visits.id,set:{payload,revision:v.revision,updatedAt:now},setWhere: eq(visits.revision,v.revision-1)});
 const [saved]=await getDb().select().from(visits).where(eq(visits.id,v.id));
 // Retrying an acknowledged revision is idempotent; a competing revision requires review.
 if(saved.revision!==v.revision||saved.payload!==payload)return Response.json({error:'A different revision exists in the office. Retain this draft and review before resubmitting.'},{status:409});
 return Response.json({ok:true,id:v.id,revision:v.revision,serverAt:saved.updatedAt});
 }catch{return Response.json({error:'Upload did not complete. Your offline copy remains queued.'},{status:503});}
}
