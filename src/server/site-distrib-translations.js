// Other-brand product translations. Source facts are never fabricated:
// generated candidates remain editable, and approval requires human review.
export const productLocales=['fr','ar','en'];
const fieldLimits={name:140,description:1200,packaging:100};
const text=value=>typeof value==='string'?value.trim():'';
export function validProductTranslations(value,source,original){
  if(!value||typeof value!=='object'||Array.isArray(value)
    ||!productLocales.includes(source))return null;
  if(Object.keys(value).some(key=>!productLocales.includes(key)&&
    !['source_lang','reviewed'].includes(key)))return null;
  const result={source_lang:source,reviewed:value.reviewed===true};
  for(const lang of productLocales){
    const candidate=value[lang];
    if(!candidate||typeof candidate!=='object'||Array.isArray(candidate)
      ||Object.keys(candidate).some(key=>!Object.hasOwn(fieldLimits,key)))return null;
    const fields={};
    for(const [key,max] of Object.entries(fieldLimits)){
      if(typeof candidate[key]!=='string'||candidate[key].length>max) return null;
      fields[key]=text(candidate[key]);
    }
    if(fields.name&&fields.name.length<2)return null;
    result[lang]=fields;
  }
  const originalFields={name:text(original.name),description:text(original.description),
    packaging:text(original.packaging)};
  if(Object.keys(fieldLimits).some(key=>result[source][key]!==originalFields[key]))
    return null;
  return result;
}
export function translationsReady(value){
  if(!value||!productLocales.includes(value.source_lang)||value.reviewed!==true)return false;
  const main=value[value.source_lang];
  if(!main||typeof main.name!=='string'||main.name.trim().length<2)return false;
  for(const lang of productLocales){
    const t=value[lang];
    if(!t||typeof t!=='object'||typeof t.name!=='string'
      ||t.name.trim().length<2||t.name.length>fieldLimits.name)return false;
    for(const key of ['description','packaging']){
      if(typeof t[key]!=='string'||t[key].length>fieldLimits[key]
        ||(main[key]?.trim()&&!t[key].trim()))return false;
    }
  }
  return true;
}
export function localeProduct(product,lang){
  const content=product?.content_i18n;
  const target=content&&productLocales.includes(lang)?content[lang]:null;
  const fallback=content?.[content?.source_lang];
  const key=field=>text(target?.[field])||text(fallback?.[field])||
    text(field==='name'?product?.name:field==='description'?product?.description:product?.packaging_label);
  return {name:key('name'),description:key('description'),packaging:key('packaging')};
}
