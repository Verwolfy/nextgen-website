import {validMediaPath} from '../../../src/server/site-distrib-media-paths.js';
import {reply,requireConfig} from '../../../src/server/site-distrib-shared.js';

// Public directory only. The ERP customer database and unapproved partners are
// never exposed. Network status may be revoked at any time by NextGen.
const clean=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
export async function onRequestGet({request,env}) {
  const {settings,response}=requireConfig(request,env);
  if(response)return response;
  if(env?.NEXTGEN_DISTRIB_PUBLIC_DIRECTORY_ENABLED!=='true')
    return reply(503,{ok:false,code:'DIRECTORY_NOT_ENABLED'});
  const secret=env?.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY;
  if(typeof secret!=='string'||secret.length<40||secret===settings.key)
    return reply(503,{ok:false,code:'DIRECTORY_SECRET_MISSING'});
  // Storefronts request only their own approved merchant; the directory
  // retains its full listing. No user-supplied database IDs are trusted.
  const sellerSlug=new URL(request.url).searchParams.get('seller');
  if(sellerSlug!==null&&(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(sellerSlug)||sellerSlug.length>90))
    return reply(400,{ok:false,code:'INVALID_SELLER'});
  try {
    const upstream=await fetch(settings.dbUrl+'/rest/v1/site_distrib_distributeurs'
      +'?select=id,slug,business_name,wilaya,commune,public_phone,public_email,status,visible'
      +'&status=eq.approved&visible=eq.true&order=business_name.asc&limit=501'
      +(sellerSlug?'&slug=eq.'+encodeURIComponent(sellerSlug):''),{
      headers:{apikey:secret,accept:'application/json'},
      signal:AbortSignal.timeout(7500),
    });
    if(!upstream.ok)throw Error('Directory unavailable');
    const rows=await upstream.json();
    if(!Array.isArray(rows)||rows.length>500||(sellerSlug&&rows.length>1))
      return reply(503,{ok:false,code:'DIRECTORY_INCOMPLETE'});
    if(rows.length===0)return reply(200,{ok:true,distributors:[]});
    const scope=sellerSlug?'&distributor_id=eq.'+encodeURIComponent(rows[0].id):'';
    // The current draft controls the instant opt-out. Commercial identity and
    // location are read ONLY from the last network-approved snapshot, so a
    // pending edit cannot silently change the public shop or its media.
    const [profilesResponse,versionsResponse]=await Promise.all([
      fetch(settings.dbUrl+'/rest/v1/site_distrib_profils_boutique?select=distributor_id,publication_requested&limit=501'+scope,{
        headers:{apikey:secret,accept:'application/json'},signal:AbortSignal.timeout(7500)}),
      fetch(settings.dbUrl+'/rest/v1/site_distrib_boutiques_versions_publiques?select=distributor_id,profile,point&limit=501'+scope,{
        headers:{apikey:secret,accept:'application/json'},signal:AbortSignal.timeout(7500)}),
    ]);
    if(!profilesResponse.ok||!versionsResponse.ok)throw Error('Approved snapshots unavailable');
    const [profiles,versions]=await Promise.all([profilesResponse.json(),versionsResponse.json()]);
    if(!Array.isArray(profiles)||!Array.isArray(versions)||profiles.length>500||versions.length>500)
      throw Error('Incomplete approved shop data');
    const visibleIds=new Set(profiles.filter(p=>p.publication_requested===true).map(p=>p.distributor_id));
    const versionMap=new Map(versions.filter(v=>visibleIds.has(v.distributor_id)
      &&v.profile&&typeof v.profile==='object'&&!Array.isArray(v.profile)
      &&v.point&&typeof v.point==='object'&&!Array.isArray(v.point))
      .map(v=>[v.distributor_id,v]));
    const imageUrl=(path,kind,seller)=>validMediaPath(path,kind==='logo'?'logos':'covers')
      ?'/api/site-distrib/media?visibility=public&kind='+kind+'&seller='+encodeURIComponent(seller):null;
    if(!Array.isArray(rows)||rows.length>500)
      return reply(503,{ok:false,code:'DIRECTORY_INCOMPLETE'});
    const distributors=[];
    for(const row of rows){
      if(row?.status!=='approved'||row.visible!==true)continue;
      if(typeof row.slug!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)
        ||typeof row.business_name!=='string'||row.business_name.trim().length<2)
        return reply(503,{ok:false,code:'DIRECTORY_INCOMPLETE'});
      const version=versionMap.get(row.id);
      const profile=version?.profile||null;
      const point=version?.point||null;
      const entry={
        slug:clean(row.slug,90),name:clean(row.business_name,160),
        wilaya:clean(row.wilaya,120),commune:clean(row.commune,120),
        phone:clean(profile?.contact_phone||row.public_phone,40),
        email:clean(row.public_email,254),
      };
      if(profile){
        Object.assign(entry,{
          logoUrl:imageUrl(profile.logo_path,'logo',row.id),coverUrl:imageUrl(profile.cover_path,'cover',row.id),
          description:{fr:clean(profile.description_fr,800),ar:clean(profile.description_ar,800),
            en:clean(profile.description_en,800)},
          facebook:clean(profile.facebook_url,400),website:clean(profile.website_url,400),
          whatsapp:clean(profile.whatsapp_number,40),
          shop:point?{
            address:clean(point.address,200),commune:clean(point.commune,120),
            wilaya:clean(point.wilaya,120),
            latitude:point.latitude,longitude:point.longitude,
            hours:clean(point.opening_hours,250),
          }:null,
        });
      }
      distributors.push(entry);
    }
    return reply(200,{ok:true,distributors});
  }catch{
    return reply(503,{ok:false,code:'DIRECTORY_UNAVAILABLE'});
  }
}
