// NextGen distributor network administration (read side). All elevated
// PostgREST writes are guarded by live Supabase Auth + a dedicated RLS admin row.
// Never enable without configuring separate NEXTGEN_DISTRIB_ADMIN_ENABLED.
import {
  reply, requireConfig, bearerToken, identity, requestSupabase, uuid, sameOriginPost,
  readJsonLimited, limitDistributorAction,
} from './site-distrib-shared.js';

const PRIVILEGES = new Set(['network_admin', 'network_viewer']);
const ROLE = new Set(['owner','manager','catalog_editor','sales','viewer']);
export { reply, uuid, sameOriginPost, readJsonLimited };
export const ROLES = ROLE;

export async function adminContext(request, env, writable = false) {
  const { settings, response } = requireConfig(request, env);
  if (response) return { response };
  if (env?.NEXTGEN_DISTRIB_ADMIN_ENABLED !== 'true') {
    return { response: reply(503, { ok:false, code:'NETWORK_ADMIN_NOT_ENABLED' }) };
  }
  if (writable) {
    if (!sameOriginPost(request)) {
      return { response: reply(403, { ok:false, code:'ORIGIN_REJECTED' }) };
    }
    if (typeof env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY !== 'string' ||
        env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY.length < 40 ||
        env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY === settings.key) {
      return { response: reply(503, { ok:false, code:'NETWORK_ADMIN_SECRET_MISSING' }) };
    }
  }
  const token = bearerToken(request);
  if (!token) return { response: reply(401, { ok:false, code:'AUTH_REQUIRED' }) };
  try {
    const user = await identity(settings, token);
    // Revalidate the verified Auth identity on every privileged API request.
    if (!user.email_confirmed_at || typeof user.email !== 'string') {
      return { response: reply(403, { ok:false, code:'ADMIN_IDENTITY_UNVERIFIED' }) };
    }
    const result = await requestSupabase(
      '/rest/v1/site_distrib_admins?select=user_id,role,active&user_id=eq.'
      + encodeURIComponent(user.id) + '&active=eq.true&limit=1',
      settings, token,
    );
    const admin = Array.isArray(result) && result.length === 1 ? result[0] : null;
    if (!admin || admin.user_id !== user.id || !PRIVILEGES.has(admin.role)
      || (writable && admin.role !== 'network_admin')) {
      return { response: reply(403, { ok:false, code:'ADMIN_NOT_AUTHORIZED' }) };
    }
    return { settings, actorId:user.id, role:admin.role, secret: env.NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY ?? null };
  } catch {
    return { response: reply(401, { ok:false, code:'AUTH_REQUIRED' }) };
  }
}

export async function adminWriteGate(ctx, env) {
  const result = await limitDistributorAction(env,'admin',ctx.actorId);
  if (!result.ok) return reply(result.code === 'RATE_LIMIT_EXCEEDED' ? 429 : 503,
    { ok:false, code:result.code });
  return null;
}

export async function adminFetch(ctx, path, options = {}) {
  if (typeof ctx.secret !== 'string') throw new Error('No server admin secret');
  const response = await fetch(ctx.settings.dbUrl + '/rest/v1/' + path, {
    method: options.method || 'GET',
    headers: {
      apikey:ctx.secret, // Supabase sb_secret_* is an API key, NOT a bearer JWT.
      accept:'application/json',
      ...(options.body !== undefined ? { 'content-type':'application/json' } : {}),
    },
    body:options.body === undefined ? undefined : JSON.stringify(options.body),
    signal:AbortSignal.timeout(7500),
  });
  if (!response.ok) throw new Error('Privileged RPC rejected');
  return response.json();
}

export async function adminRpc(ctx, functionName, params) {
  if (!/^site_distrib_admin_[a-z_]+$/.test(functionName)) throw new Error('RPC not allowed');
  return adminFetch(ctx, 'rpc/' + functionName, { method:'POST', body: { ...params, p_actor:ctx.actorId } });
}

export function legalText(value, min=2, max=160) {
  return typeof value === 'string' && value.trim().length >= min
    && value.trim().length <= max;
}
export function objectKeysOnly(body, fields) {
  return body && typeof body === 'object' && !Array.isArray(body) &&
    Object.keys(body).every(k => fields.includes(k));
}
