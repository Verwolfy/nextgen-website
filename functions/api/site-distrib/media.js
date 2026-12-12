import {reply,requireConfig,uuid} from '../../../src/server/site-distrib-shared.js';
import {shopMember,sellerGet} from '../../../src/server/site-distrib-shop.js';
import {adminContext,adminFetch} from '../../../src/server/site-distrib-admin.js';

import {validMediaPath} from '../../../src/server/site-distrib-media-paths.js';
const validPath=validMediaPath;

async function fetchRows(settings,secret,table,query){
  const r=await fetch(settings.dbUrl+'/rest/v1/'+table+'?'+query,{
    headers:{apikey:secret,accept:'application/json'},signal:AbortSignal.timeout(7500),
  });
  if(!r.ok)throw Error('media data unavailable');
  const rows=await r.json();
  if(!Array.isArray(rows)||rows.length>2)throw Error('invalid media rows');
  return rows;
}
const publicImage=(kind,id,seller,settings,secret)=>async()=>{
  const companies=await fetchRows(settings,secret,'site_distrib_distributeurs',
    'select=id,status,visible&id=eq.'+seller+'&limit=1');
  if(companies.length!==1||companies[0].status!=='approved'||companies[0].visible!==true)return null;
  if(kind==='logo'||kind==='cover'){
    const profiles=await fetchRows(settings,secret,'site_distrib_profils_boutique',
      'select=publication_requested'
      +'&distributor_id=eq.'+seller+'&limit=1');
    if(profiles.length!==1||profiles[0].publication_requested!==true)return null;
    // Never resolve the media object from an unapproved replacement draft.
    const versions=await fetchRows(settings,secret,'site_distrib_boutiques_versions_publiques',
      'select=profile&distributor_id=eq.'+seller+'&limit=1');
    if(versions.length!==1||!versions[0].profile
      ||typeof versions[0].profile!=='object')return null;
    return versions[0].profile[kind==='logo'?'logo_path':'cover_path'];
  }
  const products=await fetchRows(settings,secret,'site_distrib_produits_tiers',
    'select=id,image_path,moderation_status,distributor_id&id=eq.'+id
      +'&distributor_id=eq.'+seller+'&limit=1');
  if(products.length!==1||products[0].moderation_status!=='approved')return null;
  const offers=await fetchRows(settings,secret,'site_distrib_offres',
    'select=id&distributor_id=eq.'+seller+'&custom_product_id=eq.'+id
       +'&publication_status=eq.published&limit=2');
  if(offers.length!==1)return null;
  return products[0].image_path;
};
async function scopedImage(request,env,kind,seller,id,visibility){
  if(visibility==='public'){
    const {settings,response}=requireConfig(request,env);
    if(response)return {response};
    if(kind==='product'&&env.NEXTGEN_DISTRIB_PUBLIC_CATALOGUE_ENABLED!=='true')
      return {response:reply(404,{ok:false,code:'MEDIA_NOT_FOUND'})};
    if(kind!=='product'&&env.NEXTGEN_DISTRIB_PUBLIC_DIRECTORY_ENABLED!=='true')
      return {response:reply(404,{ok:false,code:'MEDIA_NOT_FOUND'})};
    const secret=env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY;
    if(typeof secret!=='string'||secret.length<40||secret===settings.key)
      return {response:reply(503,{ok:false,code:'MEDIA_UNAVAILABLE'})};
    return {settings,secret,getPath:publicImage(kind,id,seller,settings,secret)};
  }
  if(visibility==='member'){
    const ctx=await shopMember(request,env,seller);
    if(ctx.response)return ctx;
    return {settings:ctx.settings,secret:env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY,
      getPath:async()=>{
        if(kind==='logo'||kind==='cover'){
          const rows=await sellerGet(ctx,'site_distrib_profils_boutique',seller,
            'logo_path,cover_path',1);
          return rows.length===1?rows[0][kind==='logo'?'logo_path':'cover_path']:null;
        }
        const rows=await fetchMemberProduct(ctx,seller,id);
        return rows?.image_path??null;
      }};
  }
  if(visibility==='admin'){
    const ctx=await adminContext(request,env);
    if(ctx.response)return ctx;
    return {settings:ctx.settings,secret:ctx.secret,
      getPath:async()=>{
        if(kind==='logo'||kind==='cover'){
          const rows=await adminFetch(ctx,'site_distrib_profils_boutique?select=logo_path,cover_path'
            +'&distributor_id=eq.'+seller+'&limit=1');
          return rows.length===1?rows[0][kind==='logo'?'logo_path':'cover_path']:null;
        }
        const rows=await adminFetch(ctx,'site_distrib_produits_tiers?select=image_path'
          +'&id=eq.'+id+'&distributor_id=eq.'+seller+'&limit=1');
        return rows.length===1?rows[0].image_path:null;
      }};
  }
  return {response:reply(400,{ok:false,code:'INVALID_MEDIA_VISIBILITY'})};
}
async function fetchMemberProduct(ctx,seller,id){
  const rows=await (await fetch(ctx.settings.dbUrl+'/rest/v1/site_distrib_produits_tiers'
    +'?select=image_path&id=eq.'+id+'&distributor_id=eq.'+seller+'&limit=1',{
      headers:{apikey:ctx.settings.key,authorization:'Bearer '+ctx.token,accept:'application/json'},
      signal:AbortSignal.timeout(7500),
    })).json();
  return Array.isArray(rows)&&rows.length===1?rows[0]:null;
}
export async function onRequestGet({request,env}){
  const params=new URL(request.url).searchParams;
  const visibility=params.get('visibility')||'public';
  const kind=params.get('kind'),seller=params.get('seller'),id=params.get('id');
  if(!['logo','cover','product'].includes(kind)||!uuid(seller)
    ||(kind==='product'&&!uuid(id))
    ||(kind!=='product'&&id!==null)
    ||!['public','member','admin'].includes(visibility))
    return reply(400,{ok:false,code:'INVALID_MEDIA_REQUEST'});
  const ctx=await scopedImage(request,env,kind,seller,id,visibility);
  if(ctx.response)return ctx.response;
  if(typeof ctx.secret!=='string'||ctx.secret.length<40||ctx.secret===ctx.settings.key)
    return reply(503,{ok:false,code:'MEDIA_UNAVAILABLE'});
  try{
    const path=await ctx.getPath();
    if(!validPath(path,kind==='product'?'products':kind==='logo'?'logos':'covers'))
      return reply(404,{ok:false,code:'MEDIA_NOT_FOUND'});
    const result=await fetch(ctx.settings.dbUrl+'/storage/v1/object/site-distrib-media/'+path,{
      headers:{apikey:ctx.secret},signal:AbortSignal.timeout(10000),
    });
    if(!result.ok)return reply(404,{ok:false,code:'MEDIA_NOT_FOUND'});
    const contentType=result.headers.get('content-type')?.split(';')[0]?.trim();
    if(!['image/png','image/jpeg','image/webp'].includes(contentType))
      return reply(503,{ok:false,code:'MEDIA_TYPE_REJECTED'});
    const length=Number(result.headers.get('content-length'));
    if(Number.isFinite(length)&&length>5242880)
      return reply(503,{ok:false,code:'MEDIA_SIZE_REJECTED'});
    const bytes=await result.arrayBuffer();
    if(bytes.byteLength>5242880)return reply(503,{ok:false,code:'MEDIA_SIZE_REJECTED'});
    return new Response(bytes,{status:200,headers:{
      'Content-Type':contentType,'Cache-Control':'private, no-store',
      'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin',
    }});
  }catch{return reply(503,{ok:false,code:'MEDIA_UNAVAILABLE'})}
}
