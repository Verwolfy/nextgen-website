import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('media lifecycle report never deletes objects and counts all live references',()=>{
  const sql=source('scripts/audit_site_distrib_media.sql');
  for(const name of ['site_distrib_profils_boutique','site_distrib_produits_tiers',
    'site_distrib_documents','storage.objects'])
    assert.ok(sql.includes(name),name);
  assert.match(sql,/current_refs>0 then 'ACTIVE'/);
  assert.match(sql,/UNREFERENCED_SAME_BYTES_AS_ACTIVE/);
  assert.match(sql,/UNREFERENCED_REVIEW_HISTORY/);
  assert.match(sql,/live\.category=i\.category and live\.etag=i\.etag/);
  assert.match(sql,/interval '30 days'/);
  // Remove comments before scanning for SQL mutation keywords.
  const actual=sql.split('\n').filter(x=>!x.trim().startsWith('--')).join('\n');
  assert.doesNotMatch(actual,/\b(?:DELETE|UPDATE|TRUNCATE|DROP|ALTER|INSERT)\s+/i);
});

test('mobile layout reserves horizontal room at 320px without hiding the shop menu',()=>{
  const layout=source('src/layouts/Layout.astro');
  assert.match(layout,/@media\(max-width:360px\)\{/);
  assert.match(layout,/:global\(\.header \.container\.header-row\)\{padding-inline:6px\}/);
  assert.match(layout,/class="mobile-nav"/);
  assert.match(layout,/class="mobile-shop-label"/);
  assert.match(layout,/aria-label=\{t\.mobileMenu\}/);
});
