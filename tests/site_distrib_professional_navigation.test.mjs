import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const layout=read('src/layouts/Layout.astro');
const page=read('src/pages/[lang]/espace-pro/index.astro');
const distributor=read('src/pages/[lang]/[section].astro');
const admin=read('src/pages/[lang]/admin/reseau/index.astro');
const seller=read('src/pages/[lang]/espace-distributeur/index.astro');

test('N-G members replaces the professional navigation link and opens both private portals',()=>{
  const widget=read('src/components/NGMembers.astro');
  assert.match(layout,/import NGMembers/);
  assert.match(layout,/<NGMembers lang=\{lang\} \/>/);
  assert.match(layout,/<HeaderPreferences[\s\S]*?<NGMembers/);
  assert.doesNotMatch(layout,/class="nav-professional"|class="mobile-professional"/);
  for(const code of ['fr:','ar:','en:'])assert.ok(widget.includes(code));
  assert.match(widget,/ng-members-original\.webp/);
  assert.match(widget,/admin\/reseau/);
  assert.match(widget,/espace-distributeur/);
  assert.match(widget,/prefers-reduced-motion/);
  assert.match(widget,/aria-label=\{copy\.open\}/);
  assert.match(widget,/event\.key==='Escape'/);
});
test('the professional area is localized and routes to the live portals',()=>{
  assert.match(page,/languages\.map/);
  for(const code of ['fr:','ar:','en:'])assert.ok(page.includes(code));
  assert.match(page,/admin\/reseau/);
  assert.match(page,/espace-distributeur/);
  assert.doesNotMatch(page,/<form|site-distrib-login|site-distrib-admin\.js|site-distrib-portal\.js/);
});
test('directory is public, removes redundant private login block, and keeps partner stores',()=>{
  assert.match(distributor,/section==='distributeurs'/);
  assert.match(distributor,/ng-public-distributors/);
  assert.match(distributor,/portalLinks/);
  assert.doesNotMatch(distributor,/pro-entry-heading|class="pro-entry"|espace-distributeur\//);
  assert.match(distributor,/ng-directory-list/);
  assert.match(layout,/class=\{s==='distributeurs'\?'nav-shop-icon':s==='calculateur'\?'nav-calculator-icon':undefined\}/);
  assert.match(layout,/aria-label=\{s==='distributeurs'\|\|s==='calculateur'\?navText\(s\):undefined\}/);
  assert.match(layout,/class="mobile-shop-label"/);
  assert.match(layout,/class="nav"/);
  assert.match(layout,/class="mobile-links"/);
  assert.match(distributor,/site-distrib-directory\.js/);
});
test('secure endpoints retain their build flags and production builds enable them',()=>{
  assert.match(admin,/NEXTGEN_DISTRIB_ADMIN_PORTAL_BUILD !== 'true'/);
  assert.match(seller,/NEXTGEN_DISTRIB_PORTAL_BUILD !== 'true'/);
  const pkg=JSON.parse(read('package.json'));
  assert.match(pkg.scripts.build,/NEXTGEN_DISTRIB_PORTAL_BUILD=true NEXTGEN_DISTRIB_ADMIN_PORTAL_BUILD=true NEXTGEN_DISTRIB_ADMIN_BOOTSTRAP_BUILD=true NEXTGEN_DISTRIB_INVITE_BUILD=true astro build/);
});

test('Cloudflare Pages routes production distributor APIs to secure Functions',()=>{
  const routes=JSON.parse(read('public/_routes.json'));
  assert.ok(routes.include.includes('/api/site-distrib/*'));
  assert.ok(routes.include.includes('/api/lead'));
});

test('password recovery uses the verified Supabase session, not an admin bootstrap bypass',()=>{
  const script=read('public/scripts/site-distrib-activation.js');
  const landing=read('src/pages/[lang]/index.astro');
  const activation=read('src/pages/[lang]/admin/reseau/activation/index.astro');
  assert.ok(landing.includes("type==='recovery'||type==='invite'"));
  assert.ok(landing.includes('/fr/admin/reseau/activation/'));
  assert.ok(script.includes("const isRecovery=mode==='admin' && recovery"));
  assert.ok(script.includes('/auth/v1/user'));
  assert.ok(script.includes("method:isRecovery?'PUT':'POST'"));
  assert.ok(script.includes("authorization:'Bearer '+token"));
  assert.ok(script.includes('sb_publishable_'));
  assert.doesNotMatch(script,/sb_secret_|service_role/);
  assert.ok(activation.includes('site-distrib-activation'));
});
