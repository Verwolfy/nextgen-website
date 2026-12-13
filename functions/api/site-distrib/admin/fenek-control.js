import {adminContext,adminFetch,adminWriteGate,adminRpc,reply,readJsonLimited,objectKeysOnly} from '../../../../src/server/site-distrib-admin.js';
const ref=/^[a-zA-Z0-9_.-]{1,120}$/;
const types=['real','technical','commercial','ft','fds','published'];
export async function onRequestGet({request,env}){
 const ctx=await adminContext(request,env);
 if(ctx.response)return ctx.response;
 const product=new URL(request.url).searchParams.get('product');
 if(!ref.test(product||''))return reply(400,{ok:false,code:'INVALID_PRODUCT'});
 try{
  const records=await adminFetch(ctx,'site_distrib_fenek_controles_journal?select=controle,decision,justification,document_url,created_at&source_pf_id=eq.'+encodeURIComponent(product)+'&order=created_at.desc&limit=30');
  if(!Array.isArray(records)||records.length>30)throw Error('BAD_HISTORY');
  return reply(200,{ok:true,history:records});
 }catch{return reply(503,{ok:false,code:'CONTROL_HISTORY_UNAVAILABLE'});}
}
export async function onRequestPost({request,env}){
 const ctx=await adminContext(request,env,true);
 if(ctx.response)return ctx.response;
 const data=await readJsonLimited(request,2200);
 if(!objectKeysOnly(data,['product','control','approved','reason','documentUrl'])
 ||!ref.test(data?.product||'')||!types.includes(data?.control)
 ||typeof data.approved!=='boolean'||typeof data.reason!=='string'
 ||data.reason.trim().length<20||data.reason.trim().length>1000
 ||!(data.documentUrl===null||data.documentUrl===undefined||typeof data.documentUrl==='string'))
 return reply(400,{ok:false,code:'INVALID_REVIEW'});
 const doc=typeof data.documentUrl==='string'?data.documentUrl.trim():null;
 if(doc&&(!/^https:\/\/nextgen-buildingsolutions\.com\/[a-zA-Z0-9/_%.+?=&-]+\.pdf(?:\?[a-zA-Z0-9_=&.-]+)?$/.test(doc)||doc.length>500))
 return reply(400,{ok:false,code:'INVALID_DOCUMENT_URL'});
 if(data.approved&&['ft','fds'].includes(data.control)&&!doc)
 return reply(400,{ok:false,code:'DOCUMENT_REQUIRED'});
 if(!['ft','fds'].includes(data.control)&&doc)
 return reply(400,{ok:false,code:'DOCUMENT_NOT_EXPECTED'});
 const rate=await adminWriteGate(ctx,env);
 if(rate)return rate;
 if(data.approved&&['ft','fds'].includes(data.control)){
  // A valid-looking URL alone is insufficient: confirm the official document responds as PDF.
  try{
   const check=await fetch(doc,{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(7000)});
   if(!check.ok||!check.headers.get('content-type')?.toLowerCase().includes('application/pdf'))
    return reply(422,{ok:false,code:'DOCUMENT_NOT_ACCESSIBLE_PDF'});
  }catch{return reply(422,{ok:false,code:'DOCUMENT_NOT_ACCESSIBLE_PDF'});}
 }
 try{
  const result=await adminRpc(ctx,'site_distrib_admin_fenek_control_review',{
   p_product:data.product,p_control:data.control,p_approved:data.approved,
   p_reason:data.reason.trim(),p_document:doc
  });
  if(result!==true)throw Error('WRITE_NOT_CONFIRMED');
  return reply(200,{ok:true,publication:'no_offer_created'});
 }catch{return reply(409,{ok:false,code:'REVIEW_PRECONDITIONS_NOT_MET'});}
}
