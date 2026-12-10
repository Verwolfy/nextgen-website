import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestGet} from '../functions/api/site-distrib/admin/draft-review.js';

const host='https://nextgen-buildingsolutions.com';
const actor='00000000-0000-4000-8000-000000000099';
const distributor='00000000-0000-4000-8000-000000000077';
const token='t'.repeat(110);
const env={
  NEXTGEN_DISTRIB_ENABLED:'true',
  NEXTGEN_DISTRIB_ADMIN_ENABLED:'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+'p'.repeat(40),
  NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:'sb_secret_'+'s'.repeat(40),
};
const req=(auth=true)=>new Request(host+'/api/site-distrib/admin/draft-review',{
  headers:auth?{authorization:'Bearer '+token}:{},
});
const json=(data,status=200)=>new Response(JSON.stringify(data),{
  status,headers:{'content-type':'application/json'},
});
const products=[
  {pf_id:'FENEK-BOND C1T',gamme:'bond',produit_reel_confirme:false,publie:false,
    statut_technique:'draft',statut_commercial:'draft',fiche_technique_validee:false,fds_validee:false},
  {pf_id:'FENEK-FLOW AC',gamme:'flow',produit_reel_confirme:true,publie:true,
    statut_technique:'valide',statut_commercial:'valide',fiche_technique_validee:true,fds_validee:true},
];
const data={
  site_distrib_brouillons_offres:[
    {distributor_id:distributor,fenek_sku_id:'SKU-BOND',price_on_request:true,
      stock_status:'in_stock',updated_at:'2026-12-10T07:00:00Z'},
    {distributor_id:distributor,fenek_sku_id:'SKU-FLOW',price_on_request:false,
      stock_status:'on_request',updated_at:'2026-12-10T08:00:00Z'},
  ],
  site_distrib_distributeurs:[{id:distributor,business_name:'ETS BENAMARA & FILS',status:'approved',visible:true}],
  sku_conditionnement:[
    {sku_id:'SKU-BOND',pf_id:'FENEK-BOND C1T',actif:'OUI'},
    {sku_id:'SKU-FLOW',pf_id:'FENEK-FLOW AC',actif:'OUI'},
  ],
  site_produits:products,
  site_distrib_autorisations_fenek:[{source_pf_id:'FENEK-FLOW AC',sale_authorized:true}],
  site_distrib_autorisations_sku:[{source_sku_id:'SKU-FLOW',source_pf_id:'FENEK-FLOW AC',sale_authorized:true}],
};
async function withFetch(mock,cb){
  const original=globalThis.fetch;
  globalThis.fetch=mock;
  try{await cb();}finally{globalThis.fetch=original;}
}
const mocked=(override={})=>async (url,options={})=>{
  const path=new URL(url).pathname;
  if(path==='/auth/v1/user')return json({
    id:actor,email:'admin@example.invalid',email_confirmed_at:'2026-12-09T00:00:00Z'});
  if(path==='/rest/v1/site_distrib_admins')return json([
    {user_id:actor,role:'network_viewer',active:true}]);
  const table=path.split('/').at(-1);
  if(table in data){
    assert.equal(options.method||'GET','GET','Review endpoint never writes to Supabase');
    return json(table in override?override[table]:data[table]);
  }
  throw Error('Unexpected upstream '+path);
};

test('draft review is protected from anonymous access before all ERP reads',async()=>{
  await withFetch(async()=>{throw Error('unexpected request');},async()=>{
    const r=await onRequestGet({request:req(false),env});
    assert.equal(r.status,401);
  });
});
test('authenticated network viewer sees only review metadata; cannot publish or approve',async()=>{
  await withFetch(mocked(),async()=>{
    const r=await onRequestGet({request:req(),env});
    assert.equal(r.status,200);
    const result=await r.json();
    assert.deepEqual(result.summary,{total:2,checksComplete:1,checksRequired:1});
    assert.equal(result.drafts[0].reviewState,'checks_required');
    assert.equal(result.drafts[1].reviewState,'checks_complete');
    assert.equal(result.drafts[0].distributor,'ETS BENAMARA & FILS');
    assert.ok(!JSON.stringify(result).includes('sb_secret_'));
    for(const field of ['publication_status','unit_price_dzd','stock_quantity','minimum_quantity'])
      assert.equal(field in result.drafts[0],false);
    assert.equal('publish' in result,false);
  });
});
test('missing upstream or capped review lists fail closed',async()=>{
  await withFetch(mocked({site_distrib_brouillons_offres:Array.from({length:201},
    ()=>data.site_distrib_brouillons_offres[0])}),async()=>{
    const r=await onRequestGet({request:req(),env});
    assert.equal(r.status,503);
    assert.equal((await r.json()).code,'DRAFT_REVIEW_INCOMPLETE');
  });
  await withFetch(mocked({sku_conditionnement:{invalid:true}}),async()=>{
    const r=await onRequestGet({request:req(),env});
    assert.equal(r.status,503);
  });
});
test('review cannot be accessed when the admin gate is disabled',async()=>{
  await withFetch(async()=>{throw Error('unexpected request');},async()=>{
    const r=await onRequestGet({request:req(),env:{...env,NEXTGEN_DISTRIB_ADMIN_ENABLED:'false'}});
    assert.equal(r.status,503);
  });
});
