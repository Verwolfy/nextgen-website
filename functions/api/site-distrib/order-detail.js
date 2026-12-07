import {
  reply, requireConfig, memberContext, approvedDistributor, requestSupabase, uuid,
} from '../../../src/server/site-distrib-shared.js';

// Confidential seller order detail. No buyer contact information, private
// documents, invoices or tracking tokens are ever returned by this endpoint.
const ORDER_ROLES = new Set(['owner','manager','sales','viewer']);
export async function onRequestGet({ request, env }) {
  const {settings,response}=requireConfig(request,env);
  if(response)return response;
  const ctx=await memberContext(request,settings);
  if(ctx.response)return ctx.response;
  const params=new URL(request.url).searchParams;
  const distributorId=params.get('distributor_id');
  const orderId=params.get('order_id');
  if(!uuid(distributorId)||!uuid(orderId))
    return reply(400,{ok:false,code:'INVALID_ORDER_REFERENCE'});
  const member=ctx.memberships.find(m=>m.distributor_id===distributorId);
  if(!member||!ORDER_ROLES.has(member.role))
    return reply(403,{ok:false,code:'NOT_ALLOWED'});
  try{
    const distributor=await approvedDistributor(settings,ctx.token,ctx.memberships,distributorId);
    if(!distributor)return reply(404,{ok:false,code:'DISTRIBUTOR_NOT_FOUND'});
    const orders=await requestSupabase(
      '/rest/v1/site_distrib_commandes?select=id,order_number,status,currency,placed_at,submitted_total_dzd,seller_confirmed_total_dzd'
      +'&id=eq.'+encodeURIComponent(orderId)
      +'&distributor_id=eq.'+encodeURIComponent(distributorId)+'&limit=1',
      settings,ctx.token,
    );
    if(!Array.isArray(orders)||orders.length!==1||orders[0]?.id!==orderId)
      return reply(404,{ok:false,code:'ORDER_NOT_FOUND'});
    const rows=await requestSupabase(
      '/rest/v1/site_distrib_lignes_commande?select=id,item_reference_snapshot,item_name_snapshot,packaging_snapshot,quantity,unit_price_dzd_snapshot,price_on_request_snapshot,line_total_dzd_snapshot'
      +'&order_id=eq.'+encodeURIComponent(orderId)
      +'&distributor_id=eq.'+encodeURIComponent(distributorId)+'&limit=101',
      settings,ctx.token,
    );
    if(!Array.isArray(rows)||rows.length>100)
      return reply(503,{ok:false,code:'ORDER_LINES_INCOMPLETE'});
    return reply(200,{ok:true,order:orders[0],lines:rows});
  }catch{
    return reply(503,{ok:false,code:'ORDER_DETAIL_UNAVAILABLE'});
  }
}
