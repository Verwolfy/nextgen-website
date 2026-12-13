#!/usr/bin/env node
// Fail-closed guard: no unfinished FENEK SDS/FDS files may enter public builds.
// The working dossiers and PDF generator live only in private ng-formulation.
import {existsSync,readdirSync,readFileSync,statSync} from 'node:fs';
import {resolve,relative,sep} from 'node:path';
import {execFileSync} from 'node:child_process';

const root=resolve(import.meta.dirname,'..');
const dangerousFiles=[
 'scripts/render_fenek_fds_drafts.py',
 '.github/workflows/fenek-fds-private-drafts.yml',
 'supports/fds',
 'public/fds','public/sds','public/docs/fds','public/docs/sds',
 'dist/fds','dist/sds','dist/docs/fds','dist/docs/sds',
];
const errors=[];
for(const p of dangerousFiles)if(existsSync(resolve(root,p)))errors.push('FDS in forbidden project path: '+p);

const unsafeName=/(^|\/)(?:fenek[-_])?(?:fds|sds)(?:[-_./]|$)/i;
const unsafeText=/DOSSIER FDS DE TRAVAIL|DOCUMENT DE TRAVAIL INTERNE.{0,120}NON VALIDÉ|FENEK-50-FDS-PREPARATOIRES/i;
function walk(dir){
 if(!existsSync(dir))return;
 for(const entry of readdirSync(dir,{withFileTypes:true})){
  const path=resolve(dir,entry.name);
  if(entry.isDirectory()){walk(path);continue;}
  if(!entry.isFile())continue;
  const rel=relative(root,path).split(sep).join('/');
  if(unsafeName.test(rel))errors.push('Forbidden FDS asset: '+rel);
  if(/\.(?:html?|json|xml|txt|md|js|css)$/i.test(rel)&&statSync(path).size<2_000_000){
    const text=readFileSync(path,'utf8');
    if(unsafeText.test(text))errors.push('Internal FDS text leaked into public asset: '+rel);
  }
 }
}
walk(resolve(root,'public'));
walk(resolve(root,'dist'));
try {
 const tracked=execFileSync('git',['ls-files'],{cwd:root,encoding:'utf8'});
 for(const path of tracked.trim().split('\n')){
  if(/^(supports\/fds\/|sds\/dossiers\/|public\/(?:docs\/)?(?:fds|sds)\/)/i.test(path))
    errors.push('Tracked FDS source inside public repo: '+path);
 }
}catch {/* Worktree may be copied without Git metadata; directory checks still apply. */}
if(errors.length){
 console.error('FENEK FDS confidentiality check FAILED:\n'+errors.join('\n'));
 process.exit(1);
}
console.log('FENEK FDS confidentiality: PASS (no working FDS in public tree/build).');
