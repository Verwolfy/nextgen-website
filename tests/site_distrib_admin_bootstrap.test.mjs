import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestPost as activate} from '../functions/api/site-distrib/admin/activate.js';
import {onRequestGet as partnerMe} from '../functions/api/site-distrib/me.js';

const HOST='https://nextgen-buildingsolutions.com';
const token='z'.repeat(160);
const userId='00000000-0000-4000-8000-000000000101';
const email='verified-admin@example.invalid';
const key='sb_publishable_'+'p'.repeat(40);
const env={
  NEXTGEN_DISTRIB_ENABLED:'true',
  NEXTGEN_DISTRIB_ADMIN_BOOTSTRAP_ENABLED:'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:key,
  NEXTGEN_DISTRIB_RATE_SALT:'r'.repeat(45),
  NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET:'s'.repeat(45),
  NEXTGEN_DISTRIB_LIMIT_SERVICE:{
    fetch:async(_uri,opts)=>{
      const input=JSON.parse(opts.body);
      assert.equal(input.scope,'login');
      assert.match(input.key,/^[0-9a-f]{64}$/);
      return new Response(JSON.stringify({allow:true}),{
        status:200,headers:{'content-type':'application/json'},
      });
    },
  },
};
const request=(payload={password:'A_Long_Admin_Password_2026!'},options={})=>
  new Request(HOST+'/api/site-distrib/admin/activate',{
    method:'POST',
    headers:{
      'content-type':'application/json',
      origin:options.origin||HOST,
      ...(options.noToken?{}:{authorization:'Bearer '+token}),
    },
    body:JSON.stringify(payload),
  });
const json=(obj,status=200)=>new Response(JSON.stringify(obj),{
  status,headers:{'content-type':'application/json'},
});
async function mockedFetch(fake,callback){
  const original=globalThis.fetch;globalThis.fetch=fake;
  try{await callback();}finally{globalThis.fetch=original;}
}

test('bootstrap password activation refuses missing feature flag before any network call',async()=>{
  await mockedFetch(async()=>{throw Error('unexpected request');},async()=>{
    const response=await activate({
      request:request(),
      env:{...env,NEXTGEN_DISTRIB_ADMIN_BOOTSTRAP_ENABLED:undefined},
    });
    assert.equal(response.status,503);
    assert.equal((await response.json()).code,'ADMIN_BOOTSTRAP_NOT_ENABLED');
  });
});

test('bootstrap refuses missing bearer token, wrong Origin and malformed password',async()=>{
  await mockedFetch(async()=>{throw Error('unexpected upstream request');},async()=>{
    assert.equal((await activate({request:request({}, {noToken:true}),env})).status,401);
    assert.equal((await activate({request:request({password:'Short1!'},{noToken:true}),env})).status,401);
    assert.equal((await activate({request:request({password:'A_Long_Admin_Password_2026!'},{origin:'https://attacker.invalid'}),env})).status,403);
    assert.equal((await activate({request:request({password:'A_Long_Admin_Password_2026!',role:'network_admin'}),env})).status,400);
  });
});

test('an administrator without a verified Auth e-mail cannot activate password',async()=>{
  const paths=[];
  await mockedFetch(async(url)=>{
    paths.push(new URL(url).pathname);
    return json({id:userId,email,email_confirmed_at:null});
  },async()=>{
    const response=await activate({request:request(),env});
    assert.equal(response.status,403);
    assert.equal((await response.json()).code,'EMAIL_CONFIRMATION_REQUIRED');
  });
  assert.deepEqual(paths,['/auth/v1/user']);
});

test('verified Auth invitation can set its own password without creating an admin role',async()=>{
  const calls=[];
  await mockedFetch(async(url,opts)=>{
    const path=new URL(url).pathname;
    calls.push({path,method:opts.method||'GET',apikey:opts.headers?.apikey,
      bearer:opts.headers?.authorization,body:opts.body?JSON.parse(opts.body):null});
    if(path==='/auth/v1/user' && opts.method==='PUT')
      return json({id:userId,email});
    if(path==='/auth/v1/user')
      return json({id:userId,email,email_confirmed_at:'2026-12-07T14:00:00Z'});
    throw Error('Unexpected database or Auth operation: '+path);
  },async()=>{
    const response=await activate({request:request(),env:{...env,NEXTGEN_DISTRIB_ENABLED:undefined}});
    assert.equal(response.status,200);
    assert.deepEqual(await response.json(),{ok:true,status:'password_set'});
  });
  assert.deepEqual(calls.map(x=>[x.path,x.method]),[
    ['/auth/v1/user','GET'],['/auth/v1/user','PUT'],
  ]);
  assert.equal(calls[1].apikey,key);
  assert.equal(calls[1].bearer,'Bearer '+token);
  assert.deepEqual(calls[1].body,{password:'A_Long_Admin_Password_2026!'});
  assert.equal(calls.some(x=>x.path.includes('site_distrib_admins')),false);
  assert.equal(calls.some(x=>x.path.includes('/rpc/')),false);
});

test('bootstrap exception does not open the distributor portal or its APIs',async()=>{
  const r=await partnerMe({
    request:new Request(HOST+'/api/site-distrib/me',{
      headers:{authorization:'Bearer '+token},
    }),
    env:{...env,NEXTGEN_DISTRIB_ENABLED:undefined},
  });
  assert.equal(r.status,503);
});

test('failed Supabase password change never returns success',async()=>{
  await mockedFetch(async(url,opts)=>{
    const path=new URL(url).pathname;
    if(path==='/auth/v1/user' && opts.method==='PUT')
      return json({message:'Password policy failure'},422);
    return json({id:userId,email,email_confirmed_at:'2026-12-07T14:00:00Z'});
  },async()=>{
    const response=await activate({request:request(),env});
    assert.equal(response.status,400);
    assert.equal((await response.json()).code,'PASSWORD_UPDATE_REJECTED');
  });
});
