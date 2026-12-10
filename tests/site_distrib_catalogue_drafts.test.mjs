import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {onRequestGet as master} from '../functions/api/site-distrib/catalogue-source.js';
import {onRequestGet as getDrafts,onRequestPost as saveDraft}
  from '../functions/api/site-distrib/offer-drafts.js';

const HOST='https://nextgen-buildingsolutions.com';
const project='https://wenydirqtmkywbxbxfal.supabase.co';
const USER='00000000-0000-4000-8000-000000000001';
const A='00000000-0000-4000-8000-000000000002';
const B='00000000-0000-4000-8000-000000000003';
const AUTH='a'.repeat(120);
const pub='sb_publishable_'+'p'.repeat(40);
const secret='sb_secret_'+'s'.repeat(40);
const ENV={
  NEXTGEN_DISTRIB_ENABLED:'true',
  NEXTGEN_DISTRIB_DRAFTS_ENABLED:'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL:project,
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:pub,
  NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:secret,
};
const json=(payload,status=200)=>new Response(JSON.stringify(payload),{
  status,headers:{'content-type':'application/json'},
});
const auth=(url,options={})=>new Request(HOST+url,{
  method:options.method||'GET',
  headers:{authorization:'Bearer '+AUTH,
    ...(options.body?{'content-type':'application/json',origin:options.origin||HOST}:{}),
  },
  body:options.body?JSON.stringify(options.body):undefined,
});
const body={
  distributorId:A,skuId:'NG-SKU-BOND-C1T-SAC-25KG',
  priceOnRequest:false,unitPriceDzd:2300.45,stockQuantity:120,
  stockStatus:'in_stock',minimumQuantity:1,
};
const pack={
  sku_id:body.skuId,pf_id:'BOND-C1T',format:'Sac 25 kg',
  unite_vente:'SAC',actif:'OUI',prix_vente_defaut:9999,
};
const product={
  pf_id:'BOND-C1T',slug:'fenek-bond-c1t',gamme:'bond',
  produit_reel_confirme:false,publie:false,statut_technique:'brouillon',
  statut_commercial:'valide',fiche_technique_validee:false,fds_validee:false,
};
const defaultDraft={
  id:'00000000-0000-4000-8000-000000000004',
  distributor_id:A,fenek_sku_id:body.skuId,
  unit_price_dzd:2300.45,price_on_request:false,
  stock_quantity:120,stock_status:'in_stock',
  minimum_quantity:1,updated_at:'2026-12-09T10:00:00Z',
};
async function withFetch(mock,fn){
  const prior=globalThis.fetch;globalThis.fetch=mock;
  try{await fn();}finally{globalThis.fetch=prior;}
}
function makeUpstream({role='owner',membershipCompany=A,approved=true,
  skus=[pack],products=[product],drafts=[],existing=[],confirmed=true}={}){
  const calls=[];
  const mock=async (url,options={})=>{
    const parsed=new URL(url),p=parsed.pathname;
    const k=options.headers?.apikey;
    calls.push({path:p,method:options.method||'GET',key:k,
      authorization:options.headers?.authorization,
      payload:options.body?JSON.parse(options.body):null,search:parsed.search,
    });
    if(p==='/auth/v1/user')return json({
      id:USER,email:'owner@example.invalid',email_confirmed_at:confirmed?'2026-12-09T10:00:00Z':null,
    });
    if(p==='/rest/v1/site_distrib_membres')return json([{
      distributor_id:membershipCompany,role,active:true,
    }]);
    if(p==='/rest/v1/site_distrib_distributeurs')
      return json(approved?[{id:A,slug:'partner-a',business_name:'Partner A',
        status:'approved',visible:true}]:[]);
    if(p==='/rest/v1/sku_conditionnement'){
      assert.equal(k,secret);
      return json(parsed.searchParams.has('sku_id')?skus.slice(0,1):skus);
    }
    if(p==='/rest/v1/site_produits'){
      assert.equal(k,secret);
      return json(parsed.searchParams.has('pf_id')?products.slice(0,1):products);
    }
    if(p==='/rest/v1/site_distrib_autorisations_fenek')return json([]);
    if(p==='/rest/v1/site_distrib_autorisations_sku')return json([]);
    if(p==='/rest/v1/site_distrib_brouillons_offres'){
      assert.equal(k,pub);
      assert.equal(options.headers.authorization,'Bearer '+AUTH);
      if((options.method||'GET')==='POST'||options.method==='PATCH'){
        assert.equal(options.headers.prefer,'return=representation');
        return json([{...defaultDraft,...JSON.parse(options.body)}],options.method==='POST'?201:200);
      }
      return json(parsed.searchParams.has('fenek_sku_id')?existing:drafts);
    }
    throw Error('Unexpected upstream '+p);
  };
  return {calls,mock};
}
test('master FENEK pack list requires an authenticated, approved distributor',async()=>{
  await withFetch(async()=>{throw Error('No network should be used');},async()=>{
    const req=new Request(HOST+'/api/site-distrib/catalogue-source?distributor_id='+A);
    assert.equal((await master({request:req,env:ENV})).status,401);
  });
  const u=makeUpstream({membershipCompany:B});
  await withFetch(u.mock,async()=>{
    const result=await master({request:auth('/api/site-distrib/catalogue-source?distributor_id='+A),env:ENV});
    assert.equal(result.status,404);
    assert.equal(u.calls.some(c=>c.path==='/rest/v1/sku_conditionnement'),false);
  });
});
test('FENEK picker never treats unvalidated ERP products as sale-ready',async()=>{
  const u=makeUpstream();
  await withFetch(u.mock,async()=>{
    const response=await master({request:auth('/api/site-distrib/catalogue-source?distributor_id='+A),env:ENV});
    assert.equal(response.status,200);
    const data=await response.json();
    assert.equal(data.summary.activeSkus,1);
    assert.equal(data.summary.saleReadySkus,0);
    assert.equal(data.items[0].skuId,body.skuId);
    assert.equal(data.items[0].saleReady,false);
    assert.equal(JSON.stringify(data).includes('prix_vente_defaut'),false);
    assert.equal(JSON.stringify(data).includes('9999'),false);
  });
});
test('reading drafts is limited to the signed-in distributor under RLS',async()=>{
  const u=makeUpstream({drafts:[defaultDraft]});
  await withFetch(u.mock,async()=>{
    const response=await getDrafts({request:auth('/api/site-distrib/offer-drafts?distributor_id='+A),env:ENV});
    assert.equal(response.status,200);
    assert.equal((await response.json()).drafts.length,1);
    const select=u.calls.find(c=>c.path==='/rest/v1/site_distrib_brouillons_offres');
    assert.match(select.search,/distributor_id=eq\./);
    assert.equal(select.key,pub);
  });
});
test('private draft writes refuse missing flag, wrong origin, wrong company or viewer',async()=>{
  await withFetch(async()=>{throw Error('Unexpected external call');},async()=>{
    assert.equal((await saveDraft({
      request:auth('/api/site-distrib/offer-drafts',{method:'POST',body}),
      env:{...ENV,NEXTGEN_DISTRIB_DRAFTS_ENABLED:undefined},
    })).status,503);
    assert.equal((await saveDraft({
      request:auth('/api/site-distrib/offer-drafts',{method:'POST',body,origin:'https://example.invalid'}),
      env:ENV,
    })).status,403);
    assert.equal((await saveDraft({
      request:auth('/api/site-distrib/offer-drafts',{method:'POST',
        body:{...body,stockStatus:'out_of_stock',stockQuantity:120}}),
      env:ENV,
    })).status,400);
  });
  const u=makeUpstream({role:'viewer'});
  await withFetch(u.mock,async()=>{
    const response=await saveDraft({
      request:auth('/api/site-distrib/offer-drafts',{method:'POST',body}),env:ENV,
    });
    assert.equal(response.status,403);
    assert.equal(u.calls.some(c=>c.path==='/rest/v1/sku_conditionnement'),false);
  });
  const wrong=makeUpstream({membershipCompany:B});
  await withFetch(wrong.mock,async()=>{
    const response=await saveDraft({
      request:auth('/api/site-distrib/offer-drafts',{method:'POST',body}),env:ENV,
    });
    assert.equal(response.status,404);
  });
});
test('the owner may create an RLS-protected private offer draft but not publish anything',async()=>{
  const u=makeUpstream();
  await withFetch(u.mock,async()=>{
    const response=await saveDraft({
      request:auth('/api/site-distrib/offer-drafts',{method:'POST',body}),env:ENV,
    });
    assert.equal(response.status,200);
    const data=await response.json();
    assert.equal(data.publication,'private_draft');
    const writes=u.calls.filter(x=>x.method==='POST');
    assert.equal(writes.length,1);
    assert.equal(writes[0].key,pub);
    assert.equal(writes[0].authorization,'Bearer '+AUTH);
    assert.equal(writes[0].payload.distributor_id,A);
    assert.equal(writes[0].payload.fenek_sku_id,body.skuId);
    assert.equal(writes[0].payload.unit_price_dzd,2300.45);
    assert.equal('publication_status' in writes[0].payload,false);
  });
});
test('the owner may edit price and stock but never change company or SKU',async()=>{
  const u=makeUpstream({existing:[{id:defaultDraft.id}]});
  await withFetch(u.mock,async()=>{
    const response=await saveDraft({
      request:auth('/api/site-distrib/offer-drafts',{method:'POST',
        body:{...body,priceOnRequest:true,unitPriceDzd:null,
          stockStatus:'out_of_stock',stockQuantity:0}}),env:ENV,
    });
    assert.equal(response.status,200);
    const writes=u.calls.filter(x=>x.method==='PATCH');
    assert.equal(writes.length,1);
    assert.match(writes[0].search,/distributor_id=eq\./);
    assert.equal(writes[0].key,pub);
    assert.equal('distributor_id' in writes[0].payload,false);
    assert.equal('fenek_sku_id' in writes[0].payload,false);
    assert.equal('publication_status' in writes[0].payload,false);
    assert.equal(writes[0].payload.price_on_request,true);
  });
});
test('inactive or non-FENEK SKU never creates a private draft',async()=>{
  for(const variant of [
    {skus:[{...pack,actif:'NON'}]},
    {products:[]},
  ]){
    const u=makeUpstream(variant);
    await withFetch(u.mock,async()=>{
      const response=await saveDraft({
        request:auth('/api/site-distrib/offer-drafts',{method:'POST',body}),env:ENV,
      });
      assert.equal(response.status,422);
      assert.equal(u.calls.some(c=>c.method==='POST'),false);
    });
  }
});
test('private catalogue schema and UI cannot publish products by submitting drafts',()=>{
  const path=new URL('../commerce/spec/site_distrib_v4_brouillons_offres.sql',import.meta.url);
  const ddl=readFileSync(path,'utf8');
  const html=readFileSync(new URL('../src/pages/[lang]/espace-distributeur/index.astro',import.meta.url),'utf8');
  const js=readFileSync(new URL('../public/scripts/site-distrib-portal.js',import.meta.url),'utf8');
  assert.match(ddl,/ENABLE ROW LEVEL SECURITY/);
  assert.match(ddl,/FOR INSERT TO authenticated/);
  assert.match(ddl,/FOR UPDATE TO authenticated/);
  assert.match(ddl,/REVOKE ALL .* FROM PUBLIC,anon,authenticated/);
  assert.doesNotMatch(ddl,/GRANT .* TO anon/);
  assert.ok(!ddl.includes('publication_status'));
  for(const marker of ['distrib-draft-form','distrib-draft-sku','distrib-draft-stock',
    'distrib-draft-count','distrib-draft-rows']){
    assert.ok(html.includes(marker),marker);
  }
  assert.ok(js.includes('saveCatalogueDraft'));
  assert.ok(js.includes('loadCatalogue'));
  assert.ok(js.includes('publication'));
  assert.doesNotMatch(js,/(?:localStorage|sessionStorage)\\.(?:setItem|getItem)/);
});

test('edit buttons for private drafts show legible localized text and reopen the correct saved SKU',()=>{
  const page=readFileSync(new URL('../src/pages/[lang]/espace-distributeur/index.astro',import.meta.url),'utf8');
  const script=readFileSync(new URL('../public/scripts/site-distrib-portal.js',import.meta.url),'utf8');
  assert.match(script,/edit\.className='partner-draft-edit'/);
  assert.match(script,/edit\.textContent=catalogueWords\.edit/);
  assert.match(script,/edit\.setAttribute\('aria-label'/);
  assert.match(script,/edit\.addEventListener\('click',\(\)=>chooseDraft\(draft\.fenek_sku_id\)\)/);
  assert.match(script,/select\.value=skuId/);
  assert.match(script,/el\('distrib-draft-stock'\)\.value=draft\?\.stock_quantity/);
  assert.match(script,/el\('distrib-draft-minimum'\)\.value=draft\?\.minimum_quantity/);
  assert.match(page,/:global\(#distrib-draft-rows \.partner-draft-edit\)/);
  assert.match(page,/:global\(#distrib-draft-rows \.partner-draft-edit:hover\)/);
  assert.match(page,/:global\(#distrib-draft-rows \.partner-draft-edit:focus-visible\)/);
  assert.match(page,/background:#edf8f3;color:#07533e/);
  assert.match(page,/v=20261210-merchant-review-stability/);
});

test('private catalogue draft filters stay local, localized and never mutate commercial offers',()=>{
  const page=readFileSync(new URL('../src/pages/[lang]/espace-distributeur/index.astro',import.meta.url),'utf8');
  const script=readFileSync(new URL('../public/scripts/site-distrib-portal.js',import.meta.url),'utf8');
  for(const id of ['distrib-draft-filter','distrib-draft-filter-status','distrib-draft-filter-count',
    'distrib-draft-filter-empty','distrib-draft-filters'])assert.ok(page.includes(id),id);
  for(const label of ['Rechercher une référence','البحث عن مرجع','Find a reference'])
    assert.ok(page.includes(label),label);
  assert.match(script,/normalizedDraftSearch/);
  assert.match(script,/catalogueDrafts\.filter\(draft=>/);
  assert.match(script,/availability==='all'\|\|draft\.stock_status===availability/);
  assert.match(script,/el\('distrib-draft-filter'\)\.addEventListener\('input',renderCatalogueDrafts\)/);
  assert.match(script,/el\('distrib-draft-filter-status'\)\.addEventListener\('change',renderCatalogueDrafts\)/);
  assert.match(script,/el\('distrib-draft-filter-empty'\)\.hidden/);
  assert.ok(!script.includes('filter_drafts?'));
});

test('FENEK range workflow groups private SKUs and summarizes drafts without publishing',()=>{
  const page=readFileSync(new URL('../src/pages/[lang]/espace-distributeur/index.astro',import.meta.url),'utf8');
  const script=readFileSync(new URL('../public/scripts/site-distrib-portal.js',import.meta.url),'utf8');
  for(const id of [
    'distrib-sku-tools','distrib-sku-range','distrib-sku-search','distrib-sku-result',
    'distrib-draft-filter-range','distrib-draft-pulse','distrib-draft-total',
    'distrib-draft-request-count','distrib-draft-stock-count'
  ])assert.ok(page.includes(id),id);
  for(const term of ['Gamme FENEK','مجموعة FENEK','FENEK range','Dernière modification',
    'آخر تعديل','Last edited'])assert.ok(page.includes(term),term);
  assert.match(script,/const fenekRanges=\['bond','proof','flow','paint'\]/);
  assert.match(script,/document\.createElement\('optgroup'\)/);
  assert.match(script,/function renderSkuChoices\(\)/);
  assert.match(script,/normalizedDraftSearch\(skuLabel\(sku\)\+' '\+sku\.skuId\)/);
  assert.match(script,/distrib-draft-filter-range/);
  assert.match(script,/draft\.updated_at/);
  assert.match(script,/distrib-draft-request-count/);
  assert.match(script,/distrib-draft-stock-count/);
  assert.match(script,/el\('distrib-draft-filter-range'\)\.addEventListener\('change',renderCatalogueDrafts\)/);
  assert.doesNotMatch(script,/(?:localStorage|sessionStorage)\.(?:setItem|getItem)/);
});

test('private storefront preview is authenticated, read-only and localized without publishing',()=>{
  const page=readFileSync(new URL('../src/pages/[lang]/espace-distributeur/index.astro',import.meta.url),'utf8');
  const js=readFileSync(new URL('../public/scripts/site-distrib-portal.js',import.meta.url),'utf8');
  for(const id of [
    'distrib-preview-open','distrib-preview-close','distrib-store-preview',
    'distrib-preview-grid','distrib-preview-company','distrib-preview-count',
    'distrib-preview-wilaya','distrib-preview-empty'
  ])assert.ok(page.includes(id),id);
  for(const label of ['Prévisualiser ma boutique','معاينة متجري','Preview my store',
    'APERÇU PRIVÉ · NON PUBLIÉ','معاينة خاصة · غير منشورة','PRIVATE PREVIEW · NOT PUBLISHED'])
    assert.ok(page.includes(label),label);
  assert.match(page,/id="distrib-store-preview"[^>]*hidden/);
  assert.match(page,/id="distrib-preview-open"[^>]*disabled/);
  assert.match(js,/function renderStorePreview\(\)/);
  assert.match(js,/function closeStorePreview\(\)/);
  assert.match(js,/if\(!accessToken\|\|!company\)return closeStorePreview\(\)/);
  assert.match(js,/new Map\(catalogueSkus\.map\(sku=>\[sku\.skuId,sku\]\)\)/);
  assert.match(js,/for\(const draft of catalogueDrafts\)/);
  assert.match(js,/function openStorePreview\(\)/);
  assert.match(js,/el\('distrib-preview-open'\)\.addEventListener\('click',openStorePreview\)/);
  assert.match(js,/Prevent a company switch from displaying the prior seller/);
  assert.match(js,/el\('distrib-preview-grid'\)\.replaceChildren\(\)/);
  assert.doesNotMatch(js,/(?:localStorage|sessionStorage)\.(?:setItem|getItem)/);
  assert.doesNotMatch(page,/data-public-draft-preview|\bpublish-private-drafts\b/);
});

test('private previews reuse the exact 50 FENEK product packshots and not application-step images',()=>{
  const page=readFileSync(new URL('../src/pages/[lang]/espace-distributeur/index.astro',import.meta.url),'utf8');
  const js=readFileSync(new URL('../public/scripts/site-distrib-portal.js',import.meta.url),'utf8');
  const catalogue=JSON.parse(readFileSync(new URL('../src/data/catalogue-projets.json',import.meta.url),'utf8'));
  assert.equal(catalogue.length,50);
  assert.match(page,/import \{catalogueProjects,conceptPackshot\} from/);
  assert.match(page,/conceptPackshot\(product,'card'\)/);
  assert.match(page,/id="distrib-product-visuals"/);
  assert.match(page,/JSON\.stringify\(fenekPreviewVisuals\)/);
  assert.match(js,/sku\?\.productSlug/);
  assert.match(js,/Object\.hasOwn\(visuals,sku\.productSlug\)/);
  assert.match(js,/img\.src=path/);
  assert.match(js,/img\.loading='lazy'/);
  assert.match(js,/img\.addEventListener\('error'/);
  assert.match(js,/path\.startsWith\('\/images\/illustrations\/produits\/'\)/);
  assert.doesNotMatch(js,/application-upgraded|steps\.webp/);
  for(const item of catalogue){
    const filename=item.code==='PROOF-CM-O2P'
      ?'fenek-proof-cm-o2p-sac-20kg-v2.webp'
      :item.slug+(item.gamme==='flow'?'-card':'')+'.webp';
    assert.ok(existsSync(new URL('../public/images/illustrations/produits/'+filename,import.meta.url)),filename);
  }
});

test('private storefront close control has explicit legible contrast and seller wilaya is labelled',()=>{
  const page=readFileSync(new URL('../src/pages/[lang]/espace-distributeur/index.astro',import.meta.url),'utf8');
  const js=readFileSync(new URL('../public/scripts/site-distrib-portal.js',import.meta.url),'utf8');
  assert.match(page,/#distrib-preview-close\.btn\.btn-outline\{[^}]*background:#edf8f3!important;color:#07533e!important/);
  assert.match(page,/#distrib-preview-close\.btn\.btn-outline:hover\{[^}]*color:#064631!important/);
  assert.match(page,/#distrib-preview-close\.btn\.btn-outline:focus-visible/);
  assert.match(js,/catalogueWords\.previewWilaya\+' : '\+company\.wilaya/);
  assert.match(js,/previewWilaya:'الولاية'/);
  assert.match(js,/previewWilaya:'Wilaya'/);
});
