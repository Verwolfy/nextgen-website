import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('seller storefront is independent from institutional NextGen Layout and trilingual RTL',()=>{
 const page=read('src/components/DistributorStorefront.astro');
 const home=read('src/pages/[lang]/boutique/index.astro');
 assert.match(home,/getStaticPaths\(\)/);
 assert.match(home,/languages\.map\(lang/);
 assert.match(home,/view="home"/);
 assert.match(page,/<html lang=\{lang\} dir=\{lang==='ar'\?'rtl':'ltr'\}>/);
 assert.doesNotMatch(page,/import Layout from|<Layout lang=/);
 assert.match(page,/data-standalone-shop="true"/);
 for(const id of ['ng-public-shop','ng-shop-title','ng-shop-top-name','ng-shop-operator',
  'ng-shop-cover','ng-shop-brand','ng-shop-offers','ng-shop-contacts','ng-shop-status',
  'ng-shop-brand-filter','ng-shop-description','ng-shop-address','ng-shop-hours',
  'ng-shop-directions','ng-shop-location','ng-shop-fenek-visuals'])
  assert.ok(page.includes('id="'+id+'"'),id);
 for(const locale of ['fr:{title:', 'ar:{title:', 'en:{title:'])assert.ok(page.includes(locale),locale);
 assert.match(page,/languages\.map\(l=><a data-shop-lang=\{l\}/);
 assert.match(page,/v=20261212-merchant-pages-v1/);
 assert.match(page,/meta name="robots" content="noindex,nofollow"/);
 assert.doesNotMatch(page,/data-pagefind-body|\bNGMembers\b|\bSiteSearch\b/);
});

test('buyers can always return to the NextGen homepage from merchant navigation and footer',()=>{
 const page=read('src/components/DistributorStorefront.astro');
 for(const [language,label] of [
   ['fr', "nextgenReturn:'Retour NextGen'"],
   ['ar', "nextgenReturn:'العودة إلى NextGen'"],
   ['en', "nextgenReturn:'Back to NextGen'"]
 ])assert.ok(page.includes(label),language);
 assert.match(page,/class="merchant-return-nextgen" href=\{'\/'\+lang\+'\/'\}/);
 assert.match(page,/aria-label=\{text\.nextgenReturnLabel\}/);
 assert.match(page,/href=\{'\/'\+lang\+'\/'\} aria-label=\{text\.nextgenReturnLabel\}/);
 assert.match(page,/\.merchant-nav \.merchant-return-nextgen\{display:inline-flex/);
 assert.match(page,/@media\(max-width:620px\)\{/);
 assert.match(page,/\.merchant-nav\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(page,/\.merchant-nav \.merchant-return-nextgen\{min-height:42px/);
 assert.match(page,/scroll-margin-top:195px/);
 assert.match(page,/@media\(max-width:355px\)\{/);
 assert.doesNotMatch(page,/target="_blank"[^>]*merchant-return-nextgen/);
});
test('directory links to white-label page but old buyer URL stays available',()=>{
 const js=read('public/scripts/site-distrib-directory.js');
 const old=read('src/pages/[lang]/distributeurs/boutique/index.astro');
 const page=read('src/components/DistributorStorefront.astro');
 assert.ok(js.includes("const storeUrl=s=>'/'+lang+'/boutique/'+encodeURIComponent(s)+'/'"));
 assert.match(js,/const standalone=shop\?\.dataset\.standaloneShop==='true'/);
 assert.match(js,/const routeSlug=location\.pathname\.match/);
 assert.match(js,/location\.replace\(storeUrl\(slug\)\)/);
 const redirects=read('public/_redirects');
 for(const language of ['fr','ar','en']) assert.ok(redirects.includes('/'+language+'/boutique/:vendeur/ /'+language+'/boutique/ 200'));
 assert.match(js,/seller=data\.distributors\?\.find\(x=>x\.slug===slug\)/);
 assert.match(js,/dataFrom\('directory'\)/);
 assert.match(js,/dataFrom\('public-catalogue\?seller='\+encodeURIComponent\(slug\)\)/);
 assert.match(js,/items=data\.offers\.filter\(x=>x\.seller\?\.slug===slug\)/);
 assert.match(js,/if\(!seller\|\|!Object\.hasOwn\(seller,'description'\)\)throw Error\('Unknown seller'\)/);
 assert.match(js,/name\.textContent=seller\.name/);
 assert.match(js,/topName\.textContent=seller\.name/);
 assert.ok(js.includes("a.href='/'+language+'/boutique/'+encodeURIComponent(sellerSlug)+'/'+storeSubpath(view)"));
 assert.match(js,/document\.title=standalone/);
 assert.match(page,/href=\{'\/'\+lang\+'\/distributeurs\/'\}/);
 assert.match(old,/id="ng-public-shop"/);
 assert.match(old,/site-distrib-directory\.js/);
});

test('Accueil, Nos produits and Notre magasin are three independently routable seller pages',()=>{
 const home=read('src/pages/[lang]/boutique/index.astro');
 const products=read('src/pages/[lang]/boutique/produits/index.astro');
 const contact=read('src/pages/[lang]/boutique/magasin/index.astro');
 const page=read('src/components/DistributorStorefront.astro');
 const js=read('public/scripts/site-distrib-directory.js');
 const redirects=read('public/_redirects');

 assert.match(home,/view="home"/);
 assert.match(products,/view="products"/);
 assert.match(contact,/view="contact"/);
 for(const wrapper of [home,products,contact]){
   assert.match(wrapper,/getStaticPaths\(\)/);
   assert.match(wrapper,/DistributorStorefront/);
   assert.match(wrapper,/languages\.map\(lang/);
 }
 for(const [view,path] of [['home','boutique/'],['products','boutique/produits/'],['contact','boutique/magasin/']]){
   assert.ok(page.includes('data-shop-nav="'+view+'"'));
   assert.ok(page.includes("view==='"+view+"'"));
 }
 assert.match(page,/data-shop-view=\{view\}/);
 assert.match(page,/hidden=\{view!=='home'\}/);
 assert.match(page,/hidden=\{view!=='products'\}/);
 assert.match(page,/hidden=\{view!=='contact'\}/);
 assert.doesNotMatch(page,/href="#shop-(accueil|products|contact)"[^>]*>\{text\.(home|products|contact)\}/);
 assert.match(js,/const storeSubpath=view=>view==='products'\?'produits\/'/);
 assert.match(js,/const storePageUrl=\(seller,view\)=>storeUrl\(seller\)\+storeSubpath\(view\)/);
 assert.match(js,/for\(const anchor of shop\.querySelectorAll\('\[data-shop-nav\]'\)\)/);
 assert.match(js,/const slug=routeSlug\|\|new URL/);
 assert.match(js,/if\(standalone&&view!=='products'\)return/);
 for(const language of ['fr','ar','en']){
   for(const [subpage,target] of [['produits','produits'],['magasin','magasin']]){
     for(const tail of ['','/']){
       const rule='/'+language+'/boutique/:vendeur/'+subpage+tail+' /'+language+'/boutique/'+target+'/ 200';
       assert.ok(redirects.includes(rule),rule);
     }
   }
 }
 const gate=read('scripts/verify_fenek_deployment.mjs');
 assert.match(gate,/merchantPage=source\.match/);
 assert.match(gate,/\(produits\|magasin\)/);
});

test('branded catalogue still excludes drafts and respects controlled media URLs',()=>{
 const js=read('public/scripts/site-distrib-directory.js');
 const page=read('src/components/DistributorStorefront.astro');
 assert.match(js,/trustedImage\(seller\.logoUrl\)/);
 assert.match(js,/trustedImage\(seller\.coverUrl\)/);
 assert.match(js,/trustedImage\(product\.imageUrl\)/);
 assert.match(js,/publicMedia\(logoUrl,'shop-brand-logo'/);
 assert.match(js,/if\(productImage\)card\.append\(publicMedia/);
 assert.match(js,/product\.type==='fenek'&&typeof product\.productSlug==='string'/);
 assert.match(js,/Object\.hasOwn\(fenekPackshots,product\.productSlug\)/);
 assert.match(js,/path\.startsWith\('\/images\/illustrations\/produits\/'\)/);
 assert.match(page,/catalogueProjects\.map\(p=>\[p\.slug,conceptPackshot\(p,'card'\)\]\)/);
 assert.match(js,/status\.textContent=visible\.length\?'':items\.length===0/);
 assert.doesNotMatch(page,/distrib-product-visuals|catalogueDrafts|customProducts|accessToken/);
});

test('public merchant experience exposes only safe share, search and contact affordances',()=>{
 const page=read('src/components/DistributorStorefront.astro');
 const js=read('public/scripts/site-distrib-directory.js');
 for(const id of ['ng-shop-share','ng-shop-share-feedback','ng-shop-quick-actions',
 'ng-shop-quick-call','ng-shop-quick-whatsapp','ng-shop-quick-gps','ng-shop-tools',
 'ng-shop-search','ng-shop-offer-count','ng-shop-empty-help'])
   assert.ok(page.includes('id="'+id+'"'),id);
 assert.match(js,/dataFrom\('directory\?seller='\+encodeURIComponent\(slug\)\)/);
 assert.match(js,/dataFrom\('public-catalogue\?seller='\+encodeURIComponent\(slug\)\)/);
 assert.match(js,/const slug=routeSlug\|\|new URL/);
 assert.match(js,/image\.loading=critical\?'eager':'lazy'/);
 assert.match(js,/await navigator\.share\(payload\)/);
 assert.match(js,/translations\.shareDone/);
 assert.match(js,/translations\.countSingle/);
 assert.match(js,/shop-product-inquiry/);
 assert.match(js,/noMatchProducts/);
 assert.match(page,/merchant-quick-actions-inner/);
 assert.match(page,/aria-live="polite"/);
 assert.match(js,/if\(Object\.hasOwn\(seller,'description'\)\)/);
});
test('public store editions keep the last approved snapshot with strict database ownership',()=>{
 const sql=read('commerce/spec/site_distrib_v10_public_shop_snapshot.sql');
 const publicApi=read('functions/api/site-distrib/directory.js');
 const media=read('functions/api/site-distrib/media.js');
 const privateApi=read('functions/api/site-distrib/shop-profile.js');
 const portal=read('public/scripts/site-distrib-portal.js');
 const audit=read('scripts/audit_site_distrib_media.sql');
 assert.match(sql,/create table if not exists public\.site_distrib_boutiques_versions_publiques/);
 assert.match(sql,/enable row level security/);
 assert.match(sql,/revoke all on public\.site_distrib_boutiques_versions_publiques from public,anon,authenticated/);
 assert.match(sql,/grant select on public\.site_distrib_boutiques_versions_publiques to service_role/);
 assert.match(sql,/SHOP_APPROVAL_REQUIRES_NETWORK_ADMIN/);
 assert.match(sql,/before insert or update on public\.site_distrib_profils_boutique/);
 assert.match(sql,/after insert or update of review_status/);
 assert.match(sql,/on conflict\(distributor_id\) do nothing/);
 assert.match(publicApi,/site_distrib_boutiques_versions_publiques\?select=distributor_id,profile,point/);
 assert.match(publicApi,/visibleIds=new Set\(profiles\.filter\(p=>p\.publication_requested===true\)/);
 assert.match(media,/site_distrib_boutiques_versions_publiques/);
 assert.match(media,/rpc\/site_distrib_eligible_public_sellers_v1/);
 assert.match(read('functions/api/site-distrib/public-catalogue.js'),/rpc\/site_distrib_eligible_public_sellers_v1/);
 const eligibleSql=read('commerce/spec/site_distrib_v10b_eligible_public_sellers.sql');
 assert.match(eligibleSql,/join public\.site_distrib_boutiques_versions_publiques/);
 assert.match(eligibleSql,/p\.publication_requested=true/);
 assert.match(eligibleSql,/revoke all on function public\.site_distrib_eligible_public_sellers_v1\(\)/);
 assert.match(privateApi,/publicVersionAvailable:hasApprovedVersion/);
 assert.match(privateApi,/publicVersionAvailable:await publicVersionAvailable/);
 assert.match(portal,/shopPublicVersionAvailable===true/);
 assert.match(portal,/pendingLive/);
 assert.match(audit,/site_distrib_boutiques_versions_publiques/);
 assert.doesNotMatch(publicApi,/from storage\.objects/);
});
test('dashboard shares only approved published storefront URL with QR locally rendered',()=>{
 const page=read('src/pages/[lang]/espace-distributeur/index.astro');
 const js=read('public/scripts/site-distrib-portal.js');
 for(const id of ['distrib-shop-share','distrib-shop-share-url',
 'distrib-shop-share-copy','distrib-shop-share-open','distrib-shop-share-status',
 'distrib-shop-share-qr-area','distrib-shop-share-qr',
 'distrib-shop-share-qr-download'])
   assert.ok(page.includes('id="'+id+'"'),id);
 assert.match(js,/shopPublicVersionAvailable===true/);
 assert.match(js,/shopPublicVersionAvailable=info\.publicVersionAvailable===true/);
 assert.match(js,/shopReviewWords\.pendingLive/);
 assert.match(js,/shopProfile\?\.publication_requested===true/);
 assert.match(js,/updateShopShare\(\)/);
 assert.match(js,/shopLogoPath=null;shopCoverPath=null;customImagePath=null;\n    updateShopShare\(\)/);
 assert.match(js,/const url=approved\?'https:\/\/nextgen-buildingsolutions\.com\/'\+lang\+/);
 assert.match(js,/window\.dispatchEvent\(new CustomEvent\('nextgen:shop-share'/);
 assert.match(page,/import \{qrcodegen\} from '\.\.\/\.\.\/\.\.\/lib\/qrcodegen'/);
 assert.match(page,/qrcodegen\.QrCode\.encodeText\(url,qrcodegen\.QrCode\.Ecc\.MEDIUM\)/);
 assert.match(page,/new XMLSerializer\(\)\.serializeToString\(image\)/);
 assert.doesNotMatch(page,/api\.qrserver|chart\.googleapis|qr-code-styling/);
 assert.match(js,/navigator\.clipboard\.writeText\(input\.value\)/);
 assert.match(page,/v=20261212-brand-share/);
 for(const phrase of ['Mon lien de boutique','رابط متجري','My shop link'])assert.ok(page.includes(phrase),phrase);
});
