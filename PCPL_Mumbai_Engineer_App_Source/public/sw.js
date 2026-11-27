importScripts('/sync-core.js');
const VERSION='v9-editable-geotag-reassignment';
const CACHE='pcpl-shell-'+VERSION;
const APP_PATHS=['/','/visit','/visit.html'];
const SHELL=['/visit','/visit-v8.css','/visit-v8.js','/sync-core.js','/manifest.webmanifest','/icon192.png','/icon512.png'];
// The hosting layer redirects /visit.html to /visit. Cached redirected Responses
// cannot safely be returned to navigation requests in Safari or Chrome.
async function cleanResponse(response){
 if(!response||!response.ok||response.type==='opaque'||response.type==='opaqueredirect')throw Error('App response unavailable');
 const headers=new Headers(response.headers);headers.delete('content-encoding');headers.delete('content-length');
 return new Response(await response.arrayBuffer(),{status:response.status,statusText:response.statusText,headers});
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await Promise.all(SHELL.map(async path=>{const response=await fetch(path+'?build='+VERSION,{credentials:'same-origin',redirect:'follow',cache:'reload'});await cache.put(path,await cleanResponse(response))}));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(key=>key.startsWith('pcpl-shell-')&&key!==CACHE).map(key=>caches.delete(key)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(url.origin!==location.origin||event.request.method!=='GET'||url.pathname.startsWith('/api/'))return;
 if(event.request.mode==='navigate'&&APP_PATHS.includes(url.pathname)){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   try{const fresh=await cleanResponse(await fetch('/visit?build='+VERSION,{credentials:'same-origin',redirect:'follow',cache:'no-store',signal:AbortSignal.timeout(8000)}));await cache.put('/visit',fresh.clone());return fresh}
   catch{const cached=await cache.match('/visit');if(cached)return cleanResponse(cached);return new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>PCPL Visits</title><p>Connect to the internet once to prepare PCPL for offline use.</p>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}})}
  })());return;
 }
 if(SHELL.includes(url.pathname))event.respondWith((async()=>{const cache=await caches.open(CACHE);const cached=await cache.match(url.pathname);return cleanResponse(cached||await fetch(event.request))})());
});
self.addEventListener('sync',event=>{if(event.tag==='pcpl-send-visits')event.waitUntil(PCPLStore.sync().then(async()=>{if((await PCPLStore.all()).some(v=>v.localStatus==='queued'))throw Error('Visits remain queued')}))});
self.addEventListener('message',event=>{
 if(event.data==='SYNC')event.waitUntil(PCPLStore.sync());
 if(event.data==='VERSION')event.ports?.[0]?.postMessage(VERSION);
 if(event.data==='SKIP_WAITING')self.skipWaiting();
});
