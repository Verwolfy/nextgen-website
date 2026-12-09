import {
  reply, requireConfig, sameOriginPost, readJsonLimited, identity, membership, requestSupabase, limitDistributorAction,
} from '../../../src/server/site-distrib-shared.js';

// No public registration: credentials must already exist in Supabase Auth, and
// their user_id must be linked to an ACTIVE site_distrib_membres membership.
const EMAIL = /^[^\s@]{1,100}@[^\s@]{1,150}\.[^\s@]{2,30}$/;

async function digestEmail(email, salt) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(salt), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const signed = await crypto.subtle.sign('HMAC', key, encoder.encode(email.toLowerCase()));
  return Array.from(new Uint8Array(signed), b => b.toString(16).padStart(2, '0')).join('');
}

export async function onRequestPost({ request, env }) {
  const { settings, response } = requireConfig(request, env);
  if (response) return response;
  if (!sameOriginPost(request)) return reply(403, { ok: false, code: 'ORIGIN_REJECTED' });
  if (typeof env.NEXTGEN_DISTRIB_RATE_SALT !== 'string' ||
      env.NEXTGEN_DISTRIB_RATE_SALT.length < 32) {
    return reply(503, { ok: false, code: 'PARTNER_LOGIN_NOT_CONFIGURED' });
  }
  const data = await readJsonLimited(request, 4096);
  // These independent, explicit production flags allow password login without
  // a browser challenge. Neither mode allows registration or anonymous access.
  // Both still require Cloudflare rate limiting, valid Supabase Auth credentials,
  // verified email and server-side role / approved distributor checks.
  const adminPasswordLogin = data?.mode === 'network_admin' &&
    env.NEXTGEN_DISTRIB_ADMIN_ENABLED === 'true' &&
    env.NEXTGEN_DISTRIB_ADMIN_PASSWORD_LOGIN_ENABLED === 'true';
  const distributorPasswordLogin = data?.mode === undefined &&
    env.NEXTGEN_DISTRIB_PASSWORD_LOGIN_ENABLED === 'true';
  const passwordLogin = adminPasswordLogin || distributorPasswordLogin;
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).some(k => !['email', 'password', 'challenge', 'mode'].includes(k)) ||
      (data.mode !== undefined && data.mode !== 'network_admin') ||
      typeof data.email !== 'string' || !EMAIL.test(data.email) ||
      typeof data.password !== 'string' || data.password.length < 8 ||
      data.password.length > 300 || (!passwordLogin && (
        typeof data.challenge !== 'string' || data.challenge.length < 20 ||
        data.challenge.length > 2048))) {
    return reply(400, { ok: false, code: 'INVALID_CREDENTIALS_FORMAT' });
  }

  // Avoid contacting Auth for an admin login while the admin feature is closed.
  if (data.mode === 'network_admin' && env.NEXTGEN_DISTRIB_ADMIN_ENABLED !== 'true') {
    return reply(503, { ok:false, code:'NETWORK_ADMIN_NOT_ENABLED' });
  }

  try {
    const key = await digestEmail(data.email.trim(), env.NEXTGEN_DISTRIB_RATE_SALT);
    const limited = await limitDistributorAction(env, 'login', key);
    if (!limited.ok) {
      return reply(limited.code === 'RATE_LIMIT_EXCEEDED' ? 429 : 503,
        { ok:false, code:limited.code });
    }
  } catch {
    return reply(503, { ok: false, code: 'RATE_LIMIT_UNAVAILABLE' });
  }
  if (!passwordLogin) {
    if (typeof env.NEXTGEN_DISTRIB_TURNSTILE_SECRET_KEY !== 'string' ||
        env.NEXTGEN_DISTRIB_TURNSTILE_SECRET_KEY.length < 20) {
      return reply(503, { ok:false, code:'PARTNER_LOGIN_NOT_CONFIGURED' });
    }
    try {
      const verification = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret: env.NEXTGEN_DISTRIB_TURNSTILE_SECRET_KEY,
        response: data.challenge,
      }),
      signal: AbortSignal.timeout(7500),
    });
    if (!verification.ok) throw new Error('Turnstile upstream unavailable');
    const checked = await verification.json();
    if (checked?.success !== true ||
        checked.hostname !== env.NEXTGEN_DISTRIB_EXPECTED_HOSTNAME ||
        checked.action !== 'site-distrib-login') {
      return reply(403, { ok: false, code: 'LOGIN_VERIFICATION_FAILED' });
    }
    } catch {
      return reply(503, { ok: false, code: 'LOGIN_VERIFICATION_UNAVAILABLE' });
    }
  }

  try {
    const result = await fetch(settings.dbUrl + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: {
        apikey: settings.key,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({ email: data.email.trim(), password: data.password }),
      signal: AbortSignal.timeout(7500),
    });
    if (!result.ok) return reply(401, { ok: false, code: 'LOGIN_DENIED' });
    const session = await result.json();
    const token = session?.access_token;
    if (typeof token !== 'string' || token.length < 32 || token.length > 4096 ||
        !/^[A-Za-z0-9_.-]+$/.test(token) || !Number.isFinite(session?.expires_in) ||
        session.expires_in < 60) return reply(401, { ok: false, code: 'LOGIN_DENIED' });
    const user = await identity(settings, token);
    if (!user.email_confirmed_at ||
        String(user.email || '').trim().toLowerCase() !== data.email.trim().toLowerCase()) {
      return reply(403, { ok:false, code:data.mode === 'network_admin'
        ? 'ADMIN_IDENTITY_UNVERIFIED' : 'PARTNER_IDENTITY_UNVERIFIED' });
    }
    if (data.mode === 'network_admin') {
      if (env.NEXTGEN_DISTRIB_ADMIN_ENABLED !== 'true') {
        return reply(403, { ok: false, code: 'NETWORK_ADMIN_NOT_ENABLED' });
      }
      const adminRows = await requestSupabase(
        '/rest/v1/site_distrib_admins?select=user_id,role,active&user_id=eq.'
        + encodeURIComponent(user.id) + '&active=eq.true&limit=1',
        settings, token,
      );
      if (!Array.isArray(adminRows) || adminRows.length !== 1 ||
          adminRows[0]?.user_id !== user.id ||
          !['network_admin','network_viewer'].includes(adminRows[0]?.role)) {
        return reply(403, { ok: false, code: 'ADMIN_NOT_AUTHORIZED' });
      }
    } else {
      const memberships = await membership(settings, token, user.id);
      if (!memberships.length) return reply(403, { ok: false, code: 'PARTNER_MEMBERSHIP_REQUIRED' });
      const approvedIds = memberships.map(m => m.distributor_id);
      const approved = await requestSupabase(
        '/rest/v1/site_distrib_distributeurs?select=id'
          + '&status=eq.approved&visible=eq.true'
          + '&id=' + encodeURIComponent('in.(' + approvedIds.join(',') + ')') + '&limit=1',
        settings, token,
      );
      if (!Array.isArray(approved) || !approved.length) {
        return reply(403, { ok: false, code: 'NO_APPROVED_PARTNER_ACCOUNT' });
      }
    }
    // Only a short-lived access token goes to the JS memory; never refresh token,
    // never cookies/localStorage, never password or token in an URL.
    return reply(200, { ok: true, accessToken: token, expiresIn: Math.min(3600, session.expires_in) });
  } catch {
    return reply(503, { ok: false, code: 'AUTH_PROVIDER_UNAVAILABLE' });
  }
}
