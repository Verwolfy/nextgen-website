/* NextGen admin: no service key, refresh token, or persistence in browser.
   Only emitted in explicitly enabled admin pilot builds. */
(() => {
  'use strict';
  const root = document.getElementById('ng-network-admin');
  if (!root) return;
  const lang = ['fr','ar','en'].includes(root.dataset.lang) ? root.dataset.lang : 'fr';
  const $ = id => document.getElementById(id);
  const translations = {
    fr: { closed:'Administration réservée aux responsables autorisés.',
      loading:'Chargement sécurisé…', denied:'Connexion impossible ou droits insuffisants.',
      ready:'Données du réseau chargées.', success:'Opération enregistrée.', error:'Opération refusée. Vérifiez les données ou contactez NextGen.',
      mandatory:'Veuillez renseigner tous les champs obligatoires.',checking:'Vérification automatique en cours…',challengeFailed:'La vérification Cloudflare n’a pas abouti. Cliquez sur Se connecter pour réessayer.',challengeUnavailable:'La vérification de sécurité ne s’est pas chargée. Actualisez la page ou vérifiez que challenges.cloudflare.com n’est pas bloqué.',legal:'Vérification des documents légaux obligatoire.',
      revoked:'Révoquer ce collaborateur ?',notActive:'Session expirée. Veuillez vous reconnecter.' },
    ar: { closed:'الإدارة مخصصة للمسؤولين المعتمدين فقط.',
      loading:'جار التحميل بشكل آمن…', denied:'تعذر الدخول أو الصلاحيات غير كافية.',
      ready:'تم تحميل بيانات الشبكة.',success:'تم تسجيل العملية.',error:'تم رفض العملية. تحقق من البيانات أو اتصل بـ NextGen.',
      mandatory:'يرجى ملء الحقول المطلوبة.',checking:'جارٍ التحقق الأمني تلقائياً…',challengeFailed:'تعذر إكمال التحقق. اضغط تسجيل الدخول للمحاولة مجدداً.',challengeUnavailable:'تعذر تحميل التحقق الأمني. أعد تحميل الصفحة أو تحقق من عدم حظر Cloudflare.',legal:'يجب التحقق من الوثائق القانونية.',
      revoked:'هل تريد إلغاء صلاحية هذا الموظف؟',notActive:'انتهت الجلسة. يرجى تسجيل الدخول مجددًا.' },
    en: { closed:'Administration is restricted to authorized staff.',
      loading:'Loading securely…',denied:'Sign-in failed or you lack administrator privileges.',
      ready:'Network data loaded.',success:'Change recorded.',error:'Action rejected. Check the data or contact NextGen.',
      mandatory:'Please complete the required fields.',checking:'Checking your connection securely…',challengeFailed:'Security check did not complete. Click Sign in to try again.',challengeUnavailable:'Security verification could not load. Refresh the page or check whether challenges.cloudflare.com is blocked.',legal:'Legal documents must be checked before approval.',
      revoked:'Revoke this collaborator?',notActive:'Session expired. Please sign in again.' },
  }[lang];
  let token = null,expiresAt=0,adminRole=null,companies=[],catalogueProducts=[],erpClients=[],slugEdited=false,captcha='',widgetId=null,pending=false,verifying=false,turnstileReady=false,challengeTimer=null,adminPasswordLogin=false;
  function status(message, failed=false) {
    for(const id of ['ng-admin-feedback','ng-admin-dashboard-feedback']) {
      const element=$(id);
      if(element){element.textContent=message;element.dataset.error=String(failed);}
    }
  }
  function clear() {
    token=null;expiresAt=0;adminRole=null;companies=[];catalogueProducts=[];erpClients=[];slugEdited=false;
    const picker=$('ng-erp-client');
    if(picker){picker.replaceChildren();const option=document.createElement('option');
      option.value='';option.textContent=picker.dataset.placeholder||'—';picker.append(option);}
    const sourceNote=$('ng-erp-client-note');
    if(sourceNote){sourceNote.textContent='';sourceNote.dataset.error='false';}
    for(const id of ['ng-company-slug','ng-company-business','ng-company-legal','ng-company-wilaya','ng-company-rc','ng-company-nif']){
      const field=$(id);if(field)field.value='';
    }
    $('ng-admin-password').value='';
    $('ng-admin-login').hidden=false;
    const landing=$('ng-portal-landing'); if(landing)landing.hidden=false;
    const review=$('ng-admin-draft-table');
    if(review)review.replaceChildren();
    const shopReviews=$('ng-admin-shop-reviews');
    if(shopReviews)shopReviews.replaceChildren();
    clearReviewImageBlobs();
    $('ng-admin-panel').hidden=true;
    for(const id of ['ng-admin-company-list','ng-admin-members','ng-admin-audit']) $(id).replaceChildren();
  }
  function stopVerification(){
    if(challengeTimer!==null)window.clearTimeout(challengeTimer);
    challengeTimer=null;
    verifying=false;
  }
  function resetCaptcha(){
    stopVerification();
    captcha='';
    $('ng-admin-turnstile').dataset.interactive='false';
    if(widgetId!==null&&window.turnstile?.reset){
      try{window.turnstile.reset(widgetId);}catch{/* A fresh page can reload the widget. */}
    }
    $('ng-admin-connect').disabled=pending;
  }
  function challengeError(){
    if(!verifying)return;
    resetCaptcha();
    status(translations.challengeFailed,true);
  }
  async function request(path, options={}) {
    if(options.auth && (!token || Date.now()>=expiresAt)) {
      clear();throw Error('SESSION_EXPIRED');
    }
    const response=await fetch('/api/site-distrib/'+path,{
      method:options.method||'GET',
      headers:{
        ...(options.auth ? {authorization:'Bearer '+token} : {}),
        ...(options.body ? {'content-type':'application/json'} : {}),
      },
      body:options.body ? JSON.stringify(options.body) : undefined,
      credentials:'omit',cache:'no-store',redirect:'error',
    });
    const data=await response.json().catch(()=>null);
    if(!response.ok || !data?.ok) {
      if(options.auth && response.status===401) clear();
      throw Error(data?.code||'REQUEST_FAILED');
    }
    return data;
  }
  function entry(parent, title, note) {
    const container=document.createElement('div');
    container.className='admin-entry';
    const info=document.createElement('div');
    const strong=document.createElement('strong');
    strong.textContent=title||'—';
    const small=document.createElement('small');
    small.textContent=note||'';
    info.append(strong,small);
    container.append(info);
    parent.append(container);
    return container;
  }
  function selected() {return $('ng-admin-selected-company').value;}
  async function loadCatalogueReadiness() {
    const target=$('ng-admin-catalogue-readiness');
    if(!target)return;
    target.textContent=translations.loading;
    try {
      const data=await request('admin/catalogue-readiness',{auth:true});
      const r=data.readiness;
      const copy={
        fr:{
          summary:['Références FENEK','Éligibles après vérifications','Autorisations produits','Autorisations SKU'],
          checks:['Produits réels confirmés','Validation technique','Validation commerciale','Fiches techniques validées','FDS validées','Produits publiés'],
          note:'La commercialisation nécessite les validations documentaires et des autorisations explicites. Aucun produit ne devient vendable automatiquement.'
        },
        ar:{
          summary:['مراجع FENEK','مؤهلة بعد التحقق','تراخيص بيع المنتجات','تراخيص SKU'],
          checks:['منتجات مؤكدة','اعتماد تقني','اعتماد تجاري','الملفات التقنية المعتمدة','نشرات السلامة المعتمدة','منتجات منشورة'],
          note:'تتطلب المبيعات تحققاً من الملفات وتراخيص صريحة. لا يتم تفعيل أي منتج للبيع تلقائياً.'
        },
        en:{
          summary:['FENEK references','Eligible after verification','Product authorizations','SKU authorizations'],
          checks:['Confirmed real products','Technical validation','Commercial validation','Validated technical sheets','Validated safety sheets','Published products'],
          note:'Sale eligibility requires completed document checks and explicit authorizations. Products are never enabled for sale automatically.'
        }
      }[lang];
      const head=document.createElement('div');
      head.className='ng-readiness-head';
      const counts=[r.totalProducts,r.eligibleProductRecords,r.authorizedProducts,r.authorizedSkus];
      head.textContent=copy.summary.map((label,i)=>label+': '+String(Number(counts[i])||0)).join(' · ');
      const grid=document.createElement('div');
      grid.className='ng-readiness-grid';
      const checks=[r.realConfirmed,r.technicallyValidated,r.commerciallyValidated,
        r.validatedTechnicalSheets,r.validatedSafetySheets,r.publishedProducts];
      for(let i=0;i<copy.checks.length;i++){
        const card=document.createElement('div');
        card.className='ng-readiness-stat';
        const number=document.createElement('strong');
        number.textContent=String(Number(checks[i])||0)+' / '+String(Number(r.totalProducts)||0);
        const label=document.createElement('span');
        label.textContent=copy.checks[i];
        card.append(number,label);
        grid.append(card);
      }
      const note=document.createElement('p');
      note.className='ng-readiness-note';
      note.textContent=copy.note;
      target.replaceChildren(head,grid,note);
    }catch{
      target.textContent=translations.error;
    }
  }
  const auditCopy={
    fr:{
      headings:['Référence','Gamme','Statut','Vérifications manquantes','SKU actifs / total','Autorisations'],
      flags:['Produit réel','Publication','Validation technique','Validation commerciale','Fiche technique','FDS'],
      blocked:'À vérifier',ready:'Vérifications complètes',sellable:'Commercialisable',
      none:'Aucune',authorized:'Oui',unauthorized:'Non',skuAuth:'SKU autorisés',
      empty:'Aucune référence correspondante.',unavailable:'Contrôle du catalogue indisponible.',
      count:n=>n+' référence(s) affichée(s).'
    },
    ar:{
      headings:['المرجع','الفئة','الحالة','التحققات الناقصة','SKU النشطة / الكل','التراخيص'],
      flags:['المنتج الفعلي','النشر','المراجعة التقنية','المراجعة التجارية','الملف التقني','ورقة السلامة'],
      blocked:'بانتظار التحقق',ready:'التحققات مكتملة',sellable:'قابل للبيع',
      none:'لا شيء',authorized:'نعم',unauthorized:'لا',skuAuth:'SKU مرخصة',
      empty:'لا توجد مراجع مطابقة.',unavailable:'التحقق من الكتالوج غير متاح.',
      count:n=>'المراجع المعروضة: '+n
    },
    en:{
      headings:['Reference','Range','Status','Missing checks','Active / total SKUs','Authorizations'],
      flags:['Confirmed product','Publication','Technical approval','Commercial approval','Technical sheet','Safety sheet'],
      blocked:'Review needed',ready:'Checks complete',sellable:'Sellable',
      none:'None',authorized:'Yes',unauthorized:'No',skuAuth:'Authorized SKUs',
      empty:'No matching references.',unavailable:'Catalogue review is unavailable.',
      count:n=>n+' reference(s) displayed.'
    },
  }[lang];
  function renderCatalogueProducts(){
    const root=$('ng-admin-product-audit');
    const note=$('ng-admin-product-note');
    if(!root||!note)return;
    root.replaceChildren();
    const filter=$('ng-admin-product-filter').value;
    const needle=$('ng-admin-product-search').value.trim().toLowerCase();
    const items=catalogueProducts.filter(p=>{
      if(filter==='blocked'&&p.eligible===true)return false;
      if(filter==='eligible'&&p.eligible!==true)return false;
      return !needle||String(p.id||'').toLowerCase().includes(needle)
        ||String(p.slug||'').toLowerCase().includes(needle)
        ||String(p.range||'').toLowerCase().includes(needle);
    });
    if(!items.length){note.textContent=auditCopy.empty;return;}
    const table=document.createElement('table');
    table.className='ng-admin-products-table';
    const head=document.createElement('thead');
    const headings=document.createElement('tr');
    for(const label of auditCopy.headings){
      const th=document.createElement('th');
      th.scope='col';th.textContent=label;headings.append(th);
    }
    head.append(headings);table.append(head);
    const body=document.createElement('tbody');
    const flagKeys=['real','published','technical','commercial','technicalSheet','safetySheet'];
    for(const product of items){
      const tr=document.createElement('tr');
      const cell=(value,css='')=>{
        const td=document.createElement('td');
        if(css)td.className=css;
        td.textContent=String(value);
        tr.append(td);
        return td;
      };
      cell(product.id||'—','ng-audit-ref');
      cell(product.range||'—');
      const td=document.createElement('td');
      const badge=document.createElement('span');
      badge.className='ng-audit-tag';
      badge.dataset.ready=String(product.eligible===true);
      badge.textContent=product.sellable===true?auditCopy.sellable
        :product.eligible===true?auditCopy.ready:auditCopy.blocked;
      td.append(badge);tr.append(td);
      const missing=flagKeys.flatMap((key,i)=>product.checks?.[key]===true?[]:[auditCopy.flags[i]]);
      cell(missing.join(' · ')||auditCopy.none,'ng-audit-missing');
      cell(String(Number(product.sku?.active)||0)+' / '+String(Number(product.sku?.total)||0));
      cell((product.productAuthorized===true?auditCopy.authorized:auditCopy.unauthorized)
        +' · '+auditCopy.skuAuth+': '+String(Number(product.sku?.authorized)||0));
      body.append(tr);
    }
    table.append(body);root.append(table);
    note.textContent=auditCopy.count(items.length);
  }
  async function loadCatalogueProducts(){
    const root=$('ng-admin-product-audit'),note=$('ng-admin-product-note');
    if(!root||!note)return;
    note.textContent=translations.loading;
    try{
      const data=await request('admin/catalogue-products',{auth:true});
      if(!Array.isArray(data.products))throw Error('INVALID_AUDIT');
      catalogueProducts=data.products;
      renderCatalogueProducts();
    }catch{
      catalogueProducts=[];
      root.replaceChildren();
      note.textContent=auditCopy.unavailable;
    }
  }

  async function loadDraftReview(){
    const area=$('ng-admin-draft-table');
    if(!area)return;
    const session=token;
    area.replaceChildren();
    area.textContent=translations.loading;
    for(const id of ['ng-admin-draft-total','ng-admin-draft-pending','ng-admin-draft-complete'])
      $(id).textContent='—';
    try{
      const result=await request('admin/draft-review',{auth:true});
      if(token!==session)return;
      if(!Array.isArray(result.drafts)||result.drafts.length>200)throw Error('INVALID_DRAFT_REVIEW');
      const summary=result.summary||{};
      $('ng-admin-draft-total').textContent=String(Number(summary.total)||0);
      $('ng-admin-draft-pending').textContent=String(Number(summary.checksRequired)||0);
      $('ng-admin-draft-complete').textContent=String(Number(summary.checksComplete)||0);
      if(!result.drafts.length){area.textContent=area.dataset.empty||'';return;}
      const table=document.createElement('table');
      table.className='ng-admin-draft-table';
      const head=document.createElement('thead'),heading=document.createElement('tr');
      for(const text of [area.dataset.columnCompany,area.dataset.columnSku,
        area.dataset.columnState,area.dataset.columnDate]){
        const th=document.createElement('th');
        th.scope='col';th.textContent=text;heading.append(th);
      }
      head.append(heading);table.append(head);
      const body=document.createElement('tbody');
      for(const draft of result.drafts){
        const tr=document.createElement('tr');
        const state=draft.reviewState==='checks_complete'?'complete':'required';
        const updated=Date.parse(draft.updatedAt||'');
        const values=[
          draft.distributor||'—',
          [draft.reference,draft.skuId].filter(Boolean).join(' · ')||'—',
          state==='complete'?area.dataset.checksComplete:area.dataset.checksRequired,
          Number.isFinite(updated)?new Intl.DateTimeFormat(lang==='ar'?'ar-DZ':lang==='en'?'en-GB':'fr-DZ',
            {dateStyle:'medium'}).format(new Date(updated)):'—',
        ];
        for(const [index,value] of values.entries()){
          const td=document.createElement('td');
          td.textContent=value;
          if(index===2)td.dataset.ready=String(state==='complete');
          tr.append(td);
        }
        body.append(tr);
      }
      table.append(body);area.replaceChildren(table);
    }catch{
      if(token!==session)return;
      area.textContent=area.dataset.unavailable||translations.error;
    }
  }

  const erpCopy={
    fr:{missing:'Chargement des clients ERP impossible. La saisie manuelle reste disponible.',
      noClients:'Aucun client ERP enregistré.',inactive:'inactif',
      selected:'Client ERP sélectionné',review:'Vérifiez les données légales avant création.',
      duplicate:'Une fiche distributeur porte déjà ce RC ou NIF. Vérifiez la liste avant de créer un doublon.'},
    ar:{missing:'تعذر تحميل عملاء ERP. يمكن الإدخال يدوياً.',
      noClients:'لا يوجد عملاء في ERP.',inactive:'غير نشط',
      selected:'عميل ERP المحدد',review:'تحقق من البيانات القانونية قبل إنشاء الموزع.',
      duplicate:'يوجد موزع مسجل بنفس رقم السجل أو الرقم الجبائي. تحقق من القائمة.'},
    en:{missing:'Unable to load ERP clients. Manual entry remains available.',
      noClients:'No clients registered in ERP.',inactive:'inactive',
      selected:'Selected ERP client',review:'Verify the legal information before creating this distributor.',
      duplicate:'A distributor with this registration or tax number already exists. Review the list first.'},
  }[lang];
  function clientSlug(name){
    return String(name||'').toLowerCase().normalize('NFD')
      .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-')
      .replace(/^-+|-+$/g,'').slice(0,90).replace(/-+$/,'');
  }
  function duplicateDistributor(rc,nif,slug){
    const clean=value=>String(value||'').trim().toLowerCase().replace(/\s+/g,'');
    const reg=clean(rc),tax=clean(nif),ref=String(slug||'').trim();
    return companies.some(row=>(reg&&clean(row.rc)===reg)||
      (tax&&clean(row.nif)===tax)||(ref&&row.slug===ref));
  }
  function chooseErpClient(){
    const id=$('ng-erp-client').value;
    const note=$('ng-erp-client-note');
    note.dataset.error='false';
    const client=erpClients.find(row=>row.id===id && row.active===true);
    if(!client){note.textContent='';return;}
    $('ng-company-business').value=client.name.slice(0,160);
    $('ng-company-legal').value=client.name.slice(0,200);
    $('ng-company-wilaya').value=client.wilaya.slice(0,120);
    $('ng-company-rc').value=client.rc.slice(0,50);
    $('ng-company-nif').value=client.nif.slice(0,50);
    slugEdited=false;
    $('ng-company-slug').value=clientSlug(client.name)||clientSlug(client.id);
    const detail=[client.kind,client.category].filter(Boolean).join(' · ');
    note.textContent=erpCopy.selected+': '+client.name+
      (detail?' · '+detail:'')+' · '+erpCopy.review;
    if(duplicateDistributor(client.rc,client.nif,$('ng-company-slug').value)){
      note.textContent=erpCopy.duplicate;note.dataset.error='true';
    }
  }
  async function loadErpClients(){
    const select=$('ng-erp-client'),note=$('ng-erp-client-note');
    if(!select||!note)return;
    const expectedToken=token;
    const previous=select.value;
    select.replaceChildren();
    const placeholder=document.createElement('option');
    placeholder.value='';placeholder.textContent=select.dataset.placeholder||'—';
    select.append(placeholder);
    erpClients=[];
    note.textContent=translations.loading;
    note.dataset.error='false';
    try{
      const data=await request('admin/erp-clients',{auth:true});
      if(token!==expectedToken)return;
      if(!Array.isArray(data.clients)||data.clients.length>500)throw Error('INVALID_CLIENT_LIST');
      erpClients=data.clients;
      for(const client of erpClients){
        const option=document.createElement('option');
        option.value=client.id;
        option.textContent=[client.name,client.category,client.wilaya]
          .filter(Boolean).join(' · ')+(client.active?'':' · '+erpCopy.inactive);
        option.disabled=client.active!==true;
        select.append(option);
      }
      if(previous&&erpClients.some(c=>c.id===previous&&c.active===true)){
        select.value=previous;
      }
      note.textContent=erpClients.length?'':erpCopy.noClients;
    }catch{
      if(token!==expectedToken)return;
      erpClients=[];note.textContent=erpCopy.missing;note.dataset.error='true';
    }
  }
  function updateSelectedDistributor(){
    const company=companies.find(x=>x.id===selected());
    const editor=adminRole==='network_admin';
    const approve=$('ng-status-approve');
    const suspend=$('ng-status-suspend');
    const reject=$('ng-status-reject');
    approve.disabled=!editor||!company||company.status==='approved';
    suspend.disabled=!editor||!company||company.status==='suspended';
    reject.disabled=!editor||!company||company.status==='rejected';
    const link=$('ng-admin-public-shop');
    const slug=company?.slug;
    const visible=company?.status==='approved'&&company.visible===true&&
      typeof slug==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
    link.hidden=!visible;
    if(visible)link.href='/'+lang+'/distributeurs/boutique/?vendeur='+encodeURIComponent(slug);
    else link.removeAttribute('href');
  }
  async function loadNetwork() {
    const data=await request('admin/network',{auth:true});
    companies=Array.isArray(data.distributors)?data.distributors:[];
    const select=$('ng-admin-selected-company');
    const current=select.value;
    select.replaceChildren();
    const list=$('ng-admin-company-list');
    list.replaceChildren();
    for(const company of companies) {
      const option=document.createElement('option');
      option.value=company.id;
      option.textContent=(company.business_name||'—')+' · '+company.status;
      select.append(option);
      entry(list,company.business_name,
        (company.wilaya||'—')+' · '+(company.rc||'—')+' · '+company.status);
    }
    if(current && companies.some(x=>x.id===current))select.value=current;
    $('ng-admin-empty').hidden=companies.length!==0;
    updateSelectedDistributor();
    await loadDetails();
    status(translations.ready);
  }
  async function loadDetails() {
    const id=selected();
    const members=$('ng-admin-members'),journal=$('ng-admin-audit');
    const empty=$('ng-admin-members-empty');
    members.replaceChildren();journal.replaceChildren();
    empty.hidden=true;
    if(!id)return;
    const [membersData,audit]=await Promise.all([
      request('admin/members?distributor_id='+encodeURIComponent(id),{auth:true}),
      request('admin/audit?distributor_id='+encodeURIComponent(id),{auth:true}),
    ]);
    empty.hidden=(membersData.members||[]).length!==0;
    for(const member of membersData.members||[]) {
      const row=entry(members,member.user_id,member.role+' · '+(member.active?'active':'inactive'));
      if(member.active && adminRole==='network_admin') {
        const button=document.createElement('button');
        button.className='btn btn-outline';
        button.type='button';
        button.textContent=lang==='ar'?'إلغاء':lang==='en'?'Revoke':'Révoquer';
        button.addEventListener('click', async()=>{
          if(!window.confirm(translations.revoked))return;
          await act('admin/revoke',{distributorId:id,userId:member.user_id});
        });
        row.append(button);
      }
    }
    for(const event of audit.events||[]) {
      const date=event.created_at?new Date(event.created_at).toLocaleDateString(lang):'—';
      entry(journal,event.action,date);
    }
  }
  const adminReviewImageBlobs=new Set();
  const adminReviewImageControllers=new Set();
  function clearReviewImageBlobs(){
    for(const controller of adminReviewImageControllers)controller.abort();
    adminReviewImageControllers.clear();
    for(const url of adminReviewImageBlobs)URL.revokeObjectURL(url);
    adminReviewImageBlobs.clear();
  }
  async function loadShopReviews(){
    clearReviewImageBlobs();
    const panel=$('ng-admin-shop-reviews');
    if(!panel)return;
    const session=token;
    panel.replaceChildren();
    panel.textContent=translations.loading;
    try{
      const result=await request('admin/shop-review',{auth:true});
      if(token!==session)return;
      if(!Array.isArray(result.reviews)||result.reviews.length>1000)throw Error('INVALID_REVIEW');
      panel.replaceChildren();
      if(!result.reviews.length){panel.textContent=panel.dataset.empty||'';return;}
      for(const item of result.reviews){
        const row=document.createElement('div');row.className='ng-admin-shop-review-row';
        const heading=document.createElement('strong');
        heading.textContent=item.company||'—';row.append(heading);
        const kind=item.type==='shop_profile'?panel.dataset.profile:panel.dataset.product;
        const note=document.createElement('p');
        note.textContent=kind+' · '+(item.name||'—')+' · '+item.reviewStatus;
        row.append(note);
        if(typeof item.description==='string'&&item.description){
          const desc=document.createElement('p');desc.textContent=item.description;row.append(desc);
        }
        const meta=document.createElement('div');
        meta.className='ng-admin-shop-review-meta';
        const detail=(label,value)=>{
          if(value===null||value===undefined||String(value).trim()==='')return;
          const text=document.createElement('p');
          text.textContent=label+': '+String(value);
          meta.append(text);
        };
        const external=(label,url)=>{
          if(typeof url!=='string')return;
          let verified;
          try{verified=new URL(url)}catch{return}
          if(verified.protocol!=='https:'||verified.username||verified.password)return;
          const link=document.createElement('a');
          link.className='ng-admin-shop-review-link';
          link.href=verified.href;link.target='_blank';
          link.rel='noopener noreferrer';link.textContent=label;
          const line=document.createElement('p');line.append(link);meta.append(line);
        };
        if(item.type==='shop_profile'){
          const shop=item.shop||{};
          const address=[shop.address,shop.commune,shop.wilaya]
            .filter(x=>typeof x==='string'&&x.trim()).join(' · ');
          detail(panel.dataset.location,address);
          detail(panel.dataset.hours,shop.hours);
          detail(panel.dataset.phone,item.contact);
          external(panel.dataset.facebook,item.facebook);
          external(panel.dataset.website,item.website);
          const lat=Number(shop.latitude),lng=Number(shop.longitude);
          if(shop.latitude!==null&&shop.latitude!==undefined
            &&shop.longitude!==null&&shop.longitude!==undefined
            &&Number.isFinite(lat)&&Number.isFinite(lng)
            &&lat>=-90&&lat<=90&&lng>=-180&&lng<=180){
            external(panel.dataset.gps,'https://www.google.com/maps/search/?api=1&query='
              +encodeURIComponent(lat+','+lng));
          }
        }else{
          detail(panel.dataset.brand,item.brand);
          detail(panel.dataset.price,item.priceOnRequest===true
            ?panel.dataset.onRequest
            :item.priceDzd==null?'':String(item.priceDzd)+' DZD');
          detail(panel.dataset.stock,item.stockStatus);
          detail(panel.dataset.number,item.stockQuantity);
          detail(panel.dataset.minimum,item.minimumQuantity);
          detail(panel.dataset.photo,item.packaging);
        }
        if(meta.childElementCount)row.append(meta);
        if(item.type==='third_party_product'){
          const wording=lang==='ar'
            ?{header:'الترجمات ومراجعة المحتوى التقني',pending:'يجب مراجعة النصوص الثلاثة قبل الموافقة.',name:'المنتج',description:'الوصف',packaging:'التعبئة'}
            :lang==='en'
              ?{header:'Translations and technical review',pending:'Review all three language versions before approval.',name:'Product',description:'Description',packaging:'Packaging'}
              :{header:'Traductions et revue technique',pending:'Les trois versions doivent être vérifiées avant approbation.',name:'Produit',description:'Description',packaging:'Conditionnement'};
          const heading=document.createElement('h4');heading.textContent=wording.header;row.append(heading);
          const translations=item.translations||{};
          if(item.translationsReady!==true){
            const warning=document.createElement('p');
            warning.className='ng-admin-translation-warning';warning.textContent=wording.pending;
            row.append(warning);
          }
          const languages=document.createElement('div');languages.className='ng-admin-i18n-grid';
          for(const code of ['fr','ar','en']){
            const fields=translations[code];
            const box=document.createElement('section');box.className='ng-admin-i18n-card';
            box.lang=code;box.dir=code==='ar'?'rtl':'ltr';
            const head=document.createElement('strong');
            head.textContent={fr:'Français',ar:'العربية',en:'English'}[code];
            box.append(head);
            for(const [field,label]of [['name',wording.name],['description',wording.description],['packaging',wording.packaging]]){
              const line=document.createElement('p');
              line.textContent=label+': '+(fields?.[field]||'—');box.append(line);
            }
            languages.append(box);
          }
          row.append(languages);
        }
        const photos=document.createElement('div');
        photos.className='ng-admin-shop-review-photos';
        const attachMedia=(mediaUrl,alt)=>{
          if(typeof mediaUrl!=='string'||!mediaUrl.startsWith(
            '/api/site-distrib/media?visibility=admin&'))return;
          const img=document.createElement('img');
          img.className='ng-admin-shop-review-photo';
          img.alt=alt;img.loading='lazy';img.hidden=true;photos.append(img);
          const bearer=token,controller=new AbortController();
          adminReviewImageControllers.add(controller);
          void fetch(mediaUrl,{headers:{authorization:'Bearer '+bearer},
            cache:'no-store',credentials:'omit',signal:controller.signal})
            .then(async response=>{
              if(!response.ok||!['image/png','image/jpeg','image/webp'].includes(
                (response.headers.get('content-type')||'').split(';')[0]))return;
              const blob=await response.blob();
              if(blob.size>5242880||token!==bearer||!img.isConnected||controller.signal.aborted)return;
              const url=URL.createObjectURL(blob);
              adminReviewImageBlobs.add(url);
              img.src=url;img.hidden=false;
            }).catch(()=>{img.hidden=true})
            .finally(()=>adminReviewImageControllers.delete(controller));
        };
        attachMedia(item.imageUrl,item.name||panel.dataset.photo);
        if(item.type==='shop_profile')attachMedia(item.coverUrl,panel.dataset.cover);
        if(photos.childElementCount)row.append(photos);
        if(result.canDecide===true&&adminRole==='network_admin'){
          const actions=document.createElement('div');actions.className='ng-admin-shop-review-actions';
          for(const [decision,label] of [['approved',panel.dataset.approve],['rejected',panel.dataset.reject]]){
            const button=document.createElement('button');
            button.type='button';button.textContent=label;
            if(item.type==='third_party_product'&&decision==='approved'
              &&item.translationsReady!==true){
              button.disabled=true;
              button.title=lang==='ar'?'الترجمات غير مكتملة':lang==='en'
                ?'Translations require review':'Traductions à compléter et vérifier';
            }
            button.addEventListener('click',async()=>{
              if(!window.confirm(panel.dataset.confirm||'Confirm?'))return;
              button.disabled=true;
              try{
                await request('admin/shop-review',{auth:true,method:'POST',
                  body:{distributorId:item.distributorId,id:item.id,type:item.type,decision,
                    updatedAt:item.updatedAt,
                    locationUpdatedAt:item.locationUpdatedAt??null}});
                await loadShopReviews();
                status(translations.success);
              }catch{
                status(panel.dataset.changed||translations.error,true);
                await loadShopReviews();
              }
            });
            actions.append(button);
          }
          row.append(actions);
        }
        panel.append(row);
      }
    }catch{
      if(token===session)panel.textContent=panel.dataset.error||translations.error;
    }
  }

  function adminButtonsEnabled(value) {
    for(const id of ['ng-create-company','ng-status-approve','ng-status-suspend','ng-status-reject','ng-admin-invite-link','ng-admin-send-invite'])
      $(id).disabled=!value;
  }
  async function openDashboard() {
    const data=await request('admin/me',{auth:true});
    adminRole=data.role;
    const canSend=data.autoInviteAvailable===true;
    $('ng-admin-send-invite').hidden=!canSend;
    $('ng-admin-invite-availability').textContent=canSend?'':(
      lang==='fr'?'L’envoi automatique sera disponible après activation sécurisée de l’invitation.': 
      lang==='ar'?'إرسال الدعوات تلقائياً غير مفعّل حالياً.':
      'Automatic invitations are not yet enabled.'
    );
    adminButtonsEnabled(adminRole==='network_admin');
    $('ng-admin-login').hidden=true;
    const landing=$('ng-portal-landing'); if(landing)landing.hidden=true;
    $('ng-admin-panel').hidden=false;
    await Promise.all([loadNetwork(),loadCatalogueReadiness(),loadCatalogueProducts(),loadDraftReview(),loadShopReviews(),loadErpClients()]);
  }
  function actionErrorMessage(path,code){
    if(code==='SESSION_EXPIRED')return translations.notActive;
    if(path!=='admin/invite')return translations.error;
    const messages={
      fr:{
        INVITATION_NOT_SENT:'Supabase n’a pas envoyé l’invitation. Ce compte est peut-être déjà invité : vérifiez la liste des collaborateurs avant de réessayer.',
        INVITATION_RECONCILIATION_REQUIRED:'L’e-mail d’invitation a été envoyé, mais le rattachement à l’entreprise a échoué. Ne renvoyez pas l’invitation ; faites vérifier le compte existant.',
        DISTRIBUTOR_NOT_APPROVED:'Ce distributeur doit être approuvé et visible avant toute invitation.',
        RATE_LIMIT_EXCEEDED:'Trop de demandes rapprochées. Aucun nouvel envoi n’a été effectué.',
      },
      ar:{
        INVITATION_NOT_SENT:'لم يرسل Supabase الدعوة. قد يكون الحساب مدعواً مسبقاً؛ تحقق من قائمة الموظفين.',
        INVITATION_RECONCILIATION_REQUIRED:'تم إرسال بريد الدعوة لكن ربط الحساب بالشركة لم يكتمل. لا ترسل دعوة أخرى.',
        DISTRIBUTOR_NOT_APPROVED:'يجب اعتماد الموزع وإظهاره قبل إرسال الدعوات.',
        RATE_LIMIT_EXCEEDED:'طلبات كثيرة في وقت قصير. لم تُرسل دعوة جديدة.',
      },
      en:{
        INVITATION_NOT_SENT:'Supabase did not send the invitation. The account may already be invited: check the team list before retrying.',
        INVITATION_RECONCILIATION_REQUIRED:'The invitation email was sent, but linking the account to the business failed. Do not send another invitation; verify the existing account.',
        DISTRIBUTOR_NOT_APPROVED:'Approve and publish this distributor before inviting a member.',
        RATE_LIMIT_EXCEEDED:'Too many attempts. No new invitation was sent.',
      },
    };
    return messages[lang]?.[code]||translations.error;
  }
  async function act(path,body) {
    if(pending)return;
    pending=true;status(translations.loading);
    try {
      const result=await request(path,{method:'POST',body,auth:true});
      await loadNetwork();
      status(path==='admin/invite' && result.status==='sent'
        ? (lang==='fr'?'Invitation envoyée. Le collaborateur pourra définir son mot de passe depuis le lien reçu.':
          lang==='ar'?'تم إرسال الدعوة. يمكن للموظف تعيين كلمة المرور عبر الرابط المرسل.':
          'Invitation sent. The recipient can set a password using the emailed link.')
        : translations.success);
    } catch(e) {
      status(actionErrorMessage(path,e.message),true);
    } finally {pending=false;}
  }
  async function loginAfterVerification(verifiedToken){
    if(pending||(!adminPasswordLogin&&!verifiedToken))return;
    stopVerification();
    captcha=verifiedToken;
    pending=true;
    $('ng-admin-connect').disabled=true;
    status(translations.loading);
    try{
      const response=await request('login',{method:'POST',body:{
        email:$('ng-admin-email').value.trim(),
        password:$('ng-admin-password').value,
        ...(adminPasswordLogin?{}:{challenge:verifiedToken}),mode:'network_admin',
      }});
      token=response.accessToken;
      expiresAt=Date.now()+Math.max(0,(Number(response.expiresIn)-30)*1000);
      $('ng-admin-password').value='';
      resetCaptcha();
      await openDashboard();
    }catch{
      clear();
      status(translations.denied,true);
      resetCaptcha();
    }finally{
      pending=false;
      $('ng-admin-connect').disabled=false;
    }
  }
  function beginVerification(){
    if(pending||verifying)return;
    if(!$('ng-admin-email').value.trim()||!$('ng-admin-password').value)
      return status(translations.mandatory,true);
    if(adminPasswordLogin){void loginAfterVerification(null);return;}
    if(captcha){void loginAfterVerification(captcha);return;}
    if(!turnstileReady||widgetId===null||!window.turnstile?.reset)
      return status(translations.challengeUnavailable,true);
    verifying=true;
    $('ng-admin-connect').disabled=true;
    status(translations.checking);
    challengeTimer=window.setTimeout(()=>{
      if(verifying)challengeError();
    },25000);
    // No token yet: restart the passive check once on explicit sign-in.
    // A successful callback is still required before credentials are submitted.
    try{window.turnstile.reset(widgetId);}catch{challengeError();}
  }
  async function init(){
    clear();
    $('ng-admin-connect').disabled=false;
    try{
      const cfg=await request('config');
      adminPasswordLogin=cfg.adminPasswordLoginAvailable===true;
      if(adminPasswordLogin){
        // Password verification is still performed server-side with an enforced
        // Cloudflare rate limiter and a verified, active network-admin identity.
        const hint=document.querySelector('#ng-admin-login .ngp-security-hint');
        if(hint)hint.textContent=lang==='fr'?'Connexion protégée par authentification sécurisée et limitation des tentatives.':
          lang==='ar'?'تسجيل دخول آمن مع الحد من المحاولات.':
          'Secure sign-in with rate-limited authentication.';
        status('');
        return;
      }
      if(!cfg.turnstileSiteKey)throw Error('CAPTCHA_DISABLED');
      const js=document.createElement('script');
      js.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      js.async=true;
      js.addEventListener('load',()=>{
        if(!window.turnstile?.render)return status(translations.challengeUnavailable,true);
        try{
          widgetId=window.turnstile.render('#ng-admin-turnstile',{
            sitekey:cfg.turnstileSiteKey,
            action:'site-distrib-login',
            execution:'render',
            appearance:'interaction-only',
            'refresh-expired':'auto',
            'before-interactive-callback'(){
              $('ng-admin-turnstile').dataset.interactive='true';
            },
            'after-interactive-callback'(){
              $('ng-admin-turnstile').dataset.interactive='false';
            },
            callback(value){
              $('ng-admin-turnstile').dataset.interactive='false';
              captcha=value;
              const loginRequested=verifying;
              stopVerification();
              $('ng-admin-connect').disabled=false;
              if(loginRequested){void loginAfterVerification(value);}
              else status('');
            },
            'expired-callback'(){captcha='';if(verifying)challengeError();},
            'timeout-callback'(){challengeError();},
            'error-callback'(){challengeError();return true;},
          });
          turnstileReady=widgetId!==undefined&&widgetId!==null;
          $('ng-admin-connect').disabled=false;
          if(!turnstileReady)status(translations.challengeUnavailable,true);
        }catch{status(translations.challengeUnavailable,true);}
      },{once:true});
      js.addEventListener('error',()=>status(translations.challengeUnavailable,true),{once:true});
      document.head.append(js);
    }catch{status(translations.challengeUnavailable,true);}
  }
  $('ng-admin-connect').addEventListener('click',beginVerification);
  $('ng-admin-password').addEventListener('keydown',e=>{
    if(e.key==='Enter'){$('ng-admin-connect').click();}
  });
  $('ng-admin-product-filter').addEventListener('change',renderCatalogueProducts);
  $('ng-admin-product-search').addEventListener('input',renderCatalogueProducts);
  $('ng-admin-refresh').addEventListener('click',()=>Promise.all([
    loadNetwork(),loadCatalogueReadiness(),loadCatalogueProducts(),loadDraftReview(),loadShopReviews(),loadErpClients(),
  ]).catch(()=>status(translations.error,true)));
  // The legal business name remains editable; only the URL identifier gets
  // a suggested slug, and manual changes are never overwritten.
  $('ng-erp-client').addEventListener('change',chooseErpClient);
  const slugInput=$('ng-company-slug');
  slugInput.addEventListener('input',()=>{slugEdited=slugInput.value.trim().length>0;});
  $('ng-company-business').addEventListener('input',()=>{
    if(slugEdited)return;
    slugInput.value=clientSlug($('ng-company-business').value);
  });
  $('ng-admin-selected-company').addEventListener('change',()=>{
    $('ng-admin-legal-check').checked=false;
    updateSelectedDistributor();
    loadDetails().catch(()=>status(translations.error,true));
  });
  $('ng-create-company').addEventListener('click',()=>{
    const body={
      slug:$('ng-company-slug').value.trim(),businessName:$('ng-company-business').value.trim(),
      legalName:$('ng-company-legal').value.trim(),wilaya:$('ng-company-wilaya').value.trim(),
      rc:$('ng-company-rc').value.trim(),nif:$('ng-company-nif').value.trim(),
    };
    if(!body.slug||!body.businessName||!body.legalName||!body.wilaya)
      return status(translations.mandatory,true);
    if(duplicateDistributor(body.rc,body.nif,body.slug))return status(erpCopy.duplicate,true);
    act('admin/create',body);
  });
  for(const [id,decision] of [
    ['ng-status-approve','approved'],['ng-status-suspend','suspended'],['ng-status-reject','rejected']
  ])$(id).addEventListener('click',()=>{
    if(!selected())return status(translations.mandatory,true);
    if(decision==='approved'&&!$('ng-admin-legal-check').checked)
      return status(translations.legal,true);
    act('admin/status',{distributorId:selected(),status:decision,
      legalCheck:decision==='approved'&&$('ng-admin-legal-check').checked});
  });
  $('ng-admin-send-invite').addEventListener('click',()=>{
    if(!selected())return status(translations.mandatory,true);
    const email=$('ng-admin-invite-email').value.trim().toLowerCase();
    if(!/^[^\s@]{1,100}@[^\s@]{1,150}\.[^\s@]{2,30}$/.test(email))
      return status(translations.mandatory,true);
    const company=companies.find(x=>x.id===selected());
    if(company?.status!=='approved'||company.visible!==true)
      return status(translations.error,true);
    const confirmation=lang==='fr'?'Envoyer une invitation personnelle à '+email+' pour '+company.business_name+' ?':
      lang==='ar'?'هل تريد إرسال الدعوة إلى '+email+' لشركة '+company.business_name+'؟':
      'Send a personal invitation to '+email+' for '+company.business_name+'?';
    if(!window.confirm(confirmation))return;
    act('admin/invite',{
      distributorId:selected(),email,role:$('ng-admin-invite-role').value,lang,
    });
  });
  $('ng-admin-invite-link').addEventListener('click',()=>{
    if(!selected())return status(translations.mandatory,true);
    act('admin/assign',{
      distributorId:selected(),email:$('ng-admin-invite-email').value.trim().toLowerCase(),
      userId:$('ng-admin-invite-user').value.trim(),role:$('ng-admin-invite-role').value,
    });
  });
  $('ng-admin-logout').addEventListener('click',async()=>{
    try{
      if(token)await request('logout',{method:'POST',auth:true});
    }catch{/* JWT is short-lived; clear locally regardless. */}
    clear();resetCaptcha();status('');
  });
  window.addEventListener('pagehide',()=>{stopVerification();clear();});
  init();
})();
