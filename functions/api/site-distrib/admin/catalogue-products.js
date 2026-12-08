import {adminContext, adminFetch, reply} from '../../../../src/server/site-distrib-admin.js';

// Read-only audit of the master FENEK catalogue.
// Neither this endpoint nor the dashboard can approve or publish a product.
const verified = p => p.produit_reel_confirme === true &&
  p.publie === true &&
  p.statut_technique === 'valide' &&
  p.statut_commercial === 'valide' &&
  p.fiche_technique_validee === true &&
  p.fds_validee === true;
const short = (value,max=120) => typeof value === 'string' ? value.slice(0,max) : '';

export async function onRequestGet({request,env}) {
  const ctx=await adminContext(request,env);
  if(ctx.response)return ctx.response;
  try{
    const [products,productPermissions,skus,skuPermissions] = await Promise.all([
      adminFetch(ctx,'site_produits?select=pf_id,slug,gamme,produit_reel_confirme,publie,statut_technique,statut_commercial,fiche_technique_validee,fds_validee&limit=501'),
      adminFetch(ctx,'site_distrib_autorisations_fenek?select=source_pf_id,sale_authorized&limit=501'),
      adminFetch(ctx,'sku_conditionnement?select=sku_id,pf_id,actif&limit=2001'),
      adminFetch(ctx,'site_distrib_autorisations_sku?select=source_sku_id,source_pf_id,sale_authorized&limit=2001'),
    ]);
    if(!Array.isArray(products)||!Array.isArray(productPermissions)||
       !Array.isArray(skus)||!Array.isArray(skuPermissions)||
       products.length>500||productPermissions.length>500||
       skus.length>2000||skuPermissions.length>2000){
      return reply(503,{ok:false,code:'CATALOGUE_AUDIT_INCOMPLETE'});
    }
    const productAllowed=new Set(productPermissions.filter(x=>x.sale_authorized===true).map(x=>x.source_pf_id));
    const skuAllowed=new Set(skuPermissions.filter(x=>x.sale_authorized===true).map(x=>x.source_sku_id));
    const skuByProduct=new Map();
    for(const sku of skus){
      if(typeof sku.pf_id!=='string')continue;
      const count=skuByProduct.get(sku.pf_id)||{total:0,active:0,authorized:0};
      count.total++;
      if(typeof sku.actif==='string'&&sku.actif.toUpperCase()==='OUI'){
        count.active++;
        if(skuAllowed.has(sku.sku_id))count.authorized++;
      }
      skuByProduct.set(sku.pf_id,count);
    }
    const rows=products.map(p=>{
      const flags={
        real:p.produit_reel_confirme===true,
        published:p.publie===true,
        technical:p.statut_technique==='valide',
        commercial:p.statut_commercial==='valide',
        technicalSheet:p.fiche_technique_validee===true,
        safetySheet:p.fds_validee===true,
      };
      const sku=skuByProduct.get(p.pf_id)||{total:0,active:0,authorized:0};
      return{
        id:short(p.pf_id,100),
        slug:short(p.slug,160),
        range:short(p.gamme,50),
        checks:flags,
        eligible:verified(p),
        productAuthorized:productAllowed.has(p.pf_id),
        sku,
        sellable:verified(p)&&productAllowed.has(p.pf_id)&&sku.authorized>0,
      };
    }).sort((a,b)=>a.range.localeCompare(b.range)||a.id.localeCompare(b.id));
    const totalSkus=skus.length;
    return reply(200,{ok:true,summary:{
      totalProducts:rows.length,eligible:rows.filter(x=>x.eligible).length,
      productsAuthorized:rows.filter(x=>x.productAuthorized).length,
      sellable:rows.filter(x=>x.sellable).length,
      totalSkus,activeSkus:rows.reduce((n,x)=>n+x.sku.active,0),
    },products:rows});
  }catch{
    return reply(503,{ok:false,code:'CATALOGUE_AUDIT_UNAVAILABLE'});
  }
}
