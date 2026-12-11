import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {onRequestGet,onRequestPost} from '../functions/api/site-distrib/admin/shop-review.js';

const host='https://nextgen-buildingsolutions.com';
const actor='00000000-0000-4000-8000-000000000088';
const seller='00000000-0000-4000-8000-000000000077';
const product='00000000-0000-4000-8000-000000000055';
const reviewedAt='2026-12-11T09:00:00.123456+00:00';
const locationAt='2026-12-11T09:01:00.123456+00:00';
const token='t'.repeat(100);
const env={
  NEXTGEN_DISTRIB_ENABLED:'true',NEXTGEN_DISTRIB_ADMIN_ENABLED:'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+'p'.repeat(40),
  NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:'sb_secret_'+'s'.repeat(40),
  NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET:'secret'.repeat(9),
  NEXTGEN_DISTRIB_LIMIT_SERVICE:{
    fetch:async()=>new Response(JSON.stringify({allow:true}),{
      headers:{'content-type':'application/json'}}),
  },
};
const data={
  site_distrib_distributeurs:[{id:seller,business_name:'Pilot Seller',status:'approved',visible:true}],
  site_distrib_profils_boutique:[{
    distributor_id:seller,logo_path:null,cover_path:null,
    description_fr:'Materials shop',contact_phone:'012345678',
    facebook_url:'https://www.facebook.com/shop',website_url:'https://shop.example',
    review_status:'draft',publication_requested:true,updated_at:reviewedAt,
  }],
  site_distrib_points_vente:[{
    distributor_id:seller,address:'Zone industrielle',commune:'Town',
    wilaya:'Region',latitude:36.123,longitude:5.234,
    opening_hours:'08:00–17:00',updated_at:locationAt,
  }],
  site_distrib_produits_tiers:[{
    id:product,distributor_id:seller,name:'External paint',
    brand_name:'External brand',description:'Supplier product',
    packaging_label:'20 kg',image_path:null,price_on_request:false,
    unit_price_dzd:1575,stock_status:'in_stock',
    stock_quantity:14,minimum_quantity:2,moderation_status:'draft',
    updated_at:reviewedAt,
  }],
};
const request=(method='GET',body=null,origin=host)=>new Request(
  host+'/api/site-distrib/admin/shop-review',{
    method,
    headers:{authorization:'Bearer '+token,...(method==='POST'?{
      origin,'content-type':'application/json'}:{})},
    body:body===null?undefined:JSON.stringify(body),
  });
const reply=(body,status=200)=>new Response(JSON.stringify(body),{
  status,headers:{'content-type':'application/json'},
});
async function mock(role,handler){
  const old=globalThis.fetch,calls=[];
  globalThis.fetch=async(url,opts={})=>{
    const u=new URL(url),name=u.pathname.split('/').at(-1);
    calls.push({path:u.pathname,method:opts.method||'GET',body:opts.body||null});
    if(u.pathname==='/auth/v1/user')return reply({
      id:actor,email:'admin@example.invalid',email_confirmed_at:'2026-12-10T00:00:00Z'});
    if(name==='site_distrib_admins')return reply([{user_id:actor,role,active:true}]);
    if(name==='site_distrib_admin_review_asset_revision'){
      if(handler)return handler(JSON.parse(opts.body));
      return reply(true);
    }
    if(Object.hasOwn(data,name)){
      assert.equal(opts.method||'GET','GET');
      assert.equal(opts.headers.apikey,env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY);
      return reply(data[name]);
    }
    throw Error('Unexpected upstream '+u.pathname);
  };
  return {calls,stop:()=>{globalThis.fetch=old}};
}
test('admin reviewer sees GPS, cover fields, supplier commercial terms and precise revisions',async()=>{
  const mocked=await mock('network_viewer');
  try{
    const r=await onRequestGet({request:request(),env});
    assert.equal(r.status,200);
    const body=await r.json();
    assert.equal(body.canDecide,false);
    assert.equal(body.reviews.length,2);
    const shop=body.reviews.find(x=>x.type==='shop_profile');
    assert.equal(shop.shop.address,'Zone industrielle');
    assert.equal(shop.shop.latitude,36.123);
    assert.equal(shop.shop.hours,'08:00–17:00');
    assert.equal(shop.locationUpdatedAt,locationAt);
    assert.equal(shop.updatedAt,reviewedAt);
    const other=body.reviews.find(x=>x.type==='third_party_product');
    assert.equal(other.priceDzd,1575);
    assert.equal(other.stockQuantity,14);
    assert.equal(other.minimumQuantity,2);
    assert.equal(other.locationUpdatedAt,null);
    assert.equal(other.updatedAt,reviewedAt);
    assert.equal(mocked.calls.some(x=>x.method!=='GET'),false);
  }finally{mocked.stop()}
});
test('admin decision checks exact seller and shop revisions without publishing any offer',async()=>{
  let submitted=null;
  const mocked=await mock('network_admin',body=>{submitted=body;return reply(true)});
  try{
    const r=await onRequestPost({request:request('POST',{
      distributorId:seller,id:seller,type:'shop_profile',decision:'approved',
      updatedAt:reviewedAt,locationUpdatedAt:locationAt,
    }),env});
    assert.equal(r.status,200);
    assert.equal((await r.json()).publication,'no_offer_created');
    assert.equal(submitted.p_expected_updated_at,reviewedAt);
    assert.equal(submitted.p_expected_location_updated_at,locationAt);
    assert.equal(submitted.p_actor,actor);
    assert.equal(mocked.calls.some(x=>x.path.includes('site_distrib_offres')),false);
  }finally{mocked.stop()}
});
test('server refuses an approval request missing the revision snapshot',async()=>{
  const mocked=await mock('network_admin');
  try{
    const r=await onRequestPost({request:request('POST',{
      distributorId:seller,id:seller,type:'shop_profile',decision:'approved',
    }),env});
    assert.equal(r.status,400);
    assert.equal(mocked.calls.some(x=>x.path.includes('/rpc/')),false);
  }finally{mocked.stop()}
});
test('stale approval is not accepted if atomic RPC rejects the earlier snapshot',async()=>{
  const mocked=await mock('network_admin',()=>reply({message:'stale revision'},400));
  try{
    const r=await onRequestPost({request:request('POST',{
      distributorId:seller,id:product,type:'third_party_product',decision:'approved',
      updatedAt:reviewedAt,locationUpdatedAt:null,
    }),env});
    assert.equal(r.status,409);
  }finally{mocked.stop()}
});
test('cross-origin approval requests cannot reach the RPC',async()=>{
  const mocked=await mock('network_admin');
  try{
    const r=await onRequestPost({request:request('POST',{
      distributorId:seller,id:product,type:'third_party_product',decision:'approved',
      updatedAt:reviewedAt,locationUpdatedAt:null,
    },'https://example.invalid'),env});
    assert.equal(r.status,403);
    assert.equal(mocked.calls.some(x=>x.path.includes('/rpc/')),false);
  }finally{mocked.stop()}
});
test('review frontend displays photos, GPS and commercial terms and passes exact versions',()=>{
  const ui=readFileSync(new URL('../public/scripts/site-distrib-admin.js',import.meta.url),'utf8');
  const page=readFileSync(new URL('../src/pages/[lang]/admin/reseau/index.astro',import.meta.url),'utf8');
  const sql=readFileSync(new URL('../commerce/spec/site_distrib_v6_revision_review.sql',import.meta.url),'utf8');
  for(const expression of ['item.shop','shop.latitude','shop.longitude','item.stockQuantity',
    'item.priceDzd','item.coverUrl','locationUpdatedAt:item.locationUpdatedAt??null',
    'updatedAt:item.updatedAt'])
    assert.ok(ui.includes(expression),expression);
  for(const language of ['Adresse du magasin','عنوان المتجر','Shop address',
    'La fiche a changé','تم تغيير المعلومات','The record changed'])
    assert.ok(page.includes(language),language);
  assert.match(sql,/p.updated_at=p_expected_updated_at/);
  assert.match(sql,/v.updated_at=p_expected_location_updated_at/);
});
