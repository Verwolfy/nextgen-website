import {
  adminContext, adminWriteGate, adminRpc, reply, readJsonLimited, objectKeysOnly, legalText,
} from '../../../../src/server/site-distrib-admin.js';

export async function onRequestPost({ request, env }) {
  const ctx = await adminContext(request, env, true);
  if (ctx.response) return ctx.response;
  const limited = await adminWriteGate(ctx, env);
  if (limited) return limited;
  const data = await readJsonLimited(request, 2400);
  if (!objectKeysOnly(data,['slug','businessName','legalName','wilaya','rc','nif']) ||
      typeof data.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug) ||
      data.slug.length > 90 || !legalText(data.businessName,2,160) ||
      !legalText(data.legalName,2,200) || !legalText(data.wilaya,2,120) ||
      (data.rc !== undefined && !legalText(data.rc,0,50)) ||
      (data.nif !== undefined && !legalText(data.nif,0,50))) {
    return reply(400, { ok:false, code:'INVALID_DISTRIBUTOR_DATA' });
  }
  try {
    const id = await adminRpc(ctx,'site_distrib_admin_creer_distributeur',{
      p_slug:data.slug, p_business_name:data.businessName, p_legal_name:data.legalName,
      p_wilaya:data.wilaya, p_rc:data.rc || null, p_nif:data.nif || null,
    });
    if (typeof id !== 'string') throw new Error('Missing id');
    return reply(201, { ok:true, id, status:'pending' });
  } catch {
    return reply(409, { ok:false, code:'DISTRIBUTOR_CREATION_REJECTED' });
  }
}
