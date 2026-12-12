import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestGet as catalogue} from '../functions/api/site-distrib/public-catalogue.js';

const host='https://nextgen-buildingsolutions.com';
const url=host+'/api/site-distrib/public-catalogue';
const key='sb_publishable_'+'p'.repeat(40);
const secret='sb_secret_'+'s'.repeat(40);
const env={
  NEXTGEN_DISTRIB_ENABLED:'true',
  NEXTGEN_DISTRIB_PUBLIC_CATALOGUE_ENABLED:'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:key,
  NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:secret,
};
const json=x=>new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}});
async function withFetch(fake,fn){const saved=globalThis.fetch;globalThis.fetch=fake;try{await fn();}finally{globalThis.fetch=saved;}}
const sellers=[
  {id:'seller-1',slug:'s1',business_name:'Seller 1',wilaya:'Alger',status:'approved',visible:true},
  {id:'seller-2',slug:'s2',business_name:'Seller 2',wilaya:'Oran',status:'suspended',visible:false},
];
const products=[{pf_id:'pf1',slug:'fenek-bond-c1t',gamme:'BOND',produit_reel_confirme:true,publie:true,
  statut_technique:'valide',statut_commercial:'valide',fiche_technique_validee:true,fds_validee:true},
  {pf_id:'pf2',slug:'not-approved',gamme:'PROOF',produit_reel_confirme:false,publie:false,
  statut_technique:'valide',statut_commercial:'valide',fiche_technique_validee:true,fds_validee:true}];
const offers=[
  {id:'approved',distributor_id:'seller-1',fenek_sku_id:'sku1',custom_product_id:null,unit_price_dzd:1000,
   price_on_request:false,stock_status:'in_stock',minimum_quantity:2,publication_status:'published'},
  {id:'unconfirmed',distributor_id:'seller-1',fenek_sku_id:'sku2',custom_product_id:null,
   price_on_request:true,stock_status:'on_request',minimum_quantity:1,publication_status:'published'},
  {id:'suspended',distributor_id:'seller-2',fenek_sku_id:'sku1',custom_product_id:null,
   price_on_request:false,unit_price_dzd:50,stock_status:'in_stock',minimum_quantity:1,publication_status:'published'},
  {id:'custom',distributor_id:'seller-1',fenek_sku_id:null,custom_product_id:'custom1',
   price_on_request:true,stock_status:'on_request',minimum_quantity:1,publication_status:'published'},
  {id:'cross-seller',distributor_id:'seller-1',fenek_sku_id:null,custom_product_id:'custom-other',
   price_on_request:true,stock_status:'on_request',minimum_quantity:1,publication_status:'published'},
];
function upstream(overrides={}) {
  const paths=[];
  const datasets={
    site_distrib_eligible_public_sellers_v1:sellers,
    site_distrib_offres:offers,
    site_produits:products,
    site_distrib_autorisations_fenek:[{source_pf_id:'pf1',sale_authorized:true},{source_pf_id:'pf2',sale_authorized:true}],
    site_distrib_autorisations_sku:[{source_sku_id:'sku1',source_pf_id:'pf1',sale_authorized:true},
      {source_sku_id:'sku2',source_pf_id:'pf2',sale_authorized:true}],
    sku_conditionnement:[{sku_id:'sku1',pf_id:'pf1',actif:'OUI'},{sku_id:'sku2',pf_id:'pf2',actif:'OUI'}],
    site_distrib_produits_tiers:[
      {id:'custom1',distributor_id:'seller-1',name:'Third party product',brand_name:'Brand',packaging_label:'25 kg',moderation_status:'approved'},
      {id:'custom-other',distributor_id:'seller-2',name:'Foreign',moderation_status:'approved'},
    ],...overrides,
  };
  return {paths,fetch:async(url,options)=>{
    const u=new URL(url),table=u.pathname.split('/').pop();
    paths.push(table);
    assert.equal(options.headers.apikey,secret);
    assert.equal(options.headers.authorization,undefined);
    if(!Object.hasOwn(datasets,table))throw Error('unexpected table '+table);
    return json(datasets[table]);
  }};
}
test('public listing remains disabled without dedicated flag or server secret',async()=>{
  await withFetch(async()=>{throw Error('no network allowed');},async()=>{
    const a=await catalogue({request:new Request(url),env:{...env,NEXTGEN_DISTRIB_PUBLIC_CATALOGUE_ENABLED:undefined}});
    assert.equal(a.status,503);
    const b=await catalogue({request:new Request(url),env:{...env,NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:undefined}});
    assert.equal(b.status,503);
    const c=await catalogue({request:new Request(url),env:{}});
    assert.equal(c.status,503);
  });
});
test('only currently authorized products from approved sellers are published',async()=>{
  const s=upstream();
  await withFetch(s.fetch,async()=>{
    const response=await catalogue({request:new Request(url),env});
    assert.equal(response.status,200);
    assert.match(response.headers.get('cache-control'),/no-store/);
    const data=await response.json();
    assert.deepEqual(data.offers.map(o=>o.offerId),['approved','custom']);
    assert.equal(data.offers[0].product.reference,'sku1');
    assert.equal(data.offers[1].unitPriceDzd,null);
    assert.equal(JSON.stringify(data).includes(secret),false);
    assert.equal(JSON.stringify(data).includes('buyer_user_id'),false);
  });
});
test('no product approval means no public FENEK product',async()=>{
  const s=upstream({site_distrib_autorisations_fenek:[]});
  await withFetch(s.fetch,async()=>{
    const response=await catalogue({request:new Request(url),env});
    assert.deepEqual((await response.json()).offers.map(o=>o.offerId),['custom']);
  });
});
test('incomplete fetch refuses rather than sending a truncated catalogue',async()=>{
  const s=upstream({site_distrib_offres:Array.from({length:501},(_,i)=>({...offers[0],id:'x'+i}))});
  await withFetch(s.fetch,async()=>{
    const response=await catalogue({request:new Request(url),env});
    assert.equal(response.status,503);
    assert.equal((await response.json()).code,'PUBLIC_CATALOGUE_INCOMPLETE');
  });
});

test('SKU deactivation or an invalid product mapping hides FENEK offers immediately',async()=>{
  for(const skus of [
    [{sku_id:'sku1',pf_id:'pf1',actif:'NON'},{sku_id:'sku2',pf_id:'pf2',actif:'OUI'}],
    [{sku_id:'sku1',pf_id:'pf2',actif:'OUI'},{sku_id:'sku2',pf_id:'pf2',actif:'OUI'}],
  ]) {
    const upstreamMock=upstream({sku_conditionnement:skus});
    await withFetch(upstreamMock.fetch,async()=>{
      const response=await catalogue({request:new Request(url),env});
      assert.equal(response.status,200);
      const data=await response.json();
      assert.deepEqual(data.offers.map(x=>x.offerId),['custom']);
    });
  }
});


test('zero published offers performs one database read, with no stale catalogue cache',async()=>{
  const empty=upstream({site_distrib_offres:[]});
  await withFetch(empty.fetch,async()=>{
    const r=await catalogue({request:new Request(url),env});
    assert.equal(r.status,200);
    assert.deepEqual((await r.json()).offers,[]);
    assert.deepEqual(empty.paths,['site_distrib_offres']);
    assert.match(r.headers.get('cache-control'),/no-store/);
  });
  // A newly published offer must become visible immediately on the next GET.
  const available=upstream({site_distrib_offres:[offers[3]]});
  await withFetch(available.fetch,async()=>{
    const r=await catalogue({request:new Request(url),env});
    assert.equal(r.status,200);
    assert.deepEqual((await r.json()).offers.map(x=>x.offerId),['custom']);
    assert.deepEqual(available.paths.sort(),
      ['site_distrib_offres','site_distrib_eligible_public_sellers_v1','site_distrib_produits_tiers'].sort());
  });
});

test('publication opt-out or missing approved storefront hides all offers instantly',async()=>{
  const deactivated=upstream({site_distrib_eligible_public_sellers_v1:[]});
  await withFetch(deactivated.fetch,async()=>{
    const response=await catalogue({request:new Request(url+'?seller=s1'),env});
    assert.equal(response.status,200);
    assert.deepEqual((await response.json()).offers,[]);
    assert.match(response.headers.get('cache-control'),/no-store/);
  });
});

test('published third-party offers do not read unrelated ERP or FENEK authorizations',async()=>{
  const s=upstream({site_distrib_offres:[offers[3]]});
  await withFetch(s.fetch,async()=>{
    const r=await catalogue({request:new Request(url),env});
    assert.equal(r.status,200);
    assert.deepEqual((await r.json()).offers.map(x=>x.offerId),['custom']);
    assert.deepEqual(s.paths.sort(),
      ['site_distrib_offres','site_distrib_eligible_public_sellers_v1','site_distrib_produits_tiers'].sort());
  });
});

test('FENEK-only offers skip unrelated third-party product records',async()=>{
  const s=upstream({site_distrib_offres:[offers[0]]});
  await withFetch(s.fetch,async()=>{
    const r=await catalogue({request:new Request(url),env});
    assert.equal(r.status,200);
    assert.deepEqual((await r.json()).offers.map(x=>x.offerId),['approved']);
    assert.equal(s.paths.length,6);
    assert.equal(s.paths.includes('site_distrib_produits_tiers'),false);
  });
});

test('after revocation of every offer the next request stops before seller data',async()=>{
  const first=upstream({site_distrib_offres:[offers[3]]});
  await withFetch(first.fetch,async()=>assert.equal(
    (await catalogue({request:new Request(url),env})).status,200));
  const revoked=upstream({site_distrib_offres:[]});
  await withFetch(revoked.fetch,async()=>{
    const result=await catalogue({request:new Request(url),env});
    assert.deepEqual((await result.json()).offers,[]);
    assert.deepEqual(revoked.paths,['site_distrib_offres']);
  });
});


test('one merchant storefront receives only its currently approved public offers',async()=>{
  const fake=upstream();
  await withFetch(fake.fetch,async()=>{
    const r=await catalogue({request:new Request(url+'?seller=s1'),env});
    assert.equal(r.status,200);
    const data=await r.json();
    assert.deepEqual(data.offers.map(o=>o.offerId),['approved','custom']);
    assert.ok(data.offers.every(o=>o.seller.slug==='s1'));
    assert.match(r.headers.get('cache-control'),/no-store/);
  });
  await withFetch(upstream().fetch,async()=>{
    const r=await catalogue({request:new Request(url+'?seller=s2'),env});
    assert.deepEqual((await r.json()).offers,[]);
  });
});

test('malformed shop selector never performs a Supabase catalogue query',async()=>{
  await withFetch(async()=>{throw Error('no upstream for invalid selector');},async()=>{
    for(const seller of ['%2e%2e','white%20space','%5Bsql%5D','a'.repeat(91),'']){
      const r=await catalogue({request:new Request(url+'?seller='+seller),env});
      assert.equal(r.status,400,seller);
      assert.equal((await r.json()).code,'INVALID_SELLER');
    }
  });
});
