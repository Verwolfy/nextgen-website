import {
  reply,requireConfig,memberContext,approvedDistributor,requestSupabase,
  sameOriginPost,readJsonLimited,uuid,
} from '../../../src/server/site-distrib-shared.js';

// Prepared offers are PRIVATE and have no publication_status or buyer endpoint.
// Saving a draft does not authorize, publish, or create a sale.
const editorRoles=new Set(['owner','manager','catalog_editor']);
const stockValues=new Set(['in_stock','on_request','out_of_stock']);
const skuIdFormat=/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,129}$/;

async function sellerContext(request,env,distributorId) {
  const {settings,response}=requireConfig(request,env);
  if(response)return {response};
  const ctx=await memberContext(request,settings);
  if(ctx.response)return ctx;
  if(!uuid(distributorId))return {response:reply(400,{ok:false,code:'INVALID_DISTRIBUTOR'})};
  const member=ctx.memberships.find(row=>row.distributor_id===distributorId);
  if(!member)return {response:reply(404,{ok:false,code:'DISTRIBUTOR_NOT_FOUND'})};
  try {
    const distributor=await approvedDistributor(settings,ctx.token,ctx.memberships,distributorId);
    if(!distributor)return {response:reply(404,{ok:false,code:'DISTRIBUTOR_NOT_FOUND'})};
    return {settings,token:ctx.token,member,user:ctx.user,distributor};
  }catch {
    return {response:reply(503,{ok:false,code:'DISTRIBUTOR_LOOKUP_UNAVAILABLE'})};
  }
}

const pathFor=id=>'/rest/v1/site_distrib_brouillons_offres?select=id,distributor_id,fenek_sku_id,'
  +'unit_price_dzd,price_on_request,stock_quantity,stock_status,minimum_quantity,updated_at'
  +'&distributor_id=eq.'+encodeURIComponent(id)+'&order=updated_at.desc&limit=201';

export async function onRequestGet({request,env}) {
  const distributorId=new URL(request.url).searchParams.get('distributor_id');
  const ctx=await sellerContext(request,env,distributorId);
  if(ctx.response)return ctx.response;
  try{
    const rows=await requestSupabase(pathFor(distributorId),ctx.settings,ctx.token);
    if(!Array.isArray(rows)||rows.length>200)throw Error('Draft list incomplete');
    return reply(200,{ok:true,canEdit:editorRoles.has(ctx.member.role),drafts:rows});
  }catch{
    return reply(503,{ok:false,code:'DRAFTS_UNAVAILABLE'});
  }
}

function validPayload(body) {
  if(!body||typeof body!=='object'||Array.isArray(body))return false;
  if(Object.keys(body).some(k=>![
    'distributorId','skuId','priceOnRequest','unitPriceDzd',
    'stockQuantity','stockStatus','minimumQuantity',
  ].includes(k)))return false;
  if(!uuid(body.distributorId)||typeof body.skuId!=='string'||!skuIdFormat.test(body.skuId))return false;
  if(typeof body.priceOnRequest!=='boolean'||!stockValues.has(body.stockStatus))return false;
  if(!Number.isFinite(body.minimumQuantity)||body.minimumQuantity<=0
      ||body.minimumQuantity>1000000)return false;
  if(!body.priceOnRequest&&(!Number.isFinite(body.unitPriceDzd)
      ||body.unitPriceDzd<=0||body.unitPriceDzd>1000000000))return false;
  if(body.priceOnRequest&&body.unitPriceDzd!==null)return false;
  if(body.stockQuantity!==null&&(!Number.isFinite(body.stockQuantity)
      ||body.stockQuantity<0||body.stockQuantity>1000000000))return false;
  if(body.stockStatus==='in_stock'&&!(body.stockQuantity>0))return false;
  if(body.stockStatus==='out_of_stock'&&body.stockQuantity!==0)return false;
  return true;
}

export async function onRequestPost({request,env}) {
  if(!sameOriginPost(request))return reply(403,{ok:false,code:'ORIGIN_REJECTED'});
  const {response,settings}=requireConfig(request,env);
  if(response)return response;
  if(env.NEXTGEN_DISTRIB_DRAFTS_ENABLED!=='true')
    return reply(503,{ok:false,code:'DRAFTS_NOT_ENABLED'});
  const body=await readJsonLimited(request,2048);
  if(!validPayload(body))return reply(400,{ok:false,code:'INVALID_DRAFT'});
  const ctx=await sellerContext(request,env,body.distributorId);
  if(ctx.response)return ctx.response;
  if(!editorRoles.has(ctx.member.role))
    return reply(403,{ok:false,code:'DRAFT_EDITOR_REQUIRED'});
  if(!ctx.user?.email_confirmed_at)
    return reply(403,{ok:false,code:'PARTNER_IDENTITY_UNVERIFIED'});
  const secret=env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY;
  if(typeof secret!=='string'||secret.length<40||secret===settings.key)
    return reply(503,{ok:false,code:'DRAFT_MASTER_NOT_CONFIGURED'});
  try{
    // Double-check the exact SKU and product in the current ERP master.
    // No browser-provided product name, product price or publication flag is used.
    const skuResponse=await fetch(settings.dbUrl+'/rest/v1/sku_conditionnement?select=sku_id,pf_id,actif'
      +'&sku_id=eq.'+encodeURIComponent(body.skuId)+'&limit=1',{
      headers:{apikey:secret,accept:'application/json'},
      signal:AbortSignal.timeout(7500),
    });
    if(!skuResponse.ok)throw Error('SKU upstream unavailable');
    const sku=await skuResponse.json();
    if(!Array.isArray(sku)||sku.length!==1||sku[0].sku_id!==body.skuId
      ||String(sku[0].actif).toUpperCase()!=='OUI'
      ||typeof sku[0].pf_id!=='string')
      return reply(422,{ok:false,code:'SKU_NOT_ACTIVE'});
    const productResponse=await fetch(settings.dbUrl+'/rest/v1/site_produits?select=pf_id'
      +'&pf_id=eq.'+encodeURIComponent(sku[0].pf_id)+'&limit=1',{
      headers:{apikey:secret,accept:'application/json'},
      signal:AbortSignal.timeout(7500),
    });
    if(!productResponse.ok)throw Error('Product upstream unavailable');
    const products=await productResponse.json();
    if(!Array.isArray(products)||products.length!==1)
      return reply(422,{ok:false,code:'SKU_NOT_FENEK'});

    const existing=await requestSupabase(
      '/rest/v1/site_distrib_brouillons_offres?select=id'
      +'&distributor_id=eq.'+encodeURIComponent(body.distributorId)
      +'&fenek_sku_id=eq.'+encodeURIComponent(body.skuId)+'&limit=1',
      settings,ctx.token,
    );
    if(!Array.isArray(existing)||existing.length>1)throw Error('Duplicate drafts');
    const fields={
      unit_price_dzd:body.priceOnRequest?null:Math.round(body.unitPriceDzd*100)/100,
      price_on_request:body.priceOnRequest,
      stock_quantity:body.stockQuantity,
      stock_status:body.stockStatus,
      minimum_quantity:body.minimumQuantity,
    };
    const isUpdate=existing.length===1;
    const path=isUpdate?
      '/rest/v1/site_distrib_brouillons_offres?id=eq.'+encodeURIComponent(existing[0].id)
        +'&distributor_id=eq.'+encodeURIComponent(body.distributorId):
      '/rest/v1/site_distrib_brouillons_offres';
    const writeBody=isUpdate?{...fields,updated_at:new Date().toISOString()}:
      {...fields,distributor_id:body.distributorId,fenek_sku_id:body.skuId};
    const write=await fetch(settings.dbUrl+path,{
      method:isUpdate?'PATCH':'POST',
      headers:{apikey:settings.key,authorization:'Bearer '+ctx.token,
        accept:'application/json','content-type':'application/json',
        prefer:'return=representation'},
      body:JSON.stringify(writeBody),
      signal:AbortSignal.timeout(7500),
    });
    if(!write.ok)
      return reply(write.status===409?409:503,
        {ok:false,code:write.status===409?'DRAFT_ALREADY_EXISTS':'DRAFT_SAVE_FAILED'});
    const rows=await write.json();
    if(!Array.isArray(rows)||rows.length!==1||rows[0].distributor_id!==body.distributorId
      ||rows[0].fenek_sku_id!==body.skuId)
      return reply(503,{ok:false,code:'DRAFT_SAVE_UNCONFIRMED'});
    return reply(200,{ok:true,draft:rows[0],publication:'private_draft'});
  }catch {
    return reply(503,{ok:false,code:'DRAFT_SAVE_UNAVAILABLE'});
  }
}
