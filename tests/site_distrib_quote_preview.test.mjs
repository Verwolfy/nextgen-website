import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestPost as preview} from '../functions/api/site-distrib/quote-preview.js';

const HOST='https://nextgen-buildingsolutions.com';
const OFFER='00000000-0000-4000-8000-000000000011';
const OFFER2='00000000-0000-4000-8000-000000000012';
const SELLER='00000000-0000-4000-8000-000000000021';
const env={
 NEXTGEN_DISTRIB_ENABLED:'true',
 NEXTGEN_DISTRIB_PUBLIC_CATALOGUE_ENABLED:'true',
 NEXTGEN_DISTRIB_QUOTE_PREVIEW_ENABLED:'true',
 NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
 NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',
 NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+'p'.repeat(42),
 NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:'sb_secret_'+'s'.repeat(45),
};
const payload={items:[{offerId:OFFER,quantity:3}],wilaya:'Alger',deliveryMethod:'delivery'};
const req=(data=payload,origin=HOST)=>new Request(HOST+'/api/site-distrib/quote-preview',{
 method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(data),
});
const json=x=>new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}});
const offer=(id,slug='seller-one',price='1234.50')=>({
 id,distributor_id:SELLER,fenek_sku_id:'SKU-1',custom_product_id:null,
 unit_price_dzd:price,price_on_request:false,stock_status:'in_stock',
 minimum_quantity:2,publication_status:'published',sellerSlug:slug,
});
const product={pf_id:'PF-1',slug:'fenek-bond',gamme:'BOND',produit_reel_confirme:true,publie:true,
 statut_technique:'valide',statut_commercial:'valide',fiche_technique_validee:true,fds_validee:true};
function upstream({zones=[{wilaya:'Alger',commune:null,delivery_method:'both',visible:true}],
 sellers=[{id:SELLER,slug:'seller-one',business_name:'Seller One',status:'approved',visible:true}],
 extraOffer=null,price='1234.50'}={}){
 const calls=[];
 const data={
  site_distrib_distributeurs:sellers,
  site_distrib_eligible_public_sellers_v1:sellers,
  site_distrib_offres:[offer(OFFER,'seller-one',price),...(extraOffer?[extraOffer]:[])],
  site_produits:[product],
  site_distrib_autorisations_fenek:[{source_pf_id:'PF-1',sale_authorized:true}],
  site_distrib_autorisations_sku:[{source_sku_id:'SKU-1',source_pf_id:'PF-1',sale_authorized:true}],
  sku_conditionnement:[{sku_id:'SKU-1',pf_id:'PF-1',actif:'OUI'}],
  site_distrib_produits_tiers:[],
  site_distrib_zones_livraison:zones,
 };
 return {calls,fetch:async (url,options={})=>{
  const u=new URL(url),table=u.pathname.split('/').pop();
  calls.push({method:options.method||'GET',table,headers:options.headers});
  assert.equal(options.headers.apikey,env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY);
  if(!Object.hasOwn(data,table))throw Error('Unexpected table '+table);
  if(table==='site_distrib_offres'){
   if(u.searchParams.has('id'))return json(data[table].filter(o=>o.distributor_id===SELLER).map(o=>({
     id:o.id,distributor_id:o.distributor_id,stock_quantity:o.stock_quantity??null,
     stock_status:o.stock_status,publication_status:o.publication_status,
   })));
   return json(data[table]);
  }
  if(table==='site_distrib_distributeurs'){
   const slug=u.searchParams.get('slug');
   return json(slug?data[table].filter(s=>s.slug==='seller-one'):data[table]);
  }
  return json(data[table]);
 }};
}
async function mock(fetch,fn){const old=globalThis.fetch;globalThis.fetch=fetch;
 try{await fn();}finally{globalThis.fetch=old;}
}
test('preview stays closed unless both feature flags and server secret exist',async()=>{
 await mock(async()=>{throw Error('No network allowed');},async()=>{
  for(const v of [
   {...env,NEXTGEN_DISTRIB_QUOTE_PREVIEW_ENABLED:undefined},
   {...env,NEXTGEN_DISTRIB_PUBLIC_CATALOGUE_ENABLED:undefined},
   {...env,NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:undefined},
  ])assert.equal((await preview({request:req(),env:v})).status,503);
 });
});
test('invalid origin, duplicated offers and client-controlled totals are rejected',async()=>{
 await mock(async()=>{throw Error('No network allowed');},async()=>{
  assert.equal((await preview({request:req(payload,'https://attacker.invalid'),env})).status,403);
  assert.equal((await preview({request:req({...payload,total:1}),env})).status,400);
  assert.equal((await preview({request:req({...payload,items:[payload.items[0],payload.items[0]]}),env})).status,400);
 });
});
test('calculates DZD totals on server and never writes a real order',async()=>{
 const s=upstream();
 await mock(s.fetch,async()=>{
  const response=await preview({request:req(),env});
  assert.equal(response.status,200);
  const result=await response.json();
  assert.equal(result.previewOnly,true);
  assert.equal(result.orderCreated,false);
  assert.equal(result.totalKnownDzd,'3703.50');
  assert.equal(result.lines[0].unitPriceDzd,'1234.50');
  assert.equal(result.lines[0].quantity,3);
  assert.equal(result.seller.slug,'seller-one');
  assert.ok(s.calls.every(x=>x.method==='GET'));
  assert.equal(JSON.stringify(result).includes('tracking_token_hash'),false);
 });
});
test('rejects unavailable delivery area and below-minimum quantity',async()=>{
 const s=upstream({zones:[]});
 await mock(s.fetch,async()=>{
  const r=await preview({request:req(),env});
  assert.equal(r.status,409);
  assert.equal((await r.json()).code,'DELIVERY_AREA_NOT_AVAILABLE');
 });
 const good=upstream();
 await mock(good.fetch,async()=>{
  const r=await preview({request:req({...payload,items:[{offerId:OFFER,quantity:1}]}),env});
  assert.equal(r.status,409);
  assert.equal((await r.json()).code,'QUANTITY_BELOW_MINIMUM');
 });
});
test('rejects seller mixing and invalid catalog price',async()=>{
 const s=upstream({extraOffer:{...offer(OFFER2,'another'),distributor_id:'00000000-0000-4000-8000-000000000022'}});
 await mock(s.fetch,async()=>{
  const r=await preview({request:req({...payload,items:[...payload.items,{offerId:OFFER2,quantity:2}]}),env});
  assert.equal(r.status,409);
  assert.equal((await r.json()).code,'OFFER_UNAVAILABLE');
 });
 const invalid=upstream({price:'12.345'});
 await mock(invalid.fetch,async()=>{
  const r=await preview({request:req(),env});
  assert.equal(r.status,503);
  assert.equal((await r.json()).code,'INVALID_CATALOGUE_PRICE');
 });
});

test('rejects seller-scoped insufficient stock without writing orders',async()=>{
 const s=upstream({extraOffer:null});
 const original=s.fetch;
 s.fetch=async(url,options)=>{
   const u=new URL(url);
   if(u.pathname.endsWith('/site_distrib_offres')&&u.searchParams.has('id'))
     return json([{id:OFFER,distributor_id:SELLER,stock_quantity:2,
       stock_status:'in_stock',publication_status:'published'}]);
   return original(url,options);
 };
 await mock(s.fetch,async()=>{
   const r=await preview({request:req(),env});
   assert.equal(r.status,409);
   assert.equal((await r.json()).code,'INSUFFICIENT_STOCK');
 });
 assert.ok(s.calls.every(x=>x.method==='GET'));
});
