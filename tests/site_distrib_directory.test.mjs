import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {onRequestGet as directory} from '../functions/api/site-distrib/directory.js';
const host='https://nextgen-buildingsolutions.com';
const request=new Request(host+'/api/site-distrib/directory');
const key='sb_publishable_'+'p'.repeat(40);
const secret='sb_secret_'+'s'.repeat(40);
const env={
  NEXTGEN_DISTRIB_ENABLED:'true',
  NEXTGEN_DISTRIB_PUBLIC_DIRECTORY_ENABLED:'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:key,
  NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:secret,
};
const json=x=>new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}});
async function mockFetch(fake,fn){
  const saved=globalThis.fetch;globalThis.fetch=fake;
  try{await fn();}finally{globalThis.fetch=saved;}
}
test('public directory is disabled without its independent feature gate or server key',async()=>{
  await mockFetch(async()=>{throw Error('No upstream expected')},async()=>{
    assert.equal((await directory({request,env:{...env,NEXTGEN_DISTRIB_PUBLIC_DIRECTORY_ENABLED:undefined}})).status,503);
    assert.equal((await directory({request,env:{...env,NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:undefined}})).status,503);
  });
});
test('only approved visible sellers and their public details are returned',async()=>{
  const values=[
    {slug:'partner-bouira',business_name:'Partner Bouira',wilaya:'Bouira',commune:'Lakhdaria',
      status:'approved',visible:true,public_email:'contact@example.invalid',public_phone:'+213 123456789',
      rc:'private-rc',nif:'private-nif',id:'private-id'},
    {slug:'seller-suspended',business_name:'Suspended Seller',wilaya:'Alger',
      status:'suspended',visible:false,public_phone:'private-phone'},
  ];
  await mockFetch(async(url,options)=>{
    const uri=new URL(url);
    assert.equal(options.headers.apikey,secret);
    assert.equal(options.headers.authorization,undefined);
    if(uri.pathname==='/rest/v1/site_distrib_profils_boutique'
      ||uri.pathname==='/rest/v1/site_distrib_boutiques_versions_publiques')return json([]);
    assert.equal(uri.pathname,'/rest/v1/site_distrib_distributeurs');
    assert.equal(uri.searchParams.get('status'),'eq.approved');
    assert.equal(uri.searchParams.get('visible'),'eq.true');
    return json(values);
  },async()=>{
    const response=await directory({request,env});
    assert.equal(response.status,200);
    assert.match(response.headers.get('cache-control'),/no-store/);
    const result=await response.json();
    assert.deepEqual(result.distributors,[{
      slug:'partner-bouira',name:'Partner Bouira',wilaya:'Bouira',commune:'Lakhdaria',
      phone:'+213 123456789',email:'contact@example.invalid',
    }]);
    assert.doesNotMatch(JSON.stringify(result),/private-rc|private-nif|private-id|private-phone|seller-suspended/);
  });
});
test('empty approved distributor directory is a successful empty list',async()=>{
  await mockFetch(async()=>json([]),async()=>{
    const response=await directory({request,env});
    assert.equal(response.status,200);
    assert.deepEqual((await response.json()).distributors,[]);
  });
});
test('excess or malformed upstream responses fail closed',async()=>{
  await mockFetch(async()=>json(Array.from({length:501},()=>({slug:'a',business_name:'A A',status:'approved',visible:true}))),async()=>{
    assert.equal((await directory({request,env})).status,503);
  });
  await mockFetch(async()=>json([{slug:'bad slug',business_name:'Bad Seller',status:'approved',visible:true}]),async()=>{
    assert.equal((await directory({request,env})).status,503);
  });
});
test('trilingual public distributor directory, seller shop and private portal share safe paths',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  const landing=read('src/pages/[lang]/[section].astro');
  const store=read('src/pages/[lang]/distributeurs/boutique/index.astro');
  const partner=read('src/pages/[lang]/espace-distributeur/index.astro');
  const directoryJS=read('public/scripts/site-distrib-directory.js');
  const partnerJS=read('public/scripts/site-distrib-portal.js');
  assert.ok(landing.includes('ng-public-distributors'));
  assert.ok(landing.includes('ng-directory-wilaya'));
  assert.ok(landing.includes('site-distrib-directory.js'));
  assert.ok(store.includes('ng-public-shop'));
  assert.ok(directoryJS.includes('encodeURIComponent(s)'));
  assert.ok(directoryJS.includes('public-catalogue'));
  assert.ok(partner.includes('distrib-panel-home'));
  assert.ok(partner.includes('distrib-panel-products'));
  assert.ok(partner.includes('distrib-panel-orders'));
  assert.ok(partner.includes('distrib-panel-company'));
  assert.ok(partnerJS.includes('refreshSummary'));
  assert.ok(partnerJS.includes('openPanel'));
  assert.ok(partnerJS.includes('distrib-public-store'));
  assert.ok(partnerJS.includes("'/boutique/'+encodeURIComponent(company.slug)+'/'") );
  assert.ok(directoryJS.includes("'/'+lang+'/boutique/'+encodeURIComponent(s)+'/'") );
  for(const language of ['fr:','ar:','en:'])assert.ok(landing.includes(language));
  assert.doesNotMatch(directoryJS,/sb_secret_|service_role|auth\.users|localStorage/);
});

test('public boutique uses store location and a clear empty-catalogue state without exposing private offers',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  const storefront=read('src/pages/[lang]/distributeurs/boutique/index.astro');
  const js=read('public/scripts/site-distrib-directory.js');
  assert.match(js,/const shopLocation=\[place\.commune,place\.wilaya\]/);
  assert.match(js,/region\.textContent=shopLocation\|\|locationOf\(seller\)/);
  assert.match(js,/baseAddress\.toLocaleLowerCase\(\)\.includes/);
  assert.match(js,/brandSelect\.closest\('label'\)\.hidden=items\.length===0/);
  assert.match(js,/status\.classList\.toggle\('shop-empty-state',visible\.length===0\)/);
  assert.match(storefront,/\.shop-brand-filter\[hidden\]\{display:none!important\}/);
  assert.match(storefront,/v=20261211-third-party-i18n/);
});

test('approved store logo and actual store region appear consistently in directory and wilaya search',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  const page=read('src/pages/[lang]/[section].astro');
  const js=read('public/scripts/site-distrib-directory.js');
  assert.match(page,/v=20261211-directory-cover/);
  assert.match(page,/\.directory-logo-image\)\{width:100%;height:100%;object-fit:contain/);
  assert.match(js,/const regionOf=s=>s\.shop\?\.wilaya\|\|s\.wilaya/);
  assert.match(js,/sellers\.map\(regionOf\)/);
  assert.match(js,/regionOf\(s\)===w/);
  assert.match(js,/locationOf\(seller\)\|\|'Algérie'/);
  assert.match(js,/logo\.replaceChildren\(img\)/);
  assert.match(js,/img\.addEventListener\('error'/);
});

test('public directory exposes only valid seller contact channels and directions to saved shop GPS',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  const js=read('public/scripts/site-distrib-directory.js');
  const page=read('src/pages/[lang]/[section].astro');
  assert.match(js,/function validGps\(shop\)/);
  assert.match(js,/shop\.latitude===null\|\|shop\.longitude===null/);
  assert.match(js,/Number\.isFinite\(lat\)&&Number\.isFinite\(lon\)/);
  assert.match(js,/function addPublicContactActions\(container,seller\)/);
  assert.match(js,/addPublicContactActions\(actions,seller\)/);
  assert.match(js,/https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
  assert.match(js,/https:\/\/wa\.me\//);
  assert.match(js,/trustedSocial\(value,kind\)/);
  assert.match(js,/a\.rel='noopener noreferrer'/);
  assert.match(js,/else directions\.removeAttribute\('href'\)/);
  assert.match(page,/\.directory-action-link/);
  assert.match(page,/\.directory-card-cover/);
  assert.match(js,/trustedImage\(seller\.coverUrl\)/);
  assert.match(js,/cover\.setAttribute\('aria-hidden','true'\)/);
  assert.match(page,/v=20261211-directory-cover/);
});


test('seller-scoped directory checks slug server-side and reads only one approved store',async()=>{
  const wanted='partner-bouira',paths=[];
  const merchant={id:'merchant-1',slug:wanted,business_name:'Partner Bouira',
    wilaya:'Bouira',commune:'Lakhdaria',status:'approved',visible:true,
    public_email:'seller@example.invalid',public_phone:'0123456789'};
  await mockFetch(async(url)=>{
    const u=new URL(url),table=u.pathname.split('/').pop();paths.push(u.toString());
    if(table==='site_distrib_distributeurs'){
      assert.equal(u.searchParams.get('slug'),'eq.'+wanted);
      return json([merchant]);
    }
    assert.equal(u.searchParams.get('distributor_id'),'eq.merchant-1');
    if(table==='site_distrib_profils_boutique')return json([{
      distributor_id:'merchant-1',review_status:'draft',publication_requested:true,
      contact_phone:'private-new-phone',description_fr:'Private pending edit',
    }]);
    if(table==='site_distrib_boutiques_versions_publiques')return json([{
      distributor_id:'merchant-1',
      profile:{contact_phone:'0212345678',description_fr:'Magasin agréé'},
      point:{address:'Adresse magasin',commune:'Lakhdaria',wilaya:'Bouira'},
    }]);
    throw Error('Unexpected table');
  },async()=>{
    const response=await directory({request:new Request(host+'/api/site-distrib/directory?seller='+wanted),env});
    assert.equal(response.status,200);
    const data=await response.json();
    assert.equal(data.distributors.length,1);
    assert.equal(data.distributors[0].slug,wanted);
    assert.equal(data.distributors[0].shop.address,'Adresse magasin');
    assert.equal(data.distributors[0].phone,'0212345678');
    assert.equal(data.distributors[0].description.fr,'Magasin agréé');
    assert.doesNotMatch(JSON.stringify(data),/private-new-phone|Private pending edit/);
    assert.equal(paths.length,3);
  });
});

test('seller slug is strictly validated before any public Supabase request',async()=>{
  await mockFetch(async()=>{throw Error('invalid slug must not reach database');},async()=>{
    for(const slug of ['bad%20slug','%2e%2e','%5Bany%5D','a'.repeat(91),'']){
      const response=await directory({
        request:new Request(host+'/api/site-distrib/directory?seller='+slug),env});
      assert.equal(response.status,400,slug);
      assert.equal((await response.json()).code,'INVALID_SELLER');
    }
  });
});

test('missing selected seller returns empty directory without requesting private shop tables',async()=>{
  const paths=[];
  await mockFetch(async(url)=>{paths.push(new URL(url).pathname.split('/').pop());return json([]);},async()=>{
    const response=await directory({
      request:new Request(host+'/api/site-distrib/directory?seller=unlisted'),env});
    assert.equal(response.status,200);
    assert.deepEqual((await response.json()).distributors,[]);
    assert.deepEqual(paths,['site_distrib_distributeurs']);
  });
});
