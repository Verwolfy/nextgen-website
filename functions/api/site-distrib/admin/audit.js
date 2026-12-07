import {
  adminContext, adminFetch, reply, uuid,
} from '../../../../src/server/site-distrib-admin.js';

export async function onRequestGet({ request, env }) {
  const ctx = await adminContext(request, env);
  if (ctx.response) return ctx.response;
  const id = new URL(request.url).searchParams.get('distributor_id');
  if (id && !uuid(id)) return reply(400, { ok:false, code:'INVALID_DISTRIBUTOR' });
  try {
    const rows = await adminFetch(ctx,
      'site_distrib_journal_admin?select=id,actor_user_id,distributor_id,action,target_user_id,detail,created_at'
      + (id ? '&distributor_id=eq.' + encodeURIComponent(id) : '')
      + '&order=created_at.desc&limit=50');
    if (!Array.isArray(rows)) throw new Error('Bad audit rows');
    return reply(200, { ok:true, events:rows });
  } catch {
    return reply(503, { ok:false, code:'AUDIT_UNAVAILABLE' });
  }
}
