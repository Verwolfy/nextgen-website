import {netAreaZones,inverseCoverage,normalizeProjectLine,quoteText} from './fenek-calculator-project.mjs?v=20261214-traceability-v8';
/* Optional interface extension. No network call and no automatic order submission. */
export function createZonesField(doc,labels,recalculate){
  const wrap=doc.createElement('div');wrap.className='fenek-calc-zones';wrap.id='fenek-calc-zones';
  const title=doc.createElement('strong');title.textContent=labels.zones;wrap.append(title);
  const rows=doc.createElement('div');rows.id='fenek-calc-zone-rows';wrap.append(rows);
  const addRow=()=>{
    if(rows.children.length>=40)return;
    const row=doc.createElement('div');row.className='fenek-calc-zone-row';
    for(const [key,label] of [['length',labels.length],['width',labels.width],['openings',labels.openings]]){
      const field=doc.createElement('label');field.className='fenek-calc-field';
      const text=doc.createElement('span');text.textContent=label;
      const input=doc.createElement('input');input.type='number';input.inputMode='decimal';input.step='any';
      input.min=key==='openings'?'0':'0.001';input.value=key==='openings'?'0':'';
      input.dataset.zone=key;field.append(text,input);row.append(field);
    }
    const remove=doc.createElement('button');remove.type='button';remove.textContent=labels.remove;
    remove.className='fenek-calc-project-remove';
    remove.addEventListener('click',()=>{if(rows.children.length>1){row.remove();recalculate();}});
    row.append(remove);rows.append(row);recalculate();
  };
  const add=doc.createElement('button');add.type='button';add.className='fenek-calc-level';add.textContent=labels.add;
  add.addEventListener('click',addRow);wrap.append(add);addRow();
  return wrap;
}
export function readZones(container){
  return netAreaZones([...container.querySelectorAll('.fenek-calc-zone-row')].map(row=>({
    length:row.querySelector('[data-zone="length"]')?.value,
    width:row.querySelector('[data-zone="width"]')?.value,
    openings:row.querySelector('[data-zone="openings"]')?.value||0
  })));
}
export function setupCalculatorUi({root,lang,panel,select,products,packageOptions,modeForProduct,unitForProduct,comparableFor}){
  const $=id=>root.querySelector('#'+id);
  const words={
    fr:{zones:'Zones du chantier',length:'Longueur (m)',width:'Largeur (m)',openings:'Ouvertures à déduire (m²)',remove:'Retirer',add:'+ Ajouter une zone',missing:'Complétez un calcul avant de poursuivre.',customized:'Coefficient personnalisé — la source fabricant est uniquement une référence de comparaison.',added:'Produit ajouté au projet.',empty:'Aucune ligne ajoutée au projet.',coverage:'Surface réalisable',unavailable:'Renseignez une consommation et une épaisseur compatibles pour le calcul inverse.',limit:'Le projet est limité à 40 lignes.',copy:'Récapitulatif copié.',copyError:'La copie est indisponible.',compat:'Compatibilité technique des produits à confirmer.'},
    ar:{zones:'مناطق المشروع',length:'الطول (م)',width:'العرض (م)',openings:'مساحة الفتحات (م²)',remove:'حذف',add:'+ إضافة منطقة',missing:'أكمل الحساب أولاً.',customized:'معامل معدل يدويًا — مصدر الشركة المصنعة مرجع للمقارنة فقط.',added:'تمت إضافة المنتج.',empty:'لم تتم إضافة منتجات.',coverage:'المساحة الممكن تغطيتها',unavailable:'أدخل معدلات الاستهلاك والسماكة المناسبة للحساب العكسي.',limit:'الحد الأقصى 40 سطرًا.',copy:'تم نسخ الملخص.',copyError:'تعذر النسخ.',compat:'يجب تأكيد التوافق التقني بين المنتجات.'},
    en:{zones:'Project zones',length:'Length (m)',width:'Width (m)',openings:'Openings to subtract (m²)',remove:'Remove',add:'+ Add a zone',missing:'Complete a calculation first.',customized:'Custom rate — the manufacturer source is provided for comparison only.',added:'Product added to project.',empty:'No products added yet.',coverage:'Coverage',unavailable:'Enter a valid consumption rate and thickness for reverse calculation.',limit:'Projects are limited to 40 lines.',copy:'Summary copied.',copyError:'Clipboard unavailable.',compat:'Technical compatibility of combined products must be confirmed.'}
  }[lang]||{};
  let expert=false,current=null,project=[];
  const number=n=>new Intl.NumberFormat(lang==='ar'?'ar-DZ':lang==='en'?'en-US':'fr-FR',{maximumFractionDigits:2}).format(n);
  const projectTitle=()=>$('fenek-calc-project-name').value.trim()||root.dataset.title;
  const linesForAction=()=>project.length?project:current?[current]:[];
  const setExpert=on=>{
    expert=on;panel.classList.toggle('is-expert',on);
    for(const [id,value] of [['fenek-calc-simple',!on],['fenek-calc-expert',on]]){
      const button=$(id);button.classList.toggle('active',value);button.setAttribute('aria-pressed',String(value));
    }
  };
  $('fenek-calc-simple').addEventListener('click',()=>setExpert(false));
  $('fenek-calc-expert').addEventListener('click',()=>setExpert(true));
  const inverseResult=$('fenek-calc-inverse-result'),picker=$('fenek-calc-inverse-pack');
  const read=key=>Number(panel.querySelector('[data-field="'+key+'"]')?.value);
  const computeInverse=()=>{
    const p=products.find(x=>x.slug===select.value),mode=p?modeForProduct(p):'unsupported';
    if(!p||!['surface','thickness'].includes(mode)||!picker.value){inverseResult.textContent=words.unavailable;return;}
    const vol=mode==='thickness'&&panel.querySelector('#fenek-calc-thickness-method')?.value==='volume';
    try{
      const coverage=inverseCoverage({mode,packages:$('fenek-calc-inverse-count').value,capacity:picker.value,
        rate:vol?read('volRate')/1000:read('rate'),thickness:mode==='thickness'?(vol?1000:read('thickness')):1,
        coats:mode==='surface'?read('coats'):1,waste:read('waste')});
      inverseResult.textContent=words.coverage+' : '+number(coverage)+' m²';
    }catch{inverseResult.textContent=words.unavailable;}
  };
  $('fenek-calc-inverse-count').addEventListener('input',computeInverse);
  picker.addEventListener('change',computeInverse);
  panel.addEventListener('input',computeInverse);
  function modeChanged(p){
    current=null;
    picker.replaceChildren();
    if(p&&['surface','thickness'].includes(modeForProduct(p))){
      const mode=modeForProduct(p);
      for(const pack of packageOptions(p).filter(x=>x.unit===unitForProduct(p,mode))){
        const item=document.createElement('option');item.value=String(pack.capacity);
        item.textContent=pack.format+' · '+pack.capacity+' '+pack.unit;picker.append(item);
      }
    }
    const benchmark=comparableFor(p);
    for(const input of panel.querySelectorAll('input[data-field]')){
      const key=input.dataset.field;
      if(key==='waste'||(benchmark&&['rate','density','volRate'].includes(key)))
        input.closest('label')?.classList.add('fenek-calc-advanced');
    }
    setExpert(expert);computeInverse();
  }
  function resultChanged({product,calculation,packing,context,application,customized=false}){
    const benchmark=comparableFor(product);
    current=normalizeProjectLine({
      code:product.code,name:product.name,unit:calculation.unit,
      quantity:calculation.quantity,base:calculation.base,
      packages:packing.items.map(x=>({format:x.format,count:x.count})),
      method:benchmark?[benchmark.product,benchmark.method].filter(Boolean).join(' — '):'',
      source:benchmark?.source,note:customized?words.customized:'',
      context:context||'',application:application||''
    });
    computeInverse();
  }
  function invalidate(){current=null;}
  const render=()=>{
    const badge=$('fenek-calc-project-count');
    if(badge)badge.textContent=String(project.length);
    const target=$('fenek-calc-project-items');target.replaceChildren();
    if(!project.length){
      const p=document.createElement('p');p.className='fenek-calc-caption';p.textContent=words.empty;target.append(p);return;
    }
    for(const [i,line] of project.entries()){
      const row=document.createElement('div');row.className='fenek-calc-project-line';
      const info=document.createElement('div'),head=document.createElement('strong'),details=document.createElement('span');
      head.textContent=line.name;details.textContent=number(line.quantity)+' '+line.unit+' · '+line.packages.map(x=>x.count+' × '+x.format).join(' + ');
      info.append(head,details);
      const remove=document.createElement('button');remove.type='button';remove.className='fenek-calc-project-remove';
      remove.textContent=words.remove;
      remove.addEventListener('click',()=>{project.splice(i,1);render();});
      row.append(info,remove);target.append(row);
    }
  };
  const status=$('fenek-calc-project-status');
  $('fenek-calc-project-add').addEventListener('click',()=>{
    if(!current){status.textContent=words.missing;return;}
    if(project.length>=40){status.textContent=words.limit;return;}
    project.push(normalizeProjectLine(current));render();status.textContent=words.added;
    const projectDetails=$('fenek-calc-project');if(projectDetails)projectDetails.open=true;
  });
  const report=()=>{
    const lines=linesForAction();if(!lines.length){status.textContent=words.missing;return;}
    $('fenek-print-project').textContent=projectTitle();
    $('fenek-print-date').textContent=new Intl.DateTimeFormat(lang==='ar'?'ar-DZ':lang==='en'?'en-GB':'fr-FR',{dateStyle:'long'}).format(new Date());
    const list=$('fenek-print-lines');list.replaceChildren();
    for(const [i,line] of lines.entries()){
      const article=document.createElement('article');article.className='fenek-print-item';
      const head=document.createElement('h3');head.textContent=(i+1)+'. '+line.name;article.append(head);
      for(const info of [number(line.quantity)+' '+line.unit+' · '+line.packages.map(x=>x.count+' × '+x.format).join(' + '),line.context,line.application,line.method,line.note,line.source]){
        if(info){const p=document.createElement('p');p.textContent=info;article.append(p);}
      }
      list.append(article);
    }
    window.print();
  };
  $('fenek-calc-print').addEventListener('click',report);
  $('fenek-calc-project-print').addEventListener('click',report);
  $('fenek-calc-project-copy').addEventListener('click',async()=>{
    const lines=linesForAction();if(!lines.length){status.textContent=words.missing;return;}
    try{await navigator.clipboard.writeText(quoteText(lines,projectTitle()));status.textContent=words.copy;}
    catch{status.textContent=words.copyError;}
  });
  $('fenek-calc-project-quote').addEventListener('click',()=>{
    const lines=linesForAction();if(!lines.length){status.textContent=words.missing;return;}
    try{sessionStorage.setItem('ng_calculator_quote_v1',quoteText(lines,projectTitle()).slice(0,9000));}
    catch{status.textContent=words.copyError;return;}
    location.assign('/'+lang+'/distributeurs/?origine=calculateur');
  });
  render();
  const currentQuoteText=()=>current?quoteText([current],root.dataset.title):'';
  return {words,modeChanged,resultChanged,invalidate,computeInverse,currentQuoteText};
}
