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
    hideStorePreview();
    closeFenekReview();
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
  const fenekWords={
    fr:{examine:'Examiner',loading:'Chargement de la référence…',error:'Impossible de charger le contrôle FENEK.',real:'Produit réel confirmé',published:'Publication du produit ERP',technical:'Validation technique',commercial:'Validation commerciale',ft:'Fiche technique validée et URL disponible',fds:'FDS validée et URL disponible',sku:'Conditionnements actifs',history:'Historique des autorisations',ready:'Tous les contrôles sont remplis.',blocked:'Contrôles incomplets : autorisation bloquée.',confirm:'Confirmer cette décision sur la référence FENEK ?',done:'Autorisation mise à jour. Aucune offre publiée.',missing:'Sélectionnez au moins un SKU actif.',none:'Aucun conditionnement actif.'},
    ar:{examine:'فحص',loading:'جار تحميل المرجع…',error:'تعذر تحميل مراجعة FENEK.',real:'تأكيد المنتج الحقيقي',published:'نشر منتج ERP',technical:'الموافقة التقنية',commercial:'الموافقة التجارية',ft:'اعتماد الملف التقني ووجود رابطه',fds:'اعتماد ورقة السلامة ووجود رابطها',sku:'وحدات البيع النشطة',history:'سجل التراخيص',ready:'اكتملت جميع التحققات.',blocked:'التحققات غير مكتملة: الترخيص معطل.',confirm:'تأكيد القرار بشأن مرجع FENEK؟',done:'تم تحديث الترخيص دون نشر عروض.',missing:'اختر وحدة بيع نشطة على الأقل.',none:'لا توجد وحدات نشطة.'},
    en:{examine:'Examine',loading:'Loading reference…',error:'Unable to load FENEK review.',real:'Real product confirmed',published:'ERP product published',technical:'Technical approval',commercial:'Commercial approval',ft:'Technical sheet approved with URL',fds:'Safety sheet approved with URL',sku:'Active packaging SKUs',history:'Authorization history',ready:'All checks are complete.',blocked:'Missing checks: authorization blocked.',confirm:'Confirm this FENEK authorization decision?',done:'Authorization updated. No offer published.',missing:'Select at least one active SKU.',none:'No active SKUs.'}
  }[lang];
  const fenekControlCopy={
    fr:{progress:'Contrôles validés',reason:'Justification de la décision (20 caractères minimum)',url:'Lien PDF officiel FT ou FDS',open:'Consulter le document',approve:'Valider ce contrôle',revoke:'Retirer la validation',history:'Historique des vérifications',saved:'Décision enregistrée, autorisations recalculées.',failed:'Décision refusée : vérifiez les preuves et les prérequis.',confirm:'Enregistrer cette décision justifiée ?',erp:'Données ERP · lecture seule',missing:'Aucune preuve documentaire enregistrée',help:'Vérifiez personnellement le document avant validation. Les contrôles ne sont jamais approuvés automatiquement.'},
    ar:{progress:'الفحوصات المعتمدة',reason:'مبرر القرار (20 حرفًا على الأقل)',url:'رابط PDF رسمي للملف التقني أو ورقة السلامة',open:'عرض الوثيقة',approve:'اعتماد هذا الفحص',revoke:'سحب الاعتماد',history:'سجل المراجعات',saved:'تم تسجيل القرار وتحديث التراخيص.',failed:'تعذر تسجيل القرار: تحقق من الأدلة والشروط.',confirm:'تسجيل هذا القرار المبرر؟',erp:'بيانات ERP · للقراءة فقط',missing:'لا توجد وثيقة مثبتة',help:'راجع الوثيقة بنفسك قبل الاعتماد. لا تتم الموافقات تلقائيًا.'},
    en:{progress:'Verified checks',reason:'Decision justification (at least 20 characters)',url:'Official FT or SDS PDF URL',open:'View document',approve:'Approve this check',revoke:'Withdraw approval',history:'Review history',saved:'Decision saved, permissions updated.',failed:'Review rejected: verify evidence and prerequisites.',confirm:'Record this justified decision?',erp:'ERP data · read only',missing:'No document evidence recorded',help:'Personally review the document before approving; checks are never approved automatically.'}
  }[lang];
  async function changeFenekControl(control,approved){
    const productId=fenekReviewId;
    if(!productId||!fenekReviewData?.canDecide)return;
    const reason=$('ng-fenek-reason-'+control)?.value.trim()||'';
    const documentUrl=$('ng-fenek-url-'+control)?.value.trim()||null;
    const feedback=$('ng-admin-fenek-feedback');
    if(reason.length<20){feedback.textContent=fenekControlCopy.reason;return;}
    if(approved&&['ft','fds'].includes(control)&&!documentUrl){
      feedback.textContent=fenekControlCopy.url;return;
    }
    if(!window.confirm(fenekControlCopy.confirm))return;
    const form=$('ng-fenek-form-'+control);
    form.querySelectorAll('button').forEach(b=>b.disabled=true);
    try{
      await request('admin/fenek-control',{auth:true,method:'POST',
        body:{product:productId,control,approved,reason,documentUrl:['ft','fds'].includes(control)?documentUrl:null}});
      await Promise.all([loadCatalogueProducts(),loadCatalogueReadiness(),loadDraftReview()]);
      if(fenekReviewId===productId){
        await examineFenek(productId);
        $('ng-admin-fenek-feedback').textContent=fenekControlCopy.saved;
      }
    }catch{
      if(fenekReviewId===productId){
        feedback.textContent=fenekControlCopy.failed;
        form.querySelectorAll('button').forEach(b=>b.disabled=false);
      }
    }
  }
  function fenekReviewForm(parent,key,label,isApproved,product,data){
    const details=document.createElement('details');
    details.className='ng-fenek-control-form';
    details.id='ng-fenek-form-'+key;
    const summary=document.createElement('summary');
    summary.textContent=(isApproved?'✓ ':'✕ ')+label;details.append(summary);
    if((key==='ft'||key==='fds')&&product[key==='ft'?'fiche_technique_url':'fds_url']){
      const link=document.createElement('a');link.textContent=fenekControlCopy.open;
      link.href=product[key==='ft'?'fiche_technique_url':'fds_url'];
      link.target='_blank';link.rel='noopener noreferrer';
      details.append(link);
    }
    const reason=document.createElement('textarea');
    reason.id='ng-fenek-reason-'+key;reason.rows=3;reason.maxLength=1000;
    reason.placeholder=fenekControlCopy.reason;
    reason.setAttribute('aria-label',fenekControlCopy.reason);
    reason.disabled=!data.canDecide;details.append(reason);
    if(key==='ft'||key==='fds'){
      const url=document.createElement('input');url.type='url';url.maxLength=500;
      url.id='ng-fenek-url-'+key;url.placeholder=fenekControlCopy.url;
      url.setAttribute('aria-label',fenekControlCopy.url);
      url.value=product[key==='ft'?'fiche_technique_url':'fds_url']||'';
      url.disabled=!data.canDecide;details.append(url);
      if(!url.value)appendFenekLine(details,fenekControlCopy.missing);
    }
    const actions=document.createElement('div');actions.className='admin-actions';
    for(const [state,text] of [[true,fenekControlCopy.approve],[false,fenekControlCopy.revoke]]){
      const button=document.createElement('button');button.type='button';
      button.className=state?'btn':'btn btn-outline';
      button.textContent=text;button.disabled=!data.canDecide||(state===isApproved);
      // Publication can only be final once all other approvals have been recorded.
      if(key==='published'&&state&&data.progressCount<5)button.disabled=true;
      button.addEventListener('click',()=>changeFenekControl(key,state));
      actions.append(button);
    }
    details.append(actions);parent.append(details);
  }
  async function loadFenekControlHistory(productId,root,generation){
    try{
      const data=await request('admin/fenek-control?product='+encodeURIComponent(productId),{auth:true});
      if(generation!==fenekReviewGeneration)return;
      const title=document.createElement('h4');title.textContent=fenekControlCopy.history;root.append(title);
      for(const item of data.history||[]){
        appendFenekLine(root,item.controle+' · '+(item.decision?'✓':'✕'),
          (item.created_at||'').slice(0,16)+' · '+item.justification);
      }
    }catch{/* History unavailable does not bypass authorization controls. */}
  }

  let fenekReviewId=null,fenekReviewData=null,fenekReviewGeneration=0;
  function closeFenekReview(){
    fenekReviewGeneration++;
    fenekReviewId=null;fenekReviewData=null;
    const box=$('ng-admin-fenek-review');if(box)box.hidden=true;
    const details=$('ng-admin-fenek-details');if(details)details.replaceChildren();
  }
  function appendFenekLine(parent,label,value,ok){
    const el=document.createElement('div');
    el.className='ng-fenek-check';
    if(typeof ok==='boolean')el.dataset.ok=String(ok);
    el.textContent=(typeof ok==='boolean'?(ok?'✓ ':'✕ '):'')+label+(value?' · '+value:'');
    parent.append(el);
  }
  async function examineFenek(productId){
    closeFenekReview();
    const gen=fenekReviewGeneration;
    fenekReviewId=productId;
    $('ng-admin-fenek-review').hidden=false;
    $('ng-admin-fenek-details').textContent=fenekWords.loading;
    $('ng-admin-fenek-feedback').textContent='';
    $('ng-admin-fenek-review').scrollIntoView({behavior:'smooth',block:'nearest'});
    try{
      const data=await request('admin/fenek-authorization?product='+encodeURIComponent(productId),{auth:true});
      if(gen!==fenekReviewGeneration)return;
      fenekReviewData=data;
      const root=$('ng-admin-fenek-details');
      root.replaceChildren();
      const heading=document.createElement('h4');heading.className='ng-fenek-reference-title';heading.textContent=data.product.pf_id;root.append(heading);
      const product=data.product;
      const checks=[
        [fenekWords.real,product.produit_reel_confirme===true],
        [fenekWords.published,product.publie===true],
        [fenekWords.technical,product.statut_technique==='valide'&&!!product.valide_technique_le],
        [fenekWords.commercial,product.statut_commercial==='valide'&&!!product.valide_commercial_le],
        [fenekWords.ft,product.fiche_technique_validee===true&&!!product.fiche_technique_url?.trim()],
        [fenekWords.fds,product.fds_validee===true&&!!product.fds_url?.trim()],
      ];
      const ready=checks.every(x=>x[1]);
      data.progressCount=checks.filter(x=>x[1]).length;
      const progress=document.createElement('div');progress.className='ng-fenek-progress';
      progress.textContent=fenekControlCopy.progress+': '+data.progressCount+' / 6';
      const meter=document.createElement('progress');meter.max=6;meter.value=data.progressCount;
      meter.setAttribute('aria-label',fenekControlCopy.progress);progress.append(meter);
      root.append(progress);
      const checkBox=document.createElement('div');checkBox.className='ng-fenek-checks';
      checks.forEach(([label,ok])=>appendFenekLine(checkBox,label,'',ok));root.append(checkBox);
      const erp=document.createElement('p');erp.className='ng-fenek-erp';
      erp.textContent=fenekControlCopy.erp+': '+product.pf_id+' · '+(product.gamme||'')+' · '+(product.slug||'');
      root.append(erp);
      const readiness=document.createElement('p');readiness.className='ng-fenek-readiness';readiness.dataset.ready=String(ready);readiness.textContent=ready?fenekWords.ready:fenekWords.blocked;root.append(readiness);
      const detailsTitle=document.createElement('p');detailsTitle.className='ng-fenek-review-help';detailsTitle.textContent=fenekControlCopy.help;root.append(detailsTitle);
      for(const [index,key] of ['real','published','technical','commercial','ft','fds'].entries()){
        fenekReviewForm(root,key,checks[index][0],checks[index][1],product,data);
      }
      await loadFenekControlHistory(productId,root,gen);
      const skuHeading=document.createElement('h4');skuHeading.textContent=fenekWords.sku;root.append(skuHeading);
      const skus=document.createElement('div');skus.id='ng-fenek-sku-list';root.append(skus);
      let active=0;
      for(const sku of data.skus||[]){
        const enabled=String(sku.actif||'').toUpperCase()==='OUI';
        if(enabled)active++;
        const label=document.createElement('label');label.className='ng-fenek-sku';
        const input=document.createElement('input');input.type='checkbox';input.value=sku.sku_id;
        input.disabled=!enabled||!ready||data.canDecide!==true;
        input.checked=enabled&&data.authorizedSkuIds?.includes(sku.sku_id);
        const caption=document.createElement('span');
        caption.textContent=sku.sku_id+' · '+[sku.format,sku.poids_net,sku.unite_vente].filter(v=>v!==null&&v!==undefined&&v!=='').join(' ')+' · '+(enabled?'✓':'—');
        label.append(input,caption);skus.append(label);
      }
      if(!active)appendFenekLine(skus,fenekWords.none);
      const historyTitle=document.createElement('h4');historyTitle.textContent=fenekWords.history;root.append(historyTitle);
      const history=document.createElement('div');root.append(history);
      for(const item of data.history||[]){
        appendFenekLine(history,item.action,(item.created_at||'').slice(0,16)+' · '+(item.sku_ids||[]).join(', '));
      }
      $('ng-admin-fenek-authorize').disabled=!ready||!active||data.canDecide!==true;
      $('ng-admin-fenek-suspend').disabled=data.canDecide!==true;
    }catch{
      if(gen!==fenekReviewGeneration)return;
      $('ng-admin-fenek-details').textContent=fenekWords.error;
      $('ng-admin-fenek-authorize').disabled=true;
      $('ng-admin-fenek-suspend').disabled=true;
    }
  }
  async function decideFenek(action){
    if(!fenekReviewId||!fenekReviewData||fenekReviewData.canDecide!==true)return;
    const skuIds=action==='authorize'
      ?[...$('ng-fenek-sku-list').querySelectorAll('input:checked:not(:disabled)')].map(x=>x.value):[];
    if(action==='authorize'&&!skuIds.length){
      $('ng-admin-fenek-feedback').textContent=fenekWords.missing;return;
    }
    if(!window.confirm(fenekWords.confirm))return;
    $('ng-admin-fenek-authorize').disabled=true;
    $('ng-admin-fenek-suspend').disabled=true;
    const product=fenekReviewId;
    try{
      await request('admin/fenek-authorization',{auth:true,method:'POST',body:{product,action,skuIds}});
      await Promise.all([loadCatalogueProducts(),loadCatalogueReadiness(),loadDraftReview()]);
      if(fenekReviewId===product)await examineFenek(product);
      $('ng-admin-fenek-feedback').textContent=fenekWords.done;
    }catch{
      $('ng-admin-fenek-feedback').textContent=fenekWords.error;
      if(fenekReviewId===product)await examineFenek(product);
    }
  }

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
    const actHeading=document.createElement('th');actHeading.textContent=fenekWords.examine;headings.append(actHeading);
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
      const action=document.createElement('td');
      const button=document.createElement('button');button.type='button';
      button.className='ng-fenek-examine';button.textContent=fenekWords.examine;
      button.addEventListener('click',()=>examineFenek(product.id));
      action.append(button);tr.append(action);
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
  const previewCopy={
    fr:{button:'Aperçu privé',loading:'Chargement de la boutique…',error:'Aperçu indisponible.',empty:'Aucun produit préparé.',fenek:'Produits FENEK préparés',third:'Autres marques',pack:'Conditionnement',price:'Prix',request:'Sur demande',stock:'Stock',minimum:'Commande minimale',contact:'Contact',unpublished:'Non publié',site:'Boutique publique',noProfile:'Profil de boutique à compléter'},
    ar:{button:'معاينة خاصة',loading:'جار تحميل المتجر…',error:'المعاينة غير متاحة.',empty:'لا توجد منتجات جاهزة.',fenek:'منتجات FENEK المحضرة',third:'ماركات أخرى',pack:'التعبئة',price:'السعر',request:'عند الطلب',stock:'المخزون',minimum:'الحد الأدنى للطلب',contact:'التواصل',unpublished:'غير منشور',site:'المتجر العام',noProfile:'ملف المتجر غير مكتمل'},
    en:{button:'Private preview',loading:'Loading storefront…',error:'Preview unavailable.',empty:'No products prepared.',fenek:'Prepared FENEK products',third:'Other brands',pack:'Packaging',price:'Price',request:'On request',stock:'Stock',minimum:'Minimum order',contact:'Contact',unpublished:'Not published',site:'Public store',noProfile:'Storefront profile to complete'}
  }[lang];
  let previewGeneration=0;
  const previewBlobs=new Set(),previewControllers=new Set();
  function hideStorePreview(){
    previewGeneration++;
    previewControllers.forEach(controller=>controller.abort());
    previewControllers.clear();
    previewBlobs.forEach(url=>URL.revokeObjectURL(url));
    previewBlobs.clear();
    $('ng-admin-store-preview').hidden=true;
    $('ng-admin-preview-body').replaceChildren();
  }
  function previewLine(parent,value,className){
    const p=document.createElement('p');
    if(className)p.className=className;
    p.textContent=value||'';
    parent.append(p);
    return p;
  }
  function previewImage(parent,url,kind,generation){
    if(typeof url!=='string'||!url.startsWith('/api/site-distrib/media?'))return;
    const controller=new AbortController();
    previewControllers.add(controller);
    fetch(url,{headers:{authorization:'Bearer '+token},credentials:'omit',cache:'no-store',signal:controller.signal})
      .then(r=>{if(!r.ok)throw Error('IMAGE_DENIED');return r.blob();})
      .then(blob=>{
        if(generation!==previewGeneration||controller.signal.aborted)return;
        if(!blob.type.startsWith('image/')||blob.size>6*1024*1024)return;
        const objectUrl=URL.createObjectURL(blob);previewBlobs.add(objectUrl);
        const img=document.createElement('img');
        img.className='ng-preview-image '+(kind==='cover'?'ng-preview-cover':kind==='logo'?'ng-preview-logo':'');
        img.alt='';img.src=objectUrl;parent.prepend(img);
      }).catch(()=>{}).finally(()=>previewControllers.delete(controller));
  }
  function previewCard(parent,name,description,price,onRequest,stock,minimum,packaging,imageUrl,generation){
    const card=document.createElement('article');card.className='ng-preview-product';
    const heading=document.createElement('strong');heading.textContent=name||'—';card.append(heading);
    if(description)previewLine(card,description);
    if(packaging)previewLine(card,previewCopy.pack+': '+packaging,'ng-preview-meta');
    previewLine(card,previewCopy.price+': '+(onRequest?previewCopy.request:price==null?previewCopy.request:String(price)+' DZD'),'ng-preview-meta');
    if(stock)previewLine(card,previewCopy.stock+': '+stock,'ng-preview-meta');
    if(minimum!=null)previewLine(card,previewCopy.minimum+': '+minimum,'ng-preview-meta');
    previewImage(card,imageUrl,'product',generation);parent.append(card);
  }
  async function showStorePreview(id){
    const company=companies.find(item=>item.id===id);
    if(!company)return;
    hideStorePreview();
    const generation=previewGeneration;
    const panel=$('ng-admin-store-preview'),body=$('ng-admin-preview-body');
    panel.hidden=false;
    body.textContent=previewCopy.loading;
    panel.scrollIntoView({behavior:'smooth',block:'start'});
    try{
      const data=await request('admin/store-preview?distributor_id='+encodeURIComponent(id),{auth:true});
      if(generation!==previewGeneration||!companies.some(x=>x.id===id))return;
      body.replaceChildren();
      const hero=document.createElement('div');hero.className='ng-preview-hero';
      const title=document.createElement('h3');title.textContent=data.distributor.business_name||company.business_name;hero.append(title);
      previewLine(hero,[data.point?.address,data.point?.commune,data.point?.wilaya].filter(Boolean).join(' · '));
      const profile=data.profile||{};
      previewLine(hero,profile['description_'+lang]||profile.description_fr||previewCopy.noProfile);
      if(profile.contact_phone)previewLine(hero,previewCopy.contact+': '+profile.contact_phone);
      previewImage(hero,profile.logoUrl,'logo',generation);
      previewImage(hero,profile.coverUrl,'cover',generation);
      body.append(hero);
      const section=(heading,items,render)=>{
        const h=document.createElement('h3');h.textContent=heading+' ('+items.length+')';body.append(h);
        const grid=document.createElement('div');grid.className='ng-preview-grid';body.append(grid);
        if(!items.length)previewLine(grid,previewCopy.empty);
        items.forEach(item=>render(grid,item));
      };
      section(previewCopy.fenek,data.drafts||[],(grid,item)=>
        previewCard(grid,item.sku,'FENEK',item.price,item.onRequest,item.stock,item.minimum,null,null,generation));
      section(previewCopy.third,data.products||[],(grid,item)=>{
        const translated=item.translations?.[lang];
        previewCard(grid,(translated?.name||item.name)+' · '+(item.brand||''),
          translated?.description||item.description,item.price,item.onRequest,item.stock,item.minimum,
          translated?.packaging||item.packaging,item.imageUrl,generation);
      });
      const footer=document.createElement('strong');
      footer.textContent=previewCopy.unpublished+' · '+(data.distributor.status||'')+' · '+(profile.review_status||'');
      body.append(footer);
      if(data.distributor.status==='approved'&&data.distributor.visible===true&&
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.distributor.slug||'')){
        const link=document.createElement('a');link.className='admin-shop-link';
        link.href='/'+lang+'/distributeurs/boutique/?vendeur='+encodeURIComponent(data.distributor.slug);
        link.target='_blank';link.rel='noopener noreferrer';link.textContent=previewCopy.site;
        body.append(link);
      }
    }catch{if(generation===previewGeneration)body.textContent=previewCopy.error;}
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
    $('ng-admin-private-preview').disabled=!company;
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
      const row=entry(list,company.business_name,
        (company.wilaya||'—')+' · '+(company.rc||'—')+' · '+company.status);
      const preview=document.createElement('button');
      preview.type='button';preview.className='btn btn-outline';
      preview.textContent=previewCopy.button;
      preview.addEventListener('click',()=>showStorePreview(company.id));
      row.append(preview);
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
  $('ng-admin-fenek-close').addEventListener('click',closeFenekReview);
  $('ng-admin-fenek-authorize').addEventListener('click',()=>decideFenek('authorize'));
  $('ng-admin-fenek-suspend').addEventListener('click',()=>decideFenek('suspend'));
  $('ng-admin-preview-close').addEventListener('click',hideStorePreview);
  $('ng-admin-private-preview').addEventListener('click',()=>showStorePreview(selected()));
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
    hideStorePreview();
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
