import {adminContext,adminFetch,reply} from '../../../../src/server/site-distrib-admin.js';

// An admin-only, read-only projection of the existing ERP clients table.
// Never grant browser access to public.clients or ship the service API key.
const clean=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
export async function onRequestGet({request,env}){
  const ctx=await adminContext(request,env);
  if(ctx.response)return ctx.response;
  if(ctx.role!=='network_admin')return reply(403,{ok:false,code:'ADMIN_NOT_AUTHORIZED'});
  try{
    const rows=await adminFetch(ctx,
      'clients?select=client_id,nom,categorie_client,type_client,wilaya,rc,nif,actif'
      +'&order=nom.asc&limit=501');
    // Do not silently omit clients if the source grows beyond the safe limit.
    if(!Array.isArray(rows)||rows.length>500)
      return reply(503,{ok:false,code:'ERP_CLIENT_LIST_INCOMPLETE'});
    const clients=rows.filter(row=>row&&typeof row==='object'&&
      typeof row.client_id==='string'&&row.client_id.length>0&&
      typeof row.nom==='string'&&row.nom.trim().length>0)
      .map(row=>({
        id:clean(row.client_id,120),
        name:clean(row.nom,200),
        category:clean(row.categorie_client,80),
        kind:clean(row.type_client,80),
        wilaya:clean(row.wilaya,120),
        rc:clean(row.rc,50),
        nif:clean(row.nif,50),
        active:clean(row.actif,20).toUpperCase()==='OUI',
      }));
    if(clients.length!==rows.length)
      return reply(503,{ok:false,code:'ERP_CLIENT_LIST_INCOMPLETE'});
    return reply(200,{ok:true,clients});
  }catch{
    return reply(503,{ok:false,code:'ERP_CLIENT_DIRECTORY_UNAVAILABLE'});
  }
}
