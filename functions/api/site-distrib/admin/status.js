import {
  adminContext, adminWriteGate, adminRpc, reply, readJsonLimited, uuid, objectKeysOnly,
} from '../../../../src/server/site-distrib-admin.js';

export async function onRequestPost({ request, env }) {
  const ctx = await adminContext(request, env, true);
  if (ctx.response) return ctx.response;
  const limited = await adminWriteGate(ctx, env);
  if (limited) return limited;
  const data = await readJsonLimited(request, 1200);
  if (!objectKeysOnly(data,['distributorId','status','legalCheck']) ||
      !uuid(data.distributorId) ||
      !['pending','approved','suspended','rejected'].includes(data.status) ||
      (data.status === 'approved' && data.legalCheck !== true)) {
    return reply(400, { ok:false, code:'INVALID_APPROVAL_REQUEST' });
  }
  try {
    const changed = await adminRpc(ctx,'site_distrib_admin_statut_distributeur',{
      p_distributor:data.distributorId, p_status:data.status,
      p_legal_check:data.legalCheck === true,
    });
    if (changed !== true) throw new Error('Not changed');
    return reply(200, { ok:true, status:data.status });
  } catch {
    return reply(409, { ok:false, code:'DISTRIBUTOR_APPROVAL_REJECTED' });
  }
}
