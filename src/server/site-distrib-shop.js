import {reply,requireConfig,memberContext,approvedDistributor,uuid,requestSupabase,sameOriginPost,readJsonLimited} from './site-distrib-shared.js';
export {reply,uuid,readJsonLimited,sameOriginPost};
const editRoles=new Set(['owner','manager','catalog_editor']);
export async function shopMember(request,env,id,roles=null){
  const {settings,response}=requireConfig(request,env);
  if(response)return {response};
  const ctx=await memberContext(request,settings);
  if(ctx.response)return ctx;
  if(!uuid(id))return {response:reply(400,{ok:false,code:'INVALID_DISTRIBUTOR'})};
  const membership=ctx.memberships.find(x=>x.distributor_id===id);
  if(!membership)return {response:reply(404,{ok:false,code:'DISTRIBUTOR_NOT_FOUND'})};
  if(roles&&!roles.includes(membership.role))return {response:reply(403,{ok:false,code:'ROLE_DENIED'})};
  if(roles&&!ctx.user?.email_confirmed_at)return {response:reply(403,{ok:false,code:'IDENTITY_UNVERIFIED'})};
  try{
    const seller=await approvedDistributor(settings,ctx.token,ctx.memberships,id);
    if(!seller)return {response:reply(404,{ok:false,code:'DISTRIBUTOR_NOT_FOUND'})};
    return {...ctx,settings,seller,membership};
  }catch{return {response:reply(503,{ok:false,code:'SELLER_UNAVAILABLE'})}}
}
export async function sellerGet(ctx,table,id,fields,limit=1){
  return requestSupabase('/rest/v1/'+table+'?select='+fields+'&distributor_id=eq.'+encodeURIComponent(id)+'&limit='+limit,
    ctx.settings,ctx.token);
}
export async function sellerWrite(ctx,table,id,data,exists){
  const url=ctx.settings.dbUrl+'/rest/v1/'+table+
    (exists?'?distributor_id=eq.'+encodeURIComponent(id):'');
  const r=await fetch(url,{method:exists?'PATCH':'POST',
    headers:{apikey:ctx.settings.key,authorization:'Bearer '+ctx.token,
      accept:'application/json','content-type':'application/json',prefer:'return=representation'},
    body:JSON.stringify(exists?{...data,updated_at:new Date().toISOString()}:{...data,distributor_id:id}),
    signal:AbortSignal.timeout(7500)});
  if(!r.ok)throw Error('Shop write failed');
  const rows=await r.json();
  if(!Array.isArray(rows)||rows.length!==1||rows[0].distributor_id!==id)throw Error('Shop write unconfirmed');
  return rows[0];
}
export const validText=(x,max)=>typeof x==='string'&&x.length<=max;
export const cleanText=(x,max)=>typeof x==='string'?x.trim().slice(0,max):'';
export const editingRoles=editRoles;
export function allowUrl(value,type){
  if(value==='')return null;
  if(typeof value!=='string'||value.length>400)return undefined;
  try{
    const u=new URL(value);
    if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)return undefined;
    if(type==='facebook'&&!['facebook.com','www.facebook.com'].includes(u.hostname))return undefined;
    if(!/^[a-z0-9.-]+$/i.test(u.hostname)||!u.hostname.includes('.'))return undefined;
    return u.href;
  }catch{return undefined}
}
