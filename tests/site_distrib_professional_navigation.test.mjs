import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const layout=read('src/layouts/Layout.astro');
const page=read('src/pages/[lang]/espace-pro/index.astro');
const distributor=read('src/pages/[lang]/[section].astro');
const admin=read('src/pages/[lang]/admin/reseau/index.astro');
const seller=read('src/pages/[lang]/espace-distributeur/index.astro');

test('the professional area is discoverable from desktop and mobile navigation',()=>{
  assert.match(layout,/professionalLabel/);
  assert.match(layout,/professionalHref/);
  assert.match(layout,/class="nav-professional"/);
  assert.match(layout,/class="mobile-professional"/);
  assert.match(layout,/espace-pro/);
});
test('the professional area is localized and routes to both harmless previews',()=>{
  assert.match(page,/languages\.map/);
  for(const code of ['fr:','ar:','en:'])assert.ok(page.includes(code));
  assert.match(page,/apercu\/administration-reseau/);
  assert.match(page,/apercu\/espace-distributeur/);
  assert.doesNotMatch(page,/<form|site-distrib-login|site-distrib-admin\.js|site-distrib-portal\.js/);
});
test('existing distributors section also links to new professional area',()=>{
  assert.match(distributor,/section==='distributeurs'/);
  assert.match(distributor,/portalLinks/);
  assert.match(distributor,/\$\{lang\}\/espace-pro/);
});
test('real administrator and distributor portals remain gated by build flags',()=>{
  assert.match(admin,/NEXTGEN_DISTRIB_ADMIN_PORTAL_BUILD !== 'true'/);
  assert.match(seller,/NEXTGEN_DISTRIB_PORTAL_BUILD !== 'true'/);
});
