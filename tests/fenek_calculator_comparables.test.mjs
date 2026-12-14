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
  assert.equal(codes.length,23);
  assert.equal(new Set(codes).size,23);
  for(const code of codes){
    const row=comparableConsumption[code];
    assert.equal(comparableFor(model(code)),row);
    const link=new URL(row.source);
    assert.equal(link.protocol,'https:');
    assert.ok(['www.fr.weber','fra.sika.com','dza.sika.com','www.mapei.com','foxbau.com'].includes(link.hostname));
    assert.ok(row.product.length>8&&row.method.length>10,code);
    assert.ok(row.unit.length>=4,code);
    assert.ok([row.rate,row.density].some(v=>Number.isFinite(v)&&v>0),code);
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
  for(const code of ['BOND-M5','BOND-M10','FLOW-SP-HR','FLOW-SP-RT',
    'FLOW-VMA','FLOW-WP','PROOF-EP-ANC','PROOF-PU-INJ','PAINT-INT-S','PAINT-FAC-SX']){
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
  assert.match(js,/currentBenchmark\(\)\.source/);
  assert.match(page,/id="fenek-calc-source-link"/);
  assert.match(page,/id="fenek-calc-result-source"/);
  assert.match(page,/data-fenek-calculator/);
  assert.match(page,/Les consommations proposées proviennent de calculs théoriques/);
  assert.match(page,/تستند معدلات الاستهلاك المقترحة إلى حسابات نظرية/);
  assert.match(page,/The suggested consumption values are based on theoretical calculations/);
  assert.doesNotMatch(page,/Aucun dosage ni rendement FENEK n’est prérempli/);
});
