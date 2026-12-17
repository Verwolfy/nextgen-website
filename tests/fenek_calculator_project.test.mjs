import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {netAreaZones,inverseCoverage,normalizeProjectLine,projectTotals,quoteText,formatAssumptionContext}
  from '../public/scripts/fenek-calculator-project.mjs';
import {calculateDemand,planPackages,packageOptions}
  from '../public/scripts/fenek-calculator.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('several zones subtract openings and reject over-deduction',()=>{
  assert.equal(netAreaZones([{length:6,width:5,openings:2},{length:4,width:3,openings:1}]),39);
  assert.throws(()=>netAreaZones([{length:2,width:2,openings:4}]));
  assert.throws(()=>netAreaZones([{length:0,width:4,openings:0}]));
  assert.throws(()=>netAreaZones([]));
});
test('multi-zone demand feeds pack planning',()=>{
  const area=netAreaZones([{length:6,width:5,openings:2},{length:4,width:3,openings:1}]);
  const q=calculateDemand('surface',{area,rate:3,coats:1,waste:5});
  assert.equal(q.base,117);
  assert.ok(Math.abs(q.quantity-122.85)<1e-7);
  const pack=planPackages(q.quantity,'kg',[{format:'Sac 25 kg',unit:'kg',capacity:25}]);
  assert.equal(pack.count,5);
});
test('inverse coverage round-trips forward surface and thickness estimates',()=>{
  assert.equal(inverseCoverage({mode:'surface',packages:5,capacity:25,rate:2.5,coats:1,waste:0}),50);
  assert.equal(inverseCoverage({mode:'thickness',packages:4,capacity:25,rate:2,thickness:5,waste:0}),10);
  assert.throws(()=>inverseCoverage({mode:'grout',packages:2,capacity:25,rate:1}));
  assert.throws(()=>inverseCoverage({mode:'surface',packages:-1,capacity:25,rate:1}));
});
test('multiple independently measured products retain their own units and provenance',()=>{
  const lines=[
    {code:'BOND-C1T',name:'FENEK-BOND C1T',unit:'kg',base:117,quantity:122.85,
      packages:[{format:'Sac 25 kg',count:5}],source:'https://www.fr.weber/example',method:'trowel 6 mm'},
    {code:'PROOF-ACR-RF',name:'FENEK-PROOF',unit:'L',base:10,quantity:11,
      packages:[{format:'Bidon 5 L',count:3}]}
  ];
  const result=projectTotals(lines);
  assert.equal(result.items,2);
  assert.equal(result.packs,8);
  assert.equal(result.totals.kg,122.85);
  assert.equal(result.totals.L,11);
  assert.match(quoteText(lines,'Chantier pilote'),/Chantier pilote/);
  assert.match(quoteText(lines),/https:\/\/www.fr.weber\/example/);
  assert.throws(()=>normalizeProjectLine({...lines[0],unit:'m3'}));
  assert.throws(()=>normalizeProjectLine({...lines[0],packages:[{format:'X',count:0}]}));
});
test('UI and seller handoff remain opt-in and never assert a completed order',()=>{
  const html=read('src/pages/[lang]/calculateur/index.astro');
  const js=read('public/scripts/fenek-calculator.mjs');
  const ui=read('public/scripts/fenek-calculator-ui.mjs');
  const sellers=read('public/scripts/site-distrib-directory.js');
  for(const id of ['fenek-calc-inverse','fenek-calc-project','fenek-calc-print-report','fenek-calc-project-quote'])
    assert.match(html,new RegExp(id));
  assert.match(js,/ui\.resultChanged/);
  assert.match(js,/readZones\(panel\)/);
  assert.match(ui,/sessionStorage\.setItem\('ng_calculator_quote_v1'/);
  assert.match(sellers,/sessionStorage\.getItem\('ng_calculator_quote_v1'/);
  assert.match(sellers,/encodeURIComponent\(calculatorDraft\)/);
  assert.match(html,/Compatibilité|compatibilité/);
});

test('product note follows the chosen catalogue reference in FR AR EN',()=>{
  const page=read('src/pages/[lang]/calculateur/index.astro');
  const js=read('public/scripts/fenek-calculator.mjs');
  const catalogue=JSON.parse(read('src/data/catalogue-projets.json'));
  assert.equal(catalogue.length,50);
  for(const p of catalogue){
    for(const locale of ['fr','ar','en']){
      assert.ok(p.contenu[locale].accroche&&p.contenu[locale].usages.length,p.code+' '+locale);
    }
  }
  assert.match(page,/description:p\.code==='BOND-C1T'/);
  assert.match(page,/Mortier-colle cimentaire de désignation C1T/);
  assert.match(page,/p\.contenu\?\.\[lang\]\?\.accroche/);
  assert.doesNotMatch(page,/accroche,p\.contenu\?\.\[lang\]\?\.usages/);
  const flow=catalogue.find(p=>p.code==='FLOW-SP-PF');
  for(const locale of ['fr','ar','en']){
    assert.equal(flow.contenu[locale].accroche,flow.contenu[locale].usages[0]);
  }
  assert.match(js,/fenek-calc-product-note'\)\.textContent=p\.description/);
  assert.doesNotMatch(page,/<p id="fenek-calc-product-note"[^>]*>\{dict\.help\}/);
});

test('Chantier Pro visual controls are trilingual and keep the calculator engine unchanged',()=>{
  const page=read('src/pages/[lang]/calculateur/index.astro');
  const js=read('public/scripts/fenek-calculator.mjs');
  const ui=read('public/scripts/fenek-calculator-ui.mjs');
  for(const marker of ['fenek-calc-stepnav','fenek-calc-search','data-fenek-calc-range',
    'fenek-calc-result-highlight','fenek-calc-result-photo','fenek-calc-hypotheses',
    'fenek-calc-inverse','fenek-calc-project-count'])
    assert.ok(page.includes(marker),'Missing visual control: '+marker);
  for(const lang of ['fr','ar','en'])assert.ok(page.includes(lang+':{product:'));
  assert.ok(page.includes(':global(.fenek-calc .fenek-calc-field select)'));
  assert.ok(js.includes("one('#fenek-calc-search')"));
  assert.ok(js.includes("chip.setAttribute('aria-pressed'"));
  assert.ok(js.includes("one('#fenek-calc-hypotheses').textContent"));
  assert.ok(ui.includes('projectDetails.open=true'));
  assert.ok(page.includes('<details id="fenek-calc-inverse"'));
  assert.ok(page.includes('<details id="fenek-calc-project"'));
  assert.doesNotMatch(js,/supabase[.]from|createClient[(]/);
});

test('The essentials coat row uses a localized companion hint, not a blank grid cell',()=>{
  const js=read('public/scripts/fenek-calculator.mjs');
  const page=read('src/pages/[lang]/calculateur/index.astro');
  assert.ok(js.includes("coatField.classList.add('fenek-calc-coat-field')"));
  assert.ok(js.includes("coatField.append(coatHint)"));
  for(const word of ['Ajustez le nombre de couches','اضبط عدد الطبقات','Adjust the number of coats'])
    assert.ok(js.includes(word));
  assert.ok(page.includes('grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr))'));
  assert.ok(page.includes('fenek-calc-coats-hint'));
});

test('The result card must never overlap the inverse controls at desktop widths',()=>{
 const page=read('src/pages/[lang]/calculateur/index.astro');
 assert.ok(page.includes('fenek-calc-inverse'));
 assert.ok(page.includes('fenek-calc-result'));
 assert.ok(!page.includes('.fenek-calc-result{position:sticky'));
});

test('all six calculation modes preserve their actual inputs in project and distributor exports',()=>{
  const cases=[
    ['surface',{area:40,rate:3.5,coats:2,waste:5,unit:'kg'},['Surface','Consommation','Couches','Marge']],
    ['thickness',{area:15,thickness:8,rate:1.85,waste:0},['Épaisseur','kg/m²/mm']],
    ['volume',{bulkVolume:0.6,volRate:1850,waste:10},['Volume de mortier','kg/m³']],
    ['grout',{area:20,tileLength:300,tileWidth:600,gap:3,depth:8,density:1.6,waste:5},['Carreau','Largeur joint','Coefficient joint']],
    ['linear',{length:30,gap:6,depth:8,waste:0},['Longueur','Profondeur joint']],
    ['admixture',{concrete:4,binder:350,dose:0.255,waste:2},['Volume béton','Liant','Dosage','0,255']]
  ];
  for(const [mode,values,labels] of cases){
    const context=formatAssumptionContext(mode,values,'fr');
    for(const label of labels)assert.ok(context.includes(label),mode+' missing '+label);
    assert.ok(context.includes('Marge'),mode);
  }
  assert.ok(formatAssumptionContext('surface',{area:25,rate:0.5,coats:1,waste:0,unit:'L'},'en').includes('Consumption : 0.5 L/m²/coat'));
  assert.ok(formatAssumptionContext('admixture',{concrete:2,binder:350,dose:0.5,waste:0},'ar').includes('الجرعة'));
  const line=normalizeProjectLine({
    code:'BOND-C1T',name:'FENEK-BOND C1T',unit:'kg',
    base:120,quantity:125,packages:[{format:'Sac 25 kg',count:5}],
    source:'https://example.com/source',method:'Fabricant comparable — peigne U6',
    note:'Coefficient personnalisé — source comparative uniquement',
    context:formatAssumptionContext('surface',{area:40,rate:3.125,coats:1,waste:0,unit:'kg'},'fr')
  });
  const exportText=quoteText([line],'Chantier test');
  for(const expected of ['3,125','Coefficient personnalisé','Fabricant comparable','https://example.com/source'])
    assert.ok(exportText.includes(expected),expected);
  assert.equal(line.note,'Coefficient personnalisé — source comparative uniquement');
});
test('single copy and PDF/project exports preserve the same normalized line',()=>{
  const calc=read('public/scripts/fenek-calculator.mjs');
  const ui=read('public/scripts/fenek-calculator-ui.mjs');
  for(const marker of [
    'const shareText=()=>ui.currentQuoteText()',
    'context:formatAssumptionContext(effectiveMode,data,lang)',
    'customized:wasComparableAdjusted(data,benchmark)'
  ])assert.ok(calc.includes(marker),marker);
  for(const marker of [
    'note:customized?words.customized',
    'line.method,line.note,line.source',
    'const currentQuoteText=()=>current?quoteText([current],root.dataset.title)'
  ])assert.ok(ui.includes(marker),marker);
});
