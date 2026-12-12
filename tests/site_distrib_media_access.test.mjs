import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {onRequestGet} from '../functions/api/site-distrib/media.js';
import {validMediaPath,canAttachMedia,newMediaPath} from '../src/server/site-distrib-media-paths.js';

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
async function mockData({offer=false,productApproved=true,hasPublicVersion=true,publicationRequested=true}={},run){
  const original=globalThis.fetch;
  let storageReads=0;
  globalThis.fetch=async (input,options={})=>{
    const u=new URL(input),table=u.pathname.split('/').at(-1);
    assert.equal(options.headers?.apikey,env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY);
    if(u.pathname.includes('/storage/v1/object/')){
      storageReads+=1;
      assert.ok([
        '/storage/v1/object/site-distrib-media/'+obj,
        '/storage/v1/object/site-distrib-media/logos/1e479279-f99b-40b8-aa09-48741ac262d9.jpg',
        '/storage/v1/object/site-distrib-media/covers/d91e131b-3c32-400b-bd97-c833f8dc4266.jpg',
      ].includes(u.pathname));
      return new Response(new Uint8Array([137,80,78,71,13,10,26,10,1,2,3,4]),{
        status:200,headers:{'content-type':'image/png'},
      });
    }
    if(table==='site_distrib_eligible_public_sellers_v1')
      return json(hasPublicVersion&&publicationRequested
        ?[{id:seller,status:'approved',visible:true}]:[]);
    if(table==='site_distrib_profils_boutique')
      return json([{publication_requested:publicationRequested}]);
    if(table==='site_distrib_boutiques_versions_publiques')
      return json(hasPublicVersion?[{profile:{
        logo_path:'logos/1e479279-f99b-40b8-aa09-48741ac262d9.jpg',
        cover_path:'covers/d91e131b-3c32-400b-bd97-c833f8dc4266.jpg',
      }}]:[]);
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
test('public storefront media requires an existing approved snapshot',async()=>{
  await mockData({hasPublicVersion:false},async storage=>{
    const r=await onRequestGet({request:req('logo'),env});
    assert.equal(r.status,404);
    assert.equal(storage(),0);
  });
});
test('a seller pending reapproval cannot change the public logo; opt-out removes it immediately',async()=>{
  await mockData({hasPublicVersion:true},async storage=>{
    const logo=await onRequestGet({request:req('logo'),env});
    assert.equal(logo.status,200);
    assert.equal(storage(),1);
  });
  await mockData({hasPublicVersion:true,publicationRequested:false},async storage=>{
    const logo=await onRequestGet({request:req('logo'),env});
    assert.equal(logo.status,404);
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

const authorizedToken='t'.repeat(90);
const anotherSeller='00000000-0000-4000-8000-000000000076';
const actor='00000000-0000-4000-8000-000000000099';
function signedMedia(kind,visibility='member',sellerId=seller,productId=product){
  return new Request(host+'/api/site-distrib/media?visibility='+visibility
    +'&kind='+kind+'&seller='+sellerId
    +(kind==='product'?'&id='+productId:''),{
      headers:{authorization:'Bearer '+authorizedToken},
    });
}
async function withSignedMediaMock({admin=false}={},work){
  const original=globalThis.fetch;
  const reads=[];
  globalThis.fetch=async (url,options={})=>{
    const u=new URL(url),path=u.pathname;
    reads.push(path);
    if(path==='/auth/v1/user')return json({id:actor,email:'merchant@example.invalid',
      email_confirmed_at:'2026-12-10T00:00:00Z'});
    if(path==='/rest/v1/site_distrib_membres')return json([
      {distributor_id:seller,role:'owner',active:true}]);
    if(path==='/rest/v1/site_distrib_admins')
      return json(admin?[{user_id:actor,role:'network_viewer',active:true}]:[]);
    if(path==='/rest/v1/site_distrib_distributeurs')
      return json([{id:seller,status:'approved',visible:true}]);
    if(path==='/rest/v1/site_distrib_profils_boutique'){
      if(admin)assert.equal(options.headers.apikey,env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY);
      else assert.equal(options.headers.authorization,'Bearer '+authorizedToken);
      return json([{logo_path:'logos/1e479279-f99b-40b8-aa09-48741ac262d9.jpg',
        cover_path:'covers/d91e131b-3c32-400b-bd97-c833f8dc4266.jpg'}]);
    }
    if(path==='/rest/v1/site_distrib_produits_tiers')
      return json([{image_path:obj}]);
    if(path.startsWith('/storage/v1/object/site-distrib-media/')){
      assert.equal(options.headers.apikey,env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY);
      return new Response(new Uint8Array([137,80,78,71,13,10,26,10,1,2,3,4]),{
        status:200,headers:{'content-type':'image/png'},
      });
    }
    throw Error('unexpected signed media request '+path);
  };
  try{await work(reads)}
  finally{globalThis.fetch=original}
}
test('member with valid active seller membership can fetch their own private product photo',async()=>{
  await withSignedMediaMock({},async reads=>{
    const r=await onRequestGet({request:signedMedia('product'),env});
    assert.equal(r.status,200);
    assert.equal(r.headers.get('cache-control'),'private, no-store');
    assert.ok(reads.some(x=>x.includes('/storage/v1/object/site-distrib-media/products/')));
  });
});
test('cross-seller private product request is rejected before Storage access',async()=>{
  await withSignedMediaMock({},async reads=>{
    const r=await onRequestGet({request:signedMedia('product','member',anotherSeller),env});
    assert.equal(r.status,404);
    assert.equal(reads.some(x=>x.includes('/storage/v1/object/')),false);
  });
});
test('authenticated network viewer can inspect a seller image without making it public',async()=>{
  await withSignedMediaMock({admin:true},async reads=>{
    const r=await onRequestGet({request:signedMedia('product','admin'),env});
    assert.equal(r.status,200);
    assert.ok(reads.some(x=>x.includes('/storage/v1/object/site-distrib-media/products/')));
  });
});
test('private image UI cancels old downloads and tracks current request identity',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  const portal=read('public/scripts/site-distrib-portal.js');
  const admin=read('public/scripts/site-distrib-admin.js');
  assert.match(portal,/const privateMediaControllers=new Set\(\)/);
  assert.match(portal,/const privateMediaRequests=new WeakMap\(\)/);
  assert.match(portal,/for\(const controller of privateMediaControllers\)controller.abort\(\)/);
  assert.match(portal,/privateMediaRequests.get\(img\)===requestId/);
  assert.match(portal,/signal:controller.signal/);
  assert.match(admin,/const adminReviewImageControllers=new Set\(\)/);
  assert.match(admin,/for\(const controller of adminReviewImageControllers\)controller.abort\(\)/);
  assert.match(admin,/\.finally\(\(\)=>adminReviewImageControllers.delete\(controller\)\)/);
});

test('media path contract enforces seller prefix and never permits legacy object reuse by another tenant',()=>{
  const mine='00000000-0000-4000-8000-000000000075';
  const other='00000000-0000-4000-8000-000000000076';
  const file='00000000-0000-4000-8000-000000000044';
  const minePath=newMediaPath('products',mine,file,'png');
  const foreignPath=newMediaPath('products',other,file,'png');
  const oldPath='products/'+file+'.png';
  assert.equal(minePath,'products/'+mine+'/'+file+'.png');
  assert.equal(validMediaPath(minePath,'products'),true);
  assert.equal(validMediaPath(oldPath,'products'),true);
  assert.equal(validMediaPath(minePath,'covers'),false);
  assert.equal(validMediaPath('products/../../logos/'+file+'.png','products'),false);
  assert.equal(canAttachMedia(minePath,'products',mine),true);
  assert.equal(canAttachMedia(foreignPath,'products',mine),false);
  assert.equal(canAttachMedia(oldPath,'products',mine),false);
  assert.equal(canAttachMedia(oldPath,'products',mine,oldPath),true);
  assert.equal(canAttachMedia(null,'products',mine),true);
});

test('database RLS tables enforce media ownership on direct writes and allow nested paths',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  const guard=read('commerce/spec/site_distrib_v7_db_media_owner_guard.sql');
  const constraints=read('commerce/spec/site_distrib_v7b_media_path_constraints.sql');
  assert.match(guard,/before insert or update on public\.site_distrib_profils_boutique/);
  assert.match(guard,/before insert or update on public\.site_distrib_produits_tiers/);
  assert.match(guard,/p_owner::text/);
  assert.match(guard,/coalesce\(p_previous = p_path,false\)/);
  for(const field of ['shop_logo_path','shop_cover_path','custom_draft_image_path'])
    assert.ok(constraints.includes('constraint '+field+' check'));
  assert.match(constraints,/\[1-8\]\[0-9a-f\]\{3\}/);
});
