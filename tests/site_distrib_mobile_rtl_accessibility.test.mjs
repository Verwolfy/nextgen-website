import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const partner=read('src/pages/[lang]/espace-distributeur/index.astro');
const portal=read('public/scripts/site-distrib-portal.js');
const admin=read('src/pages/[lang]/admin/reseau/index.astro');
const tabs=['home','products','custom','store','location','orders','company'];

test('seven localized distributor tabs have matched panels and a single initial keyboard stop',()=>{
  assert.match(partner,/<nav class="partner-tabs" role="tablist"/);
  assert.equal((partner.match(/role="tab" data-partner-tab=/g)||[]).length,7);
  assert.equal((partner.match(/role="tabpanel" tabindex="0"/g)||[]).length,7);
  for(const name of tabs){
    const tab='id="distrib-tab-'+name+'" role="tab" data-partner-tab="'+name+'" aria-controls="distrib-panel-'+name+'"';
    const panel='id="distrib-panel-'+name+'" role="tabpanel" tabindex="0" aria-labelledby="distrib-tab-'+name+'"';
    assert.ok(partner.includes(tab),name+' tab');
    assert.ok(partner.includes(panel),name+' panel');
  }
  assert.equal((partner.match(/aria-selected="true" tabindex="0"/g)||[]).length,1);
  assert.equal((partner.match(/aria-selected="false" tabindex="-1"/g)||[]).length,6);
  for(const label of ['Ma boutique','متجري','My storefront'])assert.ok(partner.includes(label));
});

test('tab activation maintains aria-selected and roving focus in RTL and LTR',()=>{
  assert.match(portal,/const active=tab\.dataset\.partnerTab===panel/);
  assert.match(portal,/tab\.setAttribute\('aria-selected',String\(active\)\)/);
  assert.match(portal,/tab\.tabIndex=active\?0:-1/);
  assert.match(portal,/getComputedStyle\(el\('distrib-tabs'\)\)\.direction==='rtl'/);
  assert.match(portal,/event\.key==='Home'/);
  assert.match(portal,/event\.key==='End'/);
  assert.match(portal,/event\.key==='ArrowRight'/);
  assert.match(portal,/event\.key==='ArrowLeft'/);
  assert.match(portal,/nextTab\.focus\(\)/);
  assert.match(portal,/el\('distrib-panel-'\+section\)\?\.focus\(\)/);
});

test('mobile partner and administrator layouts preserve narrow-screen contrast and readable cards',()=>{
  assert.match(partner,/@media\(max-width:600px\)\{\.partner-tabs\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(partner,/\.partner-tab\{min-width:0;overflow-wrap:anywhere/);
  assert.match(partner,/\[role="tabpanel"\]:focus-visible/);
  assert.match(admin,/minmax\(min\(100%,180px\),1fr\)/);
  assert.match(admin,/:global\(\.admin-entry\)\{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap/);
  assert.match(admin,/\.admin-audit-table-shell\{overflow-x:auto/);
  assert.match(admin,/@media\(max-width:420px\)/);
  assert.match(admin,/\.ng-admin-shop-review-actions button:focus-visible/);
  assert.match(admin,/min-height:44px/);
});
