import { reply, requireConfig, sameOriginPost, bearerToken } from '../../../src/server/site-distrib-shared.js';

export async function onRequestPost({ request, env }) {
  const { settings, response } = requireConfig(request, env);
  if (response) return response;
  if (!sameOriginPost(request)) return reply(403, { ok: false, code: 'ORIGIN_REJECTED' });
  const token = bearerToken(request);
  if (!token) return reply(401, { ok: false, code: 'AUTH_REQUIRED' });
  try {
    const ended = await fetch(settings.dbUrl + '/auth/v1/logout', {
      method: 'POST',
      headers: { apikey: settings.key, authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(7500),
    });
    if (!ended.ok) return reply(503, { ok: false, code: 'LOGOUT_UNAVAILABLE' });
    return reply(200, { ok: true });
  } catch {
    return reply(503, { ok: false, code: 'LOGOUT_UNAVAILABLE' });
  }
}
