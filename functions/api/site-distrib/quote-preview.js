import {onRequestGet as readCatalogue} from './public-catalogue.js';
import {reply,requireConfig,sameOriginPost,readJsonLimited} from '../../../src/server/site-distrib-shared.js';

// Pure quote preview: no payment, reservation, order creation or personal data.
// Caller-supplied prices, product metadata, seller details and totals are ignored.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function normalized(value){return String(value||'').trim().toLocaleLowerCase('fr');}
function moneyInCents(value){
  const s=String(value??'');
  if(!/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(s))return null;
  const [major,minor='']=s.split('.');
  return BigInt(major)*100n+BigInt(minor.padEnd(2,'0'));
}
function displayCents(amount){return (amount/100n).toString()+'.'+(amount%100n).toString().padStart(2,'0');}
async function readPrivate(settings,secret,path){
  const res=await fetch(settings.dbUrl+'/rest/v1/'+path,{
    headers:{apikey:secret,accept:'application/json'},signal:AbortSignal.timeout(7500),
  });
  if(!res.ok)throw Error('Upstream');
  const rows=await res.json();
  if(!Array.isArray(rows))throw Error('Upstream shape');
  return rows;
}
export async function onRequestPost({request,env}){
  const {settings,response}=requireConfig(request,env);
  if(response)return response;
  if(env?.NEXTGEN_DISTRIB_QUOTE_PREVIEW_ENABLED!=='true')
    return reply(503,{ok:false,code:'QUOTE_PREVIEW_NOT_ENABLED'});
  if(env?.NEXTGEN_DISTRIB_PUBLIC_CATALOGUE_ENABLED!=='true')
    return reply(503,{ok:false,code:'PUBLIC_CATALOGUE_NOT_ENABLED'});
  if(!sameOriginPost(request))return reply(403,{ok:false,code:'ORIGIN_REJECTED'});
  const body=await readJsonLimited(request,3072);
  if(!body||typeof body!=='object'||Array.isArray(body)||
     Object.keys(body).some(k=>!['items','wilaya','commune','deliveryMethod'].includes(k))||
     !Array.isArray(body.items)||body.items.length<1||body.items.length>12||
     typeof body.wilaya!=='string'||body.wilaya.trim().length<2||body.wilaya.length>120||
     (body.commune!==undefined&&(typeof body.commune!=='string'||body.commune.length>120))||
     !['delivery','pickup'].includes(body.deliveryMethod))
    return reply(400,{ok:false,code:'INVALID_QUOTE'});
  const seen=new Set();
  for(const item of body.items){
    if(!item||typeof item!=='object'||Array.isArray(item)||
       Object.keys(item).some(k=>!['offerId','quantity'].includes(k))||
       !UUID.test(item.offerId)||!Number.isSafeInteger(item.quantity)||
       item.quantity<1||item.quantity>10000||seen.has(item.offerId))
      return reply(400,{ok:false,code:'INVALID_QUOTE_ITEMS'});
    seen.add(item.offerId);
  }
  const secret=env?.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY;
  if(typeof secret!=='string'||secret.length<40||secret===settings.key)
    return reply(503,{ok:false,code:'QUOTE_PREVIEW_SECRET_MISSING'});
  try{
    const catalogueResponse=await readCatalogue({request,env});
    if(!catalogueResponse.ok)return reply(503,{ok:false,code:'QUOTE_CATALOGUE_UNAVAILABLE'});
    const catalogue=await catalogueResponse.json();
    if(!Array.isArray(catalogue.offers))throw Error('Catalogue shape');
    const offers=new Map(catalogue.offers.map(o=>[o.offerId,o]));
    let sellerSlug=null,total=0n,hasRequestPrice=false;
    const lines=[];
    for(const item of body.items){
      const offer=offers.get(item.offerId);
      if(!offer||offer.stockStatus==='out_of_stock')
        return reply(409,{ok:false,code:'OFFER_UNAVAILABLE'});
      const minimum=Number(offer.minimumQuantity);
      if(!Number.isFinite(minimum)||item.quantity<minimum)
        return reply(409,{ok:false,code:'QUANTITY_BELOW_MINIMUM'});
      if(sellerSlug!==null&&sellerSlug!==offer.seller.slug)
        return reply(409,{ok:false,code:'MULTIPLE_SELLERS_NOT_ALLOWED'});
      sellerSlug=offer.seller.slug;
      const cents=offer.priceOnRequest?null:moneyInCents(offer.unitPriceDzd);
      if(cents===null&&!offer.priceOnRequest)
        return reply(503,{ok:false,code:'INVALID_CATALOGUE_PRICE'});
      if(cents===null)hasRequestPrice=true;
      else total+=cents*BigInt(item.quantity);
      lines.push({offerId:item.offerId,quantity:item.quantity,
        unitPriceDzd:cents===null?null:displayCents(cents),
        lineTotalDzd:cents===null?null:displayCents(cents*BigInt(item.quantity)),
        priceOnRequest:offer.priceOnRequest===true});
    }
    if(total>10000000000000n)return reply(409,{ok:false,code:'QUOTE_AMOUNT_TOO_LARGE'});
    // Resolve current approved seller and service area from the server only.
    const sellers=await readPrivate(settings,secret,
      'site_distrib_distributeurs?select=id,slug,business_name,status,visible&slug=eq.'+
      encodeURIComponent(sellerSlug)+'&limit=2');
    if(sellers.length!==1||sellers[0].status!=='approved'||sellers[0].visible!==true)
      return reply(409,{ok:false,code:'SELLER_UNAVAILABLE'});
    const currentOffers=await readPrivate(settings,secret,
      'site_distrib_offres?select=id,distributor_id,stock_quantity,stock_status,publication_status'
      +'&id='+encodeURIComponent('in.('+body.items.map(x=>x.offerId).join(',')+')')
      +'&distributor_id=eq.'+encodeURIComponent(sellers[0].id)+'&limit=13');
    if(currentOffers.length!==body.items.length)
      return reply(409,{ok:false,code:'OFFER_UNAVAILABLE'});
    const stocks=new Map(currentOffers.map(x=>[x.id,x]));
    for(const item of body.items){
      const row=stocks.get(item.offerId);
      if(!row||row.publication_status!=='published'||row.stock_status==='out_of_stock')
        return reply(409,{ok:false,code:'OFFER_UNAVAILABLE'});
      if(row.stock_quantity!==null&&row.stock_quantity!==undefined
         &&(Number(row.stock_quantity)<item.quantity||!Number.isFinite(Number(row.stock_quantity))))
        return reply(409,{ok:false,code:'INSUFFICIENT_STOCK'});
    }
    const zones=await readPrivate(settings,secret,
      'site_distrib_zones_livraison?select=wilaya,commune,delivery_method,visible'+
      '&distributor_id=eq.'+encodeURIComponent(sellers[0].id)+'&visible=eq.true&limit=501');
    if(zones.length>500)return reply(503,{ok:false,code:'DELIVERY_ZONES_INCOMPLETE'});
    const requestedWilaya=normalized(body.wilaya),requestedCommune=normalized(body.commune);
    const serviceable=zones.some(z=>
      z.visible===true&&normalized(z.wilaya)===requestedWilaya&&
      (!z.commune||normalized(z.commune)===requestedCommune)&&
      (z.delivery_method==='both'||z.delivery_method===body.deliveryMethod));
    if(!serviceable)return reply(409,{ok:false,code:'DELIVERY_AREA_NOT_AVAILABLE'});
    return reply(200,{ok:true,previewOnly:true,seller:{
      slug:sellers[0].slug,name:sellers[0].business_name},
      currency:'DZD',deliveryMethod:body.deliveryMethod,wilaya:body.wilaya.trim(),
      lines,totalKnownDzd:displayCents(total),hasRequestPrice,
      orderCreated:false,priceConfirmationRequired:true});
  }catch{
    return reply(503,{ok:false,code:'QUOTE_PREVIEW_UNAVAILABLE'});
  }
}
