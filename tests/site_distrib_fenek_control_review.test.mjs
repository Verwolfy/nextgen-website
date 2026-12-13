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
