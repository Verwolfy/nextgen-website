import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestGet as readiness} from '../functions/api/site-distrib/admin/catalogue-readiness.js';

const host='https://nextgen-buildingsolutions.com';
const actor='00000000-0000-4000-8000-000000000088';
const token='z'.repeat(110);
const env={
  NEXTGEN_DISTRIB_ENABLED:'true',
  NEXTGEN_DISTRIB_ADMIN_ENABLED:'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+'p'.repeat(40),
  NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:'sb_secret_'+'s'.repeat(40),
};
const req=authorized=>new Request(host+'/api/site-distrib/admin/catalogue-readiness',
  {headers:authorized?{authorization:'Bearer '+token}:{}});
const json=value=>new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}});
async function withFetch(fake,fn){
  const old=globalThis.fetch;globalThis.fetch=fake;
  try{await fn();}finally{globalThis.fetch=old;}
}
const sample={pf_id:'FENEK-BOND-C1T',produit_reel_confirme:false,publie:false,
  statut_technique:'draft',statut_commercial:'valide',
  fiche_technique_validee:false,fds_validee:false};

test('catalogue readiness fails closed without admin feature',async()=>{
  await withFetch(async()=>{throw Error('unexpected network');},async()=>{
    const r=await readiness({request:req(true),env:{...env,NEXTGEN_DISTRIB_ADMIN_ENABLED:undefined}});
    assert.equal(r.status,503);
  });
});

test('no bearer token cannot read catalogue counts',async()=>{
  const r=await readiness({request:req(false),env});
  assert.equal(r.status,401);
});

test('unverified administrator cannot audit catalogue',async()=>{
  await withFetch(async url=>{
    if(new URL(url).pathname==='/auth/v1/user') return json({id:actor,email:'admin@example.invalid',email_confirmed_at:null});
    throw Error('No privileged upstream requests allowed');
  },async()=>{
    const r=await readiness({request:req(true),env});
    assert.equal(r.status,403);
  });
});

test('verified admin receives only readiness counts, no source records',async()=>{
  const paths=[];
  await withFetch(async url=>{
    const path=new URL(url).pathname;paths.push(path);
    if(path==='/auth/v1/user')return json({id:actor,email:'admin@example.invalid',
      email_confirmed_at:'2026-12-07T12:00:00Z'});
    if(path==='/rest/v1/site_distrib_admins')return json([{user_id:actor,role:'network_admin',active:true}]);
    if(path==='/rest/v1/site_produits')return json([sample]);
    if(path==='/rest/v1/site_distrib_autorisations_fenek')return json([]);
    if(path==='/rest/v1/site_distrib_autorisations_sku')return json([]);
    throw Error('unexpected '+path);
  },async()=>{
    const r=await readiness({request:req(true),env});
    assert.equal(r.status,200);
    const data=await r.json();
    assert.deepEqual(data.readiness,{
      totalProducts:1,technicallyValidated:0,commerciallyValidated:1,
      realConfirmed:0,publishedProducts:0,validatedTechnicalSheets:0,
      validatedSafetySheets:0,eligibleProductRecords:0,authorizedProducts:0,
      authorizedSkus:0,
    });
    assert.equal(JSON.stringify(data).includes('FENEK-BOND-C1T'),false);
  });
  assert.deepEqual(paths.slice(0,2),['/auth/v1/user','/rest/v1/site_distrib_admins']);
});
