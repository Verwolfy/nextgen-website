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
      security:'Veuillez terminer la vérification de sécurité.',
      loading:'Chargement sécurisé…', ready:'Espace chargé.', noAccess:'Votre compte ne dispose pas d’une entreprise approuvée.',
      session:'Session expirée. Veuillez vous reconnecter.', onRequest:'Sur demande', noOrderRole:'Les commandes ne sont pas accessibles avec ce rôle.', unknown:'Non précisé' },
    ar: { unavailable:'الوصول المهني مخصص للشركاء المعتمدين.',
      failed:'تعذر تسجيل الدخول. تحقق من بيانات الدخول أو اتصل بـ NextGen.',
      security:'يرجى إكمال التحقق الأمني.', loading:'جار التحميل بشكل آمن…',
      ready:'تم تحميل الحساب.', noAccess:'ليس لهذا الحساب شركة موزعة معتمدة.',
      session:'انتهت الجلسة. يرجى تسجيل الدخول مجددًا.', onRequest:'عند الطلب',
      noOrderRole:'الطلبات غير متاحة لهذا الدور.', unknown:'غير محدد' },
    en: { unavailable:'Professional access is restricted to authorized partners.',
      failed:'Sign-in failed. Check your credentials or contact NextGen.',
      security:'Please complete the security check.', loading:'Loading your workspace…',
      ready:'Workspace loaded.', noAccess:'This account has no approved partner company.',
      session:'Session expired. Please sign in again.', onRequest:'On request',
      noOrderRole:'This role cannot view orders.', unknown:'Not specified' },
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

  function status(value, error = false) {
    const node = el('distrib-status');
    node.textContent = value;
    node.dataset.error = String(error);
  }
  function showSignedIn(value) {
    login.hidden = value;
    dashboard.hidden = !value;
    if (!value) {
      el('distrib-offer-rows').replaceChildren();
      el('distrib-order-rows').replaceChildren();
      companySelect.replaceChildren();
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
  async function loadCompany() {
    const id = companySelect.value;
    const company = companies.find(x => x.id === id);
    if (!company) return;
    status(labels.loading);
    const offers = await call('offers?distributor_id=' + encodeURIComponent(id), { auth: true });
    renderRows(offers.offers, 'distrib-offer-rows', [
      x => x.fenek_sku_id || x.custom_product_id || labels.unknown,
      price, x => x.stock_quantity ?? labels.onRequest, x => x.publication_status,
    ], 'distrib-no-offers');
    if (['owner','manager','sales','viewer'].includes(company.role)) {
      const orders = await call('orders?distributor_id=' + encodeURIComponent(id), { auth: true });
      renderRows(orders.orders, 'distrib-order-rows', [
        x => x.order_number, x => x.status, x => x.placed_at ? new Date(x.placed_at).toLocaleDateString(lang) : '—',
      ], 'distrib-no-orders');
    } else {
      renderRows([], 'distrib-order-rows', [], 'distrib-no-orders');
      el('distrib-no-orders').textContent = labels.noOrderRole;
    }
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
    await loadCompany();
  }
  function resetChallenge() {
    challenge = '';
    if (widgetId !== null && window.turnstile?.reset) window.turnstile.reset(widgetId);
  }
  function enableTurnstile(siteKey) {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.addEventListener('load', () => {
      if (!window.turnstile?.render) return status(labels.unavailable, true);
      widgetId = window.turnstile.render('#distrib-turnstile', {
        sitekey: siteKey, action: 'site-distrib-login',
        callback(token) { challenge = token; submit.disabled = false; },
        'expired-callback'() { challenge = ''; submit.disabled = true; },
        'error-callback'() { challenge = ''; submit.disabled = true; },
      });
    }, { once: true });
    script.addEventListener('error', () => status(labels.unavailable, true), { once: true });
    document.head.append(script);
  }
  async function init() {
    showSignedIn(false);
    submit.disabled = true;
    try {
      const cfg = await call('config');
      if (!cfg.turnstileSiteKey) throw new Error('NO_CAPTCHA');
      enableTurnstile(cfg.turnstileSiteKey);
    } catch {
      status(labels.unavailable, true);
      login.hidden = true;
    }
  }
  login.addEventListener('submit', async event => {
    event.preventDefault();
    if (loading) return;
    if (!challenge) return status(labels.security, true);
    loading = true;
    submit.disabled = true;
    status(labels.loading);
    try {
      const result = await call('login', {
        method: 'POST',
        body: { email: el('distrib-email').value, password: el('distrib-password').value, challenge },
      });
      el('distrib-password').value = '';
      accessToken = result.accessToken;
      expiresAt = Date.now() + Math.max(0, (Number(result.expiresIn) - 30) * 1000);
      resetChallenge();
      await loadDashboard();
    } catch (err) {
      clear();
      status(err.message === 'NO_APPROVED_PARTNER_ACCOUNT' ? labels.noAccess
        : err.message === 'SESSION_EXPIRED' ? labels.session : labels.failed, true);
      resetChallenge();
    } finally {
      loading = false;
      submit.disabled = challenge.length === 0;
    }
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
  window.addEventListener('pagehide', clear);
  init();
})();
