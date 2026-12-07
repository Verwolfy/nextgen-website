import { adminContext, reply } from '../../../../src/server/site-distrib-admin.js';

export async function onRequestGet({ request, env }) {
  const ctx = await adminContext(request, env);
  if (ctx.response) return ctx.response;
  return reply(200, { ok:true, role:ctx.role });
}
