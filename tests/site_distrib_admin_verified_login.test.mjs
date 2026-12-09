import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost as login } from '../functions/api/site-distrib/login.js';

const HOST = 'https://nextgen-buildingsolutions.com';
const actor = '00000000-0000-4000-8000-000000000088';
const token = 'z'.repeat(110);
const email = 'verified-admin@example.invalid';
const env = {
  NEXTGEN_DISTRIB_ENABLED: 'true',
  NEXTGEN_DISTRIB_ADMIN_ENABLED: 'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME: 'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL: 'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_' + 'p'.repeat(40),
  NEXTGEN_DISTRIB_RATE_SALT: 'r'.repeat(40),
  NEXTGEN_DISTRIB_TURNSTILE_SECRET_KEY: 't'.repeat(40),
  NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET: 's'.repeat(40),
  NEXTGEN_DISTRIB_LIMIT_SERVICE: { fetch: async () => json({allow:true}) },
};
const json = (data,status=200) => new Response(JSON.stringify(data), {
  status, headers: {'content-type':'application/json'},
});
const request = () => new Request(HOST+'/api/site-distrib/login', {
  method:'POST',headers:{origin:HOST,'content-type':'application/json'},
  body:JSON.stringify({email,password:'long-test-password-123',challenge:'c'.repeat(40),mode:'network_admin'}),
});
async function withFetch(fake,callback) {
  const original=globalThis.fetch;
  globalThis.fetch=fake;
  try { await callback(); } finally { globalThis.fetch=original; }
}
function upstream(confirmed) {
  const paths=[];
  return {paths,fetch:async url => {
    const path=new URL(url).pathname;
    paths.push(path);
    if(path.endsWith('/siteverify')) return json({
      success:true,hostname:'nextgen-buildingsolutions.com',action:'site-distrib-login',
    });
    if(path==='/auth/v1/token') return json({access_token:token,expires_in:3600});
    if(path==='/auth/v1/user') return json({
      id:actor,email,email_confirmed_at:confirmed?'2026-12-07T12:00:00Z':null,
    });
    if(path==='/rest/v1/site_distrib_admins') return json([{
      user_id:actor,role:'network_admin',active:true,
    }]);
    throw Error('Unexpected path '+path);
  }};
}
test('admin login fails before any network call when disabled',async () => {
  await withFetch(async()=>{throw Error('network not allowed');},async()=>{
    const response=await login({request:request(),env:{...env,NEXTGEN_DISTRIB_ADMIN_ENABLED:undefined}});
    assert.equal(response.status,503);
    assert.equal((await response.json()).code,'NETWORK_ADMIN_NOT_ENABLED');
  });
});
test('unconfirmed Auth e-mail cannot gain administrator access',async () => {
  const fake=upstream(false);
  await withFetch(fake.fetch,async()=>{
    const response=await login({request:request(),env});
    assert.equal(response.status,403);
    const data=await response.json();
    assert.equal(data.code,'ADMIN_IDENTITY_UNVERIFIED');
    assert.equal(data.accessToken,undefined);
  });
  assert.equal(fake.paths.includes('/rest/v1/site_distrib_admins'),false);
});
test('verified Auth identity and network admin role can authenticate',async () => {
  const fake=upstream(true);
  await withFetch(fake.fetch,async()=>{
    const response=await login({request:request(),env});
    assert.equal(response.status,200);
    const data=await response.json();
    assert.equal(data.accessToken,token);
    assert.equal(data.refreshToken,undefined);
  });
  assert.equal(fake.paths.includes('/rest/v1/site_distrib_admins'),true);
});

test('CAPTCHA-free admin mode requires the production feature flag and still enforces admin Auth',async()=>{
  const adminEnv={...env,NEXTGEN_DISTRIB_ADMIN_PASSWORD_LOGIN_ENABLED:'true'};
  const requestWithoutChallenge=()=>new Request(HOST+'/api/site-distrib/login',{
    method:'POST',headers:{origin:HOST,'content-type':'application/json'},
    body:JSON.stringify({email,password:'long-test-password-123',mode:'network_admin'}),
  });
  const requestForDistributor=()=>new Request(HOST+'/api/site-distrib/login',{
    method:'POST',headers:{origin:HOST,'content-type':'application/json'},
    body:JSON.stringify({email,password:'long-test-password-123'}),
  });
  await withFetch(async()=>{throw Error('No network allowed without required challenge');},async()=>{
    assert.equal((await login({request:requestWithoutChallenge(),env})).status,400);
    assert.equal((await login({request:requestForDistributor(),env:adminEnv})).status,400);
    assert.equal((await login({request:requestWithoutChallenge(),env:{
      ...adminEnv,NEXTGEN_DISTRIB_ADMIN_ENABLED:undefined,
    }})).status,400);
  });
  const authorized=upstream(true);
  await withFetch(authorized.fetch,async()=>{
    const response=await login({request:requestWithoutChallenge(),env:adminEnv});
    assert.equal(response.status,200);
    const body=await response.json();
    assert.equal(body.accessToken,token);
    assert.equal(body.refreshToken,undefined);
  });
  assert.equal(authorized.paths.some(p=>p.endsWith('/siteverify')),false);
  assert.equal(authorized.paths.includes('/rest/v1/site_distrib_admins'),true);
  const unconfirmed=upstream(false);
  await withFetch(unconfirmed.fetch,async()=>{
    const response=await login({request:requestWithoutChallenge(),env:adminEnv});
    assert.equal(response.status,403);
    assert.equal((await response.json()).code,'ADMIN_IDENTITY_UNVERIFIED');
  });
});
test('admin password-only login never skips the Cloudflare rate limiter',async()=>{
  const guarded={...env,NEXTGEN_DISTRIB_ADMIN_PASSWORD_LOGIN_ENABLED:'true',
    NEXTGEN_DISTRIB_LIMIT_SERVICE:{fetch:async()=>new Response(JSON.stringify({allow:false}),{
      status:429,headers:{'content-type':'application/json'},
    })},
  };
  const attempted=new Request(HOST+'/api/site-distrib/login',{
    method:'POST',headers:{origin:HOST,'content-type':'application/json'},
    body:JSON.stringify({email,password:'long-test-password-123',mode:'network_admin'}),
  });
  await withFetch(async()=>{throw Error('Rate-limited users must not reach Supabase');},async()=>{
    const response=await login({request:attempted,env:guarded});
    assert.equal(response.status,429);
    assert.equal((await response.json()).code,'RATE_LIMIT_EXCEEDED');
  });
});
