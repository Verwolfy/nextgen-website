import {shopMember,reply,sameOriginPost} from '../../../src/server/site-distrib-shop.js';
import {readJsonLimited} from '../../../src/server/site-distrib-shared.js';
import {productLocales} from '../../../src/server/site-distrib-translations.js';

const editable=['owner','manager','catalog_editor'];
// An instruction-following multilingual model performs better on technical
// Arabic construction vocabulary than the former M2M100 word-level model.
const model='@cf/google/gemma-4-26b-a4b-it';
const languageName={fr:'French',ar:'Modern Standard Arabic',en:'English'};
const fieldLimits={name:140,description:1200,packaging:100};
const text=value=>typeof value==='string'?value.trim():'';
const valid=(value,max)=>typeof value==='string'&&value.length<=max;
const systemPrompt=[
  'You translate B2B construction-material product listings accurately.',
  'Preserve the original meaning, material names, quantities, standards,',
  'dosages, units and usage restrictions. Never invent or infer performance,',
  'certification, ingredients, intended uses or safety claims.',
  'Arabic technical glossary: mortier = مونة; mortier de réparation = مونة إصلاح;',
  'béton = خرسانة; colle à carrelage = لاصق البلاط; sac = كيس.',
  'Translate each field into each requested target language.',
  'Return ONLY a JSON object with one key per target language',
  'and exactly name, description and packaging string fields in each key.',
  'No markdown, comments, explanations, additional keys or approval flags.',
].join(' ');

// Cloudflare Workers AI may return chat completions or a simple response string.
// Reject malformed or truncated output rather than returning invented translations.

// Fail closed on machine translations that alter technical numeric facts.
// Arabic/Persian digits and decimal separators are normalized, not removed.
const normalizedNumericText=value=>String(value).replace(/[²³]/g,'')
  .replace(/[٠-٩]/g,char=>String(char.charCodeAt(0)-0x660))
  .replace(/[۰-۹]/g,char=>String(char.charCodeAt(0)-0x6f0))
  .replace(/\u066b/g,'.').replace(/\u066c/g,'');
function numericFacts(value){
  const input=normalizedNumericText(value);
  const found=[];
  for(const match of input.matchAll(/[-−]?\d+(?:[.,]\d+)*/g)){
    const before=input.slice(0,match.index);
    const negative=/^[-−]/.test(match[0])&&!/\d\s*$/.test(before);
    const number=Number(match[0].replace(/^[-−]/,'').replace(',','.'));
    if(!Number.isFinite(number))return null;
    found.push((negative?'-':'')+String(number));
  }
  return found.sort().join('|');
}
function technicalCodes(value){
  return (String(value).toUpperCase().match(/\b[A-Z]{1,10}\d[A-Z0-9-]*\b/g)||[])
    .sort().join('|');
}
export function translationPreservesFacts(source,target){
  const src=numericFacts(source),dst=numericFacts(target);
  return src!==null&&dst!==null&&src===dst
    &&technicalCodes(source)===technicalCodes(target);
}

export function parseProductTranslation(response,targets,sourceFields){
  if(response?.choices?.[0]?.finish_reason==='length')throw Error('TRUNCATED_TRANSLATION');
  const raw=response?.choices?.[0]?.message?.content??response?.response;
  if(typeof raw!=='string'||raw.length>12000)throw Error('INVALID_TRANSLATION');
  const cleaned=raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'')
    .replace(/\s*\x60\x60\x60$/,'');
  const data=JSON.parse(cleaned);
  if(!data||typeof data!=='object'||Array.isArray(data)
    ||Object.keys(data).length!==targets.length
    ||Object.keys(data).some(k=>!targets.includes(k)))
    throw Error('INVALID_TRANSLATION_LANGUAGES');
  const translations={};
  for(const lang of targets){
    const fields=data[lang];
    if(!fields||typeof fields!=='object'||Array.isArray(fields)
      ||Object.keys(fields).length!==3
      ||Object.keys(fields).some(k=>!Object.hasOwn(fieldLimits,k)))
      throw Error('INVALID_TRANSLATION_FIELDS');
    const candidate={};
    for(const [key,max] of Object.entries(fieldLimits)){
      const value=fields[key];
      if(typeof value!=='string'||value.length>max)throw Error('INVALID_TRANSLATION_SIZE');
      candidate[key]=sourceFields[key]?text(value):'';
      if(sourceFields[key]&&!candidate[key])throw Error('EMPTY_TRANSLATION');
      if(sourceFields[key]&&!translationPreservesFacts(sourceFields[key],candidate[key]))
        throw Error('TRANSLATION_FACTS_CHANGED');
    }
    translations[lang]=candidate;
  }
  return translations;
}

export async function onRequestPost({request,env}){
  if(!sameOriginPost(request))return reply(403,{ok:false,code:'ORIGIN_REJECTED'});
  const body=await readJsonLimited(request,7000);
  if(!body||typeof body!=='object'||Array.isArray(body)
    ||Object.keys(body).some(k=>!['distributorId','sourceLang','name','description','packaging'].includes(k))
    ||!productLocales.includes(body.sourceLang)
    ||!valid(body.name,140)||text(body.name).length<2
    ||!valid(body.description,1200)||!valid(body.packaging,100))
    return reply(400,{ok:false,code:'INVALID_TRANSLATION_REQUEST'});
  const ctx=await shopMember(request,env,body.distributorId,editable);
  if(ctx.response)return ctx.response;
  if(typeof env?.AI?.run!=='function')
    return reply(503,{ok:false,code:'TRANSLATION_PROVIDER_NOT_CONFIGURED'});
  try{
    const fields={name:text(body.name),description:text(body.description),
      packaging:text(body.packaging)};
    const targets=productLocales.filter(l=>l!==body.sourceLang);
    const result=await env.AI.run(model,{
      messages:[
        {role:'system',content:systemPrompt},
        {role:'user',content:JSON.stringify({
          sourceLanguage:languageName[body.sourceLang],
          targetLanguages:Object.fromEntries(targets.map(l=>[l,languageName[l]])),
          fields,
        })},
      ],
      chat_template_kwargs:{enable_thinking:false},
      max_completion_tokens:3200,
      temperature:0.1,
      stream:false,
    });
    const translations=parseProductTranslation(result,targets,fields);
    // Suggestions never update Supabase or approve/publish a listing.
    return reply(200,{ok:true,sourceLang:body.sourceLang,translations,
      reviewed:false,publication:'no_offer_created'});
  }catch{
    return reply(503,{ok:false,code:'TRANSLATION_PROVIDER_UNAVAILABLE'});
  }
}
