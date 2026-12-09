/* NextGen distributor portal: script only emitted on explicitly enabled pilot builds.
   Tokens live in JS memory only (never cookies, localStorage, URL, or telemetry). */
(() => {
  'use strict';
  const root = document.getElementById('distrib-portal');
  if (!root) return;
  const lang = ['fr', 'ar', 'en'].includes(root.dataset.lang) ? root.dataset.lang : 'fr';
  const el = id => document.getElementById(id);
  const labels = {
    fr: { unavailable:'Accès professionnel réservé aux partenaires autorisés.',
      failed:'Connexion impossible. Vérifiez vos identifiants ou contactez NextGen.',
      security:'Veuillez terminer la vérification de sécurité.',checking:'Vérification automatique en cours…',securityFailed:'La vérification Cloudflare n’a pas abouti. Cliquez sur Se connecter pour réessayer.',securityUnavailable:'Vérification indisponible. Actualisez la page ou vérifiez que challenges.cloudflare.com n’est pas bloqué.',
      loading:'Chargement sécurisé…', ready:'Espace chargé.', noAccess:'Votre compte ne dispose pas d’une entreprise approuvée.',
      session:'Session expirée. Veuillez vous reconnecter.', onRequest:'Sur demande', noOrderRole:'Les commandes ne sont pas accessibles avec ce rôle.', unknown:'Non précisé',viewDetails:'Voir détails',quantity:'Quantité',total:'Total',reference:'Référence' },
    ar: { unavailable:'الوصول المهني مخصص للشركاء المعتمدين.',
      failed:'تعذر تسجيل الدخول. تحقق من بيانات الدخول أو اتصل بـ NextGen.',
      security:'يرجى إكمال التحقق الأمني.',checking:'جارٍ التحقق الأمني تلقائياً…',securityFailed:'تعذر إكمال التحقق. اضغط تسجيل الدخول للمحاولة مجدداً.',securityUnavailable:'التحقق الأمني غير متاح. أعد تحميل الصفحة أو تحقق من عدم حظر Cloudflare.', loading:'جار التحميل بشكل آمن…',
      ready:'تم تحميل الحساب.', noAccess:'ليس لهذا الحساب شركة موزعة معتمدة.',
      session:'انتهت الجلسة. يرجى تسجيل الدخول مجددًا.', onRequest:'عند الطلب',
      noOrderRole:'الطلبات غير متاحة لهذا الدور.', unknown:'غير محدد',viewDetails:'عرض التفاصيل',quantity:'الكمية',total:'المجموع',reference:'المرجع' },
    en: { unavailable:'Professional access is restricted to authorized partners.',
      failed:'Sign-in failed. Check your credentials or contact NextGen.',
      security:'Please complete the security check.',checking:'Checking your connection securely…',securityFailed:'Security check did not complete. Click Sign in to try again.',securityUnavailable:'Security verification is unavailable. Refresh the page or check whether challenges.cloudflare.com is blocked.', loading:'Loading your workspace…',
      ready:'Workspace loaded.', noAccess:'This account has no approved partner company.',
      session:'Session expired. Please sign in again.', onRequest:'On request',
      noOrderRole:'This role cannot view orders.', unknown:'Not specified',viewDetails:'View details',quantity:'Quantity',total:'Total',reference:'Reference' },
  }[lang];
  const login = el('distrib-login-form');
  const dashboard = el('distrib-dashboard');
  const submit = el('distrib-submit');
  const companySelect = el('distrib-company');
  let accessToken = null;
  let expiresAt = 0;
  let challenge = '';
  let widgetId = null;
  let companies = [];
  let loading = false;
  let verifying = false;
  let turnstileReady = false;
  let distributorPasswordLogin = false;
  let challengeTimer = null;

  function status(value, error = false) {
    for(const id of ['distrib-status','distrib-dashboard-status']){
      const node=el(id);
      if(node){node.textContent=value;node.dataset.error=String(error);}
    }
  }
  function showSignedIn(value) {
    login.hidden = value;
    dashboard.hidden = !value;
    el('ng-portal-landing').hidden = value;
    el('distrib-private-workspace').hidden = !value;
    if (!value) {
      el('distrib-offer-rows').replaceChildren();
      el('distrib-order-rows').replaceChildren();
      companySelect.replaceChildren();
      el('distrib-order-detail').hidden = true;
      el('distrib-order-detail-content').replaceChildren();
    }
  }
  function clear() {
    accessToken = null;
    expiresAt = 0;
    companies = [];
    el('distrib-password').value = '';
    showSignedIn(false);
  }
  async function call(path, options = {}) {
    if (options.auth && (!accessToken || Date.now() >= expiresAt)) {
      clear();
      throw new Error('SESSION_EXPIRED');
    }
    const response = await fetch('/api/site-distrib/' + path, {
      method: options.method || 'GET',
      headers: {
        ...(options.auth ? { authorization: 'Bearer ' + accessToken } : {}),
        ...(options.body ? { 'content-type': 'application/json' } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: 'no-store', credentials: 'omit', redirect: 'error',
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok) {
      if (response.status === 401 && options.auth) clear();
      throw new Error(result?.code || 'REQUEST_FAILED');
    }
    return result;
  }
  function cell(row, value) {
    const td = document.createElement('td');
    td.textContent = value == null ? '—' : String(value);
    row.append(td);
  }
  function renderRows(rows, target, fields, emptyId) {
    const tbody = el(target);
    tbody.replaceChildren();
    const list = Array.isArray(rows) ? rows : [];
    for (const entry of list) {
      const tr = document.createElement('tr');
      for (const f of fields) cell(tr, f(entry));
      tbody.append(tr);
    }
    el(emptyId).hidden = list.length > 0;
  }
  function price(item) {
    if (item.price_on_request || item.unit_price_dzd == null) return labels.onRequest;
    const num = Number(item.unit_price_dzd);
    return Number.isFinite(num)
      ? new Intl.NumberFormat(lang === 'ar' ? 'ar-DZ' : lang === 'en' ? 'en-DZ' : 'fr-DZ',
        { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num)
      : labels.unknown;
  }
  async function showOrderDetail(distributorId, orderId) {
    const panel=el('distrib-order-detail');
    const content=el('distrib-order-detail-content');
    panel.hidden=false;
    content.replaceChildren();
    status(labels.loading);
    try {
      const result=await call('order-detail?distributor_id='+encodeURIComponent(distributorId)
        +'&order_id='+encodeURIComponent(orderId),{auth:true});
      if(companySelect.value!==distributorId)return;
      const heading=document.createElement('p');
      heading.textContent=String(result.order.order_number||labels.unknown)
        +' · '+String(result.order.status||labels.unknown);
      content.append(heading);
      const table=document.createElement('table');
      const tbody=document.createElement('tbody');
      for(const line of result.lines) {
        const tr=document.createElement('tr');
        cell(tr,line.item_reference_snapshot||labels.unknown);
        cell(tr,line.item_name_snapshot||labels.unknown);
        cell(tr,line.quantity);
        cell(tr,line.price_on_request_snapshot?labels.onRequest:line.line_total_dzd_snapshot??labels.onRequest);
        tbody.append(tr);
      }
      const header=document.createElement('tr');
      for(const field of [labels.reference,lang==='ar'?'المنتج':lang==='en'?'Product':'Produit',
        labels.quantity,labels.total]) {
        const th=document.createElement('th');th.textContent=field;header.append(th);
      }
      table.append(header,tbody);
      content.append(table);
      status(labels.ready);
    }catch{
      panel.hidden=true;
      content.replaceChildren();
      status(labels.unavailable,true);
    }
  }
  function openPanel(panel){
    const allowed=['home','products','orders','company'];
    if(!allowed.includes(panel))return;
    for(const name of allowed){
      const section=el('distrib-panel-'+name);
      const active=name===panel;
      if(section)section.hidden=!active;
    }
    for(const tab of document.querySelectorAll('[data-partner-tab]')){
      tab.setAttribute('aria-selected',String(tab.dataset.partnerTab===panel));
    }
  }
  function refreshSummary(company,offers,orders){
    const current=Array.isArray(offers)?offers:[];
    el('distrib-stat-products').textContent=String(current.length);
    if(orders!==null){
      const awaiting=orders.filter(x=>['submitted','awaiting_customer','confirmed'].includes(x.status)).length;
      const transit=orders.filter(x=>['preparing','dispatched'].includes(x.status)).length;
      el('distrib-stat-orders').textContent=String(awaiting);
      el('distrib-stat-deliveries').textContent=String(transit);
    }else{
      el('distrib-stat-orders').textContent='—';
      el('distrib-stat-deliveries').textContent='—';
    }
    el('distrib-profile-name').textContent=company.name||'—';
    el('distrib-profile-wilaya').textContent=company.wilaya||'—';
    el('distrib-profile-role').textContent=company.role||'—';
    const link=el('distrib-public-store');
    if(typeof company.slug==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(company.slug)){
      link.href='/'+lang+'/distributeurs/boutique/?vendeur='+encodeURIComponent(company.slug);
      link.hidden=false;
    }else{
      link.removeAttribute('href');
      link.hidden=true;
    }
  }
  async function loadCompany() {
    const id = companySelect.value;
    const company = companies.find(x => x.id === id);
    if (!company) return;
    status(labels.loading);
    el('distrib-order-detail').hidden=true;
    el('distrib-order-detail-content').replaceChildren();
    const offers = await call('offers?distributor_id=' + encodeURIComponent(id), { auth: true });
    const offerList=Array.isArray(offers.offers)?offers.offers:[];
    renderRows(offerList, 'distrib-offer-rows', [
      x => x.fenek_sku_id || x.custom_product_id || labels.unknown,
      price, x => x.stock_quantity ?? labels.onRequest, x => x.publication_status,
    ], 'distrib-no-offers');
    let orderList=null;
    if (['owner','manager','sales','viewer'].includes(company.role)) {
      const orders = await call('orders?distributor_id=' + encodeURIComponent(id), { auth: true });
      const list=Array.isArray(orders.orders)?orders.orders:[];
      orderList=list;
      renderRows(list, 'distrib-order-rows', [
        x => x.order_number, x => x.status, x => x.placed_at ? new Date(x.placed_at).toLocaleDateString(lang) : '—',
      ], 'distrib-no-orders');
      for(const [index,order] of list.entries()) {
        const row=el('distrib-order-rows').children[index];
        if(!row || !order.id)continue;
        const td=document.createElement('td');
        const button=document.createElement('button');
        button.type='button';button.className='btn btn-outline';
        button.textContent=labels.viewDetails;
        button.addEventListener('click',()=>showOrderDetail(id,order.id));
        td.append(button);row.append(td);
      }
    } else {
      renderRows([], 'distrib-order-rows', [], 'distrib-no-orders');
      el('distrib-no-orders').textContent = labels.noOrderRole;
    }
    refreshSummary(company,offerList,orderList);
    status(labels.ready);
  }
  async function loadDashboard() {
    const info = await call('me', { auth: true });
    companies = Array.isArray(info.distributors) ? info.distributors : [];
    if (!companies.length) throw new Error('NO_APPROVED_PARTNER_ACCOUNT');
    companySelect.replaceChildren();
    for (const company of companies) {
      const opt = document.createElement('option');
      opt.value = company.id;
      opt.textContent = company.name + (company.wilaya ? ' · ' + company.wilaya : '');
      companySelect.append(opt);
    }
    showSignedIn(true);
    openPanel('home');
    await loadCompany();
  }
  function stopVerification(){
    if(challengeTimer!==null)window.clearTimeout(challengeTimer);
    challengeTimer=null;
    verifying=false;
  }
  function resetChallenge(){
    stopVerification();
    challenge='';
    el('distrib-turnstile').dataset.interactive='false';
    if(widgetId!==null&&window.turnstile?.reset){
      try{window.turnstile.reset(widgetId);}catch{/* The next load can refresh the widget. */}
    }
    submit.disabled=loading;
  }
  function challengeError(){
    if(!verifying)return;
    resetChallenge();
    status(labels.securityFailed,true);
  }
  async function loginAfterVerification(verifiedToken){
    if(loading||(!distributorPasswordLogin&&!verifiedToken))return;
    stopVerification();
    challenge=verifiedToken;
    loading=true;
    submit.disabled=true;
    status(labels.loading);
    try{
      const result=await call('login',{
        method:'POST',
        body:{
          email:el('distrib-email').value.trim(),
          password:el('distrib-password').value,
          ...(distributorPasswordLogin?{}:{challenge:verifiedToken}),
        },
      });
      el('distrib-password').value='';
      accessToken=result.accessToken;
      expiresAt=Date.now()+Math.max(0,(Number(result.expiresIn)-30)*1000);
      resetChallenge();
      await loadDashboard();
    }catch(err){
      clear();
      status(err.message==='NO_APPROVED_PARTNER_ACCOUNT'?labels.noAccess:
        err.message==='SESSION_EXPIRED'?labels.session:labels.failed,true);
      resetChallenge();
    }finally{
      loading=false;
      submit.disabled=false;
    }
  }
  function beginVerification(){
    if(loading||verifying)return;
    if(!el('distrib-email').value.trim()||!el('distrib-password').value)
      return status(labels.security,true);
    if(distributorPasswordLogin){void loginAfterVerification(null);return;}
    if(challenge){void loginAfterVerification(challenge);return;}
    if(!turnstileReady||widgetId===null||!window.turnstile?.reset)
      return status(labels.securityUnavailable,true);
    verifying=true;
    submit.disabled=true;
    status(labels.checking);
    challengeTimer=window.setTimeout(()=>{
      if(verifying)challengeError();
    },25000);
    // No token yet: restart the passive check once on explicit sign-in.
    // A successful callback is still required before credentials are submitted.
    try{window.turnstile.reset(widgetId);}catch{challengeError();}
  }
  function enableTurnstile(siteKey){
    const script=document.createElement('script');
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async=true;
    script.addEventListener('load',()=>{
      if(!window.turnstile?.render)return status(labels.securityUnavailable,true);
      try{
        widgetId=window.turnstile.render('#distrib-turnstile',{
          sitekey:siteKey,action:'site-distrib-login',
          execution:'render',
          appearance:'interaction-only',
          'refresh-expired':'auto',
          'before-interactive-callback'(){
            el('distrib-turnstile').dataset.interactive='true';
          },
          'after-interactive-callback'(){
            el('distrib-turnstile').dataset.interactive='false';
          },
          callback(value){
            el('distrib-turnstile').dataset.interactive='false';
            challenge=value;
            const loginRequested=verifying;
            stopVerification();
            submit.disabled=false;
            if(loginRequested){void loginAfterVerification(value);}
            else status('');
          },
          'expired-callback'(){challenge='';if(verifying)challengeError();},
          'timeout-callback'(){challengeError();},
          'error-callback'(){challengeError();return true;},
        });
        turnstileReady=widgetId!==undefined&&widgetId!==null;
        submit.disabled=false;
        if(!turnstileReady)status(labels.securityUnavailable,true);
      }catch{status(labels.securityUnavailable,true);}
    },{once:true});
    script.addEventListener('error',()=>status(labels.securityUnavailable,true),{once:true});
    document.head.append(script);
  }
  async function init(){
    showSignedIn(false);
    submit.disabled=false;
    try{
      const cfg=await call('config');
      distributorPasswordLogin=cfg.distributorPasswordLoginAvailable===true;
      if(distributorPasswordLogin){
        // A separate production flag enables the server's rate-limited,
        // verified-password mode. No Turnstile iframe is loaded in this mode.
        const hint=document.querySelector('#distrib-login-form .ngp-security-hint');
        if(hint)hint.textContent=lang==='fr'
          ? 'Connexion sécurisée par mot de passe et limitation des tentatives.'
          :lang==='ar'
            ? 'تسجيل دخول آمن بكلمة مرور مع الحد من المحاولات.'
            : 'Secure password sign-in with rate limiting.';
        status('');
        return;
      }
      if(!cfg.turnstileSiteKey)throw Error('NO_CAPTCHA');
      enableTurnstile(cfg.turnstileSiteKey);
    }catch{status(labels.securityUnavailable,true);}
  }
  submit.addEventListener('click',beginVerification);
  for(const id of ['distrib-email','distrib-password']){
    el(id).addEventListener('keydown',event=>{
      if(event.key==='Enter'){event.preventDefault();submit.click();}
    });
  }
  document.querySelectorAll('[data-partner-tab]').forEach(tab=>{
    tab.addEventListener('click',()=>openPanel(tab.dataset.partnerTab));
  });
  document.querySelectorAll('[data-open-partner]').forEach(button=>{
    button.addEventListener('click',()=>openPanel(button.dataset.openPartner));
  });
  companySelect.addEventListener('change', () => {
    loadCompany().catch(() => status(labels.unavailable, true));
  });
  el('distrib-refresh').addEventListener('click', () => {
    loadCompany().catch(() => status(labels.unavailable, true));
  });
  el('distrib-logout').addEventListener('click', async () => {
    if (accessToken) {
      try { await call('logout', { method: 'POST', auth: true }); }
      catch { status(labels.session, true); }
    }
    clear();
    resetChallenge();
  });
  window.addEventListener('pagehide',()=>{stopVerification();clear();});
  init();
})();
