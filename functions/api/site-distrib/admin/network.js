import { adminContext, adminFetch, reply } from '../../../../src/server/site-distrib-admin.js';

export async function onRequestGet({ request, env }) {
  const ctx = await adminContext(request, env);
  if (ctx.response) return ctx.response;
  try {
    const rows = await adminFetch(ctx,
      'site_distrib_distributeurs?select=id,slug,business_name,legal_name,rc,nif,wilaya,status,visible,created_at'
      + '&order=created_at.desc&limit=100');
    if (!Array.isArray(rows)) throw new Error('Bad distributor rows');
    return reply(200, { ok:true, distributors:rows });
  } catch {
    return reply(503, { ok:false, code:'ADMIN_NETWORK_UNAVAILABLE' });
  }
}
