import {validMediaPath} from '../../../src/server/site-distrib-media-paths.js';
import {reply,requireConfig} from '../../../src/server/site-distrib-shared.js';

// Public *read-only* projection. Never grant anonymous SELECT on the underlying
// Supabase tables. The server applies current publication and seller checks
// again at read time, so revoking a product approval takes effect immediately.
// This endpoint cannot create orders and has a separate Cloudflare feature gate.
async function fetchRows(settings,secret,path) {
  const response=await fetch(settings.dbUrl+'/rest/v1/'+path,{
    headers:{apikey:secret,accept:'application/json'},
    signal:AbortSignal.timeout(7500),
  });
  if(!response.ok)throw Error('Catalogue upstream unavailable');
  const rows=await response.json();
  if(!Array.isArray(rows))throw Error('Invalid catalogue data');
  return rows;
}
const permittedFenek=p=>p && p.produit_reel_confirme===true
  && p.publie===true && p.statut_technique==='valide'
  && p.statut_commercial==='valide'
  && p.fiche_technique_validee===true && p.fds_validee===true;

export async function onRequestGet({request,env}) {
  const {settings,response}=requireConfig(request,env);
  if(response)return response;
  if(env?.NEXTGEN_DISTRIB_PUBLIC_CATALOGUE_ENABLED!=='true')
    return reply(503,{ok:false,code:'PUBLIC_CATALOGUE_NOT_ENABLED'});
  const secret=env?.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY;
  if(typeof secret!=='string'||secret.length<40||secret===settings.key)
    return reply(503,{ok:false,code:'PUBLIC_CATALOGUE_SECRET_MISSING'});
  // Optional public store scope reduces response size. The backend still
  // enforces seller, product and authorization checks independently.
  const sellerSlug=new URL(request.url).searchParams.get('seller');
  if(sellerSlug!==null&&(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(sellerSlug)||sellerSlug.length>90))
    return reply(400,{ok:false,code:'INVALID_SELLER'});
  try {
    // Read the public sale offers *first*: when nothing is published, do not
    // request seller identities, private vendor metadata, ERP products, SKU
    // authorizations, or third-party product records. This is the dominant
    // case before commerce is launched (1 Supabase request instead of 7).
    //
    // Do not cache results: withdrawing an offer, suspending a seller or
    // revoking an authorization must take effect on the next request.
    const offers=await fetchRows(settings,secret,
      'site_distrib_offres?select=id,distributor_id,fenek_sku_id,custom_product_id,unit_price_dzd,price_on_request,stock_status,minimum_quantity,publication_status&publication_status=eq.published&limit=501');
    if(offers.length>500)
      return reply(503,{ok:false,code:'PUBLIC_CATALOGUE_INCOMPLETE'});
    if(offers.length===0)
      return reply(200,{ok:true,offers:[]});

    // Request only the data families used by the current published offers.
    // Third-party-only catalogue: 3 reads. FENEK-only: 6 reads.
    // Mixed catalogue: 7 reads. Existing fail-closed checks remain intact.
    const needsFenek=offers.some(o=>typeof o.fenek_sku_id==='string'&&o.fenek_sku_id.length>0);
    const needsCustom=offers.some(o=>typeof o.custom_product_id==='string'&&o.custom_product_id.length>0);
    const readIf=(needed,path)=>needed?fetchRows(settings,secret,path):Promise.resolve([]);
    // One server-only STABLE SQL projection also requires that this seller's
    // current opt-in is true and a network-approved storefront snapshot exists.
    // This hides published offers on immediate storefront withdrawal without
    // adding more queries or exposing pending seller edits.
    const [sellers,products,productPermissions,skuPermissions,customProducts,skus]=await Promise.all([
      fetchRows(settings,secret,'rpc/site_distrib_eligible_public_sellers_v1?select=id,slug,business_name,wilaya,status,visible&limit=501'),
      readIf(needsFenek,'site_produits?select=pf_id,slug,gamme,produit_reel_confirme,publie,statut_technique,statut_commercial,fiche_technique_validee,fds_validee&limit=501'),
      readIf(needsFenek,'site_distrib_autorisations_fenek?select=source_pf_id,sale_authorized&limit=501'),
      readIf(needsFenek,'site_distrib_autorisations_sku?select=source_sku_id,source_pf_id,sale_authorized&limit=2001'),
      readIf(needsCustom,'site_distrib_produits_tiers?select=id,distributor_id,name,brand_name,description,packaging_label,content_i18n,image_path,moderation_status&limit=501'),
      readIf(needsFenek,'sku_conditionnement?select=sku_id,pf_id,actif&limit=2001'),
    ]);
    if(sellers.length>500||products.length>500
      ||productPermissions.length>500||skuPermissions.length>2000
      ||customProducts.length>500||skus.length>2000)
      return reply(503,{ok:false,code:'PUBLIC_CATALOGUE_INCOMPLETE'});
    const sellerMap=new Map(sellers.filter(s=>s.status==='approved'&&s.visible===true).map(s=>[s.id,s]));
    const fenekMap=new Map(products.filter(permittedFenek).map(p=>[p.pf_id,p]));
    const allowedProducts=new Set(productPermissions.filter(p=>p.sale_authorized===true).map(p=>p.source_pf_id));
    // One SKU lookup replaces repeated O(SKU_count * permissions_count)
    // scans, while still requiring an active SKU belonging to its parent PF.
    const activeSkus=new Map(skus.filter(s=>typeof s.actif==='string'&&s.actif.toUpperCase()==='OUI')
      .map(s=>[s.sku_id,s.pf_id]));
    const skuMap=new Map(skuPermissions.filter(s=>s.sale_authorized===true
      &&activeSkus.get(s.source_sku_id)===s.source_pf_id)
      .map(s=>[s.source_sku_id,s.source_pf_id]));
    const customMap=new Map(customProducts.filter(p=>p.moderation_status==='approved').map(p=>[p.id,p]));
    const visible=[];
    for(const offer of offers) {
      if(offer.publication_status!=='published')continue;
      const seller=sellerMap.get(offer.distributor_id);
      if(!seller)continue;
      const isFenek=typeof offer.fenek_sku_id==='string'&&offer.fenek_sku_id.length>0;
      const isCustom=typeof offer.custom_product_id==='string'&&offer.custom_product_id.length>0;
      if(isFenek===isCustom)continue;
      let product;
      if(isFenek) {
        const pfId=skuMap.get(offer.fenek_sku_id);
        if(!pfId||!allowedProducts.has(pfId))continue;
        const p=fenekMap.get(pfId);
        if(!p)continue;
        product={type:'fenek',reference:offer.fenek_sku_id,productSlug:p.slug,range:p.gamme};
      } else {
        const p=customMap.get(offer.custom_product_id);
        if(!p||p.distributor_id!==seller.id)continue;
        product={type:'third_party',reference:p.id,name:p.name,brand:p.brand_name,
          description:p.description,packaging:p.packaging_label,
          i18n:p.content_i18n&&typeof p.content_i18n==='object'&&!Array.isArray(p.content_i18n)
            ?p.content_i18n:{},
          imageUrl:validMediaPath(p.image_path,'products')
            ?'/api/site-distrib/media?visibility=public&kind=product&seller='
              +encodeURIComponent(seller.id)+'&id='+encodeURIComponent(p.id):null};
      }
      visible.push({
        offerId:offer.id,
        seller:{slug:seller.slug,name:seller.business_name,wilaya:seller.wilaya},
        product,
        priceOnRequest:offer.price_on_request===true,
        unitPriceDzd:offer.price_on_request===true?null:offer.unit_price_dzd,
        minimumQuantity:offer.minimum_quantity,
        stockStatus:offer.stock_status,
      });
    }
    return reply(200,{ok:true,offers:sellerSlug
      ?visible.filter(item=>item.seller.slug===sellerSlug):visible});
  } catch {
    return reply(503,{ok:false,code:'PUBLIC_CATALOGUE_UNAVAILABLE'});
  }
}
