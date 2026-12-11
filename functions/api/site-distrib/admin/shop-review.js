import {validMediaPath} from '../../../../src/server/site-distrib-media-paths.js';
import {translationsReady} from '../../../../src/server/site-distrib-translations.js';
import {
  adminContext,adminFetch,adminWriteGate,adminRpc,reply,readJsonLimited,uuid,objectKeysOnly
} from '../../../../src/server/site-distrib-admin.js';

const statusText=x=>typeof x==='string'?x.trim().slice(0,200):'';
export async function onRequestGet({request,env}){
  const ctx=await adminContext(request,env);
  if(ctx.response)return ctx.response;
  try{
    const [sellers,profiles,products,locations]=await Promise.all([
      adminFetch(ctx,'site_distrib_distributeurs?select=id,business_name,status,visible&limit=501'),
      adminFetch(ctx,'site_distrib_profils_boutique?select=distributor_id,logo_path,cover_path,description_fr,facebook_url,website_url,contact_phone,publication_requested,review_status,updated_at&limit=501'),
      adminFetch(ctx,'site_distrib_produits_tiers?select=id,distributor_id,name,brand_name,description,packaging_label,content_i18n,image_path,price_on_request,unit_price_dzd,stock_status,stock_quantity,minimum_quantity,moderation_status,updated_at&limit=501'),
      adminFetch(ctx,'site_distrib_points_vente?select=distributor_id,address,commune,wilaya,latitude,longitude,opening_hours,updated_at&limit=501'),
    ]);
    if(![sellers,profiles,products,locations].every(Array.isArray)
       ||sellers.length>500||profiles.length>500||products.length>500||locations.length>500)
      return reply(503,{ok:false,code:'SHOP_REVIEW_INCOMPLETE'});
    const companyMap=new Map(sellers.filter(s=>s.status==='approved'&&s.visible===true)
      .map(s=>[s.id,s.business_name]));
    const locationsBySeller=new Map(locations.map(l=>[l.distributor_id,l]));
    const safeLatitude=n=>n!==null&&n!==undefined&&Number.isFinite(Number(n))
      &&Number(n)>=-90&&Number(n)<=90?Number(n):null;
    const safeLongitude=n=>n!==null&&n!==undefined&&Number.isFinite(Number(n))
      &&Number(n)>=-180&&Number(n)<=180?Number(n):null;
    const media=(path,kind,seller,id)=>validMediaPath(path,kind==='logo'?'logos':kind==='cover'?'covers':'products')
      ?'/api/site-distrib/media?visibility=admin&kind='+kind+'&seller='+encodeURIComponent(seller)
        +(kind==='product'?'&id='+encodeURIComponent(id):''):null;
    const profileItems=profiles.filter(p=>companyMap.has(p.distributor_id)
        &&p.review_status!=='approved'&&p.publication_requested===true)
      .map(p=>({
        distributorId:p.distributor_id,id:p.distributor_id,type:'shop_profile',
        company:statusText(companyMap.get(p.distributor_id)),
        name:statusText(p.description_fr)||'Profil de boutique',
        description:statusText(p.description_fr),
        imageUrl:media(p.logo_path,'logo',p.distributor_id),coverUrl:media(p.cover_path,'cover',p.distributor_id),
        contact:statusText(p.contact_phone),facebook:statusText(p.facebook_url),
        website:statusText(p.website_url),
        shop:(()=>{
          const location=locationsBySeller.get(p.distributor_id);
          return location?{
            address:statusText(location.address),commune:statusText(location.commune),
            wilaya:statusText(location.wilaya),hours:statusText(location.opening_hours),
            latitude:safeLatitude(location.latitude),longitude:safeLongitude(location.longitude),
          }:null;
        })(),
        locationUpdatedAt:locationsBySeller.get(p.distributor_id)?.updated_at||null,
        reviewStatus:statusText(p.review_status),
        updatedAt:p.updated_at,
      }));
    const productItems=products.filter(p=>companyMap.has(p.distributor_id)
        &&p.moderation_status!=='approved')
      .map(p=>({
        distributorId:p.distributor_id,id:p.id,type:'third_party_product',
        company:statusText(companyMap.get(p.distributor_id)),
        name:statusText(p.name),brand:statusText(p.brand_name),
        description:statusText(p.description),packaging:statusText(p.packaging_label),
        translations:p.content_i18n||{},
        translationsReady:translationsReady(p.content_i18n)
          &&p.content_i18n?.[p.content_i18n.source_lang]?.name===p.name
          &&p.content_i18n?.[p.content_i18n.source_lang]?.description===(p.description||'')
          &&p.content_i18n?.[p.content_i18n.source_lang]?.packaging===(p.packaging_label||''),
        imageUrl:media(p.image_path,'product',p.distributor_id,p.id),
        priceOnRequest:p.price_on_request===true,
        priceDzd:p.unit_price_dzd,
        stockStatus:statusText(p.stock_status),
        stockQuantity:p.stock_quantity,
        minimumQuantity:p.minimum_quantity,
        reviewStatus:statusText(p.moderation_status),
        updatedAt:p.updated_at,
        locationUpdatedAt:null,
      }));
    return reply(200,{ok:true,canDecide:ctx.role==='network_admin',
      reviews:[...profileItems,...productItems]});
  }catch{return reply(503,{ok:false,code:'SHOP_REVIEW_UNAVAILABLE'})}
}
export async function onRequestPost({request,env}){
  const ctx=await adminContext(request,env,true);
  if(ctx.response)return ctx.response;
  const body=await readJsonLimited(request,1200);
  const validVersion=v=>typeof v==='string'&&v.length>=20&&v.length<=50
    &&Number.isFinite(Date.parse(v));
  if(!objectKeysOnly(body,['distributorId','id','type','decision','updatedAt','locationUpdatedAt'])||
    !uuid(body?.distributorId)||!uuid(body?.id)||
    !['shop_profile','third_party_product'].includes(body?.type)||
    !['approved','rejected'].includes(body?.decision)||
    !validVersion(body?.updatedAt)||
    !(body?.locationUpdatedAt===null||validVersion(body?.locationUpdatedAt))||
    (body.type==='third_party_product'&&body.locationUpdatedAt!==null)||
    (body.type==='shop_profile'&&body.id!==body.distributorId))
    return reply(400,{ok:false,code:'INVALID_SHOP_REVIEW'});
  const limit=await adminWriteGate(ctx,env);
  if(limit)return limit;
  try{
    const result=await adminRpc(ctx,'site_distrib_admin_review_asset_revision',{
      p_distributor:body.distributorId,p_kind:body.type,
      p_object:body.id,p_decision:body.decision,
      p_expected_updated_at:body.updatedAt,
      p_expected_location_updated_at:body.locationUpdatedAt,
    });
    if(result!==true)throw Error('Review not applied');
    return reply(200,{ok:true,decision:body.decision,publication:'no_offer_created'});
  }catch{return reply(409,{ok:false,code:'SHOP_REVIEW_REJECTED'})}
}
