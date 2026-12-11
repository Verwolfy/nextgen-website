import { reply, config } from '../../../src/server/site-distrib-shared.js';

export function onRequestGet({ request, env }) {
  const settings = config(request, env);
  if (!settings) return reply(503, { ok: false, code: 'PARTNER_ACCESS_NOT_ENABLED' });
  if (typeof settings.turnstileSiteKey !== 'string' ||
      !/^[A-Za-z0-9_-]{16,128}$/.test(settings.turnstileSiteKey)) {
    return reply(503, { ok: false, code: 'PARTNER_ACCESS_NOT_CONFIGURED' });
  }
  return reply(200, { ok: true, turnstileSiteKey: settings.turnstileSiteKey,
    adminPasswordLoginAvailable:
      env.NEXTGEN_DISTRIB_ADMIN_ENABLED === 'true' &&
      env.NEXTGEN_DISTRIB_ADMIN_PASSWORD_LOGIN_ENABLED === 'true',
    distributorPasswordLoginAvailable:
      env.NEXTGEN_DISTRIB_PASSWORD_LOGIN_ENABLED === 'true',
    translationAvailable:typeof env.AI?.run==='function',
  });
}
