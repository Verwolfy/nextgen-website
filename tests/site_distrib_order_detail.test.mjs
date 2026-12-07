import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestGet as detail} from '../functions/api/site-distrib/order-detail.js';

const HOST='https://nextgen-buildingsolutions.com';
const memberId='00000000-0000-4000-8000-000000000123';
const a='00000000-0000-4000-8000-000000000001';
const b='00000000-0000-4000-8000-000000000002';
const orderId='00000000-0000-4000-8000-000000000003';
const token='t'.repeat(100);
const env={
  NEXTGEN_DISTRIB_ENABLED:'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+'p'.repeat(40),
};
const request=(distributor=a,order=orderId,authorized=true)=>new Request(
  HOST+'/api/site-distrib/order-detail?distributor_id='+distributor+'&order_id='+order,
  {headers:authorized?{authorization:'Bearer '+token}:{}},
);
const json=x=>new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}});
async function mock(fn,work) {
  const saved=globalThis.fetch;globalThis.fetch=fn;
  try{await work();}finally{globalThis.fetch=saved;}
}
function server(role='sales',belongs=true) {
  const paths=[];
  const fetch=async(url)=>{
    const u=new URL(url),p=u.pathname;
    paths.push(p);
    if(p==='/auth/v1/user')return json({id:memberId});
    if(p==='/rest/v1/site_distrib_membres')return json([{distributor_id:a,role,active:true}]);
    if(p==='/rest/v1/site_distrib_distributeurs')return json([{id:a,business_name:'Seller A',status:'approved',visible:true}]);
    if(p==='/rest/v1/site_distrib_commandes'){
      assert.equal(u.searchParams.get('distributor_id'),'eq.'+a);
      assert.equal(u.searchParams.get('id'),'eq.'+orderId);
      return json(belongs?[{id:orderId,order_number:'NG-001',status:'submitted',currency:'DZD',submitted_total_dzd:2500}]:[]);
    }
    if(p==='/rest/v1/site_distrib_lignes_commande') {
      assert.equal(u.searchParams.get('distributor_id'),'eq.'+a);
      assert.equal(u.searchParams.get('order_id'),'eq.'+orderId);
      return json([{id:'line-1',item_reference_snapshot:'FENEK-A',
        item_name_snapshot:'Product',packaging_snapshot:'25 kg',quantity:2,
        unit_price_dzd_snapshot:1250,line_total_dzd_snapshot:2500}]);
    }
    throw Error('Unexpected '+p);
  };
  return {fetch,paths};
}
test('fails closed without portal enablement or bearer token',async()=>{
  assert.equal((await detail({request:request(),env:{}})).status,503);
  assert.equal((await detail({request:request(a,orderId,false),env})).status,401);
});
test('invalid or cross-seller order reference is refused before order fetch',async()=>{
  const s=server();
  await mock(s.fetch,async()=>{
    assert.equal((await detail({request:request(a,'invalid'),env})).status,400);
    assert.equal((await detail({request:request(b),env})).status,403);
  });
  assert.equal(s.paths.includes('/rest/v1/site_distrib_commandes'),false);
});
test('catalog editor cannot inspect order details',async()=>{
  const s=server('catalog_editor');
  await mock(s.fetch,async()=>{
    assert.equal((await detail({request:request(),env})).status,403);
  });
  assert.equal(s.paths.includes('/rest/v1/site_distrib_commandes'),false);
});
test('an absent seller-scoped order cannot disclose lines',async()=>{
  const s=server('sales',false);
  await mock(s.fetch,async()=>{
    assert.equal((await detail({request:request(),env})).status,404);
  });
  assert.equal(s.paths.includes('/rest/v1/site_distrib_lignes_commande'),false);
});
test('returns only scoped order and line snapshots without buyer contact',async()=>{
  const s=server();
  await mock(s.fetch,async()=>{
    const r=await detail({request:request(),env});
    assert.equal(r.status,200);
    const value=await r.json();
    assert.equal(value.order.order_number,'NG-001');
    assert.equal(value.lines.length,1);
    assert.equal(value.order.contact_name,undefined);
    assert.equal(value.order.tracking_token_hash,undefined);
    assert.equal(value.lines[0].line_total_dzd_snapshot,2500);
  });
  assert.ok(s.paths.includes('/rest/v1/site_distrib_lignes_commande'));
});
