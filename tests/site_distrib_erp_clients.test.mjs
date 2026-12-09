import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {onRequestGet as listErpClients} from '../functions/api/site-distrib/admin/erp-clients.js';

const host='https://nextgen-buildingsolutions.com';
const actor='00000000-0000-4000-8000-000000000088';
const authToken='z'.repeat(120);
const pubKey='sb_publishable_'+'p'.repeat(40);
const secret='sb_secret_'+'s'.repeat(40);
const env={
  NEXTGEN_DISTRIB_ENABLED:'true',
  NEXTGEN_DISTRIB_ADMIN_ENABLED:'true',
  NEXTGEN_DISTRIB_EXPECTED_HOSTNAME:'nextgen-buildingsolutions.com',
  NEXTGEN_DISTRIB_SUPABASE_URL:'https://wenydirqtmkywbxbxfal.supabase.co',
  NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY:pubKey,
  NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY:secret,
};
const request=(authenticated=true)=>new Request(host+'/api/site-distrib/admin/erp-clients',{
  headers:authenticated?{authorization:'Bearer '+authToken}:{},
});
const json=(value,status=200)=>new Response(JSON.stringify(value),{
  status,headers:{'content-type':'application/json'},
});
const sample=[
  {client_id:'ERP-C1',nom:'Entreprise Exemple',categorie_client:'DISTRIB',type_client:'Entreprise',
    wilaya:'Bouira',rc:'RC-001',nif:'NIF-001',actif:'OUI',adresse:'Private address',
    email_contact:'private@example.invalid'},
  {client_id:'ERP-C2',nom:'Ancien client',categorie_client:'DISTRIB',type_client:'Entreprise',
    wilaya:null,rc:null,nif:null,actif:'NON'},
];
const upstream=(role='network_admin',rows=sample)=>{
  const calls=[];
  const fetchMock=async (url,options={})=>{
    const u=new URL(url),path=u.pathname;
    calls.push({path,search:u.search,apiKey:options.headers?.apikey});
    if(path==='/auth/v1/user')
      return json({id:actor,email:'admin@example.invalid',email_confirmed_at:'2026-12-08T12:00:00Z'});
    if(path==='/rest/v1/site_distrib_admins')
      return json([{user_id:actor,role,active:true}]);
    if(path==='/rest/v1/clients')return json(rows);
    throw Error('Unexpected upstream URL');
  };
  return {fetchMock,calls};
};
async function mockedFetch(mock,fn){
  const previous=globalThis.fetch;globalThis.fetch=mock;
  try{await fn();}finally{globalThis.fetch=previous;}
}
test('ERP clients cannot be read anonymously or when administrator portal is disabled',async()=>{
  await mockedFetch(async()=>{throw Error('No upstream calls expected');},async()=>{
    assert.equal((await listErpClients({request:request(false),env})).status,401);
    assert.equal((await listErpClients({
      request:request(),env:{...env,NEXTGEN_DISTRIB_ADMIN_ENABLED:undefined},
    })).status,503);
  });
});
test('network viewer cannot enumerate customer directory',async()=>{
  const u=upstream('network_viewer');
  await mockedFetch(u.fetchMock,async()=>{
    const response=await listErpClients({request:request(),env});
    assert.equal(response.status,403);
    assert.equal((await response.json()).code,'ADMIN_NOT_AUTHORIZED');
    assert.equal(u.calls.some(c=>c.path==='/rest/v1/clients'),false);
  });
});
test('network admin can list existing clients and autofill fields without leaking private ERP data',async()=>{
  const u=upstream();
  await mockedFetch(u.fetchMock,async()=>{
    const response=await listErpClients({request:request(),env});
    assert.equal(response.status,200);
    assert.match(response.headers.get('cache-control'),/no-store/);
    const result=await response.json();
    assert.equal(result.ok,true);
    assert.deepEqual(result.clients,[
      {id:'ERP-C1',name:'Entreprise Exemple',category:'DISTRIB',kind:'Entreprise',
        wilaya:'Bouira',rc:'RC-001',nif:'NIF-001',active:true},
      {id:'ERP-C2',name:'Ancien client',category:'DISTRIB',kind:'Entreprise',
        wilaya:'',rc:'',nif:'',active:false},
    ]);
    assert.equal(JSON.stringify(result).includes('private@example.invalid'),false);
    assert.equal(JSON.stringify(result).includes('Private address'),false);
    assert.deepEqual(u.calls.map(c=>c.apiKey),[pubKey,pubKey,secret]);
    assert.match(u.calls[2].search,/select=client_id,nom,categorie_client,type_client,wilaya,rc,nif,actif/);
  });
});
test('ERP enumeration fails closed rather than returning a truncated customer list',async()=>{
  const u=upstream('network_admin',Array.from({length:501},(_,i)=>({...sample[0],client_id:'X-'+i})));
  await mockedFetch(u.fetchMock,async()=>{
    const response=await listErpClients({request:request(),env});
    assert.equal(response.status,503);
    assert.equal((await response.json()).code,'ERP_CLIENT_LIST_INCOMPLETE');
  });
});
test('administration shows selection, exact ERP fields and forbids automatic approval',()=>{
  const page=readFileSync(new URL('../src/pages/[lang]/admin/reseau/index.astro',import.meta.url),'utf8');
  const script=readFileSync(new URL('../public/scripts/site-distrib-admin.js',import.meta.url),'utf8');
  assert.match(page,/id="ng-erp-client"/);
  assert.match(page,/id="ng-company-business"/);
  assert.match(page,/id="ng-company-legal"/);
  for(const marker of ['loadErpClients','admin/erp-clients','chooseErpClient','client.name.slice(0,160)',
    'client.name.slice(0,200)','client.wilaya.slice(0,120)','client.rc.slice(0,50)',
    'client.nif.slice(0,50)','option.disabled=client.active!==true'])
    assert.ok(script.includes(marker),marker);
  assert.ok(!script.includes('act("admin/status",{distributorId:'));
});
