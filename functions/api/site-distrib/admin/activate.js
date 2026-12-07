import {
  reply, requireConfig, sameOriginPost, bearerToken,
  identity, readJsonLimited, limitDistributorAction,
} from '../../../../src/server/site-distrib-shared.js';

// First network administrator: account activation is NOT role assignment.
// Only the already verified owner can be assigned network_admin, separately,
// through the audited one-time Supabase SQL bootstrap.
async function opaqueKey(value, salt) {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', bytes.encode(salt), { name:'HMAC', hash:'SHA-256' }, false, ['sign']);
  const result = await crypto.subtle.sign(
    'HMAC', key, bytes.encode(value.toLowerCase()));
  return Array.from(new Uint8Array(result), n => n.toString(16).padStart(2,'0')).join('');
}

export async function onRequestPost({ request, env }) {
  if (env?.NEXTGEN_DISTRIB_ADMIN_BOOTSTRAP_ENABLED !== 'true') {
    return reply(503, { ok:false, code:'ADMIN_BOOTSTRAP_NOT_ENABLED' });
  }
  const { settings, response } = requireConfig(request, env, true);
  if (response) return response;
  if (!sameOriginPost(request)) {
    return reply(403, { ok:false, code:'ORIGIN_REJECTED' });
  }
  if (typeof env.NEXTGEN_DISTRIB_RATE_SALT !== 'string' ||
      env.NEXTGEN_DISTRIB_RATE_SALT.length < 32) {
    return reply(503, { ok:false, code:'RATE_LIMIT_NOT_CONFIGURED' });
  }
  const token = bearerToken(request);
  if (!token) return reply(401, { ok:false, code:'AUTH_REQUIRED' });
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
    if (typeof user.email !== 'string' || !user.email_confirmed_at) {
      return reply(403, { ok:false, code:'EMAIL_CONFIRMATION_REQUIRED' });
    }
  } catch {
    return reply(401, { ok:false, code:'AUTH_SESSION_INVALID' });
  }
  try {
    const key = await opaqueKey(user.email.trim(), env.NEXTGEN_DISTRIB_RATE_SALT);
    const limiter = await limitDistributorAction(env, 'login', key);
    if (!limiter.ok) {
      return reply(limiter.code === 'RATE_LIMIT_EXCEEDED' ? 429 : 503,
        { ok:false, code:limiter.code });
    }
  } catch {
    return reply(503, { ok:false, code:'RATE_LIMIT_UNAVAILABLE' });
  }
  try {
    const result = await fetch(settings.dbUrl + '/auth/v1/user', {
      method:'PUT',
      headers: {
        apikey:settings.key,
        authorization:'Bearer ' + token,
        'content-type':'application/json',
        accept:'application/json',
      },
      body:JSON.stringify({ password:body.password }),
      signal:AbortSignal.timeout(7500),
    });
    if (!result.ok) return reply(400, { ok:false, code:'PASSWORD_UPDATE_REJECTED' });
    return reply(200, { ok:true, status:'password_set' });
  } catch {
    return reply(503, { ok:false, code:'PASSWORD_UPDATE_UNAVAILABLE' });
  }
}
