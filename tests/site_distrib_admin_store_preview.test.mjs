import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const page=read('src/pages/[lang]/admin/reseau/index.astro');
const script=read('public/scripts/site-distrib-admin.js');
const api=read('functions/api/site-distrib/admin/store-preview.js');

test('each distributor has a private preview action, independent of public visibility',()=>{
  assert.match(script,/preview\.addEventListener\('click',\(\)=>showStorePreview\(company\.id\)\)/);
  assert.match(script,/\$\('ng-admin-private-preview'\)\.disabled=!company/);
  assert.match(page,/id="ng-admin-store-preview"/);
  assert.match(page,/id="ng-admin-private-preview"/);
});
test('admin preview is authenticated, scoped, read-only',()=>{
  assert.match(api,/adminContext\(request,env\)/);
  assert.match(api,/if\(!uuid\(id\)\)/);
  assert.match(api,/distributor_id=eq\./);
  assert.match(api,/readOnly:true/);
  assert.doesNotMatch(api,/export async function onRequestPost/);
  assert.match(script,/request\('admin\/store-preview\?distributor_id='/);
  assert.match(script,/\{auth:true\}/);
});
test('no private preview survives logout or distributor change',()=>{
  assert.match(script,/function hideStorePreview\(\)/);
  assert.match(script,/previewControllers\.forEach\(controller=>controller\.abort\(\)\)/);
  assert.match(script,/previewBlobs\.forEach\(url=>URL\.revokeObjectURL\(url\)\)/);
  assert.match(script,/hideStorePreview\(\);\s*closeFenekReview\(\);\s*\$\('ng-admin-panel'\)\.hidden=true/);
  assert.match(script,/ng-admin-legal-check'\)\.checked=false;\s*hideStorePreview\(\)/);
});
test('trilingual preview and disabled orders',()=>{
  for(const label of ['Aperçu privé','معاينة خاصة','Private preview'])assert.ok(script.includes(label));
  for(const label of ['Commandes désactivées','الطلبات معطلة','Orders disabled'])assert.ok(page.includes(label));
  assert.doesNotMatch(script,/request\('(?:offers|orders|custom-publish)'/);
});
