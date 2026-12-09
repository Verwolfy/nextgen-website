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

test('security check is passive, retryable and never bypasses server-side siteverify',()=>{
  const adminScript=read('public/scripts/site-distrib-admin.js');
  const partnerScript=read('public/scripts/site-distrib-portal.js');
  const loginServer=read('functions/api/site-distrib/login.js');
  for(const script of [adminScript,partnerScript]){
    assert.match(script,/execution:'render'/);
    assert.match(script,/appearance:'interaction-only'/);
    assert.match(script,/'refresh-expired':'auto'/);
    assert.doesNotMatch(script,/turnstile\.execute\(widgetId\)/);
    assert.match(script,/'error-callback'\(\)\{challengeError\(\);return true;\}/);
    assert.match(script,/challengeTimer=window\.setTimeout/);
    assert.match(script,/25000/);
    assert.match(script,/challengeError\(\)/);
  }
  assert.match(component,/ngp-security-hint/);
  assert.match(component,/\.ngp-challenge\{position:absolute/);
  assert.match(component,/\.ngp-challenge\[data-interactive="true"\]/);
  assert.match(component,/min-height:65px/);
  assert.match(loginServer,/turnstile\/v0\/siteverify/);
  assert.match(loginServer,/checked\.hostname !== env\.NEXTGEN_DISTRIB_EXPECTED_HOSTNAME/);
  assert.match(loginServer,/checked\.action !== 'site-distrib-login'/);
});

test('Turnstile verifies quietly in advance and never signs in until button click',()=>{
  for(const path of ['public/scripts/site-distrib-admin.js','public/scripts/site-distrib-portal.js']){
    const script=read(path);
    assert.match(script,/execution:'render'/);
    assert.match(script,/appearance:'interaction-only'/);
    assert.match(script,/'refresh-expired':'auto'/);
    assert.match(script,/const loginRequested=verifying/);
    assert.match(script,/'before-interactive-callback'/);
    assert.match(script,/'after-interactive-callback'/);
    assert.match(script,/dataset\.interactive='true'/);
    assert.match(script,/dataset\.interactive='false'/);
    assert.match(script,/window\.turnstile\.reset\(widgetId\)/);
    assert.match(script,/if\(loginRequested\)\{void loginAfterVerification\(value\);\}/);
    assert.match(script,/if\([^)]*\)\{void loginAfterVerification\([^)]*\);return;\}/);
    assert.doesNotMatch(script,/callback\(value\)\{void loginAfterVerification\(value\);\}/);
  }
});

test('admin password flag is independent of distributor password mode and both remain gated',()=>{
  const admin=read('public/scripts/site-distrib-admin.js');
  const partner=read('public/scripts/site-distrib-portal.js');
  const config=read('functions/api/site-distrib/config.js');
  const server=read('functions/api/site-distrib/login.js');
  assert.match(admin,/adminPasswordLogin=cfg\.adminPasswordLoginAvailable===true/);
  assert.match(admin,/if\(adminPasswordLogin\)\{void loginAfterVerification\(null\);return;\}/);
  assert.match(admin,/\.\.\.\(adminPasswordLogin\?\{\}:\{challenge:verifiedToken\}\)/);
  assert.doesNotMatch(partner,/adminPasswordLogin/);
  assert.match(partner,/distributorPasswordLogin=cfg.distributorPasswordLoginAvailable===true/);
  assert.match(config,/NEXTGEN_DISTRIB_PASSWORD_LOGIN_ENABLED/);
  assert.match(server,/const distributorPasswordLogin = data\?\.mode === undefined/);
  assert.match(config,/NEXTGEN_DISTRIB_ADMIN_PASSWORD_LOGIN_ENABLED/);
  assert.match(server,/data\?\.mode === 'network_admin'/);
  assert.match(server,/NEXTGEN_DISTRIB_ADMIN_PASSWORD_LOGIN_ENABLED/);
  assert.match(server,/if \(!passwordLogin\) \{/);
  assert.match(server,/limitDistributorAction\(env, 'login', key\)/);
  assert.match(server,/\/rest\/v1\/site_distrib_admins/);
});

test('activation login links stay visible against white cards in every language',()=>{
  for(const path of [
    'src/pages/[lang]/espace-distributeur/activation/index.astro',
    'src/pages/[lang]/admin/reseau/activation/index.astro',
  ]){
    const page=read(path);
    assert.match(page,/href=\{'\/'\+lang\+'/);
    assert.match(page,/class="btn btn-outline"/);
    assert.match(page,/\.btn\.btn-outline\{/);
    assert.match(page,/color:#123a51/);
    assert.match(page,/background:#fff/);
    assert.match(page,/:focus-visible/);
    assert.match(page,/border:1px solid #598d85/);
    for(const lang of ['fr:','ar:','en:'])assert.ok(page.includes(lang),lang);
  }
});
