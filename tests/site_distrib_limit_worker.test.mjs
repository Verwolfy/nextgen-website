import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../commerce/workers/site-distrib-limit-worker.js';

const secret='s'.repeat(45);
const loginKey='a'.repeat(64);
const env={
  NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET:secret,
  NEXTGEN_DISTRIB_RATE_BINDING:{limit:async({key})=>{
    assert.equal(key,'login:'+loginKey);
    return {success:true};
  }},
};
function request(body,auth='Bearer '+secret,method='POST') {
  return new Request('https://example.invalid/limit',{
    method,headers:{authorization:auth,'content-type':'application/json'},
    ...(method==='POST'?{body:JSON.stringify(body)}:{}),
  });
}
test('limiter refuses missing secrets, request auth and binding',async()=>{
  assert.equal((await worker.fetch(request({scope:'login',key:loginKey}),'{}')).status,403);
  assert.equal((await worker.fetch(request({scope:'login',key:loginKey},'Bearer wrong'),env)).status,403);
  assert.equal((await worker.fetch(request({scope:'login',key:loginKey}),{
    NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET:secret,
  })).status,503);
});
test('limiter accepts only permitted scope and opaque keys',async()=>{
  for(const bad of [
    {scope:'ftp',key:loginKey},
    {scope:'login',key:'user@example.com'},
    {scope:'admin',key:'not-an-id'},
  ]) assert.equal((await worker.fetch(request(bad),env)).status,400);
});
test('native limit response is enforced and not cached',async()=>{
  const response=await worker.fetch(request({scope:'login',key:loginKey}),env);
  assert.equal(response.status,200);
  assert.equal((await response.json()).allow,true);
  assert.match(response.headers.get('cache-control'),/no-store/);
  const denied=await worker.fetch(request({scope:'login',key:loginKey}),{
    ...env,NEXTGEN_DISTRIB_RATE_BINDING:{limit:async()=>({success:false})}
  });
  assert.equal(denied.status,429);
});
test('admin actions have distinct rate-limit scope',async()=>{
  const id='00000000-0000-4000-8000-000000000088';
  const r=await worker.fetch(request({scope:'admin',key:id}),{
    ...env,NEXTGEN_DISTRIB_RATE_BINDING:{limit:async({key})=>{
      assert.equal(key,'admin:'+id);
      return {success:true};
    }},
  });
  assert.equal(r.status,200);
});
