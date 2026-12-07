import { reply, requireConfig, memberContext, approvedDistributor, requestSupabase } from '../../../src/server/site-distrib-shared.js';

export async function onRequestGet({ request, env }) {
  const { settings, response } = requireConfig(request, env);
  if (response) return response;
  const ctx = await memberContext(request, settings);
  if (ctx.response) return ctx.response;
  const distributorId = new URL(request.url).searchParams.get('distributor_id');
  if (!distributorId || distributorId.length > 40) return reply(400, { ok: false, code: 'INVALID_DISTRIBUTOR' });
  const member = ctx.memberships.find(m => m.distributor_id === distributorId);
  if (!member || !['owner','manager','sales','viewer'].includes(member.role)) {
    return reply(403, { ok: false, code: 'NOT_ALLOWED' });
  }
  try {
    const distributor = await approvedDistributor(settings, ctx.token, ctx.memberships, distributorId);
    if (!distributor) return reply(404, { ok: false, code: 'DISTRIBUTOR_NOT_FOUND' });
    const rows = await requestSupabase(
      '/rest/v1/site_distrib_commandes?select=id,order_number,status,placed_at'
      + '&distributor_id=eq.' + encodeURIComponent(distributorId)
      + '&order=placed_at.desc&limit=50',
      settings, ctx.token,
    );
    if (!Array.isArray(rows)) throw new Error('Unexpected orders response');
    return reply(200, { ok: true, orders: rows.slice(0, 50) });
  } catch {
    return reply(503, { ok: false, code: 'ORDERS_UNAVAILABLE' });
  }
}
