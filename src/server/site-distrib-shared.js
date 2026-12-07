// NextGen distributors / Cloudflare Pages Functions.
// Read-only portal in V1: never use service_role, never access private ERP tables.
const ERP_PROJECT_REF = 'wenydirqtmkywbxbxfal';
const ALLOWED_ROLES = new Set(['owner', 'manager', 'catalog_editor', 'sales', 'viewer']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function reply(status, payload = { ok: false, code: 'UNAVAILABLE' }) {
  return new Response(JSON.stringify(payload), {
    status, headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store, private',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
      'vary': 'Authorization',
    },
  });
}

export function config(request, env, adminBootstrapOnly = false) {
  // The initial owner can set a password without opening the distributor
  // portal or any other partner APIs. Only the dedicated bootstrap handler
  // may request this narrow exception, with its own feature flag.
  if (env?.NEXTGEN_DISTRIB_ENABLED !== 'true' &&
      !(adminBootstrapOnly && env?.NEXTGEN_DISTRIB_ADMIN_BOOTSTRAP_ENABLED === 'true')) return null;
  const url = new URL(request.url);
  if (url.protocol !== 'https:' ||
      typeof env.NEXTGEN_DISTRIB_EXPECTED_HOSTNAME !== 'string' ||
      url.hostname !== env.NEXTGEN_DISTRIB_EXPECTED_HOSTNAME ||
      url.hostname !== 'nextgen-buildingsolutions.com') return null;
  const dbUrl = 'https://' + ERP_PROJECT_REF + '.supabase.co';
  if (env.NEXTGEN_DISTRIB_SUPABASE_URL !== dbUrl) return null;
  const key = env.NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY;
  if (typeof key !== 'string' || key.length < 30 || key.length > 2048) return null;
  return { dbUrl, key, turnstileSiteKey: env.NEXTGEN_DISTRIB_TURNSTILE_SITE_KEY };
}

export function requireConfig(request, env, adminBootstrapOnly = false) {
  const settings = config(request, env, adminBootstrapOnly);
  if (!settings) return { response: reply(503, { ok: false, code: 'PARTNER_ACCESS_NOT_ENABLED' }) };
  return { settings };
}

export function sameOriginPost(request) {
  const u = new URL(request.url);
  return u.protocol === 'https:' && request.headers.get('origin') === u.origin;
}

export function bearerToken(request) {
  const h = request.headers.get('authorization') || '';
  const m = /^Bearer ([A-Za-z0-9_.-]+)$/.exec(h);
  return m && m[1].length >= 32 && m[1].length <= 4096 ? m[1] : null;
}

export function uuid(value) {
  return typeof value === 'string' && UUID.test(value);
}

export async function requestSupabase(url, settings, token, options = {}) {
  const result = await fetch(settings.dbUrl + url, {
    method: options.method || 'GET',
    headers: {
      apikey: settings.key,
      authorization: 'Bearer ' + token,
      accept: 'application/json',
      ...(options.body ? { 'content-type': 'application/json' } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(7500),
  });
  if (!result.ok) throw new Error('Upstream API unavailable');
  return result.json();
}

export async function identity(settings, token) {
  const user = await requestSupabase('/auth/v1/user', settings, token);
  if (!uuid(user?.id)) throw new Error('Missing Auth identity');
  return user;
}

export async function membership(settings, token, userId) {
  const url = '/rest/v1/site_distrib_membres?select=distributor_id,role,active'
    + '&active=eq.true&user_id=eq.' + encodeURIComponent(userId)
    + '&limit=20';
  const items = await requestSupabase(url, settings, token);
  if (!Array.isArray(items)) throw new Error('Unexpected membership response');
  return items.filter(row => uuid(row?.distributor_id) &&
    ALLOWED_ROLES.has(row.role) && row.active === true);
}

export async function memberContext(request, settings) {
  const token = bearerToken(request);
  if (!token) return { response: reply(401, { ok: false, code: 'AUTH_REQUIRED' }) };
  try {
    const user = await identity(settings, token);
    const memberships = await membership(settings, token, user.id);
    if (memberships.length === 0) {
      return { response: reply(403, { ok: false, code: 'PARTNER_MEMBERSHIP_REQUIRED' }) };
    }
    return { token, user, memberships };
  } catch {
    return { response: reply(401, { ok: false, code: 'AUTH_REQUIRED' }) };
  }
}

export async function approvedDistributor(settings, token, memberships, requestedId) {
  if (!uuid(requestedId) || !memberships.some(m => m.distributor_id === requestedId)) return null;
  const items = await requestSupabase(
    '/rest/v1/site_distrib_distributeurs?select=id,slug,business_name,wilaya,status,visible'
    + '&id=eq.' + encodeURIComponent(requestedId) + '&status=eq.approved&visible=eq.true&limit=1',
    settings, token,
  );
  return Array.isArray(items) && items.length === 1 ? items[0] : null;
}

export async function readJsonLimited(request, maxBytes = 4096) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '')) return null;
  const length = request.headers.get('content-length');
  if (length !== null && (!/^\d{1,8}$/.test(length) || Number(length) > maxBytes)) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  let size = 0;
  const chunks = [];
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let pos = 0;
  for (const x of chunks) { bytes.set(x, pos); pos += x.length; }
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); }
  catch { return null; }
}

/** Cloudflare Pages Functions call a dedicated Worker via a Service Binding.
 * Pages does not directly support the Workers native Rate Limiting binding.
 * Fail closed if that service, its shared secret or a valid permit is absent.
 */
export async function limitDistributorAction(env, scope, key) {
  const service = env?.NEXTGEN_DISTRIB_LIMIT_SERVICE;
  const secret = env?.NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET;
  if (!service || typeof service.fetch !== 'function' ||
      typeof secret !== 'string' || secret.length < 32) {
    return { code:'RATE_LIMIT_NOT_CONFIGURED' };
  }
  try {
    const response = await service.fetch('https://nextgen-internal.invalid/limit', {
      method:'POST',
      headers: {
        authorization:'Bearer ' + secret,
        'content-type':'application/json',
      },
      body:JSON.stringify({ scope, key }),
    });
    if (response.status === 429) return { code:'RATE_LIMIT_EXCEEDED' };
    if (!response.ok) return { code:'RATE_LIMIT_UNAVAILABLE' };
    const data = await response.json();
    return data?.allow === true
      ? { ok:true } : { code:'RATE_LIMIT_UNAVAILABLE' };
  } catch {
    return { code:'RATE_LIMIT_UNAVAILABLE' };
  }
}
