import {shopMember,reply,readJsonLimited,sameOriginPost,uuid,validText,cleanText} from '../../../src/server/site-distrib-shop.js';
import {requestSupabase} from '../../../src/server/site-distrib-shared.js';
import {validMediaPath,canAttachMedia} from '../../../src/server/site-distrib-media-paths.js';
import {validProductTranslations} from '../../../src/server/site-distrib-translations.js';
const editors=['owner','manager','catalog_editor'];
const fields='id,distributor_id,name,brand_name,description,packaging_label,content_i18n,image_path,price_on_request,unit_price_dzd,stock_status,stock_quantity,minimum_quantity,moderation_status,updated_at';
const statuses=['in_stock','on_request','out_of_stock'];
const imagePath=v=>v===null||validMediaPath(v,'products');
const url=id=>'/rest/v1/site_distrib_produits_tiers?select='+fields+'&distributor_id=eq.'+encodeURIComponent(id)+'&order=created_at.desc&limit=101';
export async function onRequestGet({request,env}){
  const id=new URL(request.url).searchParams.get('distributor_id');
  const ctx=await shopMember(request,env,id);
  if(ctx.response)return ctx.response;
  try{
    const rows=await requestSupabase(url(id),ctx.settings,ctx.token);
    if(!Array.isArray(rows)||rows.length>100)throw Error('Incomplete custom products');
    return reply(200,{ok:true,canEdit:editors.includes(ctx.membership.role),products:rows});
  }catch{return reply(503,{ok:false,code:'CUSTOM_PRODUCTS_UNAVAILABLE'})}
}
export async function onRequestPost({request,env}){
  if(!sameOriginPost(request))return reply(403,{ok:false,code:'ORIGIN_REJECTED'});
  const body=await readJsonLimited(request,11000);
  if(!body||typeof body!=='object'||Array.isArray(body)
     ||Object.keys(body).some(k=>!['distributorId','productId','name','brand','description','packaging','imagePath','priceOnRequest','unitPriceDzd','stockStatus','stockQuantity','minimumQuantity','sourceLang','translations'].includes(k)))
    return reply(400,{ok:false,code:'INVALID_PRODUCT'});
  const id=body.distributorId;
  const ctx=await shopMember(request,env,id,editors);
  if(ctx.response)return ctx.response;
  if(body.productId!==null&&!uuid(body.productId))return reply(400,{ok:false,code:'INVALID_PRODUCT_ID'});
  if(!validText(body.name,140)||body.name.trim().length<3
    ||!validText(body.brand,100)||!validText(body.description,1200)
    ||!validText(body.packaging,100)||!imagePath(body.imagePath)
    ||!statuses.includes(body.stockStatus)||typeof body.priceOnRequest!=='boolean'
    ||!Number.isFinite(body.minimumQuantity)||body.minimumQuantity<=0||body.minimumQuantity>1000000
    ||(!body.priceOnRequest&&(!Number.isFinite(body.unitPriceDzd)||body.unitPriceDzd<=0||body.unitPriceDzd>1000000000))
    ||(body.priceOnRequest&&body.unitPriceDzd!==null)
    ||(body.stockQuantity!==null&&(!Number.isFinite(body.stockQuantity)||body.stockQuantity<0||body.stockQuantity>1000000000))
    ||(body.stockStatus==='in_stock'&&!(body.stockQuantity>0))
    ||(body.stockStatus==='out_of_stock'&&body.stockQuantity!==0))
    return reply(400,{ok:false,code:'INVALID_PRODUCT_FIELDS'});
  const sourceLang=body.sourceLang;
  const content=body.translations===undefined&&sourceLang===undefined?{}:
    validProductTranslations(body.translations,sourceLang,{
      name:body.name,description:body.description,packaging:body.packaging,
    });
  if(content===null)return reply(400,{ok:false,code:'INVALID_PRODUCT_TRANSLATIONS'});
  try{
    let previousImage=null;
    if(body.productId){
      const existing=await requestSupabase('/rest/v1/site_distrib_produits_tiers?select=id,moderation_status,image_path'
        +'&id=eq.'+body.productId+'&distributor_id=eq.'+id+'&limit=1',ctx.settings,ctx.token);
      if(!Array.isArray(existing)||existing.length!==1)return reply(404,{ok:false,code:'PRODUCT_NOT_FOUND'});
      if(!['draft','rejected'].includes(existing[0].moderation_status))
        return reply(409,{ok:false,code:'PRODUCT_LOCKED_FOR_REVIEW'});
      previousImage=existing[0].image_path;
    }
    // A legacy flat path cannot be attached to a different product; newly
    // uploaded media must carry this distributor's UUID in the object path.
    if(!canAttachMedia(body.imagePath,'products',id,previousImage))
      return reply(403,{ok:false,code:'MEDIA_NOT_OWNED_BY_DISTRIBUTOR'});
    const product={
      name:cleanText(body.name,140),brand_name:cleanText(body.brand,100)||null,
      description:cleanText(body.description,1200),
      packaging_label:cleanText(body.packaging,100)||null,
      content_i18n:content,
      image_path:body.imagePath,
      price_on_request:body.priceOnRequest,
      unit_price_dzd:body.priceOnRequest?null:Math.round(body.unitPriceDzd*100)/100,
      stock_status:body.stockStatus,stock_quantity:body.stockQuantity,
      minimum_quantity:body.minimumQuantity,
    };
    const existing=!!body.productId;
    const path='/rest/v1/site_distrib_produits_tiers'+(existing?
      '?id=eq.'+body.productId+'&distributor_id=eq.'+id:'');
    const response=await fetch(ctx.settings.dbUrl+path,{
      method:existing?'PATCH':'POST',
      headers:{apikey:ctx.settings.key,authorization:'Bearer '+ctx.token,
        accept:'application/json','content-type':'application/json',prefer:'return=representation'},
      body:JSON.stringify(existing?{...product,updated_at:new Date().toISOString()}:
        {...product,distributor_id:id}),
      signal:AbortSignal.timeout(7500),
    });
    if(!response.ok)return reply(response.status===409?409:503,{ok:false,code:'PRODUCT_SAVE_FAILED'});
    const rows=await response.json();
    if(!Array.isArray(rows)||rows.length!==1||rows[0].distributor_id!==id)
      return reply(503,{ok:false,code:'PRODUCT_SAVE_UNCONFIRMED'});
    return reply(200,{ok:true,product:rows[0],publication:'private_draft'});
  }catch{return reply(503,{ok:false,code:'PRODUCT_SAVE_UNAVAILABLE'})}
}
