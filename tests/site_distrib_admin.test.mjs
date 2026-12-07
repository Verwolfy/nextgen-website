import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet as me } from '../functions/api/site-distrib/admin/me.js';
import { onRequestGet as network } from '../functions/api/site-distrib/admin/network.js';
import { onRequestGet as members } from '../functions/api/site-distrib/admin/members.js';
import { onRequestGet as audit } from '../functions/api/site-distrib/admin/audit.js';
import { onRequestPost as create } from '../functions/api/site-distrib/admin/create.js';
import { onRequestPost as status } from '../functions/api/site-distrib/admin/status.js';
import { onRequestPost as assign } from '../functions/api/site-distrib/admin/assign.js';
import { onRequestPost as revoke } from '../functions/api/site-distrib/admin/revoke.js';

const HOST='https://nextgen-buildingsolutions.com', key='sb_publishable_'+'x'.repeat(45), secret='sb_secret_'+'y'.repeat(45);
const actor='00000000-0000-4000-8000-000000000088';
const seller='00000000-0000-4000-8000-000000000099';
const buyer='00000000-0000-4000-8000-000000000077';
const token='z'.repeat(125);
const env={
  NEXTGEN_DISTRIB_ENABLED:'true',
  NEXTGEN_DISTRIB_ADMIN_ENABLED:'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:key,
  NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:secret,
  NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET:'s'.repeat(45),
  NEXTGEN_DISTRIB_LIMIT_SERVICE:{fetch:async(_url,options)=>{
    const data=JSON.parse(options.body);
    assert.equal(data.scope,'admin');
    assert.equal(data.key,actor);
    return response({allow:true});
  }},
};
function request(path,method='GET',body,origin=HOST){
  return new Request(HOST+'/api/site-distrib/admin/'+path,{
    method,
    headers:{authorization:'Bearer '+token,...(method==='POST'?{origin,'content-type':'application/json'}:{})},
    body:body===undefined?undefined:JSON.stringify(body),
  });
}
function response(v,status=200){return new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json'}});}
async function withMock(mock,fn){
  const old=globalThis.fetch;
  globalThis.fetch=mock;
  try{await fn();}finally{globalThis.fetch=old;}
}
function upstream(role='network_admin'){
  const calls=[];
  const mock=async (url,opts={})=>{
    const path=new URL(url).pathname;
    calls.push({path,apiKey:opts.headers?.apikey,authorization:opts.headers?.authorization,body:opts.body?JSON.parse(opts.body):null});
    if(path==='/auth/v1/user')return response({id:actor,email:'admin@example.invalid',email_confirmed_at:'2026-12-07T10:00:00Z'});
    if(path==='/rest/v1/site_distrib_admins')return response([{user_id:actor,role,active:true}]);
    if(path==='/rest/v1/site_distrib_distributeurs')return response([
      {id:seller,slug:'pilot-seller',business_name:'Pilot Seller',status:'pending',visible:false}
    ]);
    if(path==='/rest/v1/site_distrib_membres')return response([
      {distributor_id:seller,user_id:buyer,role:'sales',active:true}
    ]);
    if(path==='/rest/v1/site_distrib_journal_admin')return response([
      {actor_user_id:actor,distributor_id:seller,action:'distributor_created'}
    ]);
    if(path.includes('/rest/v1/rpc/site_distrib_admin_creer_distributeur'))return response(seller);
    if(path.includes('/rest/v1/rpc/site_distrib_admin_statut_distributeur'))return response(true);
    if(path.includes('/rest/v1/rpc/site_distrib_admin_lier_invitation'))return response(buyer);
    if(path.includes('/rest/v1/rpc/site_distrib_admin_revoquer_membre'))return response(true);
    throw Error('Unexpected URL '+url);
  };
  return {calls,mock};
}
test('admin APIs require separate enabled flag', async()=>{
  await withMock(async()=>{throw Error('Must not connect');},async()=>{
    for(const fn of [me,network,members,audit]){
      const out=await fn({request:request('network'),env:{...env,NEXTGEN_DISTRIB_ADMIN_ENABLED:undefined}});
      assert.equal(out.status,503);
    }
    for(const fn of [create,status,assign,revoke]){
      const out=await fn({request:request('create','POST',{}),env:{...env,NEXTGEN_DISTRIB_ADMIN_ENABLED:undefined}});
      assert.equal(out.status,503);
    }
  });
});
test('unverified Auth identity cannot access admin data or mutations',async()=>{
  const calls=[];
  await withMock(async(url)=>{
    const path=new URL(url).pathname;
    calls.push(path);
    if(path==='/auth/v1/user')return response({id:actor,email:'admin@example.invalid',email_confirmed_at:null});
    throw Error('Privileged access must not occur');
  },async()=>{
    const denied=await network({request:request('network'),env});
    assert.equal(denied.status,403);
    assert.equal((await denied.json()).code,'ADMIN_IDENTITY_UNVERIFIED');
    const write=await create({request:request('create','POST',{
      slug:'test-company',businessName:'Test Company',legalName:'Test Company',wilaya:'Alger'
    }),env});
    assert.equal(write.status,403);
  });
  assert.deepEqual(calls,['/auth/v1/user','/auth/v1/user']);
});
test('admin APIs require Auth token',async()=>{
  const r=new Request(HOST+'/api/site-distrib/admin/me');
  assert.equal((await me({request:r,env})).status,401);
});
test('network viewer can see network but cannot mutate it',async()=>{
  const u=upstream('network_viewer');
  await withMock(u.mock,async()=>{
    assert.equal((await me({request:request('me'),env})).status,200);
    const out=await network({request:request('network'),env});
    assert.equal(out.status,200);
    assert.equal((await out.json()).distributors.length,1);
    const denied=await create({request:request('create','POST',{
      slug:'x-y',businessName:'Existing',legalName:'Existing',wilaya:'Alger'
    }),env});
    assert.equal(denied.status,403);
    assert.equal(u.calls.filter(x=>x.path.startsWith('/rest/v1/rpc')).length,0);
  });
});
test('admin read authenticates with publishable key, then uses server secret',async()=>{
  const u=upstream();
  await withMock(u.mock,async()=>{
    const out=await network({request:request('network'),env});
    assert.equal(out.status,200);
    assert.deepEqual(u.calls.map(x=>x.apiKey),[key,key,secret]);
    assert.equal(u.calls[2].authorization,undefined);
  });
});
test('create inserts pending distributor using privileged atomic RPC',async()=>{
  const u=upstream();
  await withMock(u.mock,async()=>{
    const out=await create({request:request('create','POST',{
      slug:'partner-bouira',businessName:'Partenaire Bouira',legalName:'Entreprise Bouira',
      wilaya:'Bouira',rc:'12AB',nif:'12345',
    }),env});
    assert.equal(out.status,201);
    assert.equal((await out.json()).status,'pending');
    const called=u.calls.find(x=>x.path.endsWith('/site_distrib_admin_creer_distributeur'));
    assert.equal(called.apiKey,secret);
    assert.equal(called.body.p_actor,actor);
    assert.equal(called.body.p_slug,'partner-bouira');
  });
});
test('approval fails without explicit verification',async()=>{
  const u=upstream();
  await withMock(u.mock,async()=>{
    const out=await status({request:request('status','POST',{
      distributorId:seller,status:'approved',legalCheck:false,
    }),env});
    assert.equal(out.status,400);
    assert.equal(u.calls.filter(x=>x.path.startsWith('/rest/v1/rpc')).length,0);
  });
});
test('suspension of distributor records server verified action',async()=>{
  const u=upstream();
  await withMock(u.mock,async()=>{
    const out=await status({request:request('status','POST',{
      distributorId:seller,status:'suspended',legalCheck:false,
    }),env});
    assert.equal(out.status,200);
    assert.equal(u.calls.find(x=>x.path.endsWith('site_distrib_admin_statut_distributeur')).body.p_distributor,seller);
  });
});
test('write operations require matching origin and a rate limiter',async()=>{
  const body={slug:'partner',businessName:'Partner',legalName:'Partner',wilaya:'Bouira'};
  const origin=request('create','POST',body,'https://attacker.example');
  await withMock(async()=>{throw Error('No request');},async()=>{
    assert.equal((await create({request:origin,env})).status,403);
  });
  const u=upstream();
  await withMock(u.mock,async()=>{
    const req=request('create','POST',body);
    const out=await create({request:req,env:{...env,NEXTGEN_DISTRIB_LIMIT_SERVICE:undefined}});
    assert.equal(out.status,503);
    assert.equal(u.calls.filter(x=>x.path.startsWith('/rest/v1/rpc')).length,0);
  });
});
test('existing invited user can be linked; email/uuid are validated before RPC',async()=>{
  const u=upstream();
  await withMock(u.mock,async()=>{
    const body={distributorId:seller,email:'seller@example.org',userId:buyer,role:'sales'};
    const resp=await assign({request:request('assign','POST',body),env});
    assert.equal(resp.status,201);
    const call=u.calls.find(x=>x.path.endsWith('site_distrib_admin_lier_invitation'));
    assert.equal(call.body.p_user_id,buyer);
    const invalid=await assign({request:request('assign','POST',{...body,role:'network_admin'}),env});
    assert.equal(invalid.status,400);
  });
});
test('revocation always uses admin identity and server-side RPC',async()=>{
  const u=upstream();
  await withMock(u.mock,async()=>{
    const resp=await revoke({request:request('revoke','POST',{distributorId:seller,userId:buyer}),env});
    assert.equal(resp.status,200);
    const call=u.calls.find(x=>x.path.endsWith('site_distrib_admin_revoquer_membre'));
    assert.equal(call.body.p_actor,actor);
  });
});
test('an anonymous caller cannot read audit and memberships',async()=>{
  for(const fn of [members,audit]){
    const r=new Request(HOST+'/api/site-distrib/admin/members?distributor_id='+seller);
    assert.equal((await fn({request:r,env})).status,401);
  }
});
