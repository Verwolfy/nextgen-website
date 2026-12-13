import {adminContext,adminWriteGate,adminFetch,adminRpc,reply,readJsonLimited,objectKeysOnly} from '../../../../src/server/site-distrib-admin.js';

export async function onRequestGet({request,env}){
  const ctx=await adminContext(request,env);
  if(ctx.response)return ctx.response;
  try{
    const raw=new URL(request.url).searchParams.get('product');
    if(!raw||raw.length>120||!/^[a-zA-Z0-9_.-]+$/.test(raw))
      return reply(400,{ok:false,code:'INVALID_PRODUCT'});
    const ref=encodeURIComponent(raw);
    const [products,skus,permissions,log]=await Promise.all([
      adminFetch(ctx,'site_produits?select=pf_id,slug,gamme,produit_reel_confirme,publie,statut_technique,statut_commercial,fiche_technique_validee,fds_validee,fiche_technique_url,fds_url,valide_technique_le,valide_commercial_le&pf_id=eq.'+ref+'&limit=1'),
      adminFetch(ctx,'sku_conditionnement?select=sku_id,pf_id,actif,format,poids_net,unite_vente&pf_id=eq.'+ref+'&limit=101'),
      adminFetch(ctx,'site_distrib_autorisations_sku?select=source_sku_id,sale_authorized&source_pf_id=eq.'+ref+'&limit=101'),
      adminFetch(ctx,'site_distrib_fenek_validation_journal?select=action,created_at,sku_ids&source_pf_id=eq.'+ref+'&order=created_at.desc&limit=10')
    ]);
    if(!Array.isArray(products)||products.length!==1||!Array.isArray(skus)||skus.length>100
       ||!Array.isArray(permissions)||!Array.isArray(log))
      return reply(404,{ok:false,code:'PRODUCT_NOT_FOUND'});
    return reply(200,{ok:true,canDecide:ctx.role==='network_admin',
      product:products[0],skus,authorizedSkuIds:permissions.filter(x=>x.sale_authorized===true).map(x=>x.source_sku_id),history:log});
  }catch{return reply(503,{ok:false,code:'FENEK_DETAILS_UNAVAILABLE'});}
}
export async function onRequestPost({request,env}){
  const ctx=await adminContext(request,env,true);
  if(ctx.response)return ctx.response;
  const body=await readJsonLimited(request,2400);
  if(!objectKeysOnly(body,['product','action','skuIds'])||
    typeof body.product!=='string'||!/^[a-zA-Z0-9_.-]{1,120}$/.test(body.product)||
    !['authorize','suspend'].includes(body.action)||
    !Array.isArray(body.skuIds)||body.skuIds.length>100||
    !body.skuIds.every(x=>typeof x==='string'&&/^[a-zA-Z0-9_.-]{1,130}$/.test(x)))
    return reply(400,{ok:false,code:'INVALID_FENEK_AUTHORIZATION'});
  const rate=await adminWriteGate(ctx,env);
  if(rate)return rate;
  try{
    const result=await adminRpc(ctx,'site_distrib_admin_fenek_authorization',{
      p_product:body.product,p_action:body.action,p_skus:body.skuIds
    });
    if(result!==true)throw Error('NOT_CONFIRMED');
    return reply(200,{ok:true,action:body.action,publication:'no_offer_created'});
  }catch{return reply(409,{ok:false,code:'FENEK_CHECKS_OR_AUTHORIZATION_REJECTED'});}
}
