import {adminContext,adminFetch,reply} from '../../../../src/server/site-distrib-admin.js';

// Internal, read-only preparation queue. Its status is advisory; it never
// creates an offer, updates ERP data, or grants any sale authorization.
const tidy=(value,max=160)=>typeof value==='string'?value.trim().slice(0,max):'';
const verified=p=>p?.produit_reel_confirme===true&&p?.publie===true
  &&p?.statut_technique==='valide'&&p?.statut_commercial==='valide'
  &&p?.fiche_technique_validee===true&&p?.fds_validee===true;

export async function onRequestGet({request,env}){
  const ctx=await adminContext(request,env);
  if(ctx.response)return ctx.response;
  try{
    const [drafts,distributors,skus,products,productPermissions,skuPermissions]=await Promise.all([
      adminFetch(ctx,'site_distrib_brouillons_offres?select=distributor_id,fenek_sku_id,price_on_request,stock_status,updated_at&order=updated_at.desc&limit=201'),
      adminFetch(ctx,'site_distrib_distributeurs?select=id,business_name,status,visible&limit=501'),
      adminFetch(ctx,'sku_conditionnement?select=sku_id,pf_id,actif&limit=2001'),
      adminFetch(ctx,'site_produits?select=pf_id,gamme,produit_reel_confirme,publie,statut_technique,statut_commercial,fiche_technique_validee,fds_validee&limit=501'),
      adminFetch(ctx,'site_distrib_autorisations_fenek?select=source_pf_id,sale_authorized&limit=501'),
      adminFetch(ctx,'site_distrib_autorisations_sku?select=source_sku_id,source_pf_id,sale_authorized&limit=2001'),
    ]);
    if(!Array.isArray(drafts)||!Array.isArray(distributors)||!Array.isArray(skus)
       ||!Array.isArray(products)||!Array.isArray(productPermissions)||!Array.isArray(skuPermissions)
       ||drafts.length>200||distributors.length>500||skus.length>2000
       ||products.length>500||productPermissions.length>500||skuPermissions.length>2000)
      return reply(503,{ok:false,code:'DRAFT_REVIEW_INCOMPLETE'});
    const sellers=new Map(distributors.map(x=>[x.id,x]));
    const packages=new Map(skus.map(x=>[x.sku_id,x]));
    const catalogue=new Map(products.map(x=>[x.pf_id,x]));
    const allowedProducts=new Set(productPermissions.filter(x=>x.sale_authorized===true).map(x=>x.source_pf_id));
    const allowedSkus=new Set(skuPermissions.filter(x=>x.sale_authorized===true)
      .map(x=>x.source_sku_id+'|'+x.source_pf_id));
    const rows=drafts.map(draft=>{
      const company=sellers.get(draft.distributor_id);
      const sku=packages.get(draft.fenek_sku_id);
      const product=sku&&catalogue.get(sku.pf_id);
      const companyApproved=company?.status==='approved'&&company?.visible===true;
      const skuActive=sku&&String(sku.actif||'').toUpperCase()==='OUI';
      const productVerified=verified(product);
      const productAuthorized=!!product&&allowedProducts.has(product.pf_id);
      const skuAuthorized=!!sku&&allowedSkus.has(sku.sku_id+'|'+sku.pf_id);
      const checks={
        companyApproved:!!companyApproved,skuActive:!!skuActive,
        productVerified:!!productVerified,productAuthorized,skuAuthorized,
      };
      return {
        distributorId:tidy(draft.distributor_id,36),
        distributor:tidy(company?.business_name,160),
        skuId:tidy(draft.fenek_sku_id,130),
        reference:tidy(product?.pf_id,120),
        range:tidy(product?.gamme,40),
        updatedAt:tidy(draft.updated_at,40),
        priceOnRequest:draft.price_on_request===true,
        stockStatus:['in_stock','out_of_stock','on_request'].includes(draft.stock_status)
          ?draft.stock_status:'on_request',
        checks,
        reviewState:Object.values(checks).every(Boolean)?'checks_complete':'checks_required',
      };
    });
    return reply(200,{ok:true,summary:{
      total:rows.length,checksComplete:rows.filter(x=>x.reviewState==='checks_complete').length,
      checksRequired:rows.filter(x=>x.reviewState==='checks_required').length,
    },drafts:rows});
  }catch{
    return reply(503,{ok:false,code:'DRAFT_REVIEW_UNAVAILABLE'});
  }
}
