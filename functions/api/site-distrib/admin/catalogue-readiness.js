import { adminContext, adminFetch, reply } from '../../../../src/server/site-distrib-admin.js';

// Administrative readiness only: never authorizes a sale, updates a product,
// copies ERP data to the browser, or exposes privileged keys.
// The source catalogue is the single source of truth for FENEK product status.
export async function onRequestGet({request, env}) {
  const ctx=await adminContext(request,env);
  if(ctx.response)return ctx.response;
  try {
    // 50 FENEK products currently, allow headroom; never claim complete if capped.
    const [products,productAuth,skuAuth]=await Promise.all([
      adminFetch(ctx,'site_produits?select=pf_id,produit_reel_confirme,publie,statut_technique,statut_commercial,fiche_technique_validee,fds_validee&limit=501'),
      adminFetch(ctx,'site_distrib_autorisations_fenek?select=source_pf_id,sale_authorized&limit=501'),
      adminFetch(ctx,'site_distrib_autorisations_sku?select=source_sku_id,sale_authorized&limit=2001'),
    ]);
    if(!Array.isArray(products)||!Array.isArray(productAuth)||!Array.isArray(skuAuth)||
      products.length>500||productAuth.length>500||skuAuth.length>2000)
      return reply(503,{ok:false,code:'CATALOGUE_AUDIT_INCOMPLETE'});
    const counts={
      totalProducts:products.length,
      technicallyValidated:products.filter(p=>p.statut_technique==='valide').length,
      commerciallyValidated:products.filter(p=>p.statut_commercial==='valide').length,
      realConfirmed:products.filter(p=>p.produit_reel_confirme===true).length,
      publishedProducts:products.filter(p=>p.publie===true).length,
      validatedTechnicalSheets:products.filter(p=>p.fiche_technique_validee===true).length,
      validatedSafetySheets:products.filter(p=>p.fds_validee===true).length,
      eligibleProductRecords:products.filter(p=>p.produit_reel_confirme===true
        && p.publie===true && p.statut_technique==='valide'
        && p.statut_commercial==='valide'
        && p.fiche_technique_validee===true && p.fds_validee===true).length,
      authorizedProducts:productAuth.filter(p=>p.sale_authorized===true).length,
      authorizedSkus:skuAuth.filter(s=>s.sale_authorized===true).length,
    };
    return reply(200,{ok:true,readiness:counts});
  }catch{
    return reply(503,{ok:false,code:'CATALOGUE_AUDIT_UNAVAILABLE'});
  }
}
