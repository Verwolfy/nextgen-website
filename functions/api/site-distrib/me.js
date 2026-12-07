import { reply, requireConfig, memberContext, requestSupabase, uuid } from '../../../src/server/site-distrib-shared.js';

export async function onRequestGet({ request, env }) {
  const { settings, response } = requireConfig(request, env);
  if (response) return response;
  const ctx = await memberContext(request, settings);
  if (ctx.response) return ctx.response;
  try {
    const ids = ctx.memberships.map(m => m.distributor_id);
    const list = await requestSupabase(
      '/rest/v1/site_distrib_distributeurs?select=id,slug,business_name,wilaya,status,visible'
      + '&id=' + encodeURIComponent('in.(' + ids.join(',') + ')')
      + '&status=eq.approved&visible=eq.true&limit=20',
      settings, ctx.token,
    );
    if (!Array.isArray(list)) throw new Error('Unexpected response');
    const distributors = list.filter(x => uuid(x?.id)).map(x => ({
      id: x.id, slug: x.slug, name: x.business_name,
      wilaya: x.wilaya,
      role: ctx.memberships.find(m => m.distributor_id === x.id)?.role || 'viewer',
    }));
    if (!distributors.length) return reply(403, { ok: false, code: 'NO_APPROVED_PARTNER_ACCOUNT' });
    return reply(200, { ok: true, distributors });
  } catch {
    return reply(503, { ok: false, code: 'DISTRIBUTOR_DATA_UNAVAILABLE' });
  }
}
