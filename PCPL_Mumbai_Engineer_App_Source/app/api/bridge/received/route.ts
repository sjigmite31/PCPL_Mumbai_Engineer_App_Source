import {getDb} from '../../../../db';
import {visits,pcplUsers} from '../../../../db/schema';
import {currentUser,jsonError} from '../../../../lib/pcpl-auth';
import {and,or,eq,gt,lte,asc} from 'drizzle-orm';
export async function GET(req:Request){
 try{
  const user=await currentUser(req);if(user?.role!=='admin')return jsonError('Office access required.',403);
  const token=new URL(req.url).searchParams.get('cursor');let cursor:{time:string;id:string;until:string}|null=null;
  if(token){try{cursor=JSON.parse(atob(token));if(!cursor||!/^\d{4}-\d{2}-\d{2}T/.test(cursor.time)||!/^\d{4}-\d{2}-\d{2}T/.test(cursor.until)||typeof cursor.id!=='string'||cursor.id.length>80)return jsonError('Invalid download cursor.',400)}catch{return jsonError('Invalid download cursor.',400)}}
  const until=cursor?.until||new Date().toISOString();
  const rows=await getDb().select({visit:visits,senderMobile:pcplUsers.login}).from(visits).leftJoin(pcplUsers,eq(visits.ownerId,pcplUsers.id)).where(and(lte(visits.updatedAt,until),cursor?or(gt(visits.updatedAt,cursor.time),and(eq(visits.updatedAt,cursor.time),gt(visits.id,cursor.id))):undefined)).orderBy(asc(visits.updatedAt),asc(visits.id)).limit(101);
  const page=rows.slice(0,100),last=page.at(-1);
  const next=rows.length>100&&last?btoa(JSON.stringify({time:last.visit.updatedAt,id:last.visit.id,until})):null;
  return Response.json({items:page.map(({visit:r,senderMobile})=>({...JSON.parse(r.payload),serverAt:r.updatedAt,submittedByUserId:r.ownerId,submittedByMobile:/^\d{10}$/.test(senderMobile||'')?senderMobile:null})),next},{headers:{'Cache-Control':'no-store'}});
 }catch{return jsonError('Received visits could not be downloaded. Retry without deleting local files.',503)}
}
