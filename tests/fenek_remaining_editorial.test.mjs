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
