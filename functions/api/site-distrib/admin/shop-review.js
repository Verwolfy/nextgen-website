import {
  adminContext,adminFetch,adminWriteGate,adminRpc,reply,readJsonLimited,uuid,objectKeysOnly
} from '../../../../src/server/site-distrib-admin.js';

const statusText=x=>typeof x==='string'?x.trim().slice(0,200):'';
export async function onRequestGet({request,env}){
  const ctx=await adminContext(request,env);
  if(ctx.response)return ctx.response;
  try{
    const [sellers,profiles,products]=await Promise.all([
      adminFetch(ctx,'site_distrib_distributeurs?select=id,business_name,status,visible&limit=501'),
      adminFetch(ctx,'site_distrib_profils_boutique?select=distributor_id,logo_path,cover_path,description_fr,facebook_url,website_url,contact_phone,publication_requested,review_status,updated_at&limit=501'),
      adminFetch(ctx,'site_distrib_produits_tiers?select=id,distributor_id,name,brand_name,description,packaging_label,image_path,moderation_status,updated_at&limit=501'),
    ]);
    if(![sellers,profiles,products].every(Array.isArray)
       ||sellers.length>500||profiles.length>500||products.length>500)
      return reply(503,{ok:false,code:'SHOP_REVIEW_INCOMPLETE'});
    const companyMap=new Map(sellers.filter(s=>s.status==='approved'&&s.visible===true)
      .map(s=>[s.id,s.business_name]));
    const media=(path,kind,seller,id)=>typeof path==='string'
      &&/^(logos|covers|products)\/[0-9a-f-]{36}[.](png|jpg|webp)$/.test(path)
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
        reviewStatus:statusText(p.review_status),
        updatedAt:statusText(p.updated_at),
      }));
    const productItems=products.filter(p=>companyMap.has(p.distributor_id)
        &&p.moderation_status!=='approved')
      .map(p=>({
        distributorId:p.distributor_id,id:p.id,type:'third_party_product',
        company:statusText(companyMap.get(p.distributor_id)),
        name:statusText(p.name),brand:statusText(p.brand_name),
        description:statusText(p.description),packaging:statusText(p.packaging_label),
        imageUrl:media(p.image_path,'product',p.distributor_id,p.id),
        reviewStatus:statusText(p.moderation_status),
        updatedAt:statusText(p.updated_at),
      }));
    return reply(200,{ok:true,canDecide:ctx.role==='network_admin',
      reviews:[...profileItems,...productItems]});
  }catch{return reply(503,{ok:false,code:'SHOP_REVIEW_UNAVAILABLE'})}
}
export async function onRequestPost({request,env}){
  const ctx=await adminContext(request,env,true);
  if(ctx.response)return ctx.response;
  const body=await readJsonLimited(request,1200);
  if(!objectKeysOnly(body,['distributorId','id','type','decision'])||
    !uuid(body?.distributorId)||!uuid(body?.id)||
    !['shop_profile','third_party_product'].includes(body?.type)||
    !['approved','rejected'].includes(body?.decision))
    return reply(400,{ok:false,code:'INVALID_SHOP_REVIEW'});
  const limit=await adminWriteGate(ctx,env);
  if(limit)return limit;
  try{
    const result=await adminRpc(ctx,'site_distrib_admin_review_asset',{
      p_distributor:body.distributorId,p_kind:body.type,
      p_object:body.id,p_decision:body.decision,
    });
    if(result!==true)throw Error('Review not applied');
    return reply(200,{ok:true,decision:body.decision,publication:'no_offer_created'});
  }catch{return reply(409,{ok:false,code:'SHOP_REVIEW_REJECTED'})}
}
