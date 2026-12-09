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
  try {
    const upstream=await fetch(settings.dbUrl+'/rest/v1/site_distrib_distributeurs'
      +'?select=slug,business_name,wilaya,commune,public_phone,public_email,status,visible'
      +'&status=eq.approved&visible=eq.true&order=business_name.asc&limit=501',{
      headers:{apikey:secret,accept:'application/json'},
      signal:AbortSignal.timeout(7500),
    });
    if(!upstream.ok)throw Error('Directory unavailable');
    const rows=await upstream.json();
    if(!Array.isArray(rows)||rows.length>500)
      return reply(503,{ok:false,code:'DIRECTORY_INCOMPLETE'});
    const distributors=[];
    for(const row of rows){
      if(row?.status!=='approved'||row.visible!==true)continue;
      if(typeof row.slug!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)
        ||typeof row.business_name!=='string'||row.business_name.trim().length<2)
        return reply(503,{ok:false,code:'DIRECTORY_INCOMPLETE'});
      distributors.push({
        slug:clean(row.slug,90),name:clean(row.business_name,160),
        wilaya:clean(row.wilaya,120),commune:clean(row.commune,120),
        phone:clean(row.public_phone,40),email:clean(row.public_email,254),
      });
    }
    return reply(200,{ok:true,distributors});
  }catch{
    return reply(503,{ok:false,code:'DIRECTORY_UNAVAILABLE'});
  }
}
