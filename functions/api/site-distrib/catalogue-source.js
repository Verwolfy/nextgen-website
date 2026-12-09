import {
  reply,requireConfig,memberContext,approvedDistributor,uuid,
} from '../../../src/server/site-distrib-shared.js';

// A private, minimal, read-only projection of FENEK's master catalogue. ERP
// tables are queried with a server-side secret only AFTER membership checks.
const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
const eligible=p=>p?.produit_reel_confirme===true&&p?.publie===true
  &&p?.statut_technique==='valide'&&p?.statut_commercial==='valide'
  &&p?.fiche_technique_validee===true&&p?.fds_validee===true;

async function readMaster(settings,key,path) {
  const res=await fetch(settings.dbUrl+'/rest/v1/'+path,{
    headers:{apikey:key,accept:'application/json'},
    signal:AbortSignal.timeout(7500),
  });
  if(!res.ok)throw Error('MASTER_UNAVAILABLE');
  const rows=await res.json();
  if(!Array.isArray(rows))throw Error('MASTER_INVALID');
  return rows;
}

export async function onRequestGet({request,env}) {
  const {settings,response}=requireConfig(request,env);
  if(response)return response;
  const ctx=await memberContext(request,settings);
  if(ctx.response)return ctx.response;
  const companyId=new URL(request.url).searchParams.get('distributor_id');
  if(!uuid(companyId))return reply(400,{ok:false,code:'INVALID_DISTRIBUTOR'});
  try{
    const seller=await approvedDistributor(settings,ctx.token,ctx.memberships,companyId);
    if(!seller)return reply(404,{ok:false,code:'DISTRIBUTOR_NOT_FOUND'});
    const key=env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY;
    if(typeof key!=='string'||key.length<40||key===settings.key)
      return reply(503,{ok:false,code:'MASTER_NOT_CONFIGURED'});
    const [skus,products,productAuthorizations,skuAuthorizations]=await Promise.all([
      readMaster(settings,key,'sku_conditionnement?select=sku_id,pf_id,format,unite_vente,actif&limit=2001'),
      readMaster(settings,key,'site_produits?select=pf_id,slug,gamme,produit_reel_confirme,publie,statut_technique,statut_commercial,fiche_technique_validee,fds_validee&limit=501'),
      readMaster(settings,key,'site_distrib_autorisations_fenek?select=source_pf_id,sale_authorized&limit=501'),
      readMaster(settings,key,'site_distrib_autorisations_sku?select=source_sku_id,source_pf_id,sale_authorized&limit=2001'),
    ]);
    if(skus.length>2000||products.length>500||productAuthorizations.length>500
       ||skuAuthorizations.length>2000)
      return reply(503,{ok:false,code:'MASTER_INCOMPLETE'});
    const productMap=new Map(products.map(x=>[x.pf_id,x]));
    const productAllowed=new Set(productAuthorizations.filter(x=>x.sale_authorized===true)
      .map(x=>x.source_pf_id));
    const skuAllowed=new Set(skuAuthorizations.filter(x=>x.sale_authorized===true)
      .map(x=>x.source_sku_id+'|'+x.source_pf_id));
    const catalogue=[];
    for(const row of skus){
      if(typeof row.sku_id!=='string'||row.sku_id.length>130
        ||typeof row.pf_id!=='string'||!row.pf_id||!productMap.has(row.pf_id))
        continue;
      if(String(row.actif||'').toUpperCase()!=='OUI')continue;
      const product=productMap.get(row.pf_id);
      const ready=eligible(product)&&productAllowed.has(row.pf_id)
        &&skuAllowed.has(row.sku_id+'|'+row.pf_id);
      catalogue.push({
        skuId:clean(row.sku_id,130),
        productRef:clean(row.pf_id,120),
        productSlug:clean(product.slug,160),
        range:clean(product.gamme,40),
        packaging:clean(row.format,90),
        unit:clean(row.unite_vente,40),
        saleReady:ready,
      });
    }
    catalogue.sort((a,b)=>a.range.localeCompare(b.range)||a.productRef.localeCompare(b.productRef)
      ||a.skuId.localeCompare(b.skuId));
    return reply(200,{ok:true,distributor:{id:seller.id,name:seller.business_name},
      summary:{activeSkus:catalogue.length,saleReadySkus:catalogue.filter(x=>x.saleReady).length},
      items:catalogue});
  }catch{
    return reply(503,{ok:false,code:'MASTER_UNAVAILABLE'});
  }
}
