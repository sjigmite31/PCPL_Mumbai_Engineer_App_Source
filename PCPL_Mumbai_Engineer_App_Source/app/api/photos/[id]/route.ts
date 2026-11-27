import {currentUser,csrf,jsonError,reserveVisit,canAccessVisit} from '../../../../lib/pcpl-auth';
import {env} from 'cloudflare:workers';
const valid=(s:string)=>/^[a-zA-Z0-9_-]{8,80}$/.test(s);
export async function PUT(req:Request,{params}:{params:Promise<{id:string}>}){
 const user=await currentUser(req);if(!user)return jsonError('Sign in with your PCPL ID and PIN.');
 const {id}=await params;const visit=new URL(req.url).searchParams.get('visit')||'';
 if(!valid(id)||!valid(visit)||!env.BUCKET)return new Response('Invalid photo or storage unavailable',{status:400});
 if(!csrf(req)||!await reserveVisit(visit,user))return jsonError('Photo access denied.',403);
 const bytes=await req.arrayBuffer();const t=req.headers.get('Content-Type')||'';
 if(bytes.byteLength>5*1024*1024||bytes.byteLength<1||!['image/jpeg','image/png','image/webp'].includes(t))return new Response('Use JPEG, PNG or WebP, up to 5 MB',{status:400});
 const b=new Uint8Array(bytes);if(!(b[0]===255&&b[1]===216)&&!(b[0]===137&&b[1]===80)&&!(b[0]===82&&b[1]===73))return new Response('Not a supported image',{status:400});
 // Immutable photo IDs: retrying the same request does not create a second object.
 const key='visits/'+visit+'/'+id;await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:t},onlyIf:{etagDoesNotMatch:'*'}}).catch(async()=>{if(!await env.BUCKET!.head(key))throw Error('Photo storage unavailable')});
 return Response.json({ok:true});
}
export async function GET(req:Request,{params}:{params:Promise<{id:string}>}){
 const user=await currentUser(req);if(!user)return jsonError('Sign in with your PCPL ID and PIN.');
 const {id}=await params;const visit=new URL(req.url).searchParams.get('visit')||'';
 if(!valid(id)||!valid(visit)||!env.BUCKET)return new Response('Not found',{status:404});
 if(!await canAccessVisit(visit,user))return jsonError('Photo access denied.',403);
 const photo=await env.BUCKET.get('visits/'+visit+'/'+id);if(!photo)return new Response('Not found',{status:404});
 return new Response(photo.body,{headers:{'Content-Type':photo.httpMetadata?.contentType||'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
