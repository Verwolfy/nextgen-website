import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {onRequestGet as profileGet,onRequestPost as profileWrite} from '../functions/api/site-distrib/shop-profile.js';
import {onRequestGet as customGet,onRequestPost as customWrite} from '../functions/api/site-distrib/custom-products.js';
import {onRequestPost as mediaUpload} from '../functions/api/site-distrib/shop-media.js';
import {onRequestPost as publish} from '../functions/api/site-distrib/custom-publish.js';
import {onRequestGet as reviewGet,onRequestPost as reviewPost}
  from '../functions/api/site-distrib/admin/shop-review.js';

const host='https://nextgen-buildingsolutions.com';
const env={
  NEXTGEN_DISTRIB_ENABLED:'true',NEXTGEN_DISTRIB_ADMIN_ENABLED:'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+'p'.repeat(40),
  NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:'sb_secret_'+'s'.repeat(40),
};
const unauth=(path,method='GET')=>new Request(host+'/api/site-distrib/'+path,{
  method,headers:method==='POST'?{'origin':host,'content-type':'application/json'}:{},
  body:method==='POST'?JSON.stringify({}):undefined,
});
test('all new private seller endpoints require an authenticated member',async()=>{
  const company='00000000-0000-4000-8000-000000000075';
  assert.equal((await profileGet({request:unauth('shop-profile?distributor_id='+company),env})).status,401);
  assert.equal((await customGet({request:unauth('custom-products?distributor_id='+company),env})).status,401);
  assert.equal((await profileWrite({request:unauth('shop-profile','POST'),env})).status,400);
  assert.equal((await customWrite({request:unauth('custom-products','POST'),env})).status,401);
  assert.equal((await publish({request:unauth('custom-publish','POST'),env})).status,400);
  assert.equal((await reviewGet({request:unauth('admin/shop-review'),env})).status,401);
  assert.equal((await reviewPost({request:unauth('admin/shop-review','POST'),env})).status,401);
  assert.equal((await mediaUpload({request:unauth('shop-media?category=logos&distributor_id='+company,'POST'),env})).status,401);
});
test('all media uploads and sensitive seller changes reject cross-site requests',async()=>{
  for(const fn of [mediaUpload,profileWrite,customWrite,publish]){
    const req=new Request(host+'/api/site-distrib/shop-media?category=logos',{
      method:'POST',headers:{origin:'https://evil.invalid','content-type':'application/json'},
      body:'{}',
    });
    assert.equal((await fn({request:req,env})).status,403);
  }
});
test('trilingual Option B distributor interface and public multibrand store remain separated',()=>{
  const page=readFileSync(new URL('../src/pages/[lang]/espace-distributeur/index.astro',import.meta.url),'utf8');
  const js=readFileSync(new URL('../public/scripts/site-distrib-portal.js',import.meta.url),'utf8');
  const publicPage=readFileSync(new URL('../src/pages/[lang]/distributeurs/boutique/index.astro',import.meta.url),'utf8');
  const publicScript=readFileSync(new URL('../public/scripts/site-distrib-directory.js',import.meta.url),'utf8');
  for(const id of ['distrib-panel-store','distrib-panel-location','distrib-panel-custom','distrib-shop-logo',
    'distrib-shop-cover','distrib-shop-facebook','distrib-shop-whatsapp','distrib-location-lat','distrib-location-lon',
    'distrib-custom-form','distrib-custom-products','distrib-custom-request'])
    assert.ok(page.includes(id),id);
  for(const locale of ['Ma boutique','متجري','My storefront','Autres marques','ماركات أخرى','Other brands'])
    assert.ok(page.includes(locale),locale);
  assert.match(js,/shopMember|shop-profile/);
  assert.match(js,/custom-products/);
  assert.match(js,/custom-publish/);
  assert.match(js,/shop-media/);
  assert.match(js,/shopReset\(\)/);
  assert.match(publicScript,/ng-shop-brand-filter/);
  assert.match(publicPage,/ng-shop-directions/);
  assert.match(publicPage,/ng-shop-cover/);
  assert.doesNotMatch(js,/(?:localStorage|sessionStorage)\.(?:setItem|getItem)/);
});
test('seller-created products must be moderated before any explicit publication',()=>{
  const publishApi=readFileSync(new URL('../functions/api/site-distrib/custom-publish.js',import.meta.url),'utf8');
  const customApi=readFileSync(new URL('../functions/api/site-distrib/custom-products.js',import.meta.url),'utf8');
  const reviewApi=readFileSync(new URL('../functions/api/site-distrib/admin/shop-review.js',import.meta.url),'utf8');
  const publicApi=readFileSync(new URL('../functions/api/site-distrib/public-catalogue.js',import.meta.url),'utf8');
  assert.match(publishApi,/product\.moderation_status!=='approved'/);
  assert.match(publishApi,/body\.action==='publish'/);
  assert.match(publishApi,/NEXTGEN_APPROVAL_REQUIRED/);
  assert.match(reviewApi,/adminRpc\(ctx,'site_distrib_admin_review_asset_revision'/);
  assert.match(customApi,/PRODUCT_LOCKED_FOR_REVIEW/);
  assert.match(customApi,/publication:'private_draft'/);
  assert.match(publicApi,/p\.moderation_status==='approved'/);
  assert.match(publicApi,/offer\.publication_status!=='published'/);
  assert.doesNotMatch(customApi,/publication_status:'published'/);
});
