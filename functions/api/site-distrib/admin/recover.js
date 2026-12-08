import {adminContext, reply, sameOriginPost, readJsonLimited} from '../../../../src/server/site-distrib-admin.js';
import {bearerToken, limitDistributorAction} from '../../../../src/server/site-distrib-shared.js';

// Password recovery is available only to an authenticated, confirmed NextGen
// network administrator. A recovery access token can change only its own password.
export async function onRequestPost({request, env}) {
  if (!sameOriginPost(request)) return reply(403,{ok:false,code:'ORIGIN_REJECTED'});
  const ctx=await adminContext(request,env);
  if (ctx.response) return ctx.response;
  const body=await readJsonLimited(request,1500);
  if (!body || typeof body!=='object' || Array.isArray(body) ||
      Object.keys(body).length!==1 || typeof body.password!=='string' ||
      body.password.length<12 || body.password.length>128) {
    return reply(400,{ok:false,code:'INVALID_NEW_PASSWORD'});
  }
  const limited=await limitDistributorAction(env,'login',ctx.actorId);
  if (!limited.ok) {
    return reply(limited.code==='RATE_LIMIT_EXCEEDED'?429:503,
      {ok:false,code:limited.code});
  }
  const token=bearerToken(request);
  if (!token) return reply(401,{ok:false,code:'AUTH_REQUIRED'});
  try {
    const upstream=await fetch(ctx.settings.dbUrl+'/auth/v1/user',{
      method:'PUT',
      headers:{
        apikey:ctx.settings.key,
        authorization:'Bearer '+token,
        'content-type':'application/json',
        accept:'application/json',
      },
      body:JSON.stringify({password:body.password}),
      signal:AbortSignal.timeout(7500),
    });
    if (!upstream.ok) return reply(400,{ok:false,code:'PASSWORD_UPDATE_REJECTED'});
    return reply(200,{ok:true,status:'password_set'});
  } catch {
    return reply(503,{ok:false,code:'PASSWORD_UPDATE_UNAVAILABLE'});
  }
}
