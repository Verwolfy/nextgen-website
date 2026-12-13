import {adminContext,adminFetch,reply,uuid} from '../../../../src/server/site-distrib-admin.js';
import {validMediaPath} from '../../../../src/server/site-distrib-media-paths.js';

// Read-only, admin-authenticated preview of ONE distributor's private work.
// No publication, purchase, state change, or seller impersonation is possible.
export async function onRequestGet({request,env}){
  const ctx=await adminContext(request,env);
  if(ctx.response)return ctx.response;
  const id=new URL(request.url).searchParams.get('distributor_id');
  if(!uuid(id))return reply(400,{ok:false,code:'INVALID_DISTRIBUTOR'});
  try{
    const filter='&distributor_id=eq.'+encodeURIComponent(id);
    const [companies,profiles,points,drafts,thirdParty]=await Promise.all([
      adminFetch(ctx,'site_distrib_distributeurs?select=id,slug,business_name,status,visible&id=eq.'+encodeURIComponent(id)+'&limit=1'),
      adminFetch(ctx,'site_distrib_profils_boutique?select=distributor_id,logo_path,cover_path,description_fr,description_ar,description_en,contact_phone,whatsapp_number,facebook_url,website_url,review_status,publication_requested'+filter+'&limit=1'),
      adminFetch(ctx,'site_distrib_points_vente?select=distributor_id,address,commune,wilaya,opening_hours'+filter+'&limit=1'),
      adminFetch(ctx,'site_distrib_brouillons_offres?select=fenek_sku_id,unit_price_dzd,price_on_request,stock_status,minimum_quantity'+filter+'&limit=201'),
      adminFetch(ctx,'site_distrib_produits_tiers?select=id,name,brand_name,description,packaging_label,content_i18n,image_path,price_on_request,unit_price_dzd,stock_status,minimum_quantity,moderation_status'+filter+'&limit=101')
    ]);
    if(!Array.isArray(companies)||companies.length!==1||!Array.isArray(profiles)||profiles.length>1
      ||!Array.isArray(points)||points.length>1||!Array.isArray(drafts)||drafts.length>200
      ||!Array.isArray(thirdParty)||thirdParty.length>100)
      return reply(503,{ok:false,code:'PREVIEW_INCOMPLETE'});
    const profile=profiles[0]||null;
    const media=(path,kind,productId)=>validMediaPath(path,kind==='product'?'products':kind==='cover'?'covers':'logos')
      ?'/api/site-distrib/media?visibility=admin&kind='+kind+'&seller='+encodeURIComponent(id)
        +(productId?'&id='+encodeURIComponent(productId):''):null;
    return reply(200,{ok:true,readOnly:true,distributor:companies[0],
      profile:profile?{
        description_fr:profile.description_fr,description_ar:profile.description_ar,
        description_en:profile.description_en,contact_phone:profile.contact_phone,
        whatsapp_number:profile.whatsapp_number,facebook_url:profile.facebook_url,
        website_url:profile.website_url,review_status:profile.review_status,
        publication_requested:profile.publication_requested,
        logoUrl:media(profile.logo_path,'logo'),coverUrl:media(profile.cover_path,'cover')
      }:null,point:points[0]||null,drafts: drafts.map(x=>({
        sku:x.fenek_sku_id,price:x.unit_price_dzd,onRequest:x.price_on_request,
        stock:x.stock_status,minimum:x.minimum_quantity
      })),products:thirdParty.map(x=>({
        id:x.id,name:x.name,brand:x.brand_name,description:x.description,
        packaging:x.packaging_label,translations:x.content_i18n,
        imageUrl:media(x.image_path,'product',x.id),price:x.unit_price_dzd,
        onRequest:x.price_on_request,stock:x.stock_status,minimum:x.minimum_quantity,
        moderation:x.moderation_status
      }))
    });
  }catch{return reply(503,{ok:false,code:'PREVIEW_UNAVAILABLE'});}
}
