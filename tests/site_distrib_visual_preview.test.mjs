import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const component=read('src/components/distributors/PortalLogin.astro');
const admin=read('src/pages/[lang]/admin/reseau/index.astro');
const seller=read('src/pages/[lang]/espace-distributeur/index.astro');
const adminPreview=read('src/pages/[lang]/apercu/administration-reseau/index.astro');
const sellerPreview=read('src/pages/[lang]/apercu/espace-distributeur/index.astro');
const brand=read('src/components/AnimatedHeaderLogo.astro');

test('both private entry points retain explicit build-time gates',()=>{
  assert.match(admin,/NEXTGEN_DISTRIB_ADMIN_PORTAL_BUILD !== 'true'/);
  assert.match(seller,/NEXTGEN_DISTRIB_PORTAL_BUILD !== 'true'/);
  assert.match(admin,/mode="admin"/);
  assert.match(seller,/mode="distributor"/);
});
test('legacy preview URLs redirect to the live portals',()=>{
  assert.match(adminPreview,/Astro\.redirect/);
  assert.match(sellerPreview,/Astro\.redirect/);
  assert.match(adminPreview,/admin\/reseau/);
  assert.match(sellerPreview,/espace-distributeur/);
  assert.doesNotMatch(adminPreview,/ApprovedPortalPreview|maquette/i);
  assert.doesNotMatch(sellerPreview,/ApprovedPortalPreview|maquette/i);
});
test('approved artwork replaces the unrelated stock photography',()=>{
  assert.match(component,/nextgen-approved-original\.webp/);
  assert.match(component,/ngp-approved-art/);
  assert.doesNotMatch(component,/images\.unsplash\.com|ngp-photo-base|ngp-packs/);
  assert.ok(existsSync(new URL('../public/images/portals/nextgen-approved-original.webp',import.meta.url)));
});
test('French, Arabic and English variants share the same page structure',()=>{
  for(const code of ['fr:','ar:','en:'])assert.ok(component.includes(code));
  assert.ok(adminPreview.includes('languages.map'));
  assert.ok(sellerPreview.includes('languages.map'));
});
test('component preserves the DOM ids required by the existing secure scripts',()=>{
  for(const id of ['ng-admin-email','ng-admin-password','ng-admin-connect','ng-admin-turnstile',
   'distrib-login-form','distrib-email','distrib-password','distrib-submit','distrib-turnstile'])
    assert.ok(component.includes(id),id);
});

test('administrator actions remain legible on white dashboard cards',()=>{
  const javascript=read('public/scripts/site-distrib-admin.js');
  assert.match(admin,/#ng-network-admin \.admin-card \.btn\.btn-outline/);
  assert.match(admin,/color:#153b4e/);
  assert.match(admin,/ng-status-suspend/);
  assert.match(admin,/ng-status-reject/);
  assert.match(admin,/ng-admin-logout/);
  for(const text of ['Déconnexion','Suspendre','Refuser','Sign out','Suspend','Reject'])
    assert.ok(admin.includes(text),text);
  for(const marker of ['ng-readiness-head','ng-readiness-stat','ng-readiness-note',
    'validatedTechnicalSheets','validatedSafetySheets','eligibleProductRecords'])
    assert.ok(javascript.includes(marker),marker);
  assert.match(javascript,/target\.replaceChildren\(head,grid,note\)/);
});
