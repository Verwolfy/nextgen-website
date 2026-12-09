import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost as invite } from '../functions/api/site-distrib/admin/invite.js';
import { onRequestPost as activate } from '../functions/api/site-distrib/activate.js';
import { onRequestGet as adminMe } from '../functions/api/site-distrib/admin/me.js';

const HOST = 'https://nextgen-buildingsolutions.com';
const admin = '00000000-0000-4000-8000-000000000101';
const collaborator = '00000000-0000-4000-8000-000000000202';
const seller = '00000000-0000-4000-8000-000000000303';
const invitation = '00000000-0000-4000-8000-000000000404';
const token = 't'.repeat(170);
const secret = 'sb_secret_' + 's'.repeat(48);
const pub = 'sb_publishable_' + 'p'.repeat(48);
const EMAIL = 'employee@example.org';
const env = {
  NEXTGEN_DISTRIB_ENABLED:'true',
  NEXTGEN_DISTRIB_ADMIN_ENABLED:'true',
  NEXTGEN_DISTRIB_AUTO_INVITES_ENABLED:'true',
  NEXTGEN_DISTRIB_INVITE_ACTIVATION_ENABLED:'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:pub,
  NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:secret,
  NEXTGEN_DISTRIB_RATE_SALT:'r'.repeat(42),
  NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET:'l'.repeat(42),
  NEXTGEN_DISTRIB_LIMIT_SERVICE:{fetch:async(_url,opts)=>{
    assert.equal(opts.headers.authorization, 'Bearer '+'l'.repeat(42));
    return new Response(JSON.stringify({allow:true}),{status:200});
  }},
};
const data = { distributorId:seller,email:EMAIL,role:'sales',lang:'ar' };
function req(path,body,options={}){
  return new Request(HOST+'/api/site-distrib/'+path,{
    method:'POST',
    headers:{origin:options.origin||HOST,'content-type':'application/json',
      authorization:'Bearer '+token},
    body:JSON.stringify(body),
  });
}
function resp(value,status=200) {
  return new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json'}});
}
async function mockFetch(fake,fn){
  const backup=globalThis.fetch;globalThis.fetch=fake;
  try{await fn();}finally{globalThis.fetch=backup;}
}
function server(state={}){
  const calls=[];
  const fetch=async (url,options={})=>{
    const u=new URL(url), p=u.pathname;
    calls.push({path:p,method:options.method||'GET',
      apiKey:options.headers?.apikey,bearer:options.headers?.authorization,
      body:options.body?JSON.parse(options.body):null, query:u.searchParams});
    if(p==='/auth/v1/user'&&options.method==='PUT')return resp({id:collaborator});
    if(p==='/auth/v1/user')return resp({id:state.activate?collaborator:admin,
      email:EMAIL,email_confirmed_at:'2026-12-07T10:00:00Z'});
    if(p==='/rest/v1/site_distrib_admins')return resp([{user_id:admin,role:state.viewer?'network_viewer':'network_admin',active:true}]);
    if(p==='/rest/v1/site_distrib_membres')return resp([{distributor_id:seller,role:'sales',active:true}]);
    if(p==='/rest/v1/site_distrib_distributeurs')return resp(state.unapproved ? [] : [{id:seller,status:'approved',visible:true}]);
    if(p==='/auth/v1/invite')return resp({id:collaborator,email:EMAIL});
    if(p==='/rest/v1/rpc/site_distrib_admin_lier_invitation')return resp(invitation);
    throw new Error('Unexpected upstream '+url);
  };
  return {calls,fetch};
}
test('invitation flags fail closed without invoking Supabase',async()=>{
  await mockFetch(async()=>{throw Error('No upstream allowed');}, async()=>{
    const r=await invite({request:req('admin/invite',data),
      env:{...env,NEXTGEN_DISTRIB_AUTO_INVITES_ENABLED:undefined}});
    assert.equal(r.status,503);
    const activateR=await activate({request:req('activate',{password:'StrongPassphrase2026!'}),
      env:{...env,NEXTGEN_DISTRIB_INVITE_ACTIVATION_ENABLED:undefined}});
    assert.equal(activateR.status,503);
  });
});
test('only a network_admin can send an invitation',async()=>{
  const fake=server({viewer:true});
  await mockFetch(fake.fetch,async()=>{
    const r=await invite({request:req('admin/invite',data),env});
    assert.equal(r.status,403);
    assert.equal(fake.calls.some(x=>x.path==='/auth/v1/invite'),false);
  });
});
test('no email can be sent to a pending distributor',async()=>{
  const fake=server({unapproved:true});
  await mockFetch(fake.fetch,async()=>{
    const r=await invite({request:req('admin/invite',data),env});
    assert.equal(r.status,409);
    assert.equal(fake.calls.some(x=>x.path==='/auth/v1/invite'),false);
  });
});
test('authorized invite uses secret apikey ONLY and links Auth user to seller via audited RPC',async()=>{
  const fake=server();
  await mockFetch(fake.fetch,async()=>{
    const r=await invite({request:req('admin/invite',data),env});
    assert.equal(r.status,201);
    assert.deepEqual(await r.json(),{ok:true,invitationId:invitation,status:'sent'});
    const sent=fake.calls.find(x=>x.path==='/auth/v1/invite');
    assert.equal(sent.apiKey,secret);
    assert.equal(sent.bearer,undefined);
    assert.equal(sent.query.get('redirect_to'),
      'https://nextgen-buildingsolutions.com/fr/');
    assert.equal(sent.body.email,EMAIL);
    const rpc=fake.calls.find(x=>x.path.endsWith('/site_distrib_admin_lier_invitation'));
    assert.equal(rpc.apiKey,secret);
    assert.equal(rpc.bearer,undefined);
    assert.equal(rpc.body.p_actor,admin);
    assert.equal(rpc.body.p_user_id,collaborator);
    assert.equal(rpc.body.p_distributor,seller);
  });
});
test('invalid role, emails and redirect languages never trigger emails',async()=>{
  const fake=server();
  await mockFetch(fake.fetch,async()=>{
    for(const bad of [
      {...data,role:'network_admin'},
      {...data,email:'not-an-email'},
      {...data,lang:'../../fake'},
      {...data,distributorId:'bad-id'}
    ]) {
      const r=await invite({request:req('admin/invite',bad),env});
      assert.equal(r.status,400);
    }
    assert.equal(fake.calls.some(x=>x.path==='/auth/v1/invite'),false);
  });
});
test('invite activation validates JWT membership and approved seller before changing password',async()=>{
  const fake=server({activate:true});
  await mockFetch(fake.fetch,async()=>{
    const r=await activate({request:req('activate',{password:'LongDistinctPassword#2026'}),env});
    assert.equal(r.status,200);
    assert.deepEqual(await r.json(),{ok:true,status:'password_set'});
    const updated=fake.calls.find(x=>x.path==='/auth/v1/user'&&x.method==='PUT');
    assert.equal(updated.apiKey,pub);
    assert.equal(updated.bearer,'Bearer '+token);
    assert.equal(updated.body.password,'LongDistinctPassword#2026');
  });
});
test('activation refuses unapproved seller before writing password',async()=>{
  const fake=server({activate:true,unapproved:true});
  await mockFetch(fake.fetch,async()=>{
    const r=await activate({request:req('activate',{password:'LongDistinctPassword#2026'}),env});
    assert.equal(r.status,403);
    assert.equal(fake.calls.some(x=>x.path==='/auth/v1/user'&&x.method==='PUT'),false);
  });
});
test('activation refuses insufficient password and external origin',async()=>{
  const fake=server({activate:true});
  await mockFetch(fake.fetch,async()=>{
    const short=await activate({request:req('activate',{password:'short'}),env});
    assert.equal(short.status,400);
    const external=await activate({request:req('activate',{password:'LongDistinctPassword#2026'},
      {origin:'https://attacker.invalid'}),env});
    assert.equal(external.status,403);
    assert.equal(fake.calls.length,0);
  });
});
test('admin GET returns only activation availability flags, no privileged credentials',async()=>{
  const fake=server();
  await mockFetch(fake.fetch,async()=>{
    const result=await adminMe({request:new Request(HOST+'/api/site-distrib/admin/me',{
      headers:{authorization:'Bearer '+token}}),env});
    assert.equal(result.status,200);
    const j=await result.json();
    assert.equal(j.autoInviteAvailable,true);
    assert.equal(JSON.stringify(j).includes(secret),false);
  });
});

test('administrator dashboard distinguishes Auth invitation failures from account-link reconciliation',async()=>{
  const {readFileSync}=await import('node:fs');
  const js=readFileSync(new URL('../public/scripts/site-distrib-admin.js',import.meta.url),'utf8');
  assert.ok(js.includes('INVITATION_NOT_SENT'));
  assert.ok(js.includes('INVITATION_RECONCILIATION_REQUIRED'));
  assert.ok(js.includes('Ne renvoyez pas l’invitation'));
  assert.match(js,/status\(actionErrorMessage\(path,e\.message\),true\)/);
  const handler=readFileSync(new URL('../functions/api/site-distrib/admin/invite.js',import.meta.url),'utf8');
  assert.ok(handler.includes('INVITATION_RECONCILIATION_REQUIRED'));
  assert.ok(handler.includes('INVITATION_NOT_SENT'));
});
