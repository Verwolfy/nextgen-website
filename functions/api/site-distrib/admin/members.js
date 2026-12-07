import {
  adminContext, adminFetch, reply, uuid,
} from '../../../../src/server/site-distrib-admin.js';

export async function onRequestGet({ request, env }) {
  const ctx = await adminContext(request, env);
  if (ctx.response) return ctx.response;
  const id = new URL(request.url).searchParams.get('distributor_id');
  if (!uuid(id)) return reply(400, { ok:false, code:'INVALID_DISTRIBUTOR' });
  try {
    const rows = await adminFetch(ctx,
      'site_distrib_membres?select=distributor_id,user_id,role,active,created_at'
      + '&distributor_id=eq.' + encodeURIComponent(id)
      + '&order=created_at.desc&limit=100');
    if (!Array.isArray(rows)) throw new Error('Bad membership rows');
    return reply(200, { ok:true, members:rows });
  } catch {
    return reply(503, { ok:false, code:'MEMBERS_UNAVAILABLE' });
  }
}
