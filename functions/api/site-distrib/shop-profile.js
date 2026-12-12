import {shopMember,sellerGet,reply,readJsonLimited,sameOriginPost,validText,cleanText,allowUrl}
 from '../../../src/server/site-distrib-shop.js';
import {validMediaPath,canAttachMedia} from '../../../src/server/site-distrib-media-paths.js';
const allowed=['owner','manager'];
const profileFields='distributor_id,logo_path,cover_path,description_fr,description_ar,description_en,contact_phone,facebook_url,website_url,whatsapp_number,publication_requested,review_status';
const pointFields='distributor_id,address,commune,wilaya,latitude,longitude,opening_hours';
const pathCheck=(v,dir)=>v===null||validMediaPath(v,dir);
async function readCurrent(ctx,id){
  const [profiles,points]=await Promise.all([
    sellerGet(ctx,'site_distrib_profils_boutique',id,profileFields),
    sellerGet(ctx,'site_distrib_points_vente',id,pointFields),
  ]);
  if(!Array.isArray(profiles)||profiles.length>1||!Array.isArray(points)||points.length>1)
    throw Error('Incomplete profile');
  return {profile:profiles[0]||null,point:points[0]||null};
}
export async function onRequestGet({request,env}){
  const id=new URL(request.url).searchParams.get('distributor_id');
  const ctx=await shopMember(request,env,id);
  if(ctx.response)return ctx.response;
  try{
    const [data,hasApprovedVersion]=await Promise.all([
      readCurrent(ctx,id),publicVersionAvailable(ctx,id,env),
    ]);
    return reply(200,{ok:true,canEdit:allowed.includes(ctx.membership.role),
      publicVersionAvailable:hasApprovedVersion,...data});
  }catch{return reply(503,{ok:false,code:'PROFILE_UNAVAILABLE'})}
}
async function publicVersionAvailable(ctx,id,env){
  const secret=env?.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY;
  if(typeof secret!=='string'||secret.length<40||secret===ctx.settings.key)
    return false;
  // Reveal only the existence of a network-approved public snapshot to this
  // authenticated member; never return approved private paths or admin data.
  try{
    const response=await fetch(ctx.settings.dbUrl+
      '/rest/v1/site_distrib_boutiques_versions_publiques?select=distributor_id'
      +'&distributor_id=eq.'+encodeURIComponent(id)+'&limit=1',{
      headers:{apikey:secret,accept:'application/json'},
      signal:AbortSignal.timeout(7500),
    });
    if(!response.ok)return false;
    const rows=await response.json();
    return Array.isArray(rows)&&rows.length===1&&rows[0]?.distributor_id===id;
  }catch{return false}
}
const numeric=(v,min,max)=>v===null||(typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max);
export async function onRequestPost({request,env}){
  if(!sameOriginPost(request))return reply(403,{ok:false,code:'ORIGIN_REJECTED'});
  const body=await readJsonLimited(request,6200);
  if(!body||typeof body!=='object'||Array.isArray(body)
    ||Object.keys(body).some(k=>!['distributorId','profile','point'].includes(k))
    ||!body.profile||!body.point)return reply(400,{ok:false,code:'INVALID_PROFILE'});
  const id=body.distributorId;
  const ctx=await shopMember(request,env,id,allowed);
  if(ctx.response)return ctx.response;
  const p=body.profile,q=body.point;
  if(typeof p!=='object'||Array.isArray(p)||typeof q!=='object'||Array.isArray(q)
    ||Object.keys(p).some(k=>!['logoPath','coverPath','descriptionFr','descriptionAr','descriptionEn','contactPhone','facebookUrl','websiteUrl','whatsappNumber','publicationRequested'].includes(k))
    ||Object.keys(q).some(k=>!['address','commune','wilaya','latitude','longitude','openingHours'].includes(k)))
    return reply(400,{ok:false,code:'INVALID_FIELDS'});
  for(const [key,max]of [['descriptionFr',800],['descriptionAr',800],['descriptionEn',800]]){
    if(!validText(p[key],max))return reply(400,{ok:false,code:'INVALID_DESCRIPTION'});
  }
  if(![p.contactPhone,p.whatsappNumber,q.address,q.commune,q.wilaya,q.openingHours]
      .every((v,i)=>validText(v,[40,40,200,120,120,250][i]))
    ||!pathCheck(p.logoPath,'logos')||!pathCheck(p.coverPath,'covers')
    ||typeof p.publicationRequested!=='boolean'
    ||!numeric(q.latitude,-90,90)||!numeric(q.longitude,-180,180)
    ||((q.latitude===null)!==(q.longitude===null)))
    return reply(400,{ok:false,code:'INVALID_FIELD_VALUE'});
  const facebook=allowUrl(p.facebookUrl,'facebook'),website=allowUrl(p.websiteUrl,'website');
  if(facebook===undefined||website===undefined||
    (p.contactPhone!==''&&!/^[+0-9 ()-]{6,40}$/.test(p.contactPhone))||
    (p.whatsappNumber!==''&&!/^\+?[0-9 ()-]{6,40}$/.test(p.whatsappNumber)))
    return reply(400,{ok:false,code:'INVALID_CONTACT'});
  try{
    const current=await readCurrent(ctx,id);
    // Existing flat paths are grandfathered only for this seller's own
    // previously recorded image. A new upload must be tenant-scoped.
    if(!canAttachMedia(p.logoPath,'logos',id,current.profile?.logo_path)
      ||!canAttachMedia(p.coverPath,'covers',id,current.profile?.cover_path))
      return reply(403,{ok:false,code:'MEDIA_NOT_OWNED_BY_DISTRIBUTOR'});
    // Edits reset review_status to draft, but the public projection keeps
    // using the last explicitly approved immutable snapshot. A seller opt-out
    // (publication_requested=false) remains immediate on the public API.
    const profile={
      logo_path:p.logoPath,cover_path:p.coverPath,
      description_fr:cleanText(p.descriptionFr,800),
      description_ar:cleanText(p.descriptionAr,800),
      description_en:cleanText(p.descriptionEn,800),
      contact_phone:cleanText(p.contactPhone,40)||null,
      facebook_url:facebook,website_url:website,
      whatsapp_number:cleanText(p.whatsappNumber,40)||null,
      publication_requested:p.publicationRequested,
    };
    const point={address:cleanText(q.address,200),commune:cleanText(q.commune,120),
      wilaya:cleanText(q.wilaya,120),latitude:q.latitude,longitude:q.longitude,
      opening_hours:cleanText(q.openingHours,250)};
    // Both private records commit together. Any invalid GPS, SQL constraint,
    // or media-owner failure rolls back the profile and the location.
    // SECURITY INVOKER keeps membership RLS active; no privileged key is used.
    const saved=await fetch(ctx.settings.dbUrl+'/rest/v1/rpc/site_distrib_save_storefront_v1',{
      method:'POST',
      headers:{apikey:ctx.settings.key,authorization:'Bearer '+ctx.token,
        accept:'application/json','content-type':'application/json'},
      body:JSON.stringify({p_distributor:id,p_profile:profile,p_point:point}),
      signal:AbortSignal.timeout(7500),
    });
    if(!saved.ok)throw Error('Atomic storefront save rejected');
    const data=await saved.json();
    if(data?.profile?.distributor_id!==id||data?.point?.distributor_id!==id)
      throw Error('Atomic storefront save unconfirmed');
    return reply(200,{ok:true,profile:data.profile,point:data.point,
      publicVersionAvailable:await publicVersionAvailable(ctx,id,env),
      publication:'no_new_version_published'});
  }catch{return reply(503,{ok:false,code:'PROFILE_SAVE_UNAVAILABLE'})}
}
