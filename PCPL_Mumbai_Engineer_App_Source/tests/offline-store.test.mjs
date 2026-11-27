import {indexedDB} from 'fake-indexeddb';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const context={indexedDB,Blob,AbortController,setTimeout,clearTimeout,console};
let fail=true,uploads=0,posts=0;
context.fetch=async(url,options)=>{
 if(url==='/api/auth/session')return Response.json({login:'admin',role:'admin'});
 if(fail)throw new Error('Simulated lost connection');
 if(options.method==='PUT'){uploads++;assert.equal(await options.body.text(),'photo-bytes');return Response.json({ok:true})}
 posts++;const v=JSON.parse(options.body);assert.equal(v.fields.latitude,'19.000001');return Response.json({id:v.id,revision:v.revision,serverAt:'test-time'})
};vm.createContext(context);vm.runInContext(readFileSync('public/sync-core.js','utf8'),context);
const store=context.PCPLStore;
const v={id:'test-visit-0001',revision:1,localStatus:'draft',fields:{latitude:'19.000001',customer:'TEST'},photos:[{id:'photo-0001',blob:new Blob(['photo-bytes'],{type:'image/jpeg'}),name:'camera.jpg',category:'Interior'}]};
await store.put(v);assert.equal(await (await store.get(v.id)).photos[0].blob.text(),'photo-bytes');
// Stored representation must be byte data, not a Safari Blob handle.
const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('pcpl-field-visits-v1',1);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
const raw=await new Promise(resolve=>{const q=db.transaction('visits').objectStore('visits').get(v.id);q.onsuccess=()=>resolve(q.result)});db.close();
assert.equal(raw.photos[0].blob,undefined);assert.equal(raw.photos[0].dataBytes.byteLength,11);
await store.sync();assert.equal((await store.get(v.id)).localStatus,'draft');assert.equal(uploads,0);
v.localStatus='queued';await store.put(v);await store.sync();assert.equal((await store.get(v.id)).localStatus,'queued');assert.match((await store.get(v.id)).error,/lost connection/);
fail=false;await store.sync();assert.equal((await store.get(v.id)).localStatus,'sent');assert.equal(uploads,1);assert.equal(posts,1);
await store.sync();assert.equal(uploads,1);assert.equal(posts,1);
// Legacy records containing Blobs still load without schema migration/data deletion.
const legacy={...v,id:'legacy-0001',localStatus:'draft'};
const db2=await new Promise(resolve=>{const q=indexedDB.open('pcpl-field-visits-v1',1);q.onsuccess=()=>resolve(q.result)});
await new Promise((resolve,reject)=>{const tx=db2.transaction('visits','readwrite');tx.objectStore('visits').put(legacy);tx.oncomplete=resolve;tx.onerror=reject});db2.close();
assert.equal(await (await store.get(legacy.id)).photos[0].blob.text(),'photo-bytes');
console.log('PASS: image byte storage and reload; GPS retained; drafts never sent; network loss stays queued; successful retry acknowledged once; legacy drafts preserved.');
