// Read-only distributor portal gateway contract. No Supabase project changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet as cfg } from '../functions/api/site-distrib/config.js';
import { onRequestPost as login } from '../functions/api/site-distrib/login.js';
import { onRequestPost as logout } from '../functions/api/site-distrib/logout.js';
import { onRequestGet as me } from '../functions/api/site-distrib/me.js';
import { onRequestGet as offers } from '../functions/api/site-distrib/offers.js';
import { onRequestGet as orders } from '../functions/api/site-distrib/orders.js';

const ORIGIN = 'https://nextgen-buildingsolutions.com';
const user = '00000000-0000-4000-8000-000000000123';
const A = '00000000-0000-4000-8000-000000000001';
const B = '00000000-0000-4000-8000-000000000002';
const accessToken = 'x'.repeat(110);
const ENV = Object.freeze({
  NEXTGEN_DISTRIB_ENABLED: 'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME: 'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL: 'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_' + 's'.repeat(40),
  NEXTGEN_DISTRIB_TURNSTILE_SITE_KEY: 'T'.repeat(32),
});
const makeRequest = (url, options = {}) =>
  new Request(ORIGIN + url, {
    method: options.method || 'GET',
    headers: {
      ...(options.token ? { authorization: 'Bearer ' + options.token } : {}),
      ...(options.body ? { 'content-type': 'application/json', origin: ORIGIN } : {}),
      ...(options.origin ? { origin: options.origin } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
const jsonResponse = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
async function withFetch(fake, callback) {
  const original = globalThis.fetch;
  globalThis.fetch = fake;
  try { await callback(); } finally { globalThis.fetch = original; }
}
function mockedAuthorized(role = 'owner') {
  const paths = [];
  return {
    paths,
    fetch: async (uri, options) => {
      const u = new URL(uri);
      paths.push(u.pathname);
      assert.equal(options.headers.apikey, ENV.NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY);
      assert.match(options.headers.authorization || '', /^Bearer /);
      if (u.pathname === '/auth/v1/user') return jsonResponse({ id: user,
        email:'owner@example.com',email_confirmed_at:'2026-12-09T10:00:00Z' });
      if (u.pathname === '/rest/v1/site_distrib_membres') {
        assert.equal(u.searchParams.get('user_id'), 'eq.' + user);
        return jsonResponse([{ distributor_id: A, role, active: true }]);
      }
      if (u.pathname === '/rest/v1/site_distrib_distributeurs') {
        return jsonResponse([{ id: A, slug:'pilot-a', business_name:'Pilot A', status:'approved', visible:true }]);
      }
      if (u.pathname === '/rest/v1/site_distrib_offres') {
        assert.equal(u.searchParams.get('distributor_id'), 'eq.' + A);
        return jsonResponse([{ id:'o1', fenek_sku_id:'sku1', unit_price_dzd:1200, publication_status:'draft' }]);
      }
      if (u.pathname === '/rest/v1/site_distrib_commandes') {
        assert.equal(u.searchParams.get('distributor_id'), 'eq.' + A);
        return jsonResponse([{ id:'c1', order_number:'NG-001', status:'submitted' }]);
      }
      throw Error('Unexpected upstream: ' + u.pathname);
    },
  };
}

test('all endpoints fail closed with no configuration, before network calls', async () => {
  await withFetch(async () => { throw Error('NETWORK MUST NOT BE CALLED'); }, async () => {
    const env = {};
    for (const [handler, req] of [
      [cfg,makeRequest('/api/site-distrib/config')],
      [me,makeRequest('/api/site-distrib/me', {token:accessToken})],
      [offers,makeRequest('/api/site-distrib/offers?distributor_id=' + A, {token:accessToken})],
      [orders,makeRequest('/api/site-distrib/orders?distributor_id=' + A, {token:accessToken})],
      [login,makeRequest('/api/site-distrib/login',{ method:'POST',body:{email:'x@y.z',password:'secret'}})],
      [logout,makeRequest('/api/site-distrib/logout',{ method:'POST',token:accessToken,body:{} })],
    ]) {
      assert.equal((await handler({request:req,env})).status,503);
    }
  });
});
test('wrong production hostname or project fails before hitting Supabase', async () => {
  for (const env of [
    {...ENV,NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'example.com'},
    {...ENV,NEXTGEN_DISTRIB_SUPABASE_URL:'https://other.supabase.co'},
  ]) {
    assert.equal((await cfg({request:makeRequest('/api/site-distrib/config'),env})).status,503);
  }
});
test('config only exposes captcha site key and sends no-store', async () => {
  const result = await cfg({request:makeRequest('/api/site-distrib/config'),env:ENV});
  assert.equal(result.status,200);
  assert.deepEqual(await result.json(),{ok:true,turnstileSiteKey:ENV.NEXTGEN_DISTRIB_TURNSTILE_SITE_KEY,adminPasswordLoginAvailable:false,distributorPasswordLoginAvailable:false,translationAvailable:false});
  assert.match(result.headers.get('cache-control'),/no-store/);
});
test('all data APIs refuse missing bearer tokens', async () => {
  for (const [handler,url] of [
    [me,'/api/site-distrib/me'],
    [offers,'/api/site-distrib/offers?distributor_id=' + A],
    [orders,'/api/site-distrib/orders?distributor_id=' + A],
  ]) assert.equal((await handler({request:makeRequest(url),env:ENV})).status,401);
});
test('a vendor cannot ask for another vendor offers', async () => {
  const fake = mockedAuthorized();
  await withFetch(fake.fetch, async () => {
    const response = await offers({request:makeRequest('/api/site-distrib/offers?distributor_id='+B,{token:accessToken}),env:ENV});
    assert.equal(response.status,404);
    assert.ok(!fake.paths.includes('/rest/v1/site_distrib_offres'));
    assert.ok(!fake.paths.includes('/rest/v1/site_distrib_distributeurs'));
  });
});
test('authorized vendor can only read scoped offers and minimal orders', async () => {
  const fake = mockedAuthorized();
  await withFetch(fake.fetch, async () => {
    const response = await me({request:makeRequest('/api/site-distrib/me',{token:accessToken}),env:ENV});
    assert.equal(response.status,200);
    const body=await response.json();
    assert.equal(body.distributors[0].id,A);
    assert.equal(body.distributors.length,1);
    const offerRes = await offers({request:makeRequest('/api/site-distrib/offers?distributor_id='+A,{token:accessToken}),env:ENV});
    assert.equal(offerRes.status,200);
    assert.equal((await offerRes.json()).offers.length,1);
    const orderRes = await orders({request:makeRequest('/api/site-distrib/orders?distributor_id='+A,{token:accessToken}),env:ENV});
    assert.equal(orderRes.status,200);
    assert.equal((await orderRes.json()).orders[0].order_number,'NG-001');
    assert.ok(fake.paths.every(path => path.startsWith('/auth/v1/user') || path.startsWith('/rest/v1/site_distrib_')));
  });
});
test('catalog editor cannot access orders', async () => {
  const fake=mockedAuthorized('catalog_editor');
  await withFetch(fake.fetch, async () => {
    const resp=await orders({request:makeRequest('/api/site-distrib/orders?distributor_id='+A,{token:accessToken}),env:ENV});
    assert.equal(resp.status,403);
    assert.ok(!fake.paths.includes('/rest/v1/site_distrib_commandes'));
  });
});
test('login fails closed without anti-bot/rate limits and rejects wrong origins', async () => {
  const body={email:'owner@example.com',password:'strong_password_123',challenge:'c'.repeat(40)};
  const request=makeRequest('/api/site-distrib/login',{method:'POST',body});
  assert.equal((await login({request,env:ENV})).status,503);
  const guarded={...ENV,NEXTGEN_DISTRIB_RATE_SALT:'s'.repeat(40),
    NEXTGEN_DISTRIB_TURNSTILE_SECRET_KEY:'k'.repeat(40),
    NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET:'s'.repeat(45),
    NEXTGEN_DISTRIB_LIMIT_SERVICE:{
      fetch:async(_url, options)=>{
        assert.equal(options.method,'POST');
        assert.equal(options.headers.authorization,'Bearer '+'s'.repeat(45));
        const parsed=JSON.parse(options.body);
        assert.equal(parsed.scope,'login');
        assert.match(parsed.key,/^[0-9a-f]{64}$/);
        return jsonResponse({allow:true});
      },
    }};
  const wrongOrigin=makeRequest('/api/site-distrib/login',{method:'POST',body,origin:'https://attacker.invalid'});
  assert.equal((await login({request:wrongOrigin,env:guarded})).status,403);
});
test('login verifies Turnstile, Supabase identity and active membership', async () => {
  const body={email:'owner@example.com',password:'strong_password_123',challenge:'c'.repeat(40)};
  const env={...ENV,NEXTGEN_DISTRIB_RATE_SALT:'s'.repeat(40),
    NEXTGEN_DISTRIB_TURNSTILE_SECRET_KEY:'k'.repeat(40),
    NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET:'s'.repeat(45),
    NEXTGEN_DISTRIB_LIMIT_SERVICE:{
      fetch:async(_url, options)=>{
        assert.equal(options.method,'POST');
        assert.equal(options.headers.authorization,'Bearer '+'s'.repeat(45));
        const parsed=JSON.parse(options.body);
        assert.equal(parsed.scope,'login');
        assert.match(parsed.key,/^[0-9a-f]{64}$/);
        return jsonResponse({allow:true});
      },
    }};
  const fake=mockedAuthorized();
  const paths=[];
  await withFetch(async (url,options) => {
    const pathname=new URL(url).pathname;
    paths.push(pathname);
    if (pathname.endsWith('/siteverify')) return jsonResponse({
      success:true,hostname:'nextgen-buildingsolutions.com',action:'site-distrib-login',
    });
    if (pathname==='/auth/v1/token') {
      assert.equal(options.method,'POST');
      assert.ok(!JSON.stringify(options.headers).includes('service_role'));
      return jsonResponse({access_token:accessToken,expires_in:3600});
    }
    return fake.fetch(url,options);
  }, async () => {
    const response=await login({request:makeRequest('/api/site-distrib/login',{method:'POST',body}),env});
    assert.equal(response.status,200);
    const result=await response.json();
    assert.equal(result.ok,true);
    assert.equal(result.accessToken,accessToken);
    assert.equal(result.refreshToken,undefined);
    assert.equal(result.expiresIn,3600);
    assert.ok(paths.some(p => p.endsWith('/siteverify')));
  });
});
test('logout requires matching origin and an access token', async () => {
  const request=makeRequest('/api/site-distrib/logout',{method:'POST',body:{}});
  assert.equal((await logout({request,env:ENV})).status,401);
  await withFetch(async(uri) => {
    assert.equal(new URL(uri).pathname,'/auth/v1/logout');
    return new Response(null,{status:204});
  }, async()=>{
    const response=await logout({request:makeRequest('/api/site-distrib/logout',{method:'POST',token:accessToken,body:{}}),env:ENV});
    assert.equal(response.status,200);
  });
});

test('distributor password login is feature-gated and cannot bypass admin checks',async()=>{
  const loginBody={email:'owner@example.com',password:'strong_password_123'};
  const mk=(body)=>makeRequest('/api/site-distrib/login',{method:'POST',body});
  const passwordEnv={...ENV,NEXTGEN_DISTRIB_PASSWORD_LOGIN_ENABLED:'true',
    NEXTGEN_DISTRIB_RATE_SALT:'a'.repeat(48),
    NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET:'b'.repeat(48),
    NEXTGEN_DISTRIB_LIMIT_SERVICE:{fetch:async(_url,opts)=>{
      assert.equal(JSON.parse(opts.body).scope,'login');
      assert.match(JSON.parse(opts.body).key,/^[0-9a-f]{64}$/);
      return jsonResponse({allow:true});
    }}
  };
  await withFetch(async()=>{throw Error('No unverified calls expected')},async()=>{
    assert.equal((await login({request:mk(loginBody),env:passwordEnvWithFlagOff()})).status,400);
    assert.equal((await login({request:mk({...loginBody,mode:'network_admin'}),env:passwordEnv})).status,400);
    assert.equal((await login({request:mk(loginBody),env:{
      ...passwordEnv,NEXTGEN_DISTRIB_LIMIT_SERVICE:undefined,
    }})).status,503);
  });
  function passwordEnvWithFlagOff(){return {...passwordEnv,NEXTGEN_DISTRIB_PASSWORD_LOGIN_ENABLED:undefined};}
  const fake=mockedAuthorized();
  const called=[];
  await withFetch(async(uri,opts)=>{
    const url=new URL(uri);
    called.push(url.pathname);
    if(url.pathname.endsWith('/siteverify'))throw Error('Unexpected Turnstile call');
    if(url.pathname==='/auth/v1/token'){
      assert.equal(opts.method,'POST');
      return jsonResponse({access_token:accessToken,expires_in:3600});
    }
    return fake.fetch(uri,opts);
  },async()=>{
    const res=await login({request:mk(loginBody),env:passwordEnv});
    assert.equal(res.status,200);
    const body=await res.json();
    assert.equal(body.accessToken,accessToken);
    assert.equal(body.refreshToken,undefined);
    assert.equal(called.includes('/auth/v1/token'),true);
    assert.equal(called.includes('/rest/v1/site_distrib_membres'),true);
    assert.equal(called.includes('/rest/v1/site_distrib_distributeurs'),true);
    assert.equal(called.some(p=>p.endsWith('/siteverify')),false);
  });
});
test('distributor password login checks confirmed email and active membership',async()=>{
  const loginBody={email:'owner@example.com',password:'strong_password_123'};
  const env={...ENV,NEXTGEN_DISTRIB_PASSWORD_LOGIN_ENABLED:'true',
    NEXTGEN_DISTRIB_RATE_SALT:'a'.repeat(48),
    NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET:'b'.repeat(48),
    NEXTGEN_DISTRIB_LIMIT_SERVICE:{fetch:async()=>jsonResponse({allow:true})},
  };
  for(const problem of ['unconfirmed','missing-membership','no-approved-company']){
    const fake=mockedAuthorized();
    let calledMembership=false,calledApproval=false;
    await withFetch(async(uri,opts)=>{
      const url=new URL(uri),path=url.pathname;
      if(path==='/auth/v1/token')return jsonResponse({access_token:accessToken,expires_in:3600});
      if(path==='/auth/v1/user'&&problem==='unconfirmed')
        return jsonResponse({id:user,email:'owner@example.com',email_confirmed_at:null});
      if(path==='/rest/v1/site_distrib_membres'){
        calledMembership=true;
        if(problem==='missing-membership')return jsonResponse([]);
      }
      if(path==='/rest/v1/site_distrib_distributeurs'){
        calledApproval=true;
        if(problem==='no-approved-company')return jsonResponse([]);
      }
      return fake.fetch(uri,opts);
    },async()=>{
      const response=await login({request:makeRequest('/api/site-distrib/login',{
        method:'POST',body:loginBody,
      }),env});
      assert.equal(response.status,403,problem);
      const data=await response.json();
      assert.equal(data.ok,false);
    });
    if(problem==='unconfirmed')assert.equal(calledMembership,false);
    else assert.equal(calledMembership,true);
    if(problem==='no-approved-company')assert.equal(calledApproval,true);
  }
});
