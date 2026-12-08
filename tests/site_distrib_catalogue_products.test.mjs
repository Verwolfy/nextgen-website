import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestGet as audit} from '../functions/api/site-distrib/admin/catalogue-products.js';

const host='https://nextgen-buildingsolutions.com';
const actor='00000000-0000-4000-8000-000000000088';
const token='x'.repeat(110);
const env={
  NEXTGEN_DISTRIB_ENABLED:'true',
  NEXTGEN_DISTRIB_ADMIN_ENABLED:'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+'p'.repeat(40),
  NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:'sb_secret_'+'s'.repeat(40),
};
const req=(authorized=true)=>new Request(host+'/api/site-distrib/admin/catalogue-products',{
  headers:authorized?{authorization:'Bearer '+token}:{},
});
const json=(data,status=200)=>new Response(JSON.stringify(data),{
  status,headers:{'content-type':'application/json'},
});
async function withFetch(fake,callback){
  const original=globalThis.fetch;
  globalThis.fetch=fake;
  try{await callback();}finally{globalThis.fetch=original;}
}
const eligible={pf_id:'FENEK-FLOW-01',slug:'fenek-flow-01',gamme:'FLOW',
  produit_reel_confirme:true,publie:true,statut_technique:'valide',statut_commercial:'valide',
  fiche_technique_validee:true,fds_validee:true};
const blocked={pf_id:'FENEK-BOND-01',slug:'fenek-bond-01',gamme:'BOND',
  produit_reel_confirme:false,publie:false,statut_technique:'draft',statut_commercial:'valide',
  fiche_technique_validee:false,fds_validee:false};
const responses={
  site_produits:[blocked,eligible],
  site_distrib_autorisations_fenek:[{source_pf_id:eligible.pf_id,sale_authorized:true}],
  sku_conditionnement:[
    {sku_id:'SKU-BOND',pf_id:blocked.pf_id,actif:'OUI'},
    {sku_id:'SKU-FLOW-A',pf_id:eligible.pf_id,actif:'OUI'},
    {sku_id:'SKU-FLOW-INACTIVE',pf_id:eligible.pf_id,actif:'NON'},
  ],
  site_distrib_autorisations_sku:[{source_sku_id:'SKU-FLOW-A',
    source_pf_id:eligible.pf_id,sale_authorized:true}],
};
function fakeFetch(url){
  const path=new URL(url).pathname;
  if(path==='/auth/v1/user')return Promise.resolve(json({
    id:actor,email:'admin@example.invalid',email_confirmed_at:'2026-12-08T12:00:00Z',
  }));
  if(path==='/rest/v1/site_distrib_admins')return Promise.resolve(json([{
    user_id:actor,role:'network_viewer',active:true,
  }]));
  const table=path.split('/').at(-1);
  if(table in responses)return Promise.resolve(json(responses[table]));
  throw Error('Unexpected upstream request '+path);
}
test('catalogue product audit rejects anonymous clients before reading the ERP',async()=>{
  await withFetch(async()=>{throw Error('Unexpected fetch');},async()=>{
    const result=await audit({request:req(false),env});
    assert.equal(result.status,401);
  });
});
test('network viewer can inspect audit without revealing source ERP records or credentials',async()=>{
  await withFetch(fakeFetch,async()=>{
    const result=await audit({request:req(),env});
    assert.equal(result.status,200);
    const data=await result.json();
    assert.deepEqual(data.summary,{
      totalProducts:2,eligible:1,productsAuthorized:1,sellable:1,totalSkus:3,activeSkus:2,
    });
    assert.equal(data.products.length,2);
    const first=data.products.find(p=>p.id===blocked.pf_id);
    assert.equal(first.eligible,false);
    assert.equal(first.checks.commercial,true);
    assert.equal(first.productAuthorized,false);
    assert.deepEqual(first.sku,{total:1,active:1,authorized:0});
    const ready=data.products.find(p=>p.id===eligible.pf_id);
    assert.equal(ready.sellable,true);
    assert.deepEqual(ready.sku,{total:2,active:1,authorized:1});
    assert.equal(JSON.stringify(data).includes('sb_secret_'),false);
  });
});
test('incomplete product feeds are rejected instead of presenting misleading totals',async()=>{
  await withFetch(async url=>{
    const path=new URL(url).pathname;
    if(path==='/rest/v1/site_produits')return json(Array.from({length:501},()=>eligible));
    return fakeFetch(url);
  },async()=>{
    const result=await audit({request:req(),env});
    assert.equal(result.status,503);
    assert.equal((await result.json()).code,'CATALOGUE_AUDIT_INCOMPLETE');
  });
});
