import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('public header has FENEK range and the calculator icon after the distributor icon',()=>{
  const layout=read('src/layouts/Layout.astro');
  const site=read('src/data/site.ts');
  assert.match(layout,/const navSections = \['a-propos','catalogue','ressources','contact','distributeurs','calculateur'\] as const/);
  assert.doesNotMatch(layout,/const navSections = \[[^\n]*'gammes'/);
  assert.match(layout,/class=\{s==='distributeurs'\?'nav-shop-icon':s==='calculateur'\?'nav-calculator-icon':undefined\}/);
  assert.match(layout,/aria-label=\{s==='distributeurs'\|\|s==='calculateur'\?navText\(s\):undefined\}/);
  assert.match(layout,/class="mobile-shop-label"/);
  assert.match(layout,/const calcLabel:Record<Lang,string>=\{fr:'Calculateur Chantier'/);
  assert.match(site,/'a-propos':'À propos'/);
  assert.match(site,/'a-propos':'من نحن'/);
  assert.match(site,/'a-propos':'About'/);
  assert.match(site,/catalogue:'Gamme FENEK'/);
  assert.match(site,/catalogue:'مجموعة FENEK'/);
  assert.match(site,/catalogue:'FENEK Range'/);
});

test('merged catalogue shows four technical range cards and keeps all 50 product packshots',()=>{
  const entry=read('src/pages/[lang]/[section].astro');
  const catalogue=read('src/components/ConceptCatalogue.astro');
  const ranges=read('src/components/RangeOverview.astro');
  assert.match(entry,/sections\.filter\(section=>section!=='gammes'\)/);
  assert.doesNotMatch(entry, /\{section==='gammes'&&<RangeOverview/);
  assert.match(entry,/\{section==='catalogue'&&<ConceptCatalogue lang=\{lang\}/);
  assert.match(catalogue,/<RangeOverview lang=\{lang\} integrated \/>/);
  assert.match(catalogue,/catalogueProjects\.length/);
  assert.match(catalogue,/conceptPackshot\(p,"card"\)/);
  assert.match(catalogue,/projectsByRange\(g\)\.map\(p=>/);
  assert.match(catalogue,/const sections = Array\.from\(root\?\.querySelectorAll/);
  assert.match(catalogue,/root\.querySelectorAll<HTMLAnchorElement>\('\[data-catalogue-nav\]'\)/);
  assert.match(ranges,/ranges\.map\(\(range, index\) => integrated/);
  assert.match(ranges,/data-catalogue-nav=\{range\}/);
  assert.match(ranges,/href=\{'#catalogue-'\+range\}/);
  assert.match(ranges,/href=\{'\/'\+lang\+'\/gammes\/'\+range\+'\/'\}/);
  assert.match(ranges,/actions\.products/);
  assert.match(ranges,/actions\.details/);
  assert.match(ranges,/fr: \{products:/);
  assert.match(ranges,/ar: \{products:/);
  assert.match(ranges,/en: \{products:/);
});

test('legacy overview redirects permanently in all languages while detailed range URLs remain live',()=>{
  const redirects=read('public/_redirects');
  const detail=read('src/pages/[lang]/gammes/[slug].astro');
  for(const lang of ['fr','ar','en']){
    assert.match(redirects,new RegExp('^/'+lang+'/gammes/ /'+lang+'/catalogue/ 301$', 'm'));
    assert.match(redirects,new RegExp('^/'+lang+'/gammes /'+lang+'/catalogue/ 301$', 'm'));
  }
  assert.match(detail,/getStaticPaths\(\)/);
  assert.match(detail,/languages\.flatMap\(lang=>ranges\.map/);
  assert.match(detail,/\{t\.menu\.catalogue\}/);
  assert.match(detail,/catalogue\/#catalogue-/);
  assert.doesNotMatch(detail, /href=\{'\/'\+lang\+'\/gammes\/'\}/);
});
