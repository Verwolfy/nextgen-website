import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const page=readFileSync(new URL('../src/pages/[lang]/espace-distributeur/index.astro',import.meta.url),'utf8');
const portal=readFileSync(new URL('../public/scripts/site-distrib-portal.js',import.meta.url),'utf8');

test('buyer-view action is in dashboard home and localized FR AR EN',()=>{
  const pos=page.indexOf('id="distrib-panel-home"');
  const end=page.indexOf('id="distrib-panel-products"');
  assert.ok(pos>0&&end>pos);
  assert.ok(page.slice(pos,end).includes('id="distrib-client-open"'));
  for(const label of ['Voir ma boutique comme un client','عرض متجري كما يراه العميل',
    'View my store as a customer','Aperçu confidentiel','معاينة خاصة','Private preview'])
    assert.ok(page.includes(label),label);
  for(const id of ['distrib-client-dialog','distrib-client-grid','distrib-client-brand',
    'distrib-client-logo','distrib-client-cover-image','distrib-client-close'])
    assert.ok(page.includes('id="'+id+'"'),id);
  assert.match(page,/aria-haspopup="dialog"/);
  assert.match(page,/id="distrib-client-open-catalogue"/);
  assert.match(page,/dir=\{lang==='ar'\?'rtl':'ltr'\}/);
  assert.match(page,/partner-client-dialog::backdrop/);
  assert.match(page,/minmax\(min\(100%,220px\),1fr\)/);
});

test('customer simulation uses only authenticated session data, no public draft URL',()=>{
  assert.match(portal,/function openClientPreview\(/);
  assert.match(portal,/if\(!accessToken\|\|!clientCatalogueReady\|\|!clientShopReady\)return/);
  assert.match(portal,/modal\.showModal\(\)/);
  assert.match(portal,/function updateClientPreviewAvailability\(/);
  assert.match(portal,/clientCatalogueReady=true;updateClientPreviewAvailability\(\)/);
  assert.match(portal,/clientShopReady=true;updateClientPreviewAvailability\(\)/);
  assert.match(portal,/clientCatalogueReady=false;clientShopReady=false;updateClientPreviewAvailability\(\)/);
  assert.match(portal,/closeClientPreview\(\)/);
  assert.match(portal,/for\(const id of \['distrib-client-open','distrib-client-open-catalogue'\]\)/);
  assert.match(portal,/el\(id\)\.addEventListener\('click',openClientPreview\)/);
  assert.doesNotMatch(portal,/public-catalogue\?preview|visibility=public&kind=product/);
});

test('customer view draws existing FENEK packshots and protects third-party images',()=>{
  assert.match(portal,/function renderClientOffers\(/);
  assert.match(portal,/const visuals=previewImageMap\(\)/);
  assert.match(portal,/catalogueDrafts\.map\(item=>\(\{type:'fenek'/);
  assert.match(portal,/customProducts\.map\(item=>\(\{type:'other'/);
  assert.match(portal,/partner-client-image-placeholder/);
  assert.match(portal,/displayPrivateMedia\(img,path,productId\)/);
  assert.match(portal,/img\.addEventListener\('error',\(\)=>\{img\.hidden=true;placeholder\.hidden=false;\}\)/);
  assert.match(portal,/previewText\(article,'h4',title\)/);
  assert.match(portal,/draftPrice\(item\)/);
  assert.match(portal,/function closeClientPreview\(/);
  assert.match(portal,/for\(const id of \['distrib-client-company','distrib-client-region'/);
  assert.doesNotMatch(portal,/(?:localStorage|sessionStorage)\.(?:setItem|getItem)|document\.cookie\s*=/);
});

test('customer view is read only and does not publish or allow order submission',()=>{
  const part=portal.slice(portal.indexOf('// Customer-facing layout'),portal.indexOf('  function openStorePreview(){'));
  assert.ok(part.length>2000);
  assert.doesNotMatch(part,/fetch\(|call\(|shopUpload\(|custom-publish|offer-drafts.*POST|orders.*POST/);
  assert.match(part,/renderClientOffers/);
  assert.match(part,/details/);
  assert.match(page,/Aucune commande ne peut être passée/);
  assert.match(page,/لا يمكن تقديم طلبات/);
  assert.match(page,/Orders are disabled/);
});
