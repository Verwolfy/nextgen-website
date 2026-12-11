import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validProductTranslations,translationsReady,localeProduct} from '../src/server/site-distrib-translations.js';
import {onRequestPost as translate,parseProductTranslation,translationPreservesFacts} from '../functions/api/site-distrib/custom-translate.js';
import {onRequestPost as save} from '../functions/api/site-distrib/custom-products.js';

const seller='00000000-0000-4000-8000-000000000075',actor='00000000-0000-4000-8000-000000000099',token='t'.repeat(90);
const env={NEXTGEN_DISTRIB_ENABLED:'true',NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+'p'.repeat(40)};
const original={name:'Mortier de réparation',description:'Réparation du béton',packaging:'Sac 25 kg'};
const translations={source_lang:'fr',reviewed:true,fr:original,ar:{name:'مونة إصلاح',description:'إصلاح الخرسانة',packaging:'كيس 25 كغ'},en:{name:'Repair mortar',description:'Concrete repair',packaging:'25 kg bag'}};
const request=(path,body,auth=true)=>new Request('https://nextgen-buildingsolutions.com/api/site-distrib/'+path,{method:'POST',headers:{origin:'https://nextgen-buildingsolutions.com','content-type':'application/json',...(auth?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
const res=value=>new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}});
async function withMember(fn){
 const old=globalThis.fetch;
 globalThis.fetch=async(u,opts={})=>{
  const p=new URL(u).pathname;
  if(p==='/auth/v1/user')return res({id:actor,email:'pilot@example.invalid',email_confirmed_at:'2026-12-11T00:00:00Z'});
  if(p==='/rest/v1/site_distrib_membres')return res([{distributor_id:seller,role:'owner',active:true}]);
  if(p==='/rest/v1/site_distrib_distributeurs')return res([{id:seller,status:'approved',visible:true}]);
  if(p==='/rest/v1/site_distrib_produits_tiers'&&opts.method==='POST')
    return res([{id:'00000000-0000-4000-8000-000000000010',distributor_id:seller,moderation_status:'draft',...JSON.parse(opts.body)}]);
  throw Error('Unexpected upstream '+p);
 };
 try{await fn()}finally{globalThis.fetch=old}
}
test('locale translations preserve original and existing legacy fallback',()=>{
 assert.deepEqual(validProductTranslations(translations,'fr',original),translations);
 assert.equal(translationsReady(translations),true);
 assert.equal(translationsReady({...translations,reviewed:false}),false);
 assert.equal(translationsReady({...translations,ar:{...translations.ar,name:''}}),false);
 assert.equal(validProductTranslations({...translations,fr:{...original,name:'Modified'}},'fr',original),null);
 assert.equal(localeProduct({name:original.name,description:original.description,packaging_label:original.packaging,content_i18n:translations},'ar').name,translations.ar.name);
 assert.equal(localeProduct({name:'Legacy',description:'Original',content_i18n:{}},'en').description,'Original');
});
test('automatic translation is never available to anonymous users and fails closed when unconfigured',async()=>{
 const body={distributorId:seller,sourceLang:'fr',...original};
 assert.equal((await translate({request:request('custom-translate',body,false),env})).status,401);
 await withMember(async()=>{
  const r=await translate({request:request('custom-translate',body),env});
  assert.equal(r.status,503);
  assert.equal((await r.json()).code,'TRANSLATION_PROVIDER_NOT_CONFIGURED');
 });
});
test('Workers AI generates both languages in one carefully parsed request, never publishing',async()=>{
 const jobs=[];
 const provider={ar:{name:'مونة إصلاح',description:'إصلاح الخرسانة',packaging:'كيس 25 كغ'},
   en:{name:'Repair mortar',description:'Concrete repair',packaging:'25 kg bag'}};
 await withMember(async()=>{
  const r=await translate({request:request('custom-translate',{distributorId:seller,sourceLang:'fr',...original}),
    env:{...env,AI:{run:async(model,input)=>{
      jobs.push({model,input});
      return {choices:[{finish_reason:'stop',
        message:{content:'```json'+String.fromCharCode(10)+JSON.stringify(provider)+String.fromCharCode(10)+'```'}}]};
    }}}});
  assert.equal(r.status,200);
  const b=await r.json();
  assert.deepEqual(b.translations,provider);
  assert.equal(b.reviewed,false);
  assert.equal(b.publication,'no_offer_created');
  assert.equal(jobs.length,1);
  assert.equal(jobs[0].model,'@cf/google/gemma-4-26b-a4b-it');
  assert.equal(jobs[0].input.chat_template_kwargs.enable_thinking,false);
  assert.match(jobs[0].input.messages[0].content,/mortier de réparation = مونة إصلاح/);
  assert.match(jobs[0].input.messages[1].content,/French/);
 });
});
test('invalid AI responses fail closed; never invent a translation for empty source fields',()=>{
 const values={name:'Repair mortar',description:'',packaging:'Bag'};
 const targets=['ar','en'];
 const valid={ar:{name:'مونة إصلاح',description:'fabricated claim',packaging:'كيس'},
   en:{name:'Repair mortar',description:'fabricated claim',packaging:'Bag'}};
 const parsed=parseProductTranslation({choices:[{finish_reason:'stop',
   message:{content:JSON.stringify(valid)}}]},targets,values);
 assert.equal(parsed.ar.description,'');
 assert.equal(parsed.en.description,'');
 assert.throws(()=>parseProductTranslation({choices:[{finish_reason:'length',
   message:{content:JSON.stringify(valid)}}]},targets,values));
 assert.throws(()=>parseProductTranslation({response:'not-json'},targets,values));
 assert.throws(()=>parseProductTranslation({response:JSON.stringify({ar:valid.ar})},targets,values));
 assert.throws(()=>parseProductTranslation({response:JSON.stringify({
   ...valid,en:{name:'',description:'x',packaging:'Bag'}})},targets,values));
});
test('AI translation preserves technical quantities, negative temperatures and class codes',()=>{
  assert.equal(translationPreservesFacts('Couche de 5 à 10 mm, sac de 25 kg',
    'طبقة بسماكة من ٥ إلى ١٠ مم، كيس ٢٥ كغ'),true);
  assert.equal(translationPreservesFacts('Dose de 0,5 à 1,5 L',
    'Dosage from 0.5 to 1.5 L'),true);
  assert.equal(translationPreservesFacts('Mortier C2TE S1, sac 25 kg',
    'مونة C2TE S1، كيس 25 كجم'),true);
  assert.equal(translationPreservesFacts('Sac 25 kg','Bag 20 kg'),false);
  assert.equal(translationPreservesFacts('À utiliser au-dessus de -5 °C',
    'Use above 5 °C'),false);
  assert.equal(translationPreservesFacts('Mortier C2TE S1',
    'مونة C2TE S2'),false);
  const requestFields={name:'Mortier C2TE S1',description:'Couche 5 à 10 mm',
    packaging:'Sac 25 kg'};
  const correct={ar:{name:'مونة C2TE S1',description:'طبقة 5 إلى 10 مم',packaging:'كيس 25 كغ'},
    en:{name:'Mortar C2TE S1',description:'Layer 5 to 10 mm',packaging:'25 kg bag'}};
  const response=(payload)=>({choices:[{finish_reason:'stop',
    message:{content:JSON.stringify(payload)}}]});
  assert.deepEqual(parseProductTranslation(response(correct),['ar','en'],
    requestFields),correct);
  assert.throws(()=>parseProductTranslation(response({...correct,
    ar:{...correct.ar,packaging:'كيس 20 كغ'}}),['ar','en'],requestFields),
    /TRANSLATION_FACTS_CHANGED/);
  assert.throws(()=>parseProductTranslation(response({...correct,
    en:{...correct.en,name:'Mortar C2TE S2'}}),['ar','en'],requestFields),
    /TRANSLATION_FACTS_CHANGED/);
});
test('stale AI suggestions cannot overwrite edits or another selected seller product',()=>{
  const script=readFileSync(new URL('../public/scripts/site-distrib-portal.js',
    import.meta.url),'utf8');
  assert.match(script,/productSnapshot!==el\('distrib-custom-id'\)\.value/);
  assert.match(script,/translationFields\(code\)\[key\]!==translationSnapshot\[code\]\[key\]/);
});

test('provider returns 503 for a malformed suggestion, without saving it',async()=>{
 await withMember(async()=>{
  const r=await translate({request:request('custom-translate',{distributorId:seller,sourceLang:'fr',...original}),
    env:{...env,AI:{run:async()=>({choices:[{finish_reason:'stop',
      message:{content:'not-json'}}]})}}});
  assert.equal(r.status,503);
  assert.equal((await r.json()).code,'TRANSLATION_PROVIDER_UNAVAILABLE');
 });
});

test('save trilingual content as draft, never publish on save',async()=>{
 await withMember(async()=>{
  const r=await save({request:request('custom-products',{distributorId:seller,productId:null,
   name:original.name,description:original.description,packaging:original.packaging,brand:'Supplier',
   sourceLang:'fr',translations,imagePath:null,priceOnRequest:true,unitPriceDzd:null,
   stockStatus:'on_request',stockQuantity:null,minimumQuantity:1}),env});
  assert.equal(r.status,200);
  const b=await r.json();
  assert.deepEqual(b.product.content_i18n,translations);
  assert.equal(b.product.moderation_status,'draft');
  assert.equal(b.publication,'private_draft');
 });
});
test('public, admin, and distributor surfaces honor translations and moderated approval',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const page=read('src/pages/[lang]/espace-distributeur/index.astro');
 const portal=read('public/scripts/site-distrib-portal.js');
 const admin=read('public/scripts/site-distrib-admin.js');
 const catalogue=read('functions/api/site-distrib/public-catalogue.js');
 const store=read('public/scripts/site-distrib-directory.js');
 const sql=read('commerce/spec/site_distrib_v9_product_i18n_approval.sql');
 for(const id of ['distrib-custom-source','distrib-custom-reviewed','distrib-custom-translate'])
  assert.ok(page.includes(id));
 assert.match(page,/data-custom-translation/);
 assert.match(portal,/function customTranslationObject/);
 assert.match(portal,/call\('custom-translate'/);
 assert.match(admin,/item.translationsReady!==true/);
 assert.match(catalogue,/content_i18n/);
 assert.match(store,/shop-product-description/);
 assert.match(sql,/before insert or update on public.site_distrib_produits_tiers/);
});
