import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const page=read('src/pages/[lang]/calculateur/index.astro');
const asset='public/images/illustrations/calculateur/mascottes-ng-discussion.webp';

test('NG fennecs replace the hero product pack without rasterized copy',()=>{
  assert.ok(page.includes('src="/images/illustrations/calculateur/mascottes-ng-discussion.webp"'));
  assert.ok(page.includes('<div class="fenek-calc-hero-mascots" aria-hidden="true">'));
  assert.match(page,/alt=""\s+width="460" height="419"/);
  assert.ok(!page.includes('fenek-calc-hero-product'));
});
test('redundant hero tags are removed in FR AR EN',()=>{
  for(const str of ['fenek-calc-hero-proof','fenek-calc-hero-product-tag',
    'Calcul en direct','50 références FENEK','Projet multiproduit',
    'Live estimates','Multi-product project','حساب فوري','مشروع متعدد المنتجات'])
    assert.ok(!page.includes(str),str);
  for(const lang of ['fr','ar','en'])assert.ok(page.includes(lang+':{product:'));
});
test('motion is subtle, CSS-only, optional and visible on phones',()=>{
  assert.match(page,/@keyframes ng-mascots-exchange/);
  assert.match(page,/@keyframes ng-speech-first/);
  assert.match(page,/@keyframes ng-speech-second/);
  assert.match(page,/@media\(prefers-reduced-motion:reduce\)/);
  assert.ok(page.includes('.fenek-calc-hero-mascots img,.fenek-calc-talk-pulse{animation:none!important}'));
  assert.ok(!page.includes('.fenek-calc-hero-mascots{display:none'));
  assert.ok(page.includes('grid-template-columns:1fr;gap:22px'));
  const bytes=readFileSync(new URL('../'+asset,import.meta.url));
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  assert.ok(statSync(new URL('../'+asset,import.meta.url)).size<25000);
});