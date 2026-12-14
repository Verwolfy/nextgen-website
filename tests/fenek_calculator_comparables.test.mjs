import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {comparableConsumption,comparableFor} from '../public/scripts/fenek-comparables.mjs';
import {modeForProduct,unitForProduct,calculateDemand,packageOptions,planPackages}
  from '../public/scripts/fenek-calculator.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const catalogue=JSON.parse(read('src/data/catalogue-projets.json'));
const model=code=>{
  const p=catalogue.find(x=>x.code===code);
  assert.ok(p,'Missing catalogue reference: '+code);
  return {code:p.code,range:p.gamme,packages:p.conditionnements.map(c=>({
    format:c.format,rawFormat:c.format,netWeight:c.poids_net,type:c.unite
  }))};
};
test('market consumption benchmarks always declare the external manufacturer product and source',()=>{
  const codes=Object.keys(comparableConsumption);
  assert.equal(codes.length,43);
  assert.equal(new Set(codes).size,43);
  for(const code of codes){
    const row=comparableConsumption[code];
    assert.equal(comparableFor(model(code)),row);
    const link=new URL(row.source);
    assert.equal(link.protocol,'https:');
    assert.ok(['www.fr.weber','fra.sika.com','dza.sika.com','www.mapei.com','foxbau.com',
      'www.lafarge.fr','gbr.sika.com','usa.sika.com','vnm.sika.com','gcc.sika.com',
      'can.sika.com','zaf.sika.com','www.zolpan.fr','mar.sika.com'].includes(link.hostname));
    assert.ok(row.product.length>8&&row.method.length>10,code);
    assert.ok(row.unit.length>=4,code);
    assert.ok([row.rate,row.density,row.dose].some(v=>Number.isFinite(v)&&v>0),code);
    assert.doesNotMatch(row.method,/FENEK (certifi|valid|mesur)/i,code);
  }
});
test('source-backed rate fields match the correct calculation dimension, not unsupported modes',()=>{
  for(const [code,b] of Object.entries(comparableConsumption)){
    const p=model(code),mode=modeForProduct(p);
    assert.notEqual(mode,'unsupported',code);
    if(mode==='surface'){
      assert.ok(Number.isFinite(b.rate),code);
      assert.equal(b.unit.startsWith('L/')?'L':'kg',unitForProduct(p),code);
    }else if(mode==='thickness'){
      assert.equal(b.unit,'kg/m²/mm',code);
      assert.ok(Number.isFinite(b.rate));
      assert.ok(Number.isFinite(b.volRate)&&Math.abs(b.volRate-1000*b.rate)<1e-8,code);
    }else if(mode==='admixture'){
      assert.ok(Number.isFinite(b.dose)&&b.dose>0,code);
      assert.equal(b.unit,'L/100 kg de liant');
    }else if(mode==='grout'){
      assert.equal(b.unit,'kg/L',code);
      assert.ok(Number.isFinite(b.density),code);
    }else throw Error('Unexpected mode '+mode+' for '+code);
  }
  assert.equal(modeForProduct(model('BOND-CT-C25-F5')),'thickness');
  assert.equal(modeForProduct(model('PAINT-TXT-F')),'surface');
});
test('published comparable and geometry yield complete compatible packs, not FENEK rates',()=>{
  const c1t=model('BOND-C1T');
  const rate=comparableConsumption['BOND-C1T'].rate;
  const q=calculateDemand('surface',{area:40,rate,coats:1,waste:0});
  assert.equal(q.quantity,120);
  const r=planPackages(q.quantity,q.unit,packageOptions(c1t));
  assert.equal(r.count,5);
  assert.equal(r.total,125);
  const tile=model('BOND-CG2WA');
  const grout=calculateDemand('grout',{area:10,tileLength:300,tileWidth:300,gap:3,depth:8,
    density:comparableConsumption['BOND-CG2WA'].density,waste:10});
  assert.ok(grout.quantity>0&&grout.quantity<10);
  assert.equal(planPackages(grout.quantity,grout.unit,packageOptions(tile)).count,1);
  const mortar=model('BOND-GR-HR');
  const volRate=comparableConsumption[mortar.code].volRate;
  assert.equal(calculateDemand('volume',{bulkVolume:.5,volRate}).quantity,975);
});
test('high-uncertainty formulations without directly compatible sources remain manual',()=>{
  for(const code of ['FLOW-CI','PROOF-EP-ANC','PROOF-EP-INJ','PROOF-EP-SB',
    'PROOF-EP-SR','PROOF-PU-INJ','PROOF-PU-SEAL']){
    assert.equal(comparableFor(model(code)),null,code);
  }
});
test('FR/AR/EN source remains accessible via icon and included in copied or printed estimate',()=>{
  const js=read('public/scripts/fenek-calculator.mjs');
  const page=read('src/pages/[lang]/calculateur/index.astro');
  assert.match(js,/import \{comparableFor,comparableForApplication\} from '\.\/fenek-comparables\.mjs'/);
  assert.match(js,/const activeBenchmark=\(p\)=>comparableForApplication/);
  assert.match(js,/const benchmark=comparableFor\(p\)/);
  assert.match(js,/sourceLink\.href=benchmark\.source/);
  assert.match(js,/const sourceLabel=t\.openSource\+' — '\+benchmark\.product/);
  assert.match(js,/const shareText=\(\)=>ui\.currentQuoteText\(\)/);
  const project=read('public/scripts/fenek-calculator-project.mjs');
  assert.match(project,/\.\.\.\(l\.source\?\['   '\+l\.source\]:\[\]\)/);
  assert.match(page,/id="fenek-calc-source-link"/);
  assert.match(page,/id="fenek-calc-result-source"/);
  assert.match(page,/data-fenek-calculator/);
  assert.match(page,/Les consommations proposées proviennent de calculs théoriques/);
  assert.match(page,/تستند معدلات الاستهلاك المقترحة إلى حسابات نظرية/);
  assert.match(page,/The suggested consumption values are based on theoretical calculations/);
  assert.doesNotMatch(page,/Aucun dosage ni rendement FENEK n’est prérempli/);
});

test('all fifty FENEK calculator references are either documented analogues or controlled exceptions',()=>{
  const notMeasured=['FLOW-CI','PROOF-EP-ANC','PROOF-EP-INJ','PROOF-EP-SB','PROOF-EP-SR','PROOF-PU-INJ','PROOF-PU-SEAL'];
  assert.equal(catalogue.length,50);
  assert.equal(Object.keys(comparableConsumption).length,43);
  assert.deepEqual(catalogue.map(p=>p.code).filter(code=>!comparableConsumption[code]).sort(),notMeasured.sort());
  for(const row of catalogue){
    const modelProduct=model(row.code);
    const m=modeForProduct(modelProduct);
    if(comparableConsumption[row.code]){
      const b=comparableConsumption[row.code];
      assert.ok(['surface','thickness','grout','admixture'].includes(m),row.code);
      assert.ok([b.rate,b.density,b.dose].some(Number.isFinite),row.code);
    }else if(row.code==='PROOF-PU-SEAL'){
      assert.equal(m,'linear');
    }else{
      assert.equal(m,'unsupported',row.code);
    }
  }
});
test('new complete kits are quantified in kg only when both constituents are explicit',()=>{
  const cm=model('PROOF-CM-O2P'),ep=model('PROOF-EP-PRIM');
  assert.equal(modeForProduct(cm),'surface');
  assert.equal(modeForProduct(ep),'surface');
  assert.deepEqual(packageOptions(cm).map(x=>[x.unit,x.capacity]),[['kg',30]]);
  assert.deepEqual(packageOptions(ep).map(x=>[x.unit,x.capacity]),[['kg',13]]);
  assert.equal(calculateDemand('surface',{area:10,rate:1.5,coats:2,waste:0}).quantity,30);
  assert.equal(planPackages(30,'kg',packageOptions(cm)).count,1);
  assert.equal(packageOptions(model('PROOF-EP-SR')).length,0);
});
test('admixture comparison dose is in litres per 100kg binder and not kg per square metre',()=>{
  for(const code of ['FLOW-AC','FLOW-AE','FLOW-RT','FLOW-SP-HR','FLOW-SP-PF','FLOW-SP-RT','FLOW-VMA','FLOW-WP','FLOW-WR-N']){
    const p=model(code),b=comparableFor(p);
    assert.equal(modeForProduct(p),'admixture');
    assert.ok(b.dose>0&&b.unit==='L/100 kg de liant');
    const q=calculateDemand('admixture',{concrete:10,binder:350,dose:b.dose,waste:5});
    assert.equal(q.unit,'L');
    assert.ok(q.base>0&&Math.abs(q.base-35*b.dose)<1e-8);
    assert.ok(planPackages(q.quantity,'L',packageOptions(p)));
  }
  assert.equal(modeForProduct(model('FLOW-LAT')),'surface');
  assert.equal(unitForProduct(model('FLOW-LAT')),'L');
  assert.equal(comparableFor(model('FLOW-LAT')).rate,0.12);
});
test('new defaults remain source labelled and units match pack formats',()=>{
  for(const code of ['BOND-M5','BOND-M10','FLOW-LAT','PAINT-INT-S','PAINT-INT-WA','PAINT-FAC-SX','PAINT-PRIM-FX','PAINT-SOL-A','PROOF-CM-O2P','PROOF-EP-PRIM','PROOF-PU-1K']){
    const p=model(code),b=comparableFor(p),mode=modeForProduct(p);
    assert.ok(b.source.startsWith('https://')&&b.product.length>6&&b.method.length>15,code);
    assert.equal(unitForProduct(p,mode),mode==='thickness'?'kg':b.unit.startsWith('L/')?'L':'kg',code);
    assert.ok(packageOptions(p).some(x=>x.unit===unitForProduct(p,mode)),code);
  }
  const code=read('public/scripts/fenek-calculator.mjs');
  assert.ok(code.includes('value:benchmark?.dose'));
  assert.ok(code.includes('fenek-calculator'));
});

test('each of the 43 sourced reference scenarios produces a positive unit-compatible full-pack estimate',()=>{
  const tracked=Object.keys(comparableConsumption);
  assert.equal(tracked.length,43);
  for(const code of tracked){
    const p=model(code),b=comparableFor(p),mode=modeForProduct(p);
    const options=packageOptions(p);
    let values;
    if(mode==='surface')values={area:28,rate:b.rate,coats:1,waste:7,unit:unitForProduct(p,mode)};
    else if(mode==='thickness')values={area:28,thickness:3,rate:b.rate,waste:7};
    else if(mode==='grout')values={area:28,tileLength:300,tileWidth:300,gap:3,depth:8,density:b.density,waste:7};
    else if(mode==='admixture')values={concrete:7,binder:350,dose:b.dose,waste:7};
    else throw Error('Unsupported active source: '+code);
    const result=calculateDemand(mode,values);
    assert.ok(Number.isFinite(result.quantity)&&result.quantity>0,code);
    assert.equal(result.unit,unitForProduct(p,mode),code);
    const packages=planPackages(result.quantity,result.unit,options);
    assert.ok(packages&&packages.count>=1,code);
    assert.ok(packages.total>=result.quantity-1e-6,code);
    assert.ok(packages.items.every(pack=>Number.isInteger(pack.count)&&pack.count>0),code);
    assert.ok(b.product&&b.source&&b.method,code);
  }
});
