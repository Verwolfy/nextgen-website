import {shopMember,reply,sameOriginPost} from '../../../src/server/site-distrib-shop.js';
import {readJsonLimited} from '../../../src/server/site-distrib-shared.js';
import {productLocales} from '../../../src/server/site-distrib-translations.js';

const editable=['owner','manager','catalog_editor'];
const model='@cf/meta/m2m100-1.2b';
const aiLanguage={fr:'french',ar:'arabic',en:'english'};
const text=value=>typeof value==='string'?value.trim():'';
const valid=(value,max)=>typeof value==='string'&&value.length<=max;
export async function onRequestPost({request,env}){
  if(!sameOriginPost(request))return reply(403,{ok:false,code:'ORIGIN_REJECTED'});
  const body=await readJsonLimited(request,3200);
  if(!body||typeof body!=='object'||Array.isArray(body)
    ||Object.keys(body).some(k=>!['distributorId','sourceLang','name','description','packaging'].includes(k))
    ||!productLocales.includes(body.sourceLang)
    ||!valid(body.name,140)||text(body.name).length<2
    ||!valid(body.description,1200)||!valid(body.packaging,100))
    return reply(400,{ok:false,code:'INVALID_TRANSLATION_REQUEST'});
  const ctx=await shopMember(request,env,body.distributorId,editable);
  if(ctx.response)return ctx.response;
  // Translation is a suggestion, never an automatic product update or approval.
  // A Pages Workers AI binding named AI is configured separately by Cloudflare.
  if(typeof env?.AI?.run!=='function')
    return reply(503,{ok:false,code:'TRANSLATION_PROVIDER_NOT_CONFIGURED'});
  try{
    const fields={name:text(body.name),description:text(body.description),
      packaging:text(body.packaging)};
    const candidates={};
    for(const target of productLocales.filter(l=>l!==body.sourceLang)){
      const translations=await Promise.all(Object.entries(fields).map(async([field,input])=>{
        if(!input)return [field,''];
        const response=await env.AI.run(model,{text:input,
          source_lang:aiLanguage[body.sourceLang],
          target_lang:aiLanguage[target]});
        const value=text(response?.translated_text);
        const limit=field==='name'?140:field==='description'?1200:100;
        if(!value||value.length>limit)throw Error('TRANSLATION_INVALID');
        return [field,value];
      }));
      candidates[target]=Object.fromEntries(translations);
    }
    return reply(200,{ok:true,sourceLang:body.sourceLang,
      translations:candidates,reviewed:false,publication:'no_offer_created'});
  }catch{return reply(503,{ok:false,code:'TRANSLATION_PROVIDER_UNAVAILABLE'})}
}
