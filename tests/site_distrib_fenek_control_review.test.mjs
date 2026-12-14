import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const js=read('public/scripts/site-distrib-admin.js');
const page=read('src/pages/[lang]/admin/reseau/index.astro');
const api=read('functions/api/site-distrib/admin/fenek-control.js');
test('six checks, visual progress and justified per-check actions',()=>{
 for(const code of ['real','technical','commercial','ft','fds','published'])
  assert.ok(js.includes("'"+code+"'"),code);
 assert.match(js,/data\.progressCount=checks\.filter\(x=>x\[1\]\)\.length/);
 assert.match(js,/meter\.max=6/);
 assert.match(js,/fenekReviewForm\(root,key/);
 assert.match(js,/reason\.maxLength=1000/);
 assert.match(js,/window\.confirm\(fenekControlCopy\.confirm\)/);
 assert.match(page,/ng-fenek-control-form/);
});
test('API demands authenticated admin and audit-safe reason',()=>{
 assert.match(api,/adminContext\(request,env,true\)/);
 assert.match(api,/adminWriteGate\(ctx,env\)/);
 assert.match(api,/site_distrib_admin_fenek_control_review/);
 assert.match(api,/data\.reason\.trim\(\)\.length<20/);
 assert.match(api,/method:'HEAD'/);
 assert.match(api,/redirect:'error'/);
 assert.match(api,/application\/pdf/);
 assert.match(api,/publication:'no_offer_created'/);
 assert.doesNotMatch(api,/site_produits\?[^\n]*PATCH/);
});

test('FENEK review dashboard stays legible in light and dark mode across viewports',()=>{
  assert.match(page,/\.ng-fenek-review\{[\s\S]*?color-scheme:light/);
  assert.match(page,/:global\(\.ng-fenek-check\[data-ok="false"\]\)/);
  assert.match(page,/:global\(\.ng-fenek-check\[data-ok="true"\]\)/);
  assert.match(page,/:global\(\.ng-fenek-checks\)\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(page, /@media\(max-width:950px\)/);
  assert.match(page, /@media\(max-width:560px\)/);
  assert.match(page, /background:#fff!important;color:#173b47!important/);
  assert.match(page, /\.ng-fenek-control-form \.admin-actions \.btn:disabled/);
  assert.ok(js.includes("heading.className='ng-fenek-reference-title'"));
  assert.ok(js.includes("readiness.className='ng-fenek-readiness'"));
  assert.ok(js.includes("detailsTitle.className='ng-fenek-review-help'"));
});

test('dark header calculator icon is visible rather than pale-on-pale',()=>{
  const layout=read('src/layouts/Layout.astro');
  assert.match(layout,/html\[data-theme='dark'\] \.header \.nav a\.nav-calculator-icon/);
  assert.match(layout,/background:#183e4d;border-color:#3c7785;color:#dbf5ee/);
  assert.match(layout,/\.header \.nav a\.nav-calculator-icon svg\)\{display:block;flex:none;stroke:currentColor/);
});
