import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculateDemand,rectangleArea,planPackages,packageOptions,modeForProduct,unitForProduct,wasComparableAdjusted} from '../public/scripts/fenek-calculator.mjs';
import {comparableFor,comparableForApplication,tileAdhesiveMethodRates} from '../public/scripts/fenek-comparables.mjs';

const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const catalogue=JSON.parse(src('src/data/catalogue-projets.json'));
const byCode=code=>catalogue.find(p=>p.code===code);
const converted=p=>({code:p.code,range:p.gamme,
  packages:p.conditionnements.map(c=>({
    format:c.format,rawFormat:c.format,netWeight:c.poids_net,type:c.unite
  }))});
test('all 50 references have a calculator mode and an actual catalogue presentation',()=>{
  assert.equal(catalogue.length,50);
  assert.equal(new Set(catalogue.map(p=>p.code)).size,50);
  for(const p of catalogue){
    const model=converted(p);
    assert.ok(['surface','grout','thickness','linear','admixture','unsupported']
      .includes(modeForProduct(model)),p.code);
    assert.ok(Array.isArray(packageOptions(model)),p.code);
    assert.ok(p.conditionnements.length>0,p.code);
  }
});
test('visitor can enter a known area or dimensions in metres',()=>{
  assert.equal(rectangleArea(8,5),40);
  assert.equal(rectangleArea(2.5,3.2),8);
  assert.throws(()=>rectangleArea(-1,4));
  assert.throws(()=>rectangleArea(2,NaN));
  assert.throws(()=>rectangleArea(200000,200000));
  const script=src('public/scripts/fenek-calculator.mjs');
  assert.match(script,/id='fenek-calc-measure'/);
  assert.match(script,/areaVariant==='rectangle'/);
});

test('visitor-provided kg/m2 rate and coats, waste once and only once',()=>{
  const result=calculateDemand('surface',{area:40,rate:4,coats:2,waste:10});
  assert.equal(result.base,320);
  assert.ok(Math.abs(result.quantity-352)<1e-8);
  assert.equal(result.unit,'kg');
});
test('surface yield can be litres per square metre (liquid curing)',()=>{
  const model=converted(byCode('FLOW-CURE'));
  assert.equal(modeForProduct(model),'surface');
  assert.equal(unitForProduct(model,'surface'),'L');
  const result=calculateDemand('surface',{area:120,rate:0.2,coats:1,waste:0,unit:'L'});
  assert.equal(result.quantity,24);
  assert.equal(result.unit,'L');
});
test('repair mortar thickness: m2 x mm x kg/(m2*mm)',()=>{
  assert.equal(modeForProduct(converted(byCode('BOND-R3'))),'thickness');
  const result=calculateDemand('thickness',{area:35,thickness:12,rate:1.8,waste:0});
  assert.equal(result.quantity,756);
});
test('direct mortar volume in cubic metres uses a separately declared kg/m3 rate',()=>{
  const result=calculateDemand('volume',{bulkVolume:.5,volRate:1800,waste:0});
  assert.equal(result.quantity,900);
  assert.equal(result.unit,'kg');
  const packs=packageOptions(converted(byCode('BOND-R3')));
  assert.equal(planPackages(result.quantity,'kg',packs).count,36);
  assert.throws(()=>calculateDemand('volume',{bulkVolume:0,volRate:1800,waste:0}));
  const js=src('public/scripts/fenek-calculator.mjs');
  assert.match(js,/id='fenek-calc-thickness-method'/);
  assert.match(js,/const effectiveMode=mode==='thickness'&&thicknessVariant==='volume'\?'volume':mode/);
  assert.match(js,/t\.thicknessMethod\.volume:t\.mode\[mode\]/);
});

test('tile grout calculation with mm geometry and user-provided density',()=>{
  assert.equal(modeForProduct(converted(byCode('BOND-CG2WA'))),'grout');
  const result=calculateDemand('grout',{area:1,tileLength:300,tileWidth:300,
    gap:3,depth:8,density:1.8,waste:0});
  assert.ok(Math.abs(result.quantity-.288)<1e-10);
  assert.equal(result.unit,'kg');
});
test('linear joint geometry: 10 m x 10 mm x 5 mm = 500 mL',()=>{
  assert.equal(modeForProduct(converted(byCode('PROOF-PU-SEAL'))),'linear');
  assert.equal(calculateDemand('linear',{length:10,gap:10,depth:5,waste:0}).quantity,500);
  assert.equal(packageOptions(converted(byCode('PROOF-PU-SEAL')))[0].capacity,300);
});
test('admixture based on binder content, not floor area',()=>{
  assert.equal(modeForProduct(converted(byCode('FLOW-SP-PF'))),'admixture');
  const result=calculateDemand('admixture',{concrete:10,binder:300,dose:.5,waste:0});
  assert.equal(result.quantity,15);
  const packs=packageOptions(converted(byCode('FLOW-SP-PF')));
  assert.deepEqual(packs.map(p=>p.capacity),[5,20,200,1000]);
  assert.deepEqual(packs.map(p=>p.unit),['L','L','L','L']);
});
test('minimize leftover and then count of whole packs, without fractioned packs',()=>{
  const products=packageOptions(converted(byCode('PAINT-INT-M')));
  assert.deepEqual(products.map(p=>p.capacity),[5,10,20]);
  const p1=planPackages(40,'kg',products);
  assert.equal(p1.total,40);
  assert.equal(p1.count,2);
  assert.equal(p1.items[0].capacity,20);
  const p2=planPackages(24,'kg',products);
  assert.equal(p2.total,25);
  assert.equal(p2.count,2);
  assert.equal(p2.surplus,1);
  const p3=planPackages(25.001,'kg',products);
  assert.equal(p3.total,30);
});
test('mass and volume packaging must never be silently converted',()=>{
  const packs=packageOptions(converted(byCode('PAINT-FAC-M')));
  assert.equal(planPackages(20,'L',packs),null);
  const liquid=packageOptions(converted(byCode('FLOW-CURE')));
  assert.equal(planPackages(10,'kg',liquid),null);
  assert.equal(planPackages(200,'L',liquid).count,1);
});
test('only two explicitly quantified complete kits are available for comparable estimates',()=>{
  const cm=converted(byCode('PROOF-CM-O2P'));
  const primer=converted(byCode('PROOF-EP-PRIM'));
  assert.deepEqual(packageOptions(cm).map(x=>[x.capacity,x.unit]),[[30,'kg']]);
  assert.deepEqual(packageOptions(primer).map(x=>[x.capacity,x.unit]),[[13,'kg']]);
  assert.equal(modeForProduct(cm),'surface');
  assert.equal(modeForProduct(primer),'surface');
  for(const code of ['PROOF-PU-INJ','PROOF-EP-SR']){
    assert.deepEqual(packageOptions(converted(byCode(code))),[],code);
    assert.equal(modeForProduct(converted(byCode(code))),'unsupported',code);
  }
  assert.equal(packageOptions(converted(byCode('PROOF-EP-INJ')))[0].capacity,600);
  assert.equal(modeForProduct(converted(byCode('PROOF-EP-INJ'))),'unsupported');
});
test('invalid, huge, negative and missing values never generate quantities',()=>{
  const bad=[
    ['surface',{area:0,rate:4,waste:10}],
    ['surface',{area:10,rate:-5}],
    ['surface',{area:10,rate:4,coats:1.5}],
    ['surface',{area:10,rate:4,waste:60}],
    ['grout',{area:10,tileLength:0,tileWidth:300,gap:2,depth:5,density:2}],
    ['admixture',{concrete:2,binder:400,dose:NaN}],
    ['linear',{length:100,gap:Infinity,depth:8}],
    ['unsupported',{area:10,rate:4}]
  ];
  for(const [mode,v] of bad)assert.throws(()=>calculateDemand(mode,v),undefined,mode);
  assert.throws(()=>planPackages(0,'kg',[{unit:'kg',capacity:25,format:'Sac'}]));
});
test('large project safe fallback does not claim global optimization',()=>{
  const result=planPackages(3000000,'kg',[{format:'Sac 25 kg',capacity:25,unit:'kg'}]);
  assert.equal(result.count,120000);
  assert.equal(result.total,3000000);
  assert.equal(result.optimized,false);
});
test('trilingual route and zero Supabase calls for client-side computations',()=>{
  const route=src('src/pages/[lang]/calculateur/index.astro');
  const script=src('public/scripts/fenek-calculator.mjs');
  const layout=src('src/layouts/Layout.astro');
  const home=src('src/pages/[lang]/index.astro');
  const detail=src('src/pages/[lang]/catalogue/[slug].astro');
  assert.match(route,/getStaticPaths\(\)/);
  assert.match(route,/languages\.map/);
  assert.match(route,/50 références de présentation/);
  assert.match(route,/العبوات المعروضة/);
  assert.match(route,/data-fenek-calculator/);
  assert.match(route,/fenek-calc-data/);
  assert.match(route,/replace\(\/<\/g/);
  assert.match(layout,/nav-calculator-icon/);
  assert.match(layout,/calcLabel/);
  assert.match(home,/home-calculator-title/);
  assert.match(detail,/calculateur\/\?produit=/);
  assert.match(script,/if\(typeof document!=='undefined'\)setupCalculator\(\)/);
  assert.match(script,/let selectionHint=fromUrl/);
  assert.match(script,/const selected=selectionHint\|\|select\.value/);
  assert.match(script,/selectionHint=''/);
  assert.doesNotMatch(script,/supabase|https?:\/\/.*api\//i);
});

test('tile adhesive method presets recalculate quantity using published comparable rates',()=>{
  assert.deepEqual(['u6','u9','double'].map(k=>tileAdhesiveMethodRates[k].rate),[3.5,4.5,7]);
  const c1t=converted(byCode('BOND-C1T'));
  const baselines=['reference','u6','u9','double'].map(method=>comparableForApplication(c1t,method));
  assert.deepEqual(baselines.map(x=>x.rate),[3,3.5,4.5,7]);
  const demands=baselines.map(x=>calculateDemand('surface',{area:40,rate:x.rate,coats:1,waste:0}));
  assert.deepEqual(demands.map(x=>x.base),[120,140,180,280]);
  assert.equal(new Set(demands.map(x=>x.base)).size,4);
  assert.ok(baselines.every(x=>x.source.startsWith('https://')));
  assert.match(baselines[3].method,/Double encollage/);
  // A reference method can legitimately equal a specified trowel method.
  const c2te=converted(byCode('BOND-C2TE'));
  assert.equal(comparableForApplication(c2te,'reference').rate,4.5);
  assert.equal(comparableForApplication(c2te,'u9').rate,4.5);
  for(const code of ['BOND-C1TE','BOND-C2FT','BOND-C2TE-S1']){
    const p=converted(byCode(code));
    assert.equal(comparableForApplication(p,'u6').rate,3.5);
    assert.equal(comparableForApplication(p,'u9').rate,4.5);
    assert.equal(comparableForApplication(p,'double').rate,7);
  }
  const paint=converted(byCode('PAINT-INT-M'));
  assert.deepEqual(comparableForApplication(paint,'double'),comparableFor(paint));
});
test('trowel selection changes the editable rate, estimate source and inverse results',()=>{
  const srcJs=src('public/scripts/fenek-calculator.mjs');
  assert.match(srcJs,/picker[.]addEventListener\('change',/);
  assert.match(srcJs,/rateInput[.]value=String\(reference[.]rate\)/);
  assert.match(srcJs,/rateInput[.]dispatchEvent\(new Event\('input',\{bubbles:true\}\)\)/);
  assert.match(srcJs,/const benchmark=activeBenchmark\(p\)/);
});

// The method is rendered in the project report using its localized label,
// not the internal selector key ("u6", "u9", "double").
test('selected tile-adhesive method prints a human-readable label',()=>{
  const script=src('public/scripts/fenek-calculator.mjs');
  const route=src('src/pages/[lang]/calculateur/index.astro');
  assert.match(script,/application:one\('#fenek-calc-application'\)\?\.selectedOptions/);
  assert.match(route,/fenek-calculator\.mjs\?v=20261214-traceability-v8/);
});

test('switching from a calculable product to an unsupported reference immediately hides stale inputs',()=>{
  const js=src('public/scripts/fenek-calculator.mjs');
  const at=js.indexOf('function showMode(){');
  const guard=js.indexOf("one('#fenek-calc-form').hidden=true;",at);
  const earlyReturn=js.indexOf("if(mode==='unsupported')return;",at);
  const end=js.indexOf("one('#fenek-calc-form').hidden=false;",at);
  assert.ok(at>=0&&guard>at&&earlyReturn>guard&&end>earlyReturn);
  assert.equal(modeForProduct(converted(byCode('FLOW-CI'))),'unsupported');
  assert.equal(modeForProduct(converted(byCode('PROOF-EP-ANC'))),'unsupported');
});

test('a zero-result product search clears the prior manufacturer source and form',()=>{
  const code=src('public/scripts/fenek-calculator.mjs');
  const at=code.indexOf('function showMode(){');
  const missing=code.indexOf('if(!p){status.textContent=t.none;',at);
  const form=code.indexOf("one('#fenek-calc-form').hidden=true;",at);
  const source=code.indexOf('sourceBox.hidden=true;',at);
  const link=code.indexOf("sourceLink.removeAttribute('href');",at);
  assert.ok(at>=0&&form>at&&source>form&&link>source&&missing>link);
});

test('edited consumption, liquid admixture dose, grout density and bulk volume are all labeled as customized',()=>{
  assert.equal(wasComparableAdjusted({rate:1.5},{rate:1.5}),false);
  assert.equal(wasComparableAdjusted({rate:1.7},{rate:1.5}),true);
  assert.equal(wasComparableAdjusted({dose:0.9},{dose:0.8}),true);
  assert.equal(wasComparableAdjusted({density:1.7},{density:1.6}),true);
  assert.equal(wasComparableAdjusted({volRate:1800},{volRate:1600}),true);
  assert.equal(wasComparableAdjusted({dose:0.8},{dose:0.8}),false);
  assert.equal(wasComparableAdjusted({area:100},{rate:2}),false);
  assert.equal(wasComparableAdjusted({rate:2},null),false);
  assert.equal(wasComparableAdjusted(null,{rate:2}),false);
  const script=src('public/scripts/fenek-calculator.mjs');
  assert.ok(script.includes('const customized=wasComparableAdjusted(data,benchmark);'));
});
