import {
  adminContext, adminWriteGate, adminRpc, reply, readJsonLimited, uuid, objectKeysOnly, ROLES,
} from '../../../../src/server/site-distrib-admin.js';

// Links an EXISTING identity from a previously reviewed Supabase Auth invitation.
// No invite e-mail is sent by this endpoint; admin operations must verify the
// address and the exact auth.users ID, and the database rejects mismatches.
export async function onRequestPost({ request, env }) {
  const ctx = await adminContext(request, env, true);
  if (ctx.response) return ctx.response;
  const limited = await adminWriteGate(ctx, env);
  if (limited) return limited;
  const data = await readJsonLimited(request, 1400);
  if (!objectKeysOnly(data,['distributorId','email','userId','role']) ||
      !uuid(data.distributorId) || !uuid(data.userId) ||
      !ROLES.has(data.role) || typeof data.email !== 'string' ||
      !/^[^\s@]{1,100}@[^\s@]{1,150}\.[^\s@]{2,30}$/.test(data.email)) {
    return reply(400, { ok:false, code:'INVALID_INVITATION_LINK' });
  }
  try {
    const id = await adminRpc(ctx,'site_distrib_admin_lier_invitation',{
      p_distributor:data.distributorId, p_email:data.email.trim().toLowerCase(),
      p_user_id:data.userId, p_role:data.role,
    });
    if (typeof id !== 'string') throw new Error('Invalid invitation id');
    return reply(201, { ok:true, invitationId:id });
  } catch {
    return reply(409, { ok:false, code:'INVITATION_LINK_REJECTED' });
  }
}
