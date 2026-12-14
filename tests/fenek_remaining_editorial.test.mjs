import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(p)=>readFileSync(p,'utf8');
const archive=JSON.parse(read('src/data/fenek-v3-manuals.json'));
const content=JSON.parse(read('src/data/fenek-remaining-editorial.json'));
const critical=JSON.parse(read('src/data/fenek-critical-editorial.json'));
const excluded=new Set(['BOND-C2FT',...Object.keys(critical)]);
test('All noncritical FENEK photos have a complete, checked editorial override map',()=>{
  const expected=archive.filter(x=>!excluded.has(x.code)).map(x=>x.code).sort();
  const actual=Object.keys(content.products).sort();
  assert.equal(expected.length,43);
  assert.deepEqual(actual,expected);
  assert.equal(new Set(archive.map(x=>x.code)).size,50);
  for(const code of expected){
    const source=archive.find(x=>x.code===code);
    const map=content.products[code];
    assert.equal(source.steps.length,6,code);
    assert.ok(Object.keys(map).length>=1,code);
    for(const [step,id] of Object.entries(map)){
      assert.ok(/^[1-6]$/.test(step),code+step);
      const action=content.actions[id];assert.ok(action,code+step+': '+id);
      for(const lang of ['fr','ar','en']){
        assert.ok(action.title[lang].trim().length>10,code+step+lang);
        assert.ok(action.description[lang].trim().length>20,code+step+lang);
        assert.doesNotMatch(action.description[lang],/(?:≈|~)\s*\d+\s*(?:min|h|L|kg|%)/i,code+step+lang);
      }
    }
  }
});
test('Photo archive and conditional content addresses remain separate from editorial changes',()=>{
  for(const row of archive){
    assert.equal(row.status,'BROUILLON',row.code);
    assert.equal(row.steps.length,6,row.code);
    assert.ok(/^[a-f0-9]{64}$/.test(row.sha256),row.code);
  }
  const source=read('src/data/fenek-v3-reviewed.ts');
  assert.ok(source.includes("import remainingEditorial from './fenek-remaining-editorial.json'"));
  assert.ok(source.includes("Object.keys(remainingMap).length!==43"));
  assert.ok(source.includes("if(!actionId)return step"));
});

test('CM-O2P screenshot: one visible journey title and technically aligned first two captions',()=>{
  const page=read('src/components/FenekOtherTechnicalPilot.astro');
  const guide=read('src/components/FenekApplicationGuide.astro');
  const row=content.products['PROOF-CM-O2P'];
  assert.equal(row['1'],'cleanCmO2p');
  assert.equal(row['2'],'mixCmO2p');
  assert.doesNotMatch(page,/<h3>\{t\.stepsTitle\}<\/h3>/);
  assert.ok(page.includes('FenekApplicationGuide lang={lang} product={product} concise'));
  assert.ok(guide.includes('Parcours illustré de mise en œuvre'));
  const clean=content.actions.cleanCmO2p;
  const mixing=content.actions.mixCmO2p;
  for(const lang of ['fr','ar','en']){
    assert.ok(clean.title[lang] && clean.description[lang]);
    assert.ok(mixing.title[lang] && mixing.description[lang]);
    assert.ok(!clean.title[lang].includes('humidifier'));
    assert.ok(!mixing.description[lang].includes('sans valeur inventée'));
  }
  assert.match(mixing.description.fr,/malaxeur à deux mains/);
});

test('CM-O2P correct mixing master is stored outside the 50 public sprites',()=>{
  const photo=readFileSync('scripts/assets/fenek-proof-cm-o2p-step02-corrected.webp');
  assert.equal(photo.subarray(0,4).toString('ascii'),'RIFF');
  assert.equal(photo.subarray(8,12).toString('ascii'),'WEBP');
  assert.ok(photo.byteLength>=40000 && photo.byteLength<250000);
  const script=read('scripts/remaster_fenek_cm_o2p.py');
  assert.match(script,/after\.paste\(replacement, \(540, 0\)\)/);
  assert.match(script,/ImageChops\.difference/);
  assert.match(script,/CM_O2P_MALAXAGE_CORRECTION_20261214/);
});
