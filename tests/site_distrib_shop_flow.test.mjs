import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {onRequestGet as getProfile,onRequestPost as saveProfile} from '../functions/api/site-distrib/shop-profile.js';
import {onRequestGet as getCustom,onRequestPost as saveCustom} from '../functions/api/site-distrib/custom-products.js';
import {onRequestPost as uploadImage} from '../functions/api/site-distrib/shop-media.js';
import {onRequestPost as toggleOffer} from '../functions/api/site-distrib/custom-publish.js';

const host='https://nextgen-buildingsolutions.com';
const company='00000000-0000-4000-8000-000000000075';
const other='00000000-0000-4000-8000-000000000076';
const actor='00000000-0000-4000-8000-000000000099';
const product='00000000-0000-4000-8000-000000000033';
const token='t'.repeat(90);
const env={
  NEXTGEN_DISTRIB_ENABLED:'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+'p'.repeat(40),
  NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:'sb_secret_'+'s'.repeat(40),
  NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET:'L'.repeat(40),
  NEXTGEN_DISTRIB_LIMIT_SERVICE:{
    fetch:async()=>new Response(JSON.stringify({allow:true}),{status:200,
      headers:{'content-type':'application/json'}}),
  },
};
const response=(value,status=200)=>new Response(JSON.stringify(value),{status,
  headers:{'content-type':'application/json'}});
const get=(name,id=company)=>new Request(host+'/api/site-distrib/'+name+'?distributor_id='+id,
  {headers:{authorization:'Bearer '+token}});
const post=(name,body)=>new Request(host+'/api/site-distrib/'+name,{
  method:'POST',headers:{authorization:'Bearer '+token,origin:host,'content-type':'application/json'},
  body:JSON.stringify(body),
});
const profileBody={
  distributorId:company,
  profile:{logoPath:null,coverPath:null,descriptionFr:'Matériaux pour artisans',
    descriptionAr:'',descriptionEn:'',contactPhone:'+213 555 123 456',
    whatsappNumber:'+213 555 123 456',facebookUrl:'https://www.facebook.com/monmagasin',
    websiteUrl:'https://example.com/',publicationRequested:true},
  point:{address:'Rue du magasin',commune:'Sétif',wilaya:'19',latitude:36.19,
    longitude:5.41,openingHours:'Dimanche – jeudi : 08h–17h'},
};
const customBody={
  distributorId:company,productId:null,name:'Peinture distributeur',
  brand:'Marque extérieure',description:'Produit commercial tiers',packaging:'Seau 20 kg',
  imagePath:null,priceOnRequest:true,unitPriceDzd:null,stockStatus:'on_request',
  stockQuantity:null,minimumQuantity:1,
};
async function withMock(handler,work,role='owner',memberId=company){
  const old=globalThis.fetch;
  const writes=[];
  globalThis.fetch=async(url,options={})=>{
    const u=new URL(url),path=u.pathname;
    if(path==='/auth/v1/user')return response({id:actor,email:'merchant@example.invalid',
      email_confirmed_at:'2026-12-10T00:00:00Z'});
    if(path==='/rest/v1/site_distrib_membres')return response([
      {distributor_id:memberId,role,active:true}]);
    if(path==='/rest/v1/site_distrib_distributeurs')return response([
      {id:memberId,slug:'pilot-seller',business_name:'Pilot seller',
        status:'approved',visible:true}]);
    if(['POST','PATCH'].includes(options.method)){
      writes.push({path,method:options.method,
        body:typeof options.body==='string'?JSON.parse(options.body):null});
    }
    if(handler)return handler({url:u,path,options,writes});
    throw Error('Unmocked request '+path);
  };
  try{return await work(writes)}
  finally{globalThis.fetch=old}
}

test('logged-in shop owner can save contacts and GPS as two private records',async()=>{
  await withMock(({path,options})=>{
    if(path==='/rest/v1/site_distrib_profils_boutique'
      ||path==='/rest/v1/site_distrib_points_vente'){
      if(!options.method||options.method==='GET')return response([]);
      const row={...JSON.parse(options.body),distributor_id:company,
        review_status:'draft'};
      return response([row]);
    }
    throw Error('Unexpected '+path);
  },async(writes)=>{
    const before=await getProfile({request:get('shop-profile'),env});
    assert.equal(before.status,200);
    assert.equal((await before.json()).profile,null);
    const r=await saveProfile({request:post('shop-profile',profileBody),env});
    assert.equal(r.status,200);
    const result=await r.json();
    assert.equal(result.publication,'not_published');
    assert.equal(result.profile.review_status,'draft');
    assert.equal(writes.length,2);
    assert.equal(writes[0].method,'POST');
    assert.equal(writes[0].body.publication_requested,true);
    assert.equal(writes[1].body.latitude,36.19);
    assert.equal(writes[1].body.longitude,5.41);
    assert.equal(writes.some(x=>x.path.endsWith('site_distrib_offres')),false);
  });
});

test('other-brand catalogue creates only a moderated draft and never a sellable offer',async()=>{
  await withMock(({path,options})=>{
    if(path==='/rest/v1/site_distrib_produits_tiers'){
      if(!options.method||options.method==='GET')return response([]);
      return response([{id:product,distributor_id:company,moderation_status:'draft',
        ...JSON.parse(options.body)}]);
    }
    throw Error('Unexpected '+path);
  },async(writes)=>{
    assert.equal((await getCustom({request:get('custom-products'),env})).status,200);
    const r=await saveCustom({request:post('custom-products',customBody),env});
    assert.equal(r.status,200);
    const data=await r.json();
    assert.equal(data.publication,'private_draft');
    assert.equal(data.product.moderation_status,'draft');
    assert.equal(writes.length,1);
    assert.equal(writes[0].path,'/rest/v1/site_distrib_produits_tiers');
    assert.ok(!JSON.stringify(writes).includes('published'));
  });
});

test('store image upload uses authenticated and size-restricted random object path',async()=>{
  let storedPath='';
  await withMock(({path,options})=>{
    if(path.startsWith('/storage/v1/object/site-distrib-media/')){
      storedPath=path;
      assert.equal(options.headers.apikey,env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY);
      assert.equal(options.headers.authorization,undefined);
      assert.match(path,new RegExp('/logos/'+company+'/[0-9a-f-]{36}[.]png'));
      return response({Key:path});
    }
    throw Error('Unexpected '+path);
  },async()=>{
    const bytes=new Uint8Array(80);
    bytes.set([137,80,78,71,13,10,26,10],0);
    const req=new Request(host+'/api/site-distrib/shop-media?category=logos&distributor_id='+company,{
      method:'POST',headers:{origin:host,authorization:'Bearer '+token,'content-type':'image/png'},
      body:bytes,
    });
    const r=await uploadImage({request:req,env});
    assert.equal(r.status,200);
    assert.equal((await r.json()).path,storedPath.split('site-distrib-media/')[1]);
  });
});

test('no cross-tenant profile or product access even with a valid membership',async()=>{
  await withMock(({path})=>{throw Error('Unexpected '+path)},async(writes)=>{
    const r=await getProfile({request:get('shop-profile',other),env});
    assert.equal(r.status,404);
    assert.equal(writes.length,0);
  });
});

test('viewer role cannot save seller profile or external brands',async()=>{
  await withMock(({path})=>{throw Error('Unexpected '+path)},async()=>{
    const p=await saveProfile({request:post('shop-profile',profileBody),env});
    assert.equal(p.status,403);
    const c=await saveCustom({request:post('custom-products',customBody),env});
    assert.equal(c.status,403);
  },'viewer');
});

test('explicit publish action refuses unapproved product even for the owner',async()=>{
  await withMock(({path})=>{
    if(path==='/rest/v1/site_distrib_produits_tiers')return response([
      {id:product,distributor_id:company,moderation_status:'draft'}]);
    throw Error('No offer may be inserted '+path);
  },async(writes)=>{
    const r=await toggleOffer({request:post('custom-publish',{
      action:'publish',distributorId:company,productId:product,
    }),env});
    assert.equal(r.status,409);
    assert.equal((await r.json()).code,'NEXTGEN_APPROVAL_REQUIRED');
    assert.equal(writes.length,0);
  });
});

test('shop and external product status labels distinguish draft, approval, and publication in three languages',()=>{
  const page=readFileSync(new URL('../src/pages/[lang]/espace-distributeur/index.astro',import.meta.url),'utf8');
  const js=readFileSync(new URL('../public/scripts/site-distrib-portal.js',import.meta.url),'utf8');
  assert.match(page,/id="distrib-shop-review-state"/);
  assert.match(js,/shopReviewWords\.requested/);
  assert.match(js,/shopReviewWords\.approved/);
  assert.match(js,/shopReviewWords\.rejected/);
  assert.match(js,/shopReviewWords\.productPublished/);
  assert.match(js,/shopReviewWords\.productApproved/);
  for(const phrase of ['Demande de validation NextGen enregistrée','تم إرسال طلب مراجعة NextGen','NextGen review requested']){
    assert.ok(js.includes(phrase),phrase);
  }
});
));
      return response({Key:path});
    }
    throw Error('Unexpected '+path);
  },async()=>{
    const bytes=new Uint8Array(80);
    bytes.set([137,80,78,71,13,10,26,10],0);
    const req=new Request(host+'/api/site-distrib/shop-media?category=logos&distributor_id='+company,{
      method:'POST',headers:{origin:host,authorization:'Bearer '+token,'content-type':'image/png'},
      body:bytes,
    });
    const r=await uploadImage({request:req,env});
    assert.equal(r.status,200);
    assert.equal((await r.json()).path,storedPath.split('site-distrib-media/')[1]);
  });
});

test('no cross-tenant profile or product access even with a valid membership',async()=>{
  await withMock(({path})=>{throw Error('Unexpected '+path)},async(writes)=>{
    const r=await getProfile({request:get('shop-profile',other),env});
    assert.equal(r.status,404);
    assert.equal(writes.length,0);
  });
});

test('viewer role cannot save seller profile or external brands',async()=>{
  await withMock(({path})=>{throw Error('Unexpected '+path)},async()=>{
    const p=await saveProfile({request:post('shop-profile',profileBody),env});
    assert.equal(p.status,403);
    const c=await saveCustom({request:post('custom-products',customBody),env});
    assert.equal(c.status,403);
  },'viewer');
});

test('explicit publish action refuses unapproved product even for the owner',async()=>{
  await withMock(({path})=>{
    if(path==='/rest/v1/site_distrib_produits_tiers')return response([
      {id:product,distributor_id:company,moderation_status:'draft'}]);
    throw Error('No offer may be inserted '+path);
  },async(writes)=>{
    const r=await toggleOffer({request:post('custom-publish',{
      action:'publish',distributorId:company,productId:product,
    }),env});
    assert.equal(r.status,409);
    assert.equal((await r.json()).code,'NEXTGEN_APPROVAL_REQUIRED');
    assert.equal(writes.length,0);
  });
});

test('shop and external product status labels distinguish draft, approval, and publication in three languages',()=>{
  const page=readFileSync(new URL('../src/pages/[lang]/espace-distributeur/index.astro',import.meta.url),'utf8');
  const js=readFileSync(new URL('../public/scripts/site-distrib-portal.js',import.meta.url),'utf8');
  assert.match(page,/id="distrib-shop-review-state"/);
  assert.match(js,/shopReviewWords\.requested/);
  assert.match(js,/shopReviewWords\.approved/);
  assert.match(js,/shopReviewWords\.rejected/);
  assert.match(js,/shopReviewWords\.productPublished/);
  assert.match(js,/shopReviewWords\.productApproved/);
  for(const phrase of ['Demande de validation NextGen enregistrée','تم إرسال طلب مراجعة NextGen','NextGen review requested']){
    assert.ok(js.includes(phrase),phrase);
  }
});

test('seller profile cannot attach a foreign tenant image or an unowned legacy photo',async()=>{
  await withMock(({path,options})=>{
    if(path==='/rest/v1/site_distrib_profils_boutique'||path==='/rest/v1/site_distrib_points_vente')
      return response([]);
    throw Error('Unexpected '+path);
  },async(writes)=>{
    for(const logoPath of [
      'logos/'+other+'/00000000-0000-4000-8000-000000000044.png',
      'logos/00000000-0000-4000-8000-000000000044.png'
    ]){
      const body={...profileBody,profile:{...profileBody.profile,logoPath}};
      const r=await saveProfile({request:post('shop-profile',body),env});
      assert.equal(r.status,403);
      assert.equal((await r.json()).code,'MEDIA_NOT_OWNED_BY_DISTRIBUTOR');
    }
    assert.equal(writes.length,0);
  });
});

test('third-party product cannot attach a foreign seller image or unowned legacy object',async()=>{
  await withMock(({path,options})=>{
    if(path==='/rest/v1/site_distrib_produits_tiers'&&options.method==='GET')
      return response([]);
    throw Error('Unexpected '+path);
  },async(writes)=>{
    for(const imagePath of [
      'products/'+other+'/00000000-0000-4000-8000-000000000044.png',
      'products/00000000-0000-4000-8000-000000000044.png'
    ]){
      const r=await saveCustom({request:post('custom-products',{...customBody,imagePath}),env});
      assert.equal(r.status,403);
      assert.equal((await r.json()).code,'MEDIA_NOT_OWNED_BY_DISTRIBUTOR');
    }
    assert.equal(writes.length,0);
  });
});

test('own tenant-scoped product images remain valid private drafts',async()=>{
  const path='products/'+company+'/00000000-0000-4000-8000-000000000044.png';
  await withMock(({path:upstream,options})=>{
    if(upstream==='/rest/v1/site_distrib_produits_tiers'&&options.method==='POST')
      return response([{id:product,distributor_id:company,moderation_status:'draft',
        ...JSON.parse(options.body)}]);
    throw Error('Unexpected '+upstream);
  },async(writes)=>{
    const r=await saveCustom({request:post('custom-products',{...customBody,imagePath:path}),env});
    assert.equal(r.status,200);
    assert.equal(writes.length,1);
    assert.equal(writes[0].body.image_path,path);
  });
});

test('existing pilot legacy photo may be retained when editing its original draft',async()=>{
  const legacy='products/00000000-0000-4000-8000-000000000044.png';
  await withMock(({path,options})=>{
    if(path==='/rest/v1/site_distrib_produits_tiers'&&options.method==='GET')
      return response([{id:product,moderation_status:'draft',image_path:legacy}]);
    if(path==='/rest/v1/site_distrib_produits_tiers'&&options.method==='PATCH')
      return response([{id:product,distributor_id:company,moderation_status:'draft',
        ...JSON.parse(options.body)}]);
    throw Error('Unexpected '+path);
  },async(writes)=>{
    const r=await saveCustom({request:post('custom-products',{
      ...customBody,productId:product,imagePath:legacy,
    }),env});
    assert.equal(r.status,200);
    assert.equal(writes.length,1);
    assert.equal(writes[0].body.image_path,legacy);
  });
});
));
      return response({Key:path});
    }
    throw Error('Unexpected '+path);
  },async()=>{
    const bytes=new Uint8Array(80);
    bytes.set([137,80,78,71,13,10,26,10],0);
    const req=new Request(host+'/api/site-distrib/shop-media?category=logos&distributor_id='+company,{
      method:'POST',headers:{origin:host,authorization:'Bearer '+token,'content-type':'image/png'},
      body:bytes,
    });
    const r=await uploadImage({request:req,env});
    assert.equal(r.status,200);
    assert.equal((await r.json()).path,storedPath.split('site-distrib-media/')[1]);
  });
});

test('no cross-tenant profile or product access even with a valid membership',async()=>{
  await withMock(({path})=>{throw Error('Unexpected '+path)},async(writes)=>{
    const r=await getProfile({request:get('shop-profile',other),env});
    assert.equal(r.status,404);
    assert.equal(writes.length,0);
  });
});

test('viewer role cannot save seller profile or external brands',async()=>{
  await withMock(({path})=>{throw Error('Unexpected '+path)},async()=>{
    const p=await saveProfile({request:post('shop-profile',profileBody),env});
    assert.equal(p.status,403);
    const c=await saveCustom({request:post('custom-products',customBody),env});
    assert.equal(c.status,403);
  },'viewer');
});

test('explicit publish action refuses unapproved product even for the owner',async()=>{
  await withMock(({path})=>{
    if(path==='/rest/v1/site_distrib_produits_tiers')return response([
      {id:product,distributor_id:company,moderation_status:'draft'}]);
    throw Error('No offer may be inserted '+path);
  },async(writes)=>{
    const r=await toggleOffer({request:post('custom-publish',{
      action:'publish',distributorId:company,productId:product,
    }),env});
    assert.equal(r.status,409);
    assert.equal((await r.json()).code,'NEXTGEN_APPROVAL_REQUIRED');
    assert.equal(writes.length,0);
  });
});

test('shop and external product status labels distinguish draft, approval, and publication in three languages',()=>{
  const page=readFileSync(new URL('../src/pages/[lang]/espace-distributeur/index.astro',import.meta.url),'utf8');
  const js=readFileSync(new URL('../public/scripts/site-distrib-portal.js',import.meta.url),'utf8');
  assert.match(page,/id="distrib-shop-review-state"/);
  assert.match(js,/shopReviewWords\.requested/);
  assert.match(js,/shopReviewWords\.approved/);
  assert.match(js,/shopReviewWords\.rejected/);
  assert.match(js,/shopReviewWords\.productPublished/);
  assert.match(js,/shopReviewWords\.productApproved/);
  for(const phrase of ['Demande de validation NextGen enregistrée','تم إرسال طلب مراجعة NextGen','NextGen review requested']){
    assert.ok(js.includes(phrase),phrase);
  }
});
));
      return response({Key:path});
    }
    throw Error('Unexpected '+path);
  },async()=>{
    const bytes=new Uint8Array(80);
    bytes.set([137,80,78,71,13,10,26,10],0);
    const req=new Request(host+'/api/site-distrib/shop-media?category=logos&distributor_id='+company,{
      method:'POST',headers:{origin:host,authorization:'Bearer '+token,'content-type':'image/png'},
      body:bytes,
    });
    const r=await uploadImage({request:req,env});
    assert.equal(r.status,200);
    assert.equal((await r.json()).path,storedPath.split('site-distrib-media/')[1]);
  });
});

test('no cross-tenant profile or product access even with a valid membership',async()=>{
  await withMock(({path})=>{throw Error('Unexpected '+path)},async(writes)=>{
    const r=await getProfile({request:get('shop-profile',other),env});
    assert.equal(r.status,404);
    assert.equal(writes.length,0);
  });
});

test('viewer role cannot save seller profile or external brands',async()=>{
  await withMock(({path})=>{throw Error('Unexpected '+path)},async()=>{
    const p=await saveProfile({request:post('shop-profile',profileBody),env});
    assert.equal(p.status,403);
    const c=await saveCustom({request:post('custom-products',customBody),env});
    assert.equal(c.status,403);
  },'viewer');
});

test('explicit publish action refuses unapproved product even for the owner',async()=>{
  await withMock(({path})=>{
    if(path==='/rest/v1/site_distrib_produits_tiers')return response([
      {id:product,distributor_id:company,moderation_status:'draft'}]);
    throw Error('No offer may be inserted '+path);
  },async(writes)=>{
    const r=await toggleOffer({request:post('custom-publish',{
      action:'publish',distributorId:company,productId:product,
    }),env});
    assert.equal(r.status,409);
    assert.equal((await r.json()).code,'NEXTGEN_APPROVAL_REQUIRED');
    assert.equal(writes.length,0);
  });
});

test('shop and external product status labels distinguish draft, approval, and publication in three languages',()=>{
  const page=readFileSync(new URL('../src/pages/[lang]/espace-distributeur/index.astro',import.meta.url),'utf8');
  const js=readFileSync(new URL('../public/scripts/site-distrib-portal.js',import.meta.url),'utf8');
  assert.match(page,/id="distrib-shop-review-state"/);
  assert.match(js,/shopReviewWords\.requested/);
  assert.match(js,/shopReviewWords\.approved/);
  assert.match(js,/shopReviewWords\.rejected/);
  assert.match(js,/shopReviewWords\.productPublished/);
  assert.match(js,/shopReviewWords\.productApproved/);
  for(const phrase of ['Demande de validation NextGen enregistrée','تم إرسال طلب مراجعة NextGen','NextGen review requested']){
    assert.ok(js.includes(phrase),phrase);
  }
});

test('seller profile cannot attach a foreign tenant image or an unowned legacy photo',async()=>{
  await withMock(({path,options})=>{
    if(path==='/rest/v1/site_distrib_profils_boutique'||path==='/rest/v1/site_distrib_points_vente')
      return response([]);
    throw Error('Unexpected '+path);
  },async(writes)=>{
    for(const logoPath of [
      'logos/'+other+'/00000000-0000-4000-8000-000000000044.png',
      'logos/00000000-0000-4000-8000-000000000044.png'
    ]){
      const body={...profileBody,profile:{...profileBody.profile,logoPath}};
      const r=await saveProfile({request:post('shop-profile',body),env});
      assert.equal(r.status,403);
      assert.equal((await r.json()).code,'MEDIA_NOT_OWNED_BY_DISTRIBUTOR');
    }
    assert.equal(writes.length,0);
  });
});

test('third-party product cannot attach a foreign seller image or unowned legacy object',async()=>{
  await withMock(({path,options})=>{
    if(path==='/rest/v1/site_distrib_produits_tiers'&&options.method==='GET')
      return response([]);
    throw Error('Unexpected '+path);
  },async(writes)=>{
    for(const imagePath of [
      'products/'+other+'/00000000-0000-4000-8000-000000000044.png',
      'products/00000000-0000-4000-8000-000000000044.png'
    ]){
      const r=await saveCustom({request:post('custom-products',{...customBody,imagePath}),env});
      assert.equal(r.status,403);
      assert.equal((await r.json()).code,'MEDIA_NOT_OWNED_BY_DISTRIBUTOR');
    }
    assert.equal(writes.length,0);
  });
});

test('own tenant-scoped product images remain valid private drafts',async()=>{
  const path='products/'+company+'/00000000-0000-4000-8000-000000000044.png';
  await withMock(({path:upstream,options})=>{
    if(upstream==='/rest/v1/site_distrib_produits_tiers'&&options.method==='POST')
      return response([{id:product,distributor_id:company,moderation_status:'draft',
        ...JSON.parse(options.body)}]);
    throw Error('Unexpected '+upstream);
  },async(writes)=>{
    const r=await saveCustom({request:post('custom-products',{...customBody,imagePath:path}),env});
    assert.equal(r.status,200);
    assert.equal(writes.length,1);
    assert.equal(writes[0].body.image_path,path);
  });
});

test('existing pilot legacy photo may be retained when editing its original draft',async()=>{
  const legacy='products/00000000-0000-4000-8000-000000000044.png';
  await withMock(({path,options})=>{
    if(path==='/rest/v1/site_distrib_produits_tiers'&&options.method==='GET')
      return response([{id:product,moderation_status:'draft',image_path:legacy}]);
    if(path==='/rest/v1/site_distrib_produits_tiers'&&options.method==='PATCH')
      return response([{id:product,distributor_id:company,moderation_status:'draft',
        ...JSON.parse(options.body)}]);
    throw Error('Unexpected '+path);
  },async(writes)=>{
    const r=await saveCustom({request:post('custom-products',{
      ...customBody,productId:product,imagePath:legacy,
    }),env});
    assert.equal(r.status,200);
    assert.equal(writes.length,1);
    assert.equal(writes[0].body.image_path,legacy);
  });
});
