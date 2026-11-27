import {getDb} from '../../../db';
import {assignments,pcplUsers,visits,photoOwners} from '../../../db/schema';
import {currentUser,csrf,jsonError} from '../../../lib/pcpl-auth';
import {eq,desc,and,sql} from 'drizzle-orm';
export async function GET(req:Request){try{
 const user=await currentUser(req);if(!user)return jsonError('Sign in with your PCPL ID and PIN.');
 const rows=await getDb().select({assignment:assignments,submitted:visits.id}).from(assignments).leftJoin(visits,eq(assignments.id,visits.id)).where(user.role==='admin'?undefined:eq(assignments.engineerId,user.id)).orderBy(desc(assignments.createdAt)).limit(1000);
 return Response.json(rows.map(({assignment:a,submitted})=>({...a,fields:JSON.parse(a.payload),payload:undefined,status:submitted?'submitted':'assigned'})),{headers:{'Cache-Control':'no-store'}});
}catch{return jsonError('Assignments could not be loaded. Phone drafts remain safe.',503)}}
export async function POST(req:Request){try{
 if(!csrf(req))return jsonError('Request rejected',403);const user=await currentUser(req);if(user?.role!=='admin')return jsonError('Office access required.',403);
 const body=await req.json() as any;const cases=body.cases;if(!Array.isArray(cases)||!cases.length||cases.length>200)return jsonError('Send between 1 and 200 cases per import.',400);
 const users=await getDb().select().from(pcplUsers);let added=0,skipped=0;const errors:string[]=[];const results:any[]=[];
 for(let i=0;i<cases.length;i++){
  const f=cases[i];if(!f||['caseId','customer','bank','address'].some(k=>typeof f[k]!=='string'||!f[k].trim()||f[k].length>2000)){errors.push('Row '+(i+1)+': Case ID, customer, bank and address are required.');continue}
  const mobile=String(f.engineerMobile||'').trim();const candidates=users.filter(u=>u.active&&u.role==='engineer'&&(mobile?u.login===mobile:u.name.toLowerCase()===String(f.engineer||'').trim().toLowerCase()));
  if(candidates.length!==1){errors.push('Row '+(i+1)+': select an active engineer or supply their registered mobile number.');continue}
  const engineer=candidates[0];const fields={caseId:f.caseId.trim(),customer:f.customer.trim(),bank:f.bank.trim(),address:f.address.trim(),engineer:engineer.name,ref:String(f.ref||'').slice(0,200),contact:String(f.contact||'').slice(0,100),contactPerson:String(f.contactPerson||'').slice(0,100),caseType:String(f.caseType||'').slice(0,200),visitDate:/^\d{4}-\d{2}-\d{2}$/.test(f.visitDate)?f.visitDate:''};
  const id=crypto.randomUUID();await getDb().insert(assignments).values({id,caseId:fields.caseId,engineerId:engineer.id,payload:JSON.stringify(fields),createdAt:new Date().toISOString()}).onConflictDoNothing();
  let [row]=await getDb().select().from(assignments).where(eq(assignments.caseId,fields.caseId));if(row.id===id)added++;else skipped++;
  const matches=(r:typeof row)=>r.engineerId===engineer.id&&Object.entries(fields).every(([k,v])=>String(JSON.parse(r.payload)[k]||'')===String(v));
  let updated=false,reason='';
  if(!matches(row)){
   // Change pending assignments only. Submitted answers and in-progress uploads
   // retain their existing owner and require office review instead of overwriting.
   const guard=and(eq(assignments.id,row.id),eq(assignments.engineerId,row.engineerId),eq(assignments.payload,row.payload),
    sql`NOT EXISTS (SELECT 1 FROM ${visits} WHERE ${visits.id} = ${row.id})`,
    sql`NOT EXISTS (SELECT 1 FROM ${photoOwners} WHERE ${photoOwners.visitId} = ${row.id})`);
   const changed=await getDb().update(assignments).set({engineerId:engineer.id,payload:JSON.stringify(fields)}).where(guard).returning({id:assignments.id});
   updated=changed.length===1;
   [row]=await getDb().select().from(assignments).where(eq(assignments.caseId,fields.caseId));
   if(!matches(row))reason='Existing visit or photo upload is retained, or assignment changed concurrently. Office review required before reassignment.';
  }
  results.push({caseId:fields.caseId,id:row.id,matched:matches(row),created:row.id===id,updated,reason});
 }
 return Response.json({added,skipped,errors,results});
}catch{return jsonError('Import interrupted. Retry the same Case IDs safely; existing assignments are retained.',503)}}
