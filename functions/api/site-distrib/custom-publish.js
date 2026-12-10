import {shopMember,reply,readJsonLimited,sameOriginPost,uuid} from '../../../src/server/site-distrib-shop.js';
import {limitDistributorAction} from '../../../src/server/site-distrib-shared.js';

// Explicit owner/manager action after independent NextGen moderation.
// No FENEK offer can be published through this endpoint.
async function adminRead(settings,key,path){
  const r=await fetch(settings.dbUrl+'/rest/v1/'+path,{
    headers:{apikey:key,accept:'application/json'},signal:AbortSignal.timeout(7500)});
  if(!r.ok)throw Error('Publication master unavailable');
  const rows=await r.json();if(!Array.isArray(rows))throw Error('Publication response invalid');
  return rows;
}
export async function onRequestPost({request,env}){
  if(!sameOriginPost(request))return reply(403,{ok:false,code:'ORIGIN_REJECTED'});
  const body=await readJsonLimited(request,1000);
  if(!body||Object.keys(body).sort().join(',')!=='action,distributorId,productId'
    ||!uuid(body.distributorId)||!uuid(body.productId)
    ||!['publish','pause'].includes(body.action))
    return reply(400,{ok:false,code:'INVALID_PUBLICATION_REQUEST'});
  const ctx=await shopMember(request,env,body.distributorId,['owner','manager']);
  if(ctx.response)return ctx.response;
  const limited=await limitDistributorAction(env,'custom_offer',ctx.user.id);
  if(!limited.ok)return reply(limited.code==='RATE_LIMIT_EXCEEDED'?429:503,{ok:false,code:limited.code});
  const key=env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY;
  if(typeof key!=='string'||key.length<40||key===ctx.settings.key)
    return reply(503,{ok:false,code:'PUBLICATION_SECRET_MISSING'});
  try{
    const products=await adminRead(ctx.settings,key,
      'site_distrib_produits_tiers?select=id,distributor_id,moderation_status,price_on_request,unit_price_dzd,stock_quantity,stock_status,minimum_quantity'
      +'&id=eq.'+body.productId+'&distributor_id=eq.'+body.distributorId+'&limit=1');
    if(products.length!==1)return reply(404,{ok:false,code:'PRODUCT_NOT_FOUND'});
    const product=products[0];
    const published=body.action==='publish';
    if(published&&product.moderation_status!=='approved')
      return reply(409,{ok:false,code:'NEXTGEN_APPROVAL_REQUIRED'});
    const offers=await adminRead(ctx.settings,key,
      'site_distrib_offres?select=id,distributor_id,custom_product_id,publication_status'
      +'&distributor_id=eq.'+body.distributorId+'&custom_product_id=eq.'+body.productId+'&limit=2');
    if(offers.length>1)throw Error('Duplicate offers');
    if(!published&&!offers.length)return reply(409,{ok:false,code:'OFFER_NOT_FOUND'});
    const fields=published?{
      publication_status:'published',price_on_request:product.price_on_request===true,
      unit_price_dzd:product.price_on_request===true?null:product.unit_price_dzd,
      stock_quantity:product.stock_quantity,stock_status:product.stock_status,
      minimum_quantity:product.minimum_quantity,
    }:{publication_status:'paused'};
    const existing=offers[0];
    const path=existing?'site_distrib_offres?id=eq.'+existing.id+'&distributor_id=eq.'+body.distributorId
      :'site_distrib_offres';
    const result=await fetch(ctx.settings.dbUrl+'/rest/v1/'+path,{
      method:existing?'PATCH':'POST',
      headers:{apikey:key,accept:'application/json','content-type':'application/json',
        prefer:'return=representation'},
      body:JSON.stringify(existing?{...fields,updated_at:new Date().toISOString()}:
        {...fields,distributor_id:body.distributorId,fenek_sku_id:null,
          custom_product_id:body.productId}),
      signal:AbortSignal.timeout(7500),
    });
    if(!result.ok)throw Error('Offer write rejected');
    const rows=await result.json();
    if(!Array.isArray(rows)||rows.length!==1||rows[0].distributor_id!==body.distributorId)
      throw Error('Offer write unconfirmed');
    return reply(200,{ok:true,publicationStatus:fields.publication_status});
  }catch{return reply(503,{ok:false,code:'OFFER_PUBLICATION_UNAVAILABLE'})}
}
