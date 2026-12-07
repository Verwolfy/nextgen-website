import {
  reply, requireConfig, sameOriginPost, bearerToken, identity, membership,
  requestSupabase, readJsonLimited, limitDistributorAction,
} from '../../../src/server/site-distrib-shared.js';

// Invited account password setup. Disabled until email redirect flow is tested
// with real Supabase Auth identities in an isolated pilot.
async function opaqueKey(value, secret) {
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey('raw', encoder.encode(secret),
    { name:'HMAC', hash:'SHA-256' }, false, ['sign']);
  const signed = await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(value.toLowerCase()));
  return Array.from(new Uint8Array(signed), b=>b.toString(16).padStart(2,'0')).join('');
}

export async function onRequestPost({ request, env }) {
  const { settings, response } = requireConfig(request, env);
  if (response) return response;
  if (env.NEXTGEN_DISTRIB_INVITE_ACTIVATION_ENABLED !== 'true') {
    return reply(503, { ok:false, code:'INVITE_ACTIVATION_NOT_ENABLED' });
  }
  if (!sameOriginPost(request)) return reply(403, { ok:false, code:'ORIGIN_REJECTED' });
  if (typeof env.NEXTGEN_DISTRIB_RATE_SALT !== 'string' ||
      env.NEXTGEN_DISTRIB_RATE_SALT.length < 32) {
    return reply(503, { ok:false, code:'RATE_LIMIT_NOT_CONFIGURED' });
  }
  const token = bearerToken(request);
  if (!token) return reply(401, { ok:false, code:'INVITE_SESSION_REQUIRED' });
  const body = await readJsonLimited(request, 1500);
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).length !== 1 ||
      typeof body.password !== 'string' ||
      body.password.length < 12 || body.password.length > 128) {
    return reply(400, { ok:false, code:'INVALID_NEW_PASSWORD' });
  }
  let user;
  try {
    user = await identity(settings, token);
    if (!user.email || typeof user.email !== 'string' ||
        !user.email_confirmed_at) return reply(403,{ ok:false, code:'INVITE_NOT_CONFIRMED' });
    const members = await membership(settings, token, user.id);
    if (!members.length) return reply(403,{ ok:false, code:'PARTNER_MEMBERSHIP_REQUIRED' });
    const list = await requestSupabase(
      '/rest/v1/site_distrib_distributeurs?select=id'
      + '&id=' + encodeURIComponent('in.(' + members.map(m=>m.distributor_id).join(',') + ')')
      + '&status=eq.approved&visible=eq.true&limit=1',
      settings, token,
    );
    if (!Array.isArray(list) || list.length !== 1) {
      return reply(403, { ok:false, code:'PARTNER_NOT_APPROVED' });
    }
  } catch {
    return reply(401, { ok:false, code:'INVITE_SESSION_INVALID' });
  }
  try {
    const key = await opaqueKey(user.email.trim(),env.NEXTGEN_DISTRIB_RATE_SALT);
    const limited = await limitDistributorAction(env,'login',key);
    if (!limited.ok) {
      return reply(limited.code === 'RATE_LIMIT_EXCEEDED' ? 429 : 503,
        { ok:false, code:limited.code });
    }
  } catch {
    return reply(503, { ok:false, code:'RATE_LIMIT_UNAVAILABLE' });
  }
  try {
    // Supabase Auth updateUser API: user JWT as bearer and publishable apikey.
    const result = await fetch(settings.dbUrl + '/auth/v1/user',{
      method:'PUT',
      headers:{
        apikey:settings.key, authorization:'Bearer '+token,
        'content-type':'application/json', accept:'application/json',
      },
      body:JSON.stringify({password:body.password}),
      signal:AbortSignal.timeout(7500),
    });
    if (!result.ok) return reply(400,{ ok:false, code:'PASSWORD_UPDATE_REJECTED' });
    return reply(200,{ ok:true, status:'password_set' });
  } catch {
    return reply(503,{ ok:false, code:'PASSWORD_UPDATE_UNAVAILABLE' });
  }
}
