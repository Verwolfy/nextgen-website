import {comparableFor,comparableForApplication} from './fenek-comparables.mjs';
import {createZonesField,readZones,setupCalculatorUi} from './fenek-calculator-ui.mjs';
/* NextGen / FENEK — browser-only, deterministic construction estimate.
 * Comparable-product benchmark rates may prefill the input, with an explicit
 * linked manufacturer source. These are NOT measured FENEK rates.
 * Static package presentations are provisional, not proof of availability.
 */
export const rangeModes=Object.freeze({
  bond:'surface',proof:'surface',flow:'admixture',paint:'surface'
});
const finitePositive=(value,max=1e8)=>typeof value==='number'&&Number.isFinite(value)&&value>0&&value<=max;
const bounded=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
export function modeForProduct(product){
  const code=String(product?.code||'');
  if(/^BOND-CG[12]/.test(code))return 'grout';
  if(/^BOND-/.test(code)&&!/^BOND-C[12]/.test(code))return 'thickness';
  if(code==='PROOF-PU-SEAL')return 'linear';
  if(code==='PROOF-CM-O2P'||code==='PROOF-EP-PRIM'||code==='FLOW-LAT')return 'surface';
  if(code==='FLOW-CI')return 'unsupported';
  if(/^PROOF-(EP|PU)-/.test(code)&&code!=='PROOF-PU-1K')return 'unsupported';
  if(/^PAINT-ENT-/.test(code))return 'thickness';
  if(code==='FLOW-CURE')return 'surface';
  return rangeModes[product?.range]||'unsupported';
}
export function unitForProduct(product,mode=modeForProduct(product)){
  if(mode==='linear')return 'mL';
  if(mode==='admixture'||product?.range==='flow')return 'L';
  return 'kg';
}
/* Every input is a dimension or a visitor-entered consumption coefficient.
 * Waste is applied once, at the end, never separately per coat. */
export function rectangleArea(length,width){
  if(!finitePositive(Number(length),1e7)||!finitePositive(Number(width),1e7))
    throw Error('INVALID_DIMENSIONS');
  const area=Number(length)*Number(width);
  if(!finitePositive(area,1e7))throw Error('INVALID_DIMENSIONS');
  return area;
}
export function calculateDemand(mode,values){
  const v=values||{};
  const waste=Number(v.waste??0);
  if(!bounded(waste,0,50))throw Error('INVALID_WASTE');
  const area=Number(v.area),rate=Number(v.rate);
  let quantity,unit;
  if(mode==='surface'){
    const coats=Number(v.coats??1);
    if(!finitePositive(area,1e7)||!finitePositive(rate,1e5)
      ||!Number.isInteger(coats)||coats<1||coats>10)throw Error('INVALID_DIMENSIONS');
    quantity=area*rate*coats;
    unit=v.unit==='L'?'L':'kg';
  }else if(mode==='thickness'){
    const thickness=Number(v.thickness);
    if(!finitePositive(area,1e7)||!finitePositive(thickness,1000)||!finitePositive(rate,1e5))
      throw Error('INVALID_DIMENSIONS');
    quantity=area*thickness*rate;unit='kg';
  }else if(mode==='volume'){
    const bulkVolume=Number(v.bulkVolume),volRate=Number(v.volRate);
    if(!finitePositive(bulkVolume,1e6)||!finitePositive(volRate,1e5))
      throw Error('INVALID_DIMENSIONS');
    // Direct volume of placed mortar [m³] times visitor-supplied kg/m³ yield.
    quantity=bulkVolume*volRate;unit='kg';
  }else if(mode==='grout'){
    const tileLength=Number(v.tileLength),tileWidth=Number(v.tileWidth);
    const gap=Number(v.gap),depth=Number(v.depth),density=Number(v.density);
    if(!finitePositive(area,1e7)||![tileLength,tileWidth].every(x=>finitePositive(x,10000))
      ||!finitePositive(gap,100)||!finitePositive(depth,100)
      ||!finitePositive(density,10))throw Error('INVALID_DIMENSIONS');
    // Dimensions in mm: joints volume in L/m² =
    // (L+W)/(L*W) * jointWidth * jointDepth.
    // Multiply by user-entered grout density (kg/L).
    quantity=area*((tileLength+tileWidth)/(tileLength*tileWidth))*gap*depth*density;
    unit='kg';
  }else if(mode==='linear'){
    const length=Number(v.length),gap=Number(v.gap),depth=Number(v.depth);
    if(!finitePositive(length,1e6)||!finitePositive(gap,1000)||!finitePositive(depth,1000))
      throw Error('INVALID_DIMENSIONS');
    // m * mm * mm yields mL after the mm³ and m conversions cancel.
    quantity=length*gap*depth;unit='mL';
  }else if(mode==='admixture'){
    const concrete=Number(v.concrete),binder=Number(v.binder),dose=Number(v.dose);
    if(!finitePositive(concrete,1e6)||!finitePositive(binder,1500)
      ||!finitePositive(dose,1000))throw Error('INVALID_DIMENSIONS');
    // Volume concrete [m³] * binder [kg/m³] * L per 100 kg binder.
    quantity=concrete*binder*dose/100;unit='L';
  }else throw Error('UNSUPPORTED_MODE');
  if(!finitePositive(quantity,1e9))throw Error('OUT_OF_RANGE');
  const withWaste=quantity*(1+waste/100);
  if(!finitePositive(withWaste,1e9))throw Error('OUT_OF_RANGE');
  return {base:quantity,quantity:withWaste,unit,waste};
}
export function packageOptions(product){
  const options=[];
  for(const item of product?.packages||[]){
    const format=String(item?.format||'');
    const rawFormat=String(item?.rawFormat||item?.format||'');
    const mass=Number(item?.netWeight);
    let unit=null,capacity=null;
    // A resin kit is indivisible and its total usable yield/ratiometry has
    // not yet been qualified. Do NOT guess from component labels.
    if(/^(Kit|طقم)/i.test(rawFormat)||item?.type==='KIT'){
      // Only these two catalogue kits contain TWO explicit masses and a
      // documented analogous complete-kit yield. Other kits stay unquantified.
      if(!['PROOF-CM-O2P','PROOF-EP-PRIM'].includes(product.code))continue;
      const constituents=[...rawFormat.matchAll(/(\d+(?:[.,]\d+)?)\s*kg\b/gi)]
        .map(match=>Number(match[1].replace(',','.')));
      if(constituents.length===2&&constituents.every(x=>finitePositive(x,1e5)))
        options.push({format,unit:'kg',capacity:constituents[0]+constituents[1]});
      continue;
    }
    if(Number.isFinite(mass)&&mass>0&&mass<100000){
      unit='kg';capacity=mass;
    }else if(/\b(?:bidon|f[uû]t|ibc)\s*(\d+(?:[.,]\d+)?)\s*l\b/i.test(rawFormat)){
      const m=rawFormat.match(/\b(?:bidon|f[uû]t|ibc)\s*(\d+(?:[.,]\d+)?)\s*l\b/i);
      unit='L';capacity=Number(m[1].replace(',','.'));
    }else if(/\bcartouche\b/i.test(rawFormat)){
      const matches=[...rawFormat.matchAll(/(\d+(?:[.,]\d+)?)\s*mL\b/gi)];
      if(matches.length){unit='mL';capacity=Math.max(...matches.map(m=>Number(m[1].replace(',','.'))));}
    }
    if(!unit||!finitePositive(capacity,1e6))continue;
    options.push({format,unit,capacity});
  }
  return options;
}
const gcd=(a,b)=>b?gcd(b,a%b):a;
/* Minimize surplus, then number of complete containers. Dynamic programming
 * on integer package increments; defensive cap keeps huge estimates safe.
 * Tie-break favors larger containers when both metrics are equal. */
export function planPackages(quantity,unit,options){
  if(!finitePositive(quantity,1e9))throw Error('INVALID_QUANTITY');
  const list=(options||[]).filter(p=>p.unit===unit&&finitePositive(p.capacity,1e7))
    .map(p=>({...p,scaled:Math.round(p.capacity*1000)}))
    .filter(p=>p.scaled>0&&Math.abs(p.scaled/1000-p.capacity)<0.000001)
    .sort((a,b)=>b.capacity-a.capacity);
  if(!list.length)return null;
  const step=list.map(p=>p.scaled).reduce((a,b)=>gcd(a,b));
  const demand=Math.ceil(quantity*1000/step-1e-10);
  const packs=list.map(p=>p.scaled/step);
  const maxPack=Math.max(...packs);
  const searchLimit=demand+maxPack;
  if(searchLimit>80000){
    // Very large projects still get a mathematically safe single-format
    // recommendation. Do not make an unverified optimality claim.
    let best=null;
    for(let i=0;i<list.length;i++){
      const count=Math.ceil(quantity/list[i].capacity-1e-12);
      const total=count*list[i].capacity;
      if(!best||total<best.total-1e-8||
        (Math.abs(total-best.total)<1e-8&&count<best.count))
        best={total,count,items:[{format:list[i].format,capacity:list[i].capacity,count}],optimized:false};
    }
    return {...best,unit,surplus:Math.max(0,best.total-quantity)};
  }
  const cost=new Int32Array(searchLimit+1);cost.fill(2147483647);
  const prev=new Int32Array(searchLimit+1);prev.fill(-1);
  cost[0]=0;
  for(let n=1;n<=searchLimit;n++){
    for(let i=0;i<list.length;i++){
      const from=n-packs[i];
      if(from>=0&&cost[from]<2147483647&&cost[from]+1<cost[n]){
        cost[n]=cost[from]+1;prev[n]=i;
      }
    }
  }
  let chosen=-1;
  for(let n=demand;n<=searchLimit;n++){
    if(prev[n]!==-1){chosen=n;break;}
  }
  if(chosen<0)throw Error('NO_PACKAGE_SOLUTION');
  let cursor=chosen;
  const counts=new Array(list.length).fill(0);
  while(cursor>0){
    const idx=prev[cursor];
    if(idx<0)throw Error('BROKEN_PACKAGE_PLAN');
    counts[idx]++;cursor-=packs[idx];
  }
  const total=chosen*step/1000;
  return {
    total,unit,surplus:Math.max(0,total-quantity),count:counts.reduce((a,b)=>a+b,0),
    optimized:true,
    items:list.map((p,i)=>({format:p.format,capacity:p.capacity,count:counts[i]}))
      .filter(p=>p.count>0)
  };
}
/* Distinguish a manufacturer-comparable coefficient from an amount edited
 * by the customer. All four calculator dimensions use the same transparent
 * provenance logic, not only adhesive rate. */
export function wasComparableAdjusted(values,benchmark){
  if(!values||!benchmark)return false;
  return ['rate','volRate','dose','density'].some(key=>
    Number.isFinite(values[key])&&Number.isFinite(benchmark[key])
    &&Math.abs(values[key]-benchmark[key])>1e-9);
}
/* The DOM layer is intentionally not run during Node.js mathematical tests. */
if(typeof document!=='undefined')setupCalculator();

function setupCalculator(){
  const root=document.querySelector('[data-fenek-calculator]');
  if(!root)return;
  const lang=root.dataset.lang||'fr';
  const copy={
    fr:{choose:'Choisissez une référence',unsupported:'Cette référence nécessite une étude technique : aucun conditionnement calculable sans validation de son rendement ou de son système.',
      noPack:'Aucun conditionnement compatible et quantifié pour cette unité. Un avis technique est nécessaire.',
      enter:'Renseignez vos dimensions. La consommation de référence reste modifiable.',
      invalid:'Vérifiez les mesures : elles doivent être positives, cohérentes et renseignées.',
      result:'Estimation de chantier',base:'Quantité théorique',
      required:'Avec marge',pack:'Conditionnements indicatifs',units:'unités',surplus:'Surplus théorique',
      offline:'Le catalogue de présentation n’a pas pu être chargé.',none:'Aucun produit dans cette gamme',
      mode:{surface:'Surface à traiter',thickness:'Surface et épaisseur',grout:'Joints de carrelage',linear:'Joint linéaire',admixture:'Adjuvant pour béton',unsupported:'Étude technique requise'},
      measure:{label:'Méthode de mesure',direct:'Surface connue (m²)',rectangle:'Longueur × largeur (m)'},
      thicknessMethod:{label:'Mode de calcul',layer:'Surface et épaisseur',volume:'Volume connu en m³'},
      fields:{bulkVolume:'Volume à remplir (m³)',volRate:'Consommation utilisée (kg/m³)',area:'Surface nette (m²)',areaLength:'Longueur (m)',areaWidth:'Largeur (m)',rateKg:'Consommation utilisée (kg/m² par couche)',
        rateL:'Consommation utilisée (L/m² par couche)',rateThickness:'Consommation utilisée (kg/m²/mm)',
        coats:'Nombre de couches',thickness:'Épaisseur (mm)',tileLength:'Longueur du carreau (mm)',
        tileWidth:'Largeur du carreau (mm)',gap:'Largeur du joint (mm)',
        depth:'Profondeur du joint (mm)',density:'Masse volumique utilisée (kg/L)',
        length:'Longueur totale des joints (m)',concrete:'Volume de béton (m³)',
        binder:'Dosage ciment/liant (kg/m³)',dose:'Dose de référence utilisée (L/100 kg de liant)',
        waste:'Marge chantier (%)'},
      reference:'Consommation de référence · produit comparable',openSource:'Voir la source fabricant',
      help:'Estimation établie d’après les dimensions et les paramètres affichés. Les conditionnements dépendent des formats indiqués au catalogue.',
      quote:'Demander une étude / un devis',detail:'Voir la fiche du produit',copy:'Copier l’estimation',
      copied:'Estimation copiée',copyError:'Copie indisponible dans ce navigateur.',all:'Toutes les gammes',
      export:'Imprimer / PDF',notOptimal:'Grand projet : suggestion de conditionnement simple, sans optimisation exhaustive.'},
    ar:{choose:'اختر مرجعًا',unsupported:'يتطلب هذا المرجع دراسة تقنية. لا يمكن حساب العبوات دون اعتماد المردود أو النظام.',
      noPack:'لا توجد عبوة قابلة للحساب لهذه الوحدة؛ يلزم رأي تقني.',
      enter:'أدخل القياسات. يمكنك تعديل الاستهلاك المرجعي.',
      invalid:'تحقق من القياسات وأدخل أعدادًا موجبة ومتناسقة.',
      result:'تقدير كميات المشروع',base:'الكمية النظرية',
      required:'مع الهامش',pack:'عبوات إرشادية',units:'عبوات',surplus:'الفائض النظري',
      offline:'تعذّر تحميل الكتالوج.',none:'لا توجد منتجات في هذه المجموعة',
      mode:{surface:'المساحة',thickness:'المساحة والسماكة',grout:'فواصل البلاط',linear:'الفواصل الطولية',admixture:'مضافات الخرسانة',unsupported:'تحتاج دراسة تقنية'},
      measure:{label:'طريقة قياس المساحة',direct:'المساحة المعروفة (م²)',rectangle:'الطول × العرض (م)'},
      thicknessMethod:{label:'طريقة الحساب',layer:'المساحة والسماكة',volume:'الحجم المعروف (م³)'},
      fields:{bulkVolume:'الحجم المطلوب ملؤه (م³)',volRate:'معدل الاستهلاك المستخدم (كغ/م³)',area:'المساحة الصافية (م²)',areaLength:'الطول (م)',areaWidth:'العرض (م)',rateKg:'معدل الاستهلاك المستخدم (كغ/م² لكل طبقة)',
        rateL:'معدل الاستهلاك المستخدم (لتر/م² لكل طبقة)',rateThickness:'معدل الاستهلاك المستخدم (كغ/م²/مم)',
        coats:'عدد الطبقات',thickness:'السماكة (مم)',tileLength:'طول البلاطة (مم)',
        tileWidth:'عرض البلاطة (مم)',gap:'عرض الفاصل (مم)',
        depth:'عمق الفاصل (مم)',density:'الكثافة المستخدمة (كغ/لتر)',
        length:'طول الفواصل الكلي (م)',concrete:'حجم الخرسانة (م³)',
        binder:'كمية الإسمنت/الرابط (كغ/م³)',dose:'الجرعة المرجعية المستخدمة (لتر/100 كغ رابط)',
        waste:'هامش المشروع (%)'},
      reference:'معدل استهلاك مرجعي · منتج مماثل',openSource:'المصدر التقني للشركة المصنعة',
      help:'التقدير مبني على القياسات والمعايير المعروضة. العبوات حسب الصيغ الواردة في الكتالوج.',
      quote:'طلب دراسة أو عرض سعر',detail:'عرض تفاصيل المنتج',copy:'نسخ التقدير',
      copied:'تم نسخ التقدير',copyError:'النسخ غير متاح.',all:'جميع المجموعات',
      export:'طباعة / PDF',notOptimal:'مشروع كبير: اقتراح عبوة واحدة دون تحسين شامل.'},
    en:{choose:'Choose a reference',unsupported:'This reference needs a technical assessment: no trustworthy pack calculation without an approved yield or system.',
      noPack:'No compatible, quantified pack for this unit. Technical advice is required.',
      enter:'Enter dimensions. The reference consumption can be adjusted.',
      invalid:'Check the measurements; enter valid, positive numbers.',
      result:'Project quantity estimate',base:'Theoretical material',
      required:'Including allowance',pack:'Indicative packaging',units:'packs',surplus:'Theoretical remainder',
      offline:'Presentation catalogue could not be loaded.',none:'No references in this range',
      mode:{surface:'Surface',thickness:'Surface and thickness',grout:'Tile grout joints',linear:'Linear sealant joint',admixture:'Concrete admixture',unsupported:'Technical assessment'},
      measure:{label:'Area measurement',direct:'Known area (m²)',rectangle:'Length × width (m)'},
      thicknessMethod:{label:'Calculation method',layer:'Area and thickness',volume:'Known volume (m³)'},
      fields:{bulkVolume:'Volume to fill (m³)',volRate:'Consumption used (kg/m³)',area:'Net area (m²)',areaLength:'Length (m)',areaWidth:'Width (m)',rateKg:'Consumption used (kg/m² per coat)',rateL:'Consumption used (L/m² per coat)',
        rateThickness:'Consumption used (kg/m²/mm)',coats:'Number of coats',thickness:'Thickness (mm)',
        tileLength:'Tile length (mm)',tileWidth:'Tile width (mm)',gap:'Joint width (mm)',
        depth:'Joint depth (mm)',density:'Density used (kg/L)',
        length:'Total joint length (m)',concrete:'Concrete volume (m³)',
        binder:'Binder content (kg/m³)',dose:'Reference dose used (L/100 kg binder)',
        waste:'Site allowance (%)'},
      reference:'Reference consumption · comparable product',openSource:'Manufacturer source',
      help:'Estimate based on the displayed site dimensions and parameters. Packs correspond to listed catalogue formats.',
      quote:'Request technical advice / quotation',detail:'View product details',copy:'Copy estimate',
      copied:'Estimate copied',copyError:'Clipboard unavailable in this browser.',all:'All ranges',
      export:'Print / PDF',notOptimal:'Large project: simple pack suggestion, not a globally optimized mix.'}
  };
  const t=copy[lang]||copy.fr;
  const one=(s)=>root.querySelector(s);
  const select=one('#fenek-calc-product'),range=one('#fenek-calc-range');
  const panel=one('#fenek-calc-fields'),status=one('#fenek-calc-status');
  const result=one('#fenek-calc-result'),summary=one('#fenek-calc-summary');
  const photo=one('#fenek-calc-photo'),detail=one('#fenek-calc-detail');
  const feedback=one('#fenek-calc-feedback'),copyButton=one('#fenek-calc-copy');
  const sourceBox=one('#fenek-calc-source'),sourceLink=one('#fenek-calc-source-link');
  // The active reference follows the selected trowel / bonding method.
  // The editable rate may still be overwritten for the actual jobsite.
  const activeBenchmark=(p)=>comparableForApplication(p,one('#fenek-calc-application')?.value||'reference');
  const currentBenchmark=()=>activeBenchmark(products.find(p=>p.slug===select.value));
  const shareText=()=>[root.dataset.title,select.selectedOptions[0]?.textContent,
    summary.innerText,...(currentBenchmark()?[t.reference+': '+currentBenchmark().product,
      currentBenchmark().method,currentBenchmark().source]:[]),t.help].filter(Boolean).join('\n');
  let products=[];
  const ui=setupCalculatorUi({root,lang,panel,select,products,packageOptions,modeForProduct,unitForProduct,comparableFor:activeBenchmark});
  let areaVariant='direct';
  let thicknessVariant='layer';
  try{
    const data=JSON.parse(one('#fenek-calc-data').textContent);
    if(!Array.isArray(data)||data.length!==50)throw Error('CATALOGUE_INCOMPLETE');
    products.push(...data.filter(p=>p&&typeof p.slug==='string'&&typeof p.code==='string'&&Array.isArray(p.packages)));
  }catch{status.textContent=t.offline;return;}
  const fromUrl=new URL(location.href).searchParams.get('produit')||'';
  let selectionHint=fromUrl; // The product-page deep link wins on first render.
  const fmt=n=>new Intl.NumberFormat(lang==='ar'?'ar-DZ':lang==='en'?'en-US':'fr-FR',
    {maximumFractionDigits:2}).format(n);
  const field=(key,label,props={})=>{
    const div=document.createElement('label');div.className='fenek-calc-field';
    const text=document.createElement('span');text.textContent=label;div.append(text);
    const inp=document.createElement('input');
    inp.type='number';inp.inputMode='decimal';
    inp.min=String(props.min??0.001);inp.max=String(props.max??10000000);
    inp.step=String(props.step??'any');inp.placeholder='—';
    inp.required=true;inp.dataset.field=key;
    if(props.value!==undefined)inp.value=String(props.value);
    div.append(inp);return div;
  };
  function showProducts(){
    const selected=selectionHint||select.value;
    selectionHint='';
    const query=(one('#fenek-calc-search')?.value||'').trim().toLocaleLowerCase();
    for(const chip of root.querySelectorAll('[data-fenek-calc-range]')){
      const active=(chip.dataset.fenekCalcRange||'')===range.value;
      chip.classList.toggle('is-selected',active);
      chip.setAttribute('aria-pressed',String(active));
    }
    select.replaceChildren();
    for(const p of products.filter(p=>(!range.value||p.range===range.value)
      &&(!query||[p.name,p.code,p.description].some(text=>String(text||'').toLocaleLowerCase().includes(query))))){
      const opt=document.createElement('option');opt.value=p.slug;
      opt.textContent=p.name;select.append(opt);
    }
    if(products.some(p=>p.slug===selected&&(!range.value||range.value===p.range)))select.value=selected;
    if(!select.value&&select.options.length)select.selectedIndex=0;
    showMode();
  }
  function showMode(){
    // Hide the previous reference's controls BEFORE deciding if the new
    // product needs a technical study. Never leave stale inputs available.
    one('#fenek-calc-form').hidden=true;
    result.hidden=true;feedback.textContent='';
    one('#fenek-calc-result-source').hidden=true;
    // A search yielding no products must not retain the previous product's
    // technical source (or an outdated external link).
    sourceBox.hidden=true;
    sourceLink.removeAttribute('href');
    const p=products.find(p=>p.slug===select.value);
    panel.replaceChildren();
    photo.hidden=true;
    if(!p){status.textContent=t.none;detail.hidden=true;one('#fenek-calc-product-note').textContent='';return;}
    one('#fenek-calc-product-note').textContent=p.description||'';
    const mode=modeForProduct(p),unit=unitForProduct(p,mode);
    const benchmark=comparableFor(p);
    sourceBox.hidden=!benchmark||mode==='unsupported';
    if(benchmark&&mode!=='unsupported'){
      sourceLink.href=benchmark.source;
      const sourceLabel=t.openSource+' — '+benchmark.product;
      sourceLink.setAttribute('aria-label',sourceLabel);
      sourceLink.title=sourceLabel;
    }else{
      sourceLink.removeAttribute('href');
      sourceLink.removeAttribute('aria-label');
      sourceLink.removeAttribute('title');
    }
    detail.hidden=false;detail.href='/'+lang+'/catalogue/'+encodeURIComponent(p.slug)+'/';
    if(/^\/images\/illustrations\/produits\/[a-z0-9-]+\.webp$/.test(p.image)){
      photo.src=p.image;photo.alt=p.name;photo.hidden=false;
      const resultPhoto=one('#fenek-calc-result-photo');
      if(resultPhoto){resultPhoto.src=p.image;resultPhoto.alt=p.name;}
    }
    one('#fenek-calc-mode').textContent=mode==='thickness'&&thicknessVariant==='volume'
      ?t.thicknessMethod.volume:t.mode[mode];
    status.textContent=mode==='unsupported'?t.unsupported:t.enter;
    if(mode==='unsupported')return;
    const fields=[];
    if(mode==='thickness'){
      const wrapper=document.createElement('label');wrapper.className='fenek-calc-field';
      const text=document.createElement('span');text.textContent=t.thicknessMethod.label;
      const dropdown=document.createElement('select');dropdown.id='fenek-calc-thickness-method';
      for(const [value,label] of [['layer',t.thicknessMethod.layer],['volume',t.thicknessMethod.volume]]){
        const option=document.createElement('option');option.value=value;option.textContent=label;
        dropdown.append(option);
      }
      dropdown.value=thicknessVariant;
      dropdown.addEventListener('change',()=>{thicknessVariant=dropdown.value;showMode();});
      wrapper.append(text,dropdown);fields.push(wrapper);
    }
    if(['surface','thickness','grout'].includes(mode)
      &&!(mode==='thickness'&&thicknessVariant==='volume')){
      const measurement=document.createElement('label');
      measurement.className='fenek-calc-field';
      const labelText=document.createElement('span');labelText.textContent=t.measure.label;
      const selectArea=document.createElement('select');selectArea.id='fenek-calc-measure';
      for(const [value,text] of [['direct',t.measure.direct],['rectangle',t.measure.rectangle],['zones',ui.words.zones]]){
        const option=document.createElement('option');option.value=value;option.textContent=text;
        selectArea.append(option);
      }
      selectArea.value=areaVariant;
      selectArea.addEventListener('change',()=>{areaVariant=selectArea.value;showMode();});
      measurement.append(labelText,selectArea);fields.push(measurement);
      if(areaVariant==='rectangle'){
        fields.push(field('areaLength',t.fields.areaLength,{max:1e7}));
        fields.push(field('areaWidth',t.fields.areaWidth,{max:1e7}));
      }else if(areaVariant==='zones'){
        fields.push(createZonesField(document,ui.words,()=>calculate()));
      }else fields.push(field('area',t.fields.area,{max:1e7}));
    }
    if(mode==='surface'&&/^BOND-C[12]/.test(p.code)){
      const wrap=document.createElement('label');wrap.className='fenek-calc-field fenek-calc-advanced';
      const label=document.createElement('span');
      label.textContent=lang==='fr'?'Méthode de pose (ajuster la consommation)':lang==='ar'?'طريقة التطبيق (عدل الاستهلاك)':'Application method (adjust consumption)';
      wrap.append(label);
      const picker=document.createElement('select');picker.id='fenek-calc-application';
      const options={
        fr:{reference:'Pose courante (référence)',u6:'Peigne 6 mm · simple encollage',u9:'Peigne 9 mm · simple encollage',double:'Double encollage · peigne 9 mm'},
        ar:{reference:'تطبيق عادي (مرجعي)',u6:'مشط 6 مم · لصق مفرد',u9:'مشط 9 مم · لصق مفرد',double:'لصق مزدوج · مشط 9 مم'},
        en:{reference:'Standard application (reference)',u6:'6 mm trowel · single bonding',u9:'9 mm trowel · single bonding',double:'Double bonding · 9 mm trowel'}
      }[lang]||{};
      for(const [value,name] of Object.entries(options)){
        const opt=document.createElement('option');opt.value=value;opt.textContent=name;picker.append(opt);
      }
      picker.addEventListener('change',()=>{
        const rateInput=panel.querySelector('input[data-field="rate"]');
        const reference=activeBenchmark(p);
        if(!rateInput||!reference)return;
        rateInput.value=String(reference.rate);
        // Update the link, all three result metrics, packaging, project and inverse calculator.
        sourceLink.href=reference.source;
        const sourceLabel=t.openSource+' — '+reference.product+' · '+reference.method;
        sourceLink.setAttribute('aria-label',sourceLabel);
        sourceLink.title=sourceLabel;
        rateInput.dispatchEvent(new Event('input',{bubbles:true}));
      });
      wrap.append(picker);fields.push(wrap);
    }
    if(mode==='surface'){
      fields.push(field('rate',unit==='L'?t.fields.rateL:t.fields.rateKg,
        {max:1e5,value:benchmark?.rate}));
      const coats=benchmark&&['PROOF-ACR-RF','PROOF-CM-O1P','PROOF-CM-O2P','PROOF-PU-1K','PAINT-FAC-EL','PAINT-FAC-M','PAINT-FAC-SX','PAINT-INT-M','PAINT-INT-S','PAINT-INT-WA'].includes(p.code)?2:1;
      const coatField=field('coats',t.fields.coats,{min:1,max:10,step:1,value:coats});
      coatField.classList.add('fenek-calc-coat-field');
      const coatHint=document.createElement('small');coatHint.className='fenek-calc-coats-hint';
      coatHint.textContent=lang==='fr'?'Ajustez le nombre de couches selon le système et sa fiche technique.':
        lang==='ar'?'اضبط عدد الطبقات وفق نظام التطبيق والنشرة الفنية.':
        'Adjust the number of coats to the system and its technical sheet.';
      coatField.append(coatHint);fields.push(coatField);
    }else if(mode==='thickness'){
      if(thicknessVariant==='volume'){
        fields.push(field('bulkVolume',t.fields.bulkVolume,{max:1e6}));
        fields.push(field('volRate',t.fields.volRate,{max:1e5,value:benchmark?.volRate}));
      }else{
        fields.push(field('thickness',t.fields.thickness,{max:1000}));
        fields.push(field('rate',t.fields.rateThickness,{max:1e5,value:benchmark?.rate}));
      }
    }else if(mode==='grout'){
      fields.push(field('tileLength',t.fields.tileLength,{max:10000}));
      fields.push(field('tileWidth',t.fields.tileWidth,{max:10000}));
      fields.push(field('gap',t.fields.gap,{max:100}));
      fields.push(field('depth',t.fields.depth,{max:100}));
      fields.push(field('density',t.fields.density,{max:10,value:benchmark?.density}));
    }else if(mode==='linear'){
      fields.push(field('length',t.fields.length,{max:1e6}));
      fields.push(field('gap',t.fields.gap,{max:1000}));
      fields.push(field('depth',t.fields.depth,{max:1000}));
    }else if(mode==='admixture'){
      fields.push(field('concrete',t.fields.concrete,{max:1e6}));
      fields.push(field('binder',t.fields.binder,{max:1500}));
      fields.push(field('dose',t.fields.dose,{max:1000,value:benchmark?.dose}));
    }
    fields.push(field('waste',t.fields.waste,{min:0,max:50,step:1,value:0}));
    panel.append(...fields);
    ui.modeChanged(p);
    one('#fenek-calc-form').hidden=false;
    calculate();
  }
  function calculate(){
    const p=products.find(p=>p.slug===select.value);
    result.hidden=true;
    ui.invalidate();
    feedback.textContent='';
    if(!p)return;
    const mode=modeForProduct(p);
    if(mode==='unsupported'){status.textContent=t.unsupported;return;}
    const data={unit:unitForProduct(p,mode)};
    let ready=true;
    for(const inp of panel.querySelectorAll('input[data-field]')){
      const n=Number(inp.value);
      if(!inp.value.trim()||!Number.isFinite(n)){ready=false;break;}
      data[inp.dataset.field]=n;
    }
    if(!ready){status.textContent=t.enter;return;}
    try{
      if(areaVariant==='zones'&&['surface','thickness','grout'].includes(mode)
        &&!(mode==='thickness'&&thicknessVariant==='volume'))
        data.area=readZones(panel);
      if(areaVariant==='rectangle'&&['surface','thickness','grout'].includes(mode)
        &&!(mode==='thickness'&&thicknessVariant==='volume'))
        data.area=rectangleArea(data.areaLength,data.areaWidth);
      const effectiveMode=mode==='thickness'&&thicknessVariant==='volume'?'volume':mode;
      const calculation=calculateDemand(effectiveMode,data);
      const packing=planPackages(calculation.quantity,calculation.unit,packageOptions(p));
      if(!packing){status.textContent=t.noPack;return;}
      const grid=one('#fenek-calc-metrics');
      grid.replaceChildren();
      const metric=(label,value)=>{
        const box=document.createElement('div');box.className='fenek-calc-metric';
        const cap=document.createElement('small');cap.textContent=label;
        const valueText=document.createElement('strong');valueText.textContent=value;
        box.append(cap,valueText);grid.append(box);
      };
      metric(t.base,fmt(calculation.base)+' '+calculation.unit);
      metric(t.required,fmt(calculation.quantity)+' '+calculation.unit);
      metric(t.surplus,fmt(packing.surplus)+' '+packing.unit);
      const packList=one('#fenek-calc-packages');packList.replaceChildren();
      for(const item of packing.items){
        const li=document.createElement('li');
        const name=document.createElement('span');name.textContent=item.format;
        const count=document.createElement('strong');count.textContent=String(item.count)+' ×';
        li.append(count,name);packList.append(li);
      }
      one('#fenek-calc-count').textContent=String(packing.count);
      one('#fenek-calc-unit-label').textContent=t.units;
      one('#fenek-calc-result-title').textContent=t.result;
      one('#fenek-calc-pack-title').textContent=t.pack;
      summary.textContent=p.name+' · '+fmt(calculation.quantity)+' '+calculation.unit
        +' · '+packing.items.map(x=>x.count+' × '+x.format).join(' + ');
      const assumptionLabel=lang==='fr'?'Hypothèses de calcul':lang==='ar'?'فرضيات الحساب':'Calculation assumptions';
      const rates=[
        ['rate',mode==='thickness'?t.fields.rateThickness:data.unit==='L'?t.fields.rateL:t.fields.rateKg],
        ['volRate',t.fields.volRate],['dose',t.fields.dose],['coats',t.fields.coats],['thickness',t.fields.thickness],
        ['density',t.fields.density],['waste',t.fields.waste]
      ].filter(([key])=>data[key]!==undefined)
        .map(([key,label])=>label+' : '+fmt(data[key]));
      one('#fenek-calc-hypotheses').textContent=rates.length?assumptionLabel+' · '+rates.join(' · '):'';
      const benchmark=activeBenchmark(p);
      const resultReference=one('#fenek-calc-result-source');
      resultReference.hidden=!benchmark;
      if(benchmark){
        const customized=wasComparableAdjusted(data,benchmark);
        const userNote=customized?(lang==='fr'?' · Consommation personnalisée':lang==='ar'?' · استهلاك معدل':' · Custom consumption'):'';
        resultReference.textContent=t.reference+': '+benchmark.product+' · '+benchmark.method+userNote;
      }
      one('#fenek-calc-optimal-note').hidden=packing.optimized;
      one('#fenek-calc-optimal-note').textContent=t.notOptimal;
      ui.resultChanged({product:p,calculation,packing,
        context:(Number(data.area)>0?fmt(data.area)+' m²':'')+(Number(data.thickness)>0?' · '+fmt(data.thickness)+' mm':''),
        application:one('#fenek-calc-application')?.selectedOptions?.[0]?.textContent||''});
      result.hidden=false;status.textContent=t.help;
    }catch{status.textContent=t.invalid;ui.computeInverse();}
  }
  for(const chip of root.querySelectorAll('[data-fenek-calc-range]')){
    chip.addEventListener('click',()=>{
      range.value=chip.dataset.fenekCalcRange||'';
      range.dispatchEvent(new Event('change',{bubbles:true}));
    });
  }
  one('#fenek-calc-search')?.addEventListener('input',()=>{
    showProducts();
    if(select.value){
      const url=new URL(location.href);url.searchParams.set('produit',select.value);
      history.replaceState(null,'',url.pathname+url.search);
    }
  });
  range.addEventListener('change',()=>{
    showProducts();
    if(select.value){
      const next=new URL(location.href);
      next.searchParams.set('produit',select.value);
      history.replaceState(null,'',next.pathname+next.search);
    }
  });
  select.addEventListener('change',()=>{
    const url=new URL(location.href);url.searchParams.set('produit',select.value);
    history.replaceState(null,'',url.pathname+url.search);
    showMode();
  });
  panel.addEventListener('input',calculate);
  copyButton.addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(shareText());feedback.textContent=t.copied;}
    catch{feedback.textContent=t.copyError;}
  });
  // PDF / print action is handled by the project report UI.
  const requested=products.find(p=>p.slug===fromUrl);
  if(requested)range.value=requested.range;
  showProducts();
}
