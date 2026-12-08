import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const page=readFileSync(new URL('../src/pages/[lang]/distributeurs/catalogue/index.astro',import.meta.url),'utf8');
const script=readFileSync(new URL('../public/scripts/site-distrib-buyer.js',import.meta.url),'utf8');

test('buyer page is opt-in at build time and separate from commerce API activation',()=>{
  assert.match(page,/NEXTGEN_DISTRIB_BUYER_CATALOGUE_BUILD/);
  assert.match(page,/return \[\]/);
  assert.match(page,/getStaticPaths/);
});
test('buyer preview only reads catalogue and POSTs to no-write quote validation',()=>{
  assert.match(script,/public-catalogue/);
  assert.match(script,/method:'GET'/);
  assert.match(script,/quote-preview/);
  assert.match(script,/method:'POST'/);
  assert.match(script,/orderCreated!==false/);
  assert.doesNotMatch(script,/localStorage|sessionStorage|document\.cookie/);
  assert.doesNotMatch(script,/fetch\(['"]\/api\/site-distrib\/(?:orders|checkout|place-order)/);
});
test('buyer preview is explicitly described as simulation in all languages',()=>{
  assert.match(page,/Simulation uniquement/);
  assert.match(page,/محاكاة فقط/);
  assert.match(page,/Preview only/);
});
