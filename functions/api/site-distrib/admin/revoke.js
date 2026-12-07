import {
  adminContext, adminWriteGate, adminRpc, reply, readJsonLimited, uuid, objectKeysOnly,
} from '../../../../src/server/site-distrib-admin.js';

export async function onRequestPost({ request, env }) {
  const ctx = await adminContext(request, env, true);
  if (ctx.response) return ctx.response;
  const limited = await adminWriteGate(ctx, env);
  if (limited) return limited;
  const data = await readJsonLimited(request, 700);
  if (!objectKeysOnly(data,['distributorId','userId']) ||
      !uuid(data.distributorId) || !uuid(data.userId)) {
    return reply(400, { ok:false, code:'INVALID_REVOKE_REQUEST' });
  }
  try {
    const changed = await adminRpc(ctx,'site_distrib_admin_revoquer_membre',{
      p_distributor:data.distributorId,p_user_id:data.userId,
    });
    if (changed !== true) throw new Error('Revoke failed');
    return reply(200, { ok:true, revoked:true });
  } catch {
    return reply(409, { ok:false, code:'MEMBERSHIP_REVOKE_REJECTED' });
  }
}
