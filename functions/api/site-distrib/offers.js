import { reply, requireConfig, memberContext, approvedDistributor, requestSupabase } from '../../../src/server/site-distrib-shared.js';

export async function onRequestGet({ request, env }) {
  const { settings, response } = requireConfig(request, env);
  if (response) return response;
  const ctx = await memberContext(request, settings);
  if (ctx.response) return ctx.response;
  const distributorId = new URL(request.url).searchParams.get('distributor_id');
  if (!distributorId || distributorId.length > 40) return reply(400, { ok: false, code: 'INVALID_DISTRIBUTOR' });
  try {
    const distributor = await approvedDistributor(settings, ctx.token, ctx.memberships, distributorId);
    if (!distributor) return reply(404, { ok: false, code: 'DISTRIBUTOR_NOT_FOUND' });
    const rows = await requestSupabase(
      '/rest/v1/site_distrib_offres?select=id,fenek_sku_id,custom_product_id,'
      + 'unit_price_dzd,price_on_request,stock_quantity,minimum_quantity,stock_status,publication_status'
      + '&distributor_id=eq.' + encodeURIComponent(distributorId) + '&order=updated_at.desc&limit=100',
      settings, ctx.token,
    );
    if (!Array.isArray(rows)) throw new Error('Unexpected offers response');
    return reply(200, { ok: true, distributor: { id: distributor.id, name: distributor.business_name },
      offers: rows.slice(0, 100) });
  } catch {
    return reply(503, { ok: false, code: 'OFFERS_UNAVAILABLE' });
  }
}
