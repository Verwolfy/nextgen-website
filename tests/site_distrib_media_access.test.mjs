import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {onRequestGet} from '../functions/api/site-distrib/media.js';

const host='https://nextgen-buildingsolutions.com';
const seller='8701a077-37c9-486a-8cd9-6026b7a75ce5';
const product='635b3ff5-0419-473f-9c67-08aa0a314dad';
const env={
  NEXTGEN_DISTRIB_ENABLED:'true',
  NEXTGEN_DISTRIB_ADMIN_ENABLED:'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_PUBLIC_DIRECTORY_ENABLED:'true',
  NEXTGEN_DISTRIB_PUBLIC_CATALOGUE_ENABLED:'true',
  NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+'p'.repeat(40),
  NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:'sb_secret_'+'s'.repeat(40),
};
const obj='products/8c9dcb70-fa3b-448a-af56-e473dbda8293.png';
const req=(kind,visibility='public',sellerId=seller,productId=product)=>
  new Request(host+'/api/site-distrib/media?visibility='+visibility
    +'&kind='+kind+'&seller='+sellerId+(kind==='product'?'&id='+productId:''));
const json=value=>new Response(JSON.stringify(value),{
  status:200,headers:{'content-type':'application/json'},
});
async function mockData({offer=false,productApproved=true,profileApproved=true}={},run){
  const original=globalThis.fetch;
  let storageReads=0;
  globalThis.fetch=async (input,options={})=>{
    const u=new URL(input),table=u.pathname.split('/').at(-1);
    assert.equal(options.headers?.apikey,env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY);
    if(u.pathname.includes('/storage/v1/object/')){
      storageReads+=1;
      assert.equal(u.pathname,'/storage/v1/object/site-distrib-media/'+obj);
      return new Response(new Uint8Array([137,80,78,71,13,10,26,10,1,2,3,4]),{
        status:200,headers:{'content-type':'image/png'},
      });
    }
    if(table==='site_distrib_distributeurs')
      return json([{id:seller,status:'approved',visible:true}]);
    if(table==='site_distrib_profils_boutique')
      return json([{logo_path:'logos/1e479279-f99b-40b8-aa09-48741ac262d9.jpg',
        cover_path:'covers/d91e131b-3c32-400b-bd97-c833f8dc4266.jpg',
        review_status:profileApproved?'approved':'draft',publication_requested:true}]);
    if(table==='site_distrib_produits_tiers')
      return json([{id:product,distributor_id:seller,image_path:obj,
        moderation_status:productApproved?'approved':'draft'}]);
    if(table==='site_distrib_offres')return json(offer?[{id:'an-offer'}]:[]);
    throw Error('unexpected media lookup '+u.pathname);
  };
  try{await run(()=>storageReads)}
  finally{globalThis.fetch=original}
}
test('media URL rejects invalid UUIDs or types before upstream access',async()=>{
  const original=globalThis.fetch;
  globalThis.fetch=async()=>{throw Error('unexpected network')};
  try{
    const r=await onRequestGet({request:req('product','public','not-a-uuid'),env});
    assert.equal(r.status,400);
    const missing=await onRequestGet({request:req('unknown'),env});
    assert.equal(missing.status,400);
  }finally{globalThis.fetch=original}
});
test('approved third-party product photo remains inaccessible until offer is published',async()=>{
  await mockData({},async storage=>{
    const r=await onRequestGet({request:req('product'),env});
    assert.equal(r.status,404);
    assert.equal(storage(),0);
  });
});
test('unapproved product photo remains inaccessible even with a published offer',async()=>{
  await mockData({offer:true,productApproved:false},async storage=>{
    const r=await onRequestGet({request:req('product'),env});
    assert.equal(r.status,404);
    assert.equal(storage(),0);
  });
});
test('approved and explicitly published external product photo can be served',async()=>{
  await mockData({offer:true},async storage=>{
    const r=await onRequestGet({request:req('product'),env});
    assert.equal(r.status,200);
    assert.equal(r.headers.get('content-type'),'image/png');
    assert.match(r.headers.get('cache-control'),/no-store/);
    assert.equal(storage(),1);
    assert.equal((await r.arrayBuffer()).byteLength,12);
  });
});
test('public storefront media requires approved profile',async()=>{
  await mockData({profileApproved:false},async storage=>{
    const r=await onRequestGet({request:req('logo'),env});
    assert.equal(r.status,404);
    assert.equal(storage(),0);
  });
});
test('member and admin media requests require authentication, not a public image URL',async()=>{
  for(const role of ['member','admin']){
    const r=await onRequestGet({request:req('product',role),env});
    assert.equal(r.status,401);
  }
});
test('media proxy eliminates direct Storage URLs from UI read surfaces',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  for(const path of ['functions/api/site-distrib/directory.js',
    'functions/api/site-distrib/public-catalogue.js',
    'functions/api/site-distrib/admin/shop-review.js']){
    const source=read(path);
    assert.match(source,/\/api\/site-distrib\/media\?visibility=/);
    assert.doesNotMatch(source,/\/storage\/v1\/object\/public\/site-distrib-media\//);
  }
  const frontend=read('public/scripts/site-distrib-portal.js');
  assert.match(frontend,/function displayPrivateMedia\(/);
  assert.match(frontend,/headers:\{authorization:'Bearer '\+session\}/);
  assert.match(frontend,/URL\.revokeObjectURL/);
  assert.doesNotMatch(frontend,/\/storage\/v1\/object\/public\/site-distrib-media\//);
});
