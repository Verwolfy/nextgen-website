import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSitemap,discoverIndexableRoutes,writeSitemap} from '../scripts/generate_sitemap.mjs';

test('SEO sitemap includes indexable FR/AR/EN routes, never private shells',()=>{
 const xml=createSitemap(['/fr/','/ar/','/en/','/fr/catalogue/','/ar/catalogue/','/en/catalogue/','/fr/admin/','/fr/espace-distributeur/']);
 assert.match(xml,/https:\/\/nextgen-buildingsolutions\.com\/fr\/catalogue\//);
 assert.match(xml,/hreflang="ar"/);
 assert.match(xml,/hreflang="x-default"/);
 assert.doesNotMatch(xml,/admin|espace-distributeur/);
 assert.throws(()=>createSitemap(['/fr/admin/']),/EMPTY|MISSING/);
});
test('sitemap generated from built HTML excludes private and noindex pages',async()=>{
 const root=await mkdtemp(join(tmpdir(),'ng-seo-'));
 try{
  for(const route of ['fr','ar','en','fr/catalogue','fr/admin','fr/espace-pro']){
   const dir=join(root,route);await mkdir(dir,{recursive:true});
   const privatePage=route.includes('admin')||route.includes('espace-pro');
   const robots=privatePage?'noindex,nofollow,noarchive':'index,follow';
   await writeFile(join(dir,'index.html'),'<html><head><meta name="robots" content="'+robots+'"></head></html>');
  }
  const routes=await discoverIndexableRoutes(root);
  assert.deepEqual(routes,['/ar/','/en/','/fr/','/fr/catalogue/']);
  const result=await writeSitemap(root);
  assert.equal(result.routes,4);
  const xml=await readFile(join(root,'sitemap.xml'),'utf8');
  assert.doesNotMatch(xml,/admin|espace-pro/);
 }finally{await rm(root,{recursive:true,force:true});}
});
