/* Build-only sitemap from static, explicitly indexable Astro output.
 * Never publish account/admin paths, personal data or dynamic API endpoints.
 * Pure helpers are independently unit-testable. */
import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join,relative,sep} from 'node:path';
import {pathToFileURL} from 'node:url';

const ORIGIN='https://nextgen-buildingsolutions.com';
const PRIVATE_ROUTE=/^\/(?:fr|ar|en)\/(?:admin|espace-distributeur|espace-pro)(?:\/|$)/;
const LOCALES=['fr','ar','en'];

export async function discoverIndexableRoutes(dist){
  const paths=[];
  const walk=async dir=>{
    for(const ent of await readdir(dir,{withFileTypes:true})){
      const full=join(dir,ent.name);
      if(ent.isDirectory())await walk(full);
      else if(ent.isFile()&&ent.name==='index.html'){
        const rel=relative(dist,full).split(sep).join('/');
        const route='/'+rel.slice(0,-'index.html'.length);
        if(!/^\/(?:fr|ar|en)\//.test(route)||PRIVATE_ROUTE.test(route))continue;
        const html=await readFile(full,'utf8');
        if(!/<meta\s+name="robots"\s+content="index,follow"/i.test(html))continue;
        if(/<meta[^>]+http-equiv=["']refresh["']/i.test(html))continue;
        paths.push(route);
      }
    }
  };
  await walk(dist);
  return paths.sort();
}
const escapeXml=str=>str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
export function createSitemap(routes){
  if(!Array.isArray(routes)||routes.length===0)throw Error('EMPTY_SITEMAP');
  const valid=routes.filter(route=>typeof route==='string'&&/^\/(?:fr|ar|en)\/(?:[a-z0-9_-]+\/)*$/.test(route)&&!PRIVATE_ROUTE.test(route));
  const unique=[...new Set(valid)].sort();
  if(!unique.includes('/fr/')||!unique.includes('/ar/')||!unique.includes('/en/'))throw Error('MISSING_LOCALE_HOME');
  const available=new Set(unique);
  const entries=unique.map(route=>{
    const suffix=route.replace(/^\/(?:fr|ar|en)/,'');
    const links=LOCALES.filter(lang=>available.has('/'+lang+suffix))
      .map(lang=>'    <xhtml:link rel="alternate" hreflang="'+lang+'" href="'+escapeXml(ORIGIN+'/'+lang+suffix)+'"/>');
    if(available.has('/fr'+suffix))links.push('    <xhtml:link rel="alternate" hreflang="x-default" href="'+escapeXml(ORIGIN+'/fr'+suffix)+'"/>');
    return '  <url>\n    <loc>'+escapeXml(ORIGIN+route)+'</loc>\n'+links.join('\n')+'\n  </url>';
  });
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'+entries.join('\n')+'\n</urlset>\n';
}
export async function writeSitemap(dist){
  const routes=await discoverIndexableRoutes(dist);
  const xml=createSitemap(routes);
  await writeFile(join(dist,'sitemap.xml'),xml,'utf8');
  return {routes:routes.length,bytes:Buffer.byteLength(xml)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const dist=join(process.cwd(),'dist');
  const summary=await writeSitemap(dist);
  process.stdout.write('Sitemap '+JSON.stringify(summary)+'\n');
}
