// Worker called only through Pages Service Binding.
// Requires a native Workers Rate Limiting binding and a shared secret.
// HMAC e-mail hashes are used instead of plaintext e-mail identifiers.
function sameSecret(a,b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const n=Math.max(a.length,b.length);
  let diff=a.length ^ b.length;
  for(let i=0;i<n;i++)diff |= (a.charCodeAt(i)||0) ^ (b.charCodeAt(i)||0);
  return diff===0;
}
function result(status,data) {
  return new Response(JSON.stringify(data),{
    status,
    headers: {'content-type':'application/json; charset=utf-8',
      'cache-control':'no-store','x-content-type-options':'nosniff'}
  });
}
export default {
  async fetch(request,env) {
    const u=new URL(request.url);
    if (request.method!=='POST'||u.pathname!=='/limit')
      return result(404,{allow:false});
    const secret=env?.NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET;
    if(typeof secret!=='string'||secret.length<32||
       !sameSecret(request.headers.get('authorization'), 'Bearer '+secret))
      return result(403,{allow:false});
    if(!env.NEXTGEN_DISTRIB_RATE_BINDING ||
      typeof env.NEXTGEN_DISTRIB_RATE_BINDING.limit!=='function')
      return result(503,{allow:false});
    const payload=await request.text();
    if(payload.length>300)return result(400,{allow:false});
    let input;
    try{input=JSON.parse(payload);}catch{return result(400,{allow:false});}
    if(!input||typeof input!=='object'||
       !['login','admin'].includes(input.scope)||
       typeof input.key!=='string'||
       !(input.scope==='login'?/^[a-f0-9]{64}$/.test(input.key):
           /^[0-9a-f-]{36}$/i.test(input.key)))
      return result(400,{allow:false});
    try{
      const verdict=await env.NEXTGEN_DISTRIB_RATE_BINDING.limit({
        key:input.scope+':'+input.key,
      });
      return verdict?.success===true
        ? result(200,{allow:true})
        : result(429,{allow:false});
    }catch{
      return result(503,{allow:false});
    }
  }
};
