/* Shared by the foreground app and Background Sync worker. Drafts never upload. */
(function(scope){
const DB='pcpl-field-visits-v1';
function openDB(){return new Promise((resolve,reject)=>{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore('visits',{keyPath:'id'});q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)})}
async function transact(mode,fn){const db=await openDB();return new Promise((resolve,reject)=>{let tx,result;try{tx=db.transaction('visits',mode);tx.oncomplete=()=>{db.close();resolve(result)};tx.onerror=()=>{db.close();reject(tx.error||new Error('Database write failed'))};tx.onabort=()=>{db.close();reject(tx.error||new Error('Database transaction was interrupted'))};fn(tx.objectStore('visits'),x=>result=x)}catch(e){try{tx?.abort()}catch{}db.close();reject(e)}})}
// Store compressed image bytes rather than Blob handles. Hydrate after each read.
// Byte conversion finishes BEFORE opening a write transaction (important on Safari).
function hydrate(v){if(!v)return v;return {...v,photos:(v.photos||[]).map(p=>p.dataBytes?{...p,blob:new Blob([p.dataBytes],{type:p.mimeType||'image/jpeg'})}:p)}}
async function encode(v){const photos=await Promise.all((v.photos||[]).map(async p=>{const {blob,...meta}=p;if(blob)return {...meta,dataBytes:await blob.arrayBuffer(),mimeType:blob.type};return meta}));return {...v,photos}}
const all=()=>transact('readonly',(s,done)=>{s.getAll().onsuccess=e=>done(e.target.result.map(hydrate))});
const get=id=>transact('readonly',(s,done)=>{s.get(id).onsuccess=e=>done(hydrate(e.target.result))});
const put=async v=>{const data=await encode(v);return transact('readwrite',s=>s.put(data))};
const remove=id=>transact('readwrite',s=>s.delete(id));
async function claim(id){return transact('readwrite',(s,done)=>{s.get(id).onsuccess=e=>{const v=e.target.result;if(v&&['queued','uploading'].includes(v.localStatus)&&(!v.leaseUntil||v.leaseUntil<Date.now())){v.localStatus='uploading';v.leaseUntil=Date.now()+180000;s.put(v);done(hydrate(v))}else done(null)}})}
async function request(url,options){const abort=new AbortController(),t=setTimeout(()=>abort.abort(),45000);try{const r=await fetch(url,{...options,credentials:'same-origin',redirect:'error',signal:abort.signal});if(!r.ok){let msg=r.status===401||r.status===403?'Sign in with your PCPL ID and PIN to send. Your phone copy is safe.':'Connection or office storage unavailable ('+r.status+').';try{const b=await r.json();if(b.error)msg=b.error}catch{}throw Error(msg)}if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Sign in with your PCPL ID and PIN to send. Your phone copy is safe.');return await r.json()}finally{clearTimeout(t)}}
let running=false;
async function sync(){if(running)return;running=true;try{const identity=await request('/api/auth/session');for(const item of await all()){if(item.ownerLogin?item.ownerLogin!==identity.login:identity.role!=='admin')continue;const v=await claim(item.id);if(!v)continue;try{for(const p of v.photos||[]){if(p.uploaded)continue;await request('/api/photos/'+p.id+'?visit='+v.id,{method:'PUT',headers:{'Content-Type':p.blob.type},body:p.blob});p.uploaded=true;v.leaseUntil=Date.now()+180000;await put(v)}
const photos=(v.photos||[]).map(({id,name,category,capturedAt,addedAt,location,source,bytes,stampVersion})=>({id,name,category,capturedAt,addedAt,location,source,bytes,stampVersion}));const payload={id:v.id,revision:v.revision,fields:v.fields,rooms:v.rooms||[],photos,sample:!!v.sample,kind:v.kind||'visit',localStatus:'sent'};
const ack=await request('/api/visits',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
if(ack.id!==v.id||ack.revision!==v.revision)throw Error('Office acknowledgement missing. Retained for retry.');v.localStatus='sent';v.serverAt=ack.serverAt;v.error='';v.leaseUntil=0;await put(v);
}catch(e){v.localStatus='queued';v.error=e.message||'Connection lost. Will retry.';v.leaseUntil=0;await put(v)}}}finally{running=false}}
scope.PCPLStore={all,get,put,remove,sync,request};
})(globalThis);
