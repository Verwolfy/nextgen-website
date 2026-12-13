import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const page=source('src/pages/[lang]/admin/reseau/index.astro');
const script=source('public/scripts/site-distrib-admin.js');
const api=source('functions/api/site-distrib/admin/fenek-authorization.js');

test('FENEK review offers an action per product in all three languages',()=>{
  for(const text of ['Examiner','فحص','Examine'])assert.ok(script.includes(text));
  for(const id of ['ng-admin-fenek-review','ng-admin-fenek-authorize','ng-admin-fenek-suspend'])assert.ok(page.includes(id));
  assert.match(script,/button\.addEventListener\('click',\(\)=>examineFenek\(product\.id\)\)/);
});
test('FENEK authorization goes through admin session and write rate guard',()=>{
  assert.match(api,/adminContext\(request,env,true\)/);
  assert.match(api,/adminWriteGate\(ctx,env\)/);
  assert.match(api,/adminRpc\(ctx,'site_distrib_admin_fenek_authorization'/);
  assert.match(api,/\['authorize','suspend'\]/);
  assert.match(api,/publication:'no_offer_created'/);
});
test('Only complete technical and documentation checks unlock SKU authorization',()=>{
  for(const flag of ['produit_reel_confirme','fiche_technique_validee','fds_validee','valide_technique_le','valide_commercial_le','fiche_technique_url','fds_url'])assert.ok(script.includes(flag)||api.includes(flag));
  assert.match(script,/const ready=checks\.every\(x=>x\[1\]\)/);
  assert.match(script,/input\.disabled=!enabled\|\|!ready\|\|data\.canDecide!==true/);
  assert.match(script,/ng-admin-fenek-authorize'\)\.disabled=!ready/);
  assert.match(script,/window\.confirm\(fenekWords\.confirm\)/);
});
test('No direct site_produits update or implicit offer publication',()=>{
  assert.doesNotMatch(api,/method:'PATCH'/);
  assert.doesNotMatch(api,/site_distrib_offres/);
});
