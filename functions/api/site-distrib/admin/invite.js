import {
  adminContext, adminWriteGate, adminRpc, adminFetch, reply,
  readJsonLimited, uuid, objectKeysOnly, ROLES,
} from '../../../../src/server/site-distrib-admin.js';

// The currently configured Supabase Auth Site URL is the French NextGen
// homepage. Redirect invitation sessions there so they enter the verified
// hash-fragment router; no unapproved wildcard redirect is needed.
// No email is sent without an authenticated network administrator's POST.
const INVITE_REDIRECT_URL = 'https://nextgen-buildingsolutions.com/fr/';

export async function onRequestPost({ request, env }) {
  // Fail closed before any Auth/API request when the pilot has not enabled
  // BOTH invitation sending and the activation callback.
  if (env?.NEXTGEN_DISTRIB_AUTO_INVITES_ENABLED !== 'true' ||
      env?.NEXTGEN_DISTRIB_INVITE_ACTIVATION_ENABLED !== 'true') {
    return reply(503, { ok:false, code:'INVITATIONS_NOT_ENABLED' });
  }
  const ctx = await adminContext(request, env, true);
  if (ctx.response) return ctx.response;
  const gated = await adminWriteGate(ctx, env);
  if (gated) return gated;
  const body = await readJsonLimited(request, 1300);
  if (!objectKeysOnly(body,['distributorId','email','role','lang']) ||
      !uuid(body.distributorId) || !ROLES.has(body.role) ||
      (body.lang !== undefined && !['fr','ar','en'].includes(body.lang)) ||
      typeof body.email !== 'string' ||
      !/^[^\s@]{1,100}@[^\s@]{1,150}\.[^\s@]{2,30}$/.test(body.email) ||
      body.email.length > 254) {
    return reply(400, { ok:false, code:'INVALID_INVITATION_DATA' });
  }
  // Always verify that the enterprise is approved before sending an e-mail.
  try {
    const rows = await adminFetch(ctx,
      'site_distrib_distributeurs?select=id&status=eq.approved&visible=eq.true&id=eq.'
      + encodeURIComponent(body.distributorId) + '&limit=1');
    if (!Array.isArray(rows) || rows.length !== 1) {
      return reply(409, { ok:false, code:'DISTRIBUTOR_NOT_APPROVED' });
    }
  } catch {
    return reply(503, { ok:false, code:'INVITATION_CHECK_UNAVAILABLE' });
  }
  const email = body.email.trim().toLowerCase();
  try {
    const invite = await fetch(
      ctx.settings.dbUrl + '/auth/v1/invite?redirect_to=' + encodeURIComponent(
        INVITE_REDIRECT_URL), {
      method:'POST',
      headers: { apikey:ctx.secret, 'content-type':'application/json', accept:'application/json' },
      body:JSON.stringify({ email }),
      signal:AbortSignal.timeout(7500),
    });
    if (!invite.ok) return reply(409, { ok:false, code:'INVITATION_NOT_SENT' });
    const authUser = await invite.json();
    if (!uuid(authUser?.id) || authUser.email?.toLowerCase() !== email) {
      return reply(503, { ok:false, code:'INVITATION_IDENTITY_UNVERIFIED' });
    }
    // Atomic database RPC checks auth.users email and logs membership+invitation.
    // If this fails, the identity has no new distributor role; the admin must
    // reconcile the invitation using the existing guarded manual linkage API.
    const id = await adminRpc(ctx, 'site_distrib_admin_lier_invitation', {
      p_distributor:body.distributorId,
      p_email:email, p_user_id:authUser.id, p_role:body.role,
    });
    if (!uuid(id)) throw new Error('Invitation was not linked');
    return reply(201, { ok:true, invitationId:id, status:'sent' });
  } catch {
    return reply(503, { ok:false, code:'INVITATION_RECONCILIATION_REQUIRED' });
  }
}
