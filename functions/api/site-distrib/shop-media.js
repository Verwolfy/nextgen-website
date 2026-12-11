import {shopMember,reply,sameOriginPost} from '../../../src/server/site-distrib-shop.js';
import {newMediaPath} from '../../../src/server/site-distrib-media-paths.js';
const allowedRoles=['owner','manager','catalog_editor'];
const types={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
function validMagic(bytes,type){
  if(type==='image/png')return bytes.length>=8&&[137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x);
  if(type==='image/jpeg')return bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  return bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'
    &&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
}
export async function onRequestPost({request,env}){
  if(!sameOriginPost(request))return reply(403,{ok:false,code:'ORIGIN_REJECTED'});
  const url=new URL(request.url),id=url.searchParams.get('distributor_id');
  const category=url.searchParams.get('category');
  if(!['logos','covers','products'].includes(category))return reply(400,{ok:false,code:'INVALID_MEDIA_CATEGORY'});
  const ctx=await shopMember(request,env,id,category==='products'?allowedRoles:['owner','manager']);
  if(ctx.response)return ctx.response;
  const length=request.headers.get('content-length');
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)>3145728))
    return reply(413,{ok:false,code:'MEDIA_TOO_LARGE'});
  const type=request.headers.get('content-type')||'';
  if(!Object.hasOwn(types,type))return reply(415,{ok:false,code:'UNSUPPORTED_IMAGE_TYPE'});
  try{
    if(!request.body)return reply(400,{ok:false,code:'EMPTY_IMAGE'});
    const reader=request.body.getReader();
    const chunks=[];let size=0;
    try{
      for(;;){
        const {value,done}=await reader.read();
        if(done)break;
        size+=value.byteLength;
        if(size>3145728){await reader.cancel();return reply(413,{ok:false,code:'MEDIA_TOO_LARGE'})}
        chunks.push(value);
      }
    }finally{reader.releaseLock()}
    const buffer=new Uint8Array(size);
    let offset=0;for(const chunk of chunks){buffer.set(chunk,offset);offset+=chunk.length}
    if(buffer.length<32||!validMagic(buffer,type))
      return reply(400,{ok:false,code:'INVALID_IMAGE'});
    const secret=env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY;
    if(typeof secret!=='string'||secret.length<40||secret===ctx.settings.key)
      return reply(503,{ok:false,code:'MEDIA_STORAGE_DISABLED'});
    // Separate randomized object identifiers prevent names/paths supplied by clients.
    const path=newMediaPath(category,id,crypto.randomUUID(),types[type]);
    const storage=await fetch(ctx.settings.dbUrl+'/storage/v1/object/site-distrib-media/'+path,{
      method:'POST',
      headers:{apikey:secret,'content-type':type,'x-upsert':'false'},
      body:buffer,signal:AbortSignal.timeout(10000),
    });
    if(!storage.ok)return reply(503,{ok:false,code:'MEDIA_UPLOAD_FAILED'});
    // Never disclose a direct Supabase Storage URL: media is retrieved only
    // via the scoped, approval-aware same-origin /api/site-distrib/media proxy.
    return reply(200,{ok:true,path,access:'authenticated'});
  }catch{return reply(503,{ok:false,code:'MEDIA_UNAVAILABLE'})}
}
