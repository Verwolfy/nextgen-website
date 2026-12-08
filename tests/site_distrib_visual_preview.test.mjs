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
test('both public previews show the exact approved asset without live sign-in logic',()=>{
  for(const page of [adminPreview,sellerPreview]){
    assert.match(page,/ApprovedPortalPreview/);
    assert.doesNotMatch(page,/PortalLogin|site-distrib-admin\\.js|site-distrib-portal\\.js/);
    assert.doesNotMatch(page,/<form/);
  }
  const preview=read('src/components/distributors/ApprovedPortalPreview.astro');
  assert.ok(preview.includes('nextgen-approved-admin-distributor.png'));
  assert.match(preview,/ng-ap-crop--distributor/);
  assert.match(preview,/not interactive|non interactifs|غير تفاعلية/);
  assert.ok(existsSync(new URL('../public/images/portals/nextgen-approved-admin-distributor.png',import.meta.url)));
});
test('original NG brand is reused without redrawing or invented addresses',()=>{
  assert.match(component,/nextgen-header-logo-poster-v1.webp/);
  assert.match(brand,/nextgen-header-logo-poster-v1.webp/);
  assert.ok(existsSync(new URL('../public/images/Logo1.jpg',import.meta.url)));
  assert.ok(existsSync(new URL('../public/images/portals/djurdjura-nextgen.svg',import.meta.url)));
  assert.match(component,/Djurdjura|جرجرة/);
  assert.doesNotMatch(component,/Casablanca|Maroc|Morocco/);
});
test('approved photographic industrial direction replaces abstract CSS buildings',()=>{
  assert.match(component,/ngp-photo-base/);
  assert.match(component,/images\.unsplash\.com/);
  assert.match(component,/ngp-packs/);
  assert.doesNotMatch(component,/ngp-silos|ngp-manufacture|ngp-depot|ngp-roof/);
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
