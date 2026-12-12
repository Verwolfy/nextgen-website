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
  let catalogueSkus = [];
  let catalogueDrafts = [];
  let catalogueEditor = false;
  let catalogueBusy = false;
  let clientCatalogueReady = false,clientShopReady = false;
  let clientPreviewOpener = null;
  let shopProfile=null,shopPoint=null,customProducts=[];
  let shopPublicVersionAvailable=false;
  let customOfferStatus=new Map();
  let shopLogoPath=null,shopCoverPath=null,customImagePath=null;
  const shopReviewWords={
    fr:{none:'Profil privé · informations non soumises',requested:'Demande de validation NextGen enregistrée · en attente',approved:'Boutique approuvée et visible dans l’annuaire',rejected:'Boutique refusée · corrigez puis demandez une nouvelle validation',
      pendingLive:'Modification en attente · votre dernière boutique approuvée reste visible',rejectedLive:'Modifications refusées · votre ancienne boutique approuvée reste visible',
      draft:'Brouillon privé · à examiner par NextGen',productApproved:'Produit approuvé · publication manuelle requise',
      productPublished:'Offre publiée',productPaused:'Offre suspendue'},
    ar:{none:'ملف خاص · لم يُرسل للمراجعة',requested:'تم إرسال طلب مراجعة NextGen · قيد الانتظار',approved:'المتجر معتمد ويظهر في الدليل',rejected:'تم رفض المتجر · صحح المعلومات واطلب المراجعة مجدداً',
      pendingLive:'التغييرات قيد المراجعة · النسخة المعتمدة السابقة لا تزال ظاهرة',rejectedLive:'تم رفض التعديلات · النسخة المعتمدة السابقة لا تزال ظاهرة',
      draft:'مسودة خاصة · بانتظار مراجعة NextGen',productApproved:'منتج معتمد · يتطلب النشر يدوياً',
      productPublished:'العرض منشور',productPaused:'العرض متوقف'},
    en:{none:'Private profile · not submitted for review',requested:'NextGen review requested · awaiting decision',approved:'Storefront approved and listed',rejected:'Storefront rejected · revise and request another review',
      pendingLive:'Changes pending review · your last approved storefront stays visible',rejectedLive:'Changes rejected · your last approved storefront remains visible',
      draft:'Private draft · awaiting NextGen review',productApproved:'Product approved · manual publication required',
      productPublished:'Offer published',productPaused:'Offer paused'},
  }[lang];
  const shopValue=id=>el(id).value.trim();
  const shopStatus=(id,message,error=false)=>{const node=el(id);node.textContent=message;node.dataset.error=String(error);};
  const validShopMediaPath=path=>typeof path==='string'
    &&/^(logos|covers|products)\/(?:[0-9a-f-]{36}\/)?[0-9a-f-]{36}[.](png|jpg|webp)$/.test(path);
  const privateMediaBlobs=new Set();
  const privateMediaByImg=new WeakMap();
  const privateMediaRequests=new WeakMap();
  const privateMediaControllers=new Set();
  let privateMediaEpoch=0;
  function clearPrivateMediaBlobs(){
    // Abort in-flight downloads before clearing object URLs on seller switch
    // and logout. A stale response must never repaint the next seller's logo.
    privateMediaEpoch+=1;
    for(const controller of privateMediaControllers)controller.abort();
    privateMediaControllers.clear();
    for(const url of privateMediaBlobs)URL.revokeObjectURL(url);
    privateMediaBlobs.clear();
  }
  function shopMediaUrl(path,productId=null){
    if(!validShopMediaPath(path))return null;
    const kind=path.startsWith('logos/')?'logo':path.startsWith('covers/')?'cover':'product';
    if(kind==='product'&&!/^[0-9a-f-]{36}$/.test(productId||''))return null;
    return '/api/site-distrib/media?visibility=member&kind='+kind
      +'&seller='+encodeURIComponent(companySelect.value)
      +(kind==='product'?'&id='+encodeURIComponent(productId):'');
  }
  async function displayPrivateMedia(img,path,productId=null){
    const requestId=Symbol('distributor-media');
    privateMediaRequests.set(img,requestId);
    const url=shopMediaUrl(path,productId);
    const old=privateMediaByImg.get(img);
    if(old){URL.revokeObjectURL(old);privateMediaBlobs.delete(old);privateMediaByImg.delete(img)}
    img.hidden=true;img.removeAttribute('src');
    if(!url||!accessToken)return;
    const session=accessToken,seller=companySelect.value,epoch=privateMediaEpoch;
    const controller=new AbortController();
    privateMediaControllers.add(controller);
    const stillCurrent=()=>privateMediaRequests.get(img)===requestId
      &&epoch===privateMediaEpoch&&session===accessToken
      &&seller===companySelect.value&&img.isConnected;
    try{
      const res=await fetch(url,{
        headers:{authorization:'Bearer '+session},cache:'no-store',credentials:'omit',
        signal:controller.signal,
      });
      if(!res.ok||!['image/png','image/jpeg','image/webp'].includes(
        (res.headers.get('content-type')||'').split(';')[0]))return;
      const blob=await res.blob();
      if(blob.size>5242880||!stillCurrent())return;
      const objectUrl=URL.createObjectURL(blob);
      if(!stillCurrent()){URL.revokeObjectURL(objectUrl);return}
      privateMediaBlobs.add(objectUrl);privateMediaByImg.set(img,objectUrl);
      img.src=objectUrl;img.hidden=false;
    }catch{if(stillCurrent())img.hidden=true}
    finally{privateMediaControllers.delete(controller)}
  }
  const shopShareWords={
    fr:{inactive:'Le lien sera disponible après validation et demande de publication de votre boutique.',ready:'Boutique validée · Catalogue public uniquement',copied:'Lien de boutique copié.',failed:'Copie impossible : sélectionnez le lien pour le copier.'},
    ar:{inactive:'سيتوفر الرابط بعد الموافقة على متجرك وطلب نشره.',ready:'المتجر معتمد · المنتجات المنشورة فقط',copied:'تم نسخ رابط المتجر.',failed:'تعذر النسخ: حدد الرابط لنسخه.'},
    en:{inactive:'The link will be available after your storefront is approved and publication is requested.',ready:'Approved store · Published offers only',copied:'Store link copied.',failed:'Copy failed: select the link to copy it.'},
  }[lang];
  function updateShopShare(){
    const company=companies.find(row=>row.id===companySelect.value);
    const slug=company?.slug;
    const approved=accessToken&&shopPublicVersionAvailable===true
      &&shopProfile?.publication_requested===true
      &&typeof slug==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
      &&slug.length<=90;
    // Canonical URL only; do not generate links to an unapproved profile,
    // seller draft data, a preview hostname, or arbitrary customer domains.
    const url=approved?'https://nextgen-buildingsolutions.com/'+lang+
      '/boutique/'+encodeURIComponent(slug)+'/':'';
    const field=el('distrib-shop-share-url');
    field.value=url;
    const dashboardLink=el('distrib-public-store');
    dashboardLink.hidden=!url;
    if(url)dashboardLink.href='/'+lang+'/boutique/'+encodeURIComponent(slug)+'/';
    else dashboardLink.removeAttribute('href');
    el('distrib-shop-share-copy').disabled=!url;
    const open=el('distrib-shop-share-open');
    open.hidden=!url;
    if(url)open.href=url;else open.removeAttribute('href');
    const whatsapp=el('distrib-shop-share-whatsapp');
    whatsapp.hidden=!url;
    if(url){
      const label=company?.name||'';
      whatsapp.href='https://wa.me/?text='+encodeURIComponent(label+' · '+url);
    }else whatsapp.removeAttribute('href');
    el('distrib-shop-share-qr-area').hidden=!url;
    el('distrib-shop-share-status').textContent=url?shopShareWords.ready:shopShareWords.inactive;
    window.dispatchEvent(new CustomEvent('nextgen:shop-share',{detail:{url}}));
  }
  async function copyShopShare(){
    const input=el('distrib-shop-share-url');
    if(!input.value||!accessToken)return;
    try{
      await navigator.clipboard.writeText(input.value);
      el('distrib-shop-share-status').textContent=shopShareWords.copied;
    }catch{
      input.focus();input.select();
      el('distrib-shop-share-status').textContent=shopShareWords.failed;
    }
  }

  function shopReset(){
    closeClientPreview();
    clientShopReady=false;
    updateClientPreviewAvailability();
    clearPrivateMediaBlobs();
    shopProfile=null;shopPoint=null;customProducts=[];
    shopPublicVersionAvailable=false;
    customOfferStatus=new Map();
    shopLogoPath=null;shopCoverPath=null;customImagePath=null;
    updateShopShare();
    el('distrib-shop-review-state').textContent='';
    for(const id of ['distrib-shop-profile-status','distrib-shop-location-status','distrib-custom-status'])
      shopStatus(id,'');
    el('distrib-shop-logo-preview').hidden=true;
    el('distrib-shop-cover-preview').hidden=true;
    el('distrib-custom-products').replaceChildren();
    el('distrib-custom-form').reset();
    el('distrib-custom-id').value='';
    resetCustomTranslations();
    for(const id of ['distrib-shop-profile-form','distrib-shop-location-form','distrib-custom-form'])
      el(id).reset();
    el('distrib-custom-price').disabled=true;
  }
  async function shopUpload(file,category){
    if(!file)return null;
    if(file.size>3145728||file.size<32||!['image/png','image/jpeg','image/webp'].includes(file.type))
      throw Error('INVALID_IMAGE');
    if(!accessToken||Date.now()>=expiresAt)throw Error('SESSION_EXPIRED');
    const companyId=companySelect.value,session=accessToken;
    const response=await fetch('/api/site-distrib/shop-media?distributor_id='+
      encodeURIComponent(companyId)+'&category='+encodeURIComponent(category),{
        method:'POST',headers:{authorization:'Bearer '+session,'content-type':file.type},
        body:file,cache:'no-store',credentials:'omit',redirect:'error',
    });
    const result=await response.json().catch(()=>null);
    if(session!==accessToken||companyId!==companySelect.value)throw Error('SESSION_CHANGED');
    if(!response.ok||result?.ok!==true||!validShopMediaPath(result.path))throw Error(result?.code||'MEDIA_UPLOAD_FAILED');
    return result.path;
  }
  function shopFill(){
    const p=shopProfile||{},q=shopPoint||{};
    el('distrib-shop-description').value=p['description_'+lang]||p.description_fr||'';
    el('distrib-shop-phone').value=p.contact_phone||'';
    el('distrib-shop-whatsapp').value=p.whatsapp_number||'';
    el('distrib-shop-facebook').value=p.facebook_url||'';
    el('distrib-shop-website').value=p.website_url||'';
    el('distrib-shop-public-request').checked=p.publication_requested===true;
    el('distrib-shop-review-state').textContent=p.review_status==='approved'
      ?shopReviewWords.approved:shopPublicVersionAvailable&&p.publication_requested===true
        ?(p.review_status==='rejected'?shopReviewWords.rejectedLive:shopReviewWords.pendingLive)
        :p.review_status==='rejected'
          ?shopReviewWords.rejected:p.publication_requested===true
            ?shopReviewWords.requested:shopReviewWords.none;
    shopLogoPath=p.logo_path||null;shopCoverPath=p.cover_path||null;
    updateShopShare();
    for(const [id,path]of [['distrib-shop-logo-preview',shopLogoPath],['distrib-shop-cover-preview',shopCoverPath]]){
      const img=el(id);
      void displayPrivateMedia(img,path);
    }
    el('distrib-location-address').value=q.address||'';
    el('distrib-location-commune').value=q.commune||'';
    el('distrib-location-wilaya').value=q.wilaya||'';
    el('distrib-location-lat').value=q.latitude==null?'':q.latitude;
    el('distrib-location-lon').value=q.longitude==null?'':q.longitude;
    el('distrib-location-hours').value=q.opening_hours||'';
    const nav=el('distrib-location-directions');
    const coords=Number(q.latitude),lon=Number(q.longitude);
    const valid=q.latitude!=null&&q.longitude!=null&&Number.isFinite(coords)&&Number.isFinite(lon);
    nav.hidden=!valid;
    if(valid)nav.href='https://www.google.com/maps/dir/?api=1&destination='+
      encodeURIComponent(coords+','+lon);
    else nav.removeAttribute('href');
    const canEdit=['owner','manager'].includes(
      companies.find(x=>x.id===companySelect.value)?.role);
    for(const formId of ['distrib-shop-profile-form','distrib-shop-location-form']){
      for(const control of el(formId).querySelectorAll('input,textarea,button,select'))
        control.disabled=!canEdit;
    }
  }
  function drawCustom(){
    const target=el('distrib-custom-products');target.replaceChildren();
    el('distrib-custom-empty').hidden=customProducts.length>0;
    const role=companies.find(x=>x.id===companySelect.value)?.role;
    const editable=['owner','manager','catalog_editor'].includes(role);
    for(const item of customProducts){
      const display=productDisplay(item);
      const card=document.createElement('article');card.className='partner-custom-tile';
      if(validShopMediaPath(item.image_path)){
        const img=document.createElement('img');img.alt=item.name;img.loading='lazy';card.append(img);
        void displayPrivateMedia(img,item.image_path,item.id);
      }
      for(const text of [item.brand_name||'',display.name,display.packaging||'',
        item.price_on_request?labels.onRequest:String(item.unit_price_dzd||'')+' DZD',
        item.moderation_status==='approved'
          ?(customOfferStatus.get(item.id)==='published'?shopReviewWords.productPublished
            :customOfferStatus.get(item.id)==='paused'?shopReviewWords.productPaused
              :shopReviewWords.productApproved)
          :shopReviewWords.draft]){
        const p=document.createElement('p');p.textContent=text;card.append(p);
      }
      if(item.moderation_status!=='approved'&&item.content_i18n?.reviewed!==true){
        const hint=document.createElement('p');
        hint.className='partner-custom-translation-hint';
        hint.textContent=trWords.incomplete;card.append(hint);
      }
      if(item.moderation_status==='approved'&&['owner','manager'].includes(role)){
        const offerStatus=customOfferStatus.get(item.id);
        const active=offerStatus==='published';
        const button=document.createElement('button');button.type='button';
        button.textContent=active?(lang==='ar'?'إيقاف العرض':lang==='en'?'Pause offer':'Suspendre l’offre')
          :(lang==='ar'?'نشر المنتج':lang==='en'?'Publish this product':'Publier ce produit');
        button.addEventListener('click',async()=>{
          if(!window.confirm(lang==='ar'?'تأكيد تعديل حالة النشر؟':
            lang==='en'?'Confirm this publication change?':'Confirmer la modification de publication ?'))return;
          button.disabled=true;
          try{
            await call('custom-publish',{auth:true,method:'POST',body:{
              distributorId:companySelect.value,productId:item.id,action:active?'pause':'publish'}});
            await loadCompany();
          }catch{shopStatus('distrib-custom-status',labels.failed,true);button.disabled=false}
        });
        card.append(button);
      }
      if(editable&&['draft','rejected'].includes(item.moderation_status)){
        const button=document.createElement('button');button.type='button';
        button.textContent=lang==='ar'?'تعديل':lang==='en'?'Edit':'Modifier';
        button.addEventListener('click',()=>selectCustom(item));
        card.append(button);
      }
      target.append(card);
    }
  }
  const customLangs=['fr','ar','en'];
  let activeCustomSource=lang;
  let automaticTranslationAvailable=false;
  const trWords={
    fr:{complete:'Traductions proposées : relisez les trois langues avant de confirmer.',missing:'Traduction automatique indisponible. Complétez les langues manuellement.',incomplete:'Brouillon sauvegardé. Complétez et vérifiez les trois traductions avant approbation NextGen.'},
    ar:{complete:'تم اقتراح الترجمات. راجع النصوص الثلاثة قبل التأكيد.',missing:'الترجمة الآلية غير متاحة. أكمل الترجمات يدوياً.',incomplete:'تم حفظ المسودة. أكمل وراجع اللغات الثلاث قبل موافقة NextGen.'},
    en:{complete:'Translation suggestions are ready. Review all three versions before confirming.',missing:'Automatic translation is unavailable. Enter the translations manually.',incomplete:'Draft saved. Complete and review all three languages before NextGen approval.'},
  }[lang];
  const customFields={name:'name',description:'desc',packaging:'pack'};
  const customFieldIds={name:'distrib-custom-name',description:'distrib-custom-desc',packaging:'distrib-custom-pack'};
  function translationFields(code){
    return Object.fromEntries(Object.entries(customFields).map(([key,suffix])=>[
      key,shopValue('distrib-custom-'+code+'-'+suffix)]));
  }
  function writeTranslationFields(code,fields){
    for(const [key,suffix]of Object.entries(customFields))
      el('distrib-custom-'+code+'-'+suffix).value=fields?.[key]||'';
  }
  function sourceValues(){
    return Object.fromEntries(Object.entries(customFieldIds).map(([key,id])=>[key,shopValue(id)]));
  }
  function recordSourceFields(){
    writeTranslationFields(activeCustomSource,sourceValues());
  }
  function customTranslationObject(){
    recordSourceFields();
    const content={source_lang:activeCustomSource,
      reviewed:el('distrib-custom-reviewed').checked,
      ...Object.fromEntries(customLangs.map(code=>[code,translationFields(code)]))};
    const source=content[activeCustomSource];
    const complete=customLangs.every(code=>{
      const current=content[code];
      return current.name.length>=2
        &&(!source.description||!!current.description)
        &&(!source.packaging||!!current.packaging);
    });
    if(!complete)content.reviewed=false;
    return content;
  }
  function productDisplay(product){
    const content=product.content_i18n||{};
    const localized=content[lang]||content[content.source_lang]||{};
    return {name:localized.name||product.name||'',
      description:localized.description||product.description||'',
      packaging:localized.packaging||product.packaging_label||''};
  }
  function updateSourcePanel(code){
    for(const field of document.querySelectorAll('[data-custom-translation]'))
      field.hidden=field.dataset.customTranslation===code;
    el('distrib-custom-source').value=code;
    for(const [key,id]of Object.entries(customFieldIds))
      el(id).value=translationFields(code)[key]||'';
  }
  function resetCustomTranslations(){
    activeCustomSource=lang;
    for(const code of customLangs)writeTranslationFields(code,{});
    el('distrib-custom-reviewed').checked=false;
    shopStatus('distrib-custom-translate-status',
      automaticTranslationAvailable?'':trWords.missing,!automaticTranslationAvailable);
    updateSourcePanel(activeCustomSource);
  }
  async function suggestCustomTranslations(){
    const id=companySelect.value,session=accessToken,button=el('distrib-custom-translate');
    const input=sourceValues(),source=activeCustomSource;
    const productSnapshot=el('distrib-custom-id').value;
    const translationSnapshot=Object.fromEntries(customLangs.map(code=>[
      code,translationFields(code)]));
    if(input.name.length<2)return shopStatus('distrib-custom-translate-status',trWords.incomplete,true);
    button.disabled=true;
    shopStatus('distrib-custom-translate-status','');
    try{
      const result=await call('custom-translate',{auth:true,method:'POST',body:{
        distributorId:id,sourceLang:source,...input}});
      // Never overwrite a seller's edits or a newly selected product when AI returns late.
      if(session!==accessToken||id!==companySelect.value||source!==activeCustomSource
        ||productSnapshot!==el('distrib-custom-id').value
        ||Object.keys(input).some(key=>sourceValues()[key]!==input[key])
        ||customLangs.some(code=>Object.keys(customFields).some(key=>
          translationFields(code)[key]!==translationSnapshot[code][key])))return;
      recordSourceFields();
      for(const code of customLangs.filter(code=>code!==source))
        writeTranslationFields(code,result.translations?.[code]);
      el('distrib-custom-reviewed').checked=false;
      shopStatus('distrib-custom-translate-status',trWords.complete);
    }catch{
      if(session===accessToken&&id===companySelect.value)
        shopStatus('distrib-custom-translate-status',trWords.missing,true);
    }finally{button.disabled=false}
  }
  function selectCustom(item){
    el('distrib-custom-id').value=item.id;
    el('distrib-custom-brand').value=item.brand_name||'';
    resetCustomTranslations();
    const content=item.content_i18n||{};
    activeCustomSource=customLangs.includes(content.source_lang)?content.source_lang:'fr';
    for(const code of customLangs)writeTranslationFields(code,content[code]||{});
    if(!content[activeCustomSource]?.name)
      writeTranslationFields(activeCustomSource,{name:item.name||'',
        description:item.description||'',packaging:item.packaging_label||''});
    updateSourcePanel(activeCustomSource);
    el('distrib-custom-reviewed').checked=content.reviewed===true;
    el('distrib-custom-request').checked=item.price_on_request===true;
    el('distrib-custom-price').disabled=item.price_on_request===true;
    el('distrib-custom-price').value=item.unit_price_dzd??'';
    el('distrib-custom-stock').value=item.stock_status||'on_request';
    el('distrib-custom-qty').value=item.stock_quantity??'';
    el('distrib-custom-min').value=item.minimum_quantity??1;
    customImagePath=item.image_path||null;
    el('distrib-custom-form').scrollIntoView({behavior:'smooth',block:'center'});
  }
  async function loadShopExtras(id){
    shopReset();
    const session=accessToken;
    try{
      const [info,items]=await Promise.all([
        call('shop-profile?distributor_id='+encodeURIComponent(id),{auth:true}),
        call('custom-products?distributor_id='+encodeURIComponent(id),{auth:true}),
      ]);
      if(session!==accessToken||id!==companySelect.value)return;
      shopProfile=info.profile;shopPoint=info.point;
      shopPublicVersionAvailable=info.publicVersionAvailable===true;
      customProducts=items.products||[];
      shopFill();drawCustom();
      clientShopReady=true;updateClientPreviewAvailability();
      if(el('distrib-client-dialog').open)renderClientPreview();
      if(!el('distrib-store-preview').hidden)renderStorePreview();
    }catch{
      if(session!==accessToken||id!==companySelect.value)return;
      clientShopReady=false;updateClientPreviewAvailability();
      shopStatus('distrib-shop-profile-status',labels.unavailable,true);
      shopStatus('distrib-custom-status',labels.unavailable,true);
    }
  }
  async function saveShopProfile(event){
    event.preventDefault();
    const id=companySelect.value,session=accessToken,button=el('distrib-shop-save');
    button.disabled=true;
    try{
      const logo=el('distrib-shop-logo').files?.[0],cover=el('distrib-shop-cover').files?.[0];
      if(logo)shopLogoPath=await shopUpload(logo,'logos');
      if(cover)shopCoverPath=await shopUpload(cover,'covers');
      const description=shopValue('distrib-shop-description');
      const profile={
        logoPath:shopLogoPath,coverPath:shopCoverPath,
        descriptionFr:lang==='fr'?description:shopProfile?.description_fr||'',
        descriptionAr:lang==='ar'?description:shopProfile?.description_ar||'',
        descriptionEn:lang==='en'?description:shopProfile?.description_en||'',
        contactPhone:shopValue('distrib-shop-phone'),
        whatsappNumber:shopValue('distrib-shop-whatsapp'),
        facebookUrl:shopValue('distrib-shop-facebook'),
        websiteUrl:shopValue('distrib-shop-website'),
        publicationRequested:el('distrib-shop-public-request').checked,
      };
      const result=await call('shop-profile',{method:'POST',auth:true,
        body:{distributorId:id,profile,point:currentPointPayload()}});
      if(session!==accessToken||id!==companySelect.value)return;
      shopProfile=result.profile;shopPoint=result.point;
      shopPublicVersionAvailable=result.publicVersionAvailable===true;
      shopFill();
      if(el('distrib-client-dialog').open)renderClientPreview();
      shopStatus('distrib-shop-profile-status',lang==='fr'?'Profil enregistré en privé.':lang==='ar'?'تم حفظ الملف بشكل خاص.':'Private profile saved.');
      if(!el('distrib-store-preview').hidden)renderStorePreview();
    }catch{shopStatus('distrib-shop-profile-status',labels.failed,true)}
    finally{button.disabled=false}
  }
  function currentPointPayload(){
    const lat=shopValue('distrib-location-lat'),lon=shopValue('distrib-location-lon');
    return {address:shopValue('distrib-location-address'),
      commune:shopValue('distrib-location-commune'),wilaya:shopValue('distrib-location-wilaya'),
      latitude:lat===''?null:Number(lat),longitude:lon===''?null:Number(lon),
      openingHours:shopValue('distrib-location-hours')};
  }
  async function saveShopLocation(event){
    event.preventDefault();
    const id=companySelect.value,button=el('distrib-location-save'),session=accessToken;
    button.disabled=true;
    try{
      const p=shopProfile||{};
      const profile={
        logoPath:shopLogoPath,coverPath:shopCoverPath,
        descriptionFr:p.description_fr||'',descriptionAr:p.description_ar||'',descriptionEn:p.description_en||'',
        contactPhone:p.contact_phone||'',whatsappNumber:p.whatsapp_number||'',
        facebookUrl:p.facebook_url||'',websiteUrl:p.website_url||'',
        publicationRequested:p.publication_requested===true,
      };
      const result=await call('shop-profile',{method:'POST',auth:true,
        body:{distributorId:id,profile,point:currentPointPayload()}});
      if(session!==accessToken||id!==companySelect.value)return;
      shopProfile=result.profile;shopPoint=result.point;
      shopPublicVersionAvailable=result.publicVersionAvailable===true;
      shopFill();
      if(el('distrib-client-dialog').open)renderClientPreview();
      shopStatus('distrib-shop-location-status',lang==='fr'?'Magasin enregistré.':lang==='ar'?'تم حفظ المتجر.':'Store saved.');
    }catch{shopStatus('distrib-shop-location-status',labels.failed,true)}
    finally{button.disabled=false}
  }
  async function saveCustomProduct(event){
    event.preventDefault();
    const id=companySelect.value,button=el('distrib-custom-save'),session=accessToken;
    button.disabled=true;
    try{
      const photo=el('distrib-custom-image').files?.[0];
      if(photo)customImagePath=await shopUpload(photo,'products');
      const onRequest=el('distrib-custom-request').checked;
      const price=shopValue('distrib-custom-price'),qty=shopValue('distrib-custom-qty');
      const state=el('distrib-custom-stock').value;
      const translations=customTranslationObject();
      const result=await call('custom-products',{method:'POST',auth:true,body:{
        distributorId:id,productId:el('distrib-custom-id').value||null,
        name:shopValue('distrib-custom-name'),brand:shopValue('distrib-custom-brand'),
        description:shopValue('distrib-custom-desc'),
        packaging:shopValue('distrib-custom-pack'),
        sourceLang:activeCustomSource,translations,
        imagePath:customImagePath,
        priceOnRequest:onRequest,unitPriceDzd:onRequest?null:Number(price),
        stockStatus:state,stockQuantity:qty===''?state==='out_of_stock'?0:null:Number(qty),
        minimumQuantity:Number(shopValue('distrib-custom-min')),
      }});
      if(session!==accessToken||id!==companySelect.value)return;
      const pos=customProducts.findIndex(p=>p.id===result.product.id);
      if(pos<0)customProducts.unshift(result.product);else customProducts[pos]=result.product;
      drawCustom();
      el('distrib-custom-form').reset();el('distrib-custom-id').value='';customImagePath=null;
      resetCustomTranslations();
      el('distrib-custom-price').disabled=true;
      shopStatus('distrib-custom-status',translations.reviewed
        ?lang==='fr'?'Produit multilingue enregistré en brouillon privé.':lang==='ar'?'تم حفظ المنتج متعدد اللغات كمسودة خاصة.':'Multilingual product saved as a private draft.'
        :trWords.incomplete);
      if(!el('distrib-store-preview').hidden)renderStorePreview();
      if(el('distrib-client-dialog').open)renderClientPreview();
    }catch{shopStatus('distrib-custom-status',labels.failed,true)}
    finally{button.disabled=false}
  }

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
    shopReset();
    catalogueSkus = []; catalogueDrafts = []; catalogueEditor = false;
    clientCatalogueReady=false;clientShopReady=false;updateClientPreviewAvailability();
    closeStorePreview();
    el('distrib-preview-open').disabled=true;
    resetDraftFilters();
    resetSkuFilters();
    el('distrib-sku-range').replaceChildren();
    el('distrib-sku-tools').hidden=true;
    el('distrib-sku-result').textContent='';
    el('distrib-draft-pulse').hidden=true;
    el('distrib-draft-filters').hidden=true;
    el('distrib-draft-filter-empty').hidden=true;
    el('distrib-draft-filter-count').textContent='';
    const select=el('distrib-draft-sku');
    if(select)select.replaceChildren();
    const form=el('distrib-draft-form');if(form)form.hidden=true;
    el('distrib-draft-rows').replaceChildren();
    el('distrib-draft-count').textContent='0';
    el('distrib-catalogue-summary').textContent='';
    el('distrib-draft-message').textContent='';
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
    const allowed=['home','products','custom','store','location','orders','company'];
    if(!allowed.includes(panel))return;
    for(const name of allowed){
      const section=el('distrib-panel-'+name);
      const active=name===panel;
      if(section)section.hidden=!active;
    }
    for(const tab of document.querySelectorAll('[data-partner-tab]')){
      const active=tab.dataset.partnerTab===panel;
      tab.setAttribute('aria-selected',String(active));
      tab.tabIndex=active?0:-1;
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
    if(shopPublicVersionAvailable&&shopProfile?.publication_requested===true
      &&typeof company.slug==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(company.slug)){
      link.href='/'+lang+'/boutique/'+encodeURIComponent(company.slug)+'/';
      link.hidden=false;
    }else{
      link.removeAttribute('href');
      link.hidden=true;
    }
  }

  const catalogueWords={
    fr:{
      loading:'Chargement du catalogue FENEK…',
      summary:(all,ready)=>all+' conditionnement(s) actif(s) · '+ready+' autorisé(s) après validation NextGen',
      unavailable:'Le catalogue privé est momentanément indisponible.',
      noProducts:'Aucun conditionnement FENEK disponible actuellement.',
      notAuthorized:'En attente des validations NextGen',
      ready:'Vérifications terminées',
      saved:'Brouillon enregistré. Il reste privé et ne peut pas encore être commandé.',
      saveError:'Impossible d’enregistrer le brouillon. Vérifiez le prix, le stock et votre connexion.',
      select:'Sélectionnez un conditionnement FENEK.',
      invalidPrice:'Saisissez un prix positif en DZD ou cochez « Prix sur demande ».',
      invalidStock:'Pour « En stock », renseignez une quantité positive ; pour « Rupture », indiquez zéro.',
      readonly:'Ce compte peut consulter les brouillons, mais seuls les responsables et gestionnaires du catalogue peuvent les modifier.',
      previewWilaya:'Wilaya',previewPack:'Conditionnement',previewMinimum:'Commande minimale',previewAvailability:'Disponibilité',previewAwait:'Validation NextGen en attente',previewReady:'Contrôles produits satisfaits · non publié',previewMissing:'Produit maître non disponible',
      allRanges:'Toutes les gammes',shown:'références affichées',noMatches:'Aucune référence ne correspond aux filtres.',draftSelected:'Brouillon privé · non publié',rangeLabel:'Gamme',
      edit:'Modifier',draft:'Brouillon privé',priceRequest:'Sur demande',
      in_stock:'En stock',out_of_stock:'Rupture',on_request:'À confirmer',
    },
    ar:{
      loading:'جارٍ تحميل كتالوج FENEK…',
      summary:(all,ready)=>all+' عبوة نشطة · '+ready+' معتمدة بعد التحقق من NextGen',
      unavailable:'الكتالوج الخاص غير متاح حالياً.',
      noProducts:'لا توجد عبوات FENEK حالياً.',
      notAuthorized:'بانتظار موافقة NextGen',ready:'تم التحقق',
      saved:'تم حفظ المسودة بشكل خاص ولم تُنشر للبيع.',
      saveError:'تعذر حفظ المسودة. تحقق من السعر والمخزون والاتصال.',
      select:'اختر عبوة FENEK.',invalidPrice:'أدخل سعراً موجباً أو اختر السعر عند الطلب.',
      invalidStock:'عند اختيار متوفر يجب تحديد كمية موجبة وعند النفاد صفر.',
      readonly:'يمكن لهذا الحساب عرض المسودات فقط؛ التحرير متاح للمسؤولين.',
      previewWilaya:'الولاية',previewPack:'التعبئة',previewMinimum:'الحد الأدنى للطلب',previewAvailability:'التوفر',previewAwait:'بانتظار موافقة NextGen',previewReady:'فحوصات المنتج مكتملة · غير منشور',previewMissing:'المنتج الأصلي غير متاح',
      allRanges:'جميع المجموعات',shown:'مراجع معروضة',noMatches:'لا توجد مراجع تطابق البحث.',draftSelected:'مسودة خاصة · غير منشورة',rangeLabel:'المجموعة',
      edit:'تعديل',draft:'مسودة خاصة',priceRequest:'عند الطلب',
      in_stock:'متوفر',out_of_stock:'نفد',on_request:'يتم التأكيد',
    },
    en:{
      loading:'Loading the FENEK catalogue…',
      summary:(all,ready)=>all+' active pack(s) · '+ready+' sale-ready after NextGen review',
      unavailable:'The private catalogue is temporarily unavailable.',
      noProducts:'No FENEK packs available at present.',
      notAuthorized:'Awaiting NextGen approval',ready:'Checks completed',
      saved:'Private draft saved. It is not published or available to buy.',
      saveError:'Unable to save the draft. Verify price, stock and your connection.',
      select:'Select a FENEK pack.',
      invalidPrice:'Enter a positive DZD price or choose price on request.',
      invalidStock:'In-stock items require a positive quantity; out-of-stock items require zero.',
      readonly:'This account can view drafts, but only business owners and catalogue editors can change them.',
      previewWilaya:'Wilaya',previewPack:'Packaging',previewMinimum:'Minimum order',previewAvailability:'Availability',previewAwait:'Awaiting NextGen approval',previewReady:'Product checks complete · not published',previewMissing:'Master product unavailable',
      allRanges:'All ranges',shown:'references shown',noMatches:'No references match the filters.',draftSelected:'Private draft · unpublished',rangeLabel:'Range',
      edit:'Edit',draft:'Private draft',priceRequest:'On request',
      in_stock:'In stock',out_of_stock:'Out of stock',on_request:'To confirm',
    },
  }[lang];
  function draftMessage(message,error=false){
    const node=el('distrib-draft-message');
    node.textContent=message;node.dataset.error=String(error);
  }
  function skuLabel(sku) {
    return [sku.productRef,sku.packaging,sku.unit].filter(Boolean).join(' · ');
  }
  const fenekRanges=['bond','proof','flow','paint'];
  function rangeTitle(value){
    const name=String(value||'').toLowerCase();
    return fenekRanges.includes(name)?'FENEK-'+name.toUpperCase():name.toUpperCase();
  }
  function resetSkuFilters(){
    el('distrib-sku-range').value='all';
    el('distrib-sku-search').value='';
  }
  function renderSkuChoices(){
    const select=el('distrib-draft-sku');
    const selected=select.value;
    const range=el('distrib-sku-range').value;
    const search=normalizedDraftSearch(el('distrib-sku-search').value);
    const filtered=catalogueSkus.filter(sku=>
      (range==='all'||String(sku.range||'').toLowerCase()===range)
      &&(!search||normalizedDraftSearch(skuLabel(sku)+' '+sku.skuId).includes(search)));
    select.replaceChildren();
    const placeholder=document.createElement('option');
    placeholder.value='';placeholder.textContent=catalogueWords.select;
    select.append(placeholder);
    const matches=[...filtered];
    const retained=catalogueSkus.find(sku=>sku.skuId===selected);
    if(retained&&!matches.some(sku=>sku.skuId===selected))matches.push(retained);
    const grouped=new Map();
    for(const sku of matches){
      const key=String(sku.range||'').toLowerCase();
      if(!grouped.has(key))grouped.set(key,[]);
      grouped.get(key).push(sku);
    }
    for(const key of [...grouped.keys()].sort((a,b)=>fenekRanges.indexOf(a)-fenekRanges.indexOf(b))){
      const group=document.createElement('optgroup');
      group.label=rangeTitle(key);
      for(const sku of grouped.get(key)){
        const opt=document.createElement('option');
        opt.value=sku.skuId;
        opt.textContent=skuLabel(sku)+' · '+(sku.saleReady?catalogueWords.ready:catalogueWords.notAuthorized);
        group.append(opt);
      }
      select.append(group);
    }
    select.value=retained?selected:'';
    el('distrib-sku-result').textContent=filtered.length
      ?filtered.length+' / '+catalogueSkus.length+' '+catalogueWords.shown
      :catalogueWords.noMatches;
  }
  function closeStorePreview(){
    const panel=el('distrib-store-preview');
    panel.hidden=true;
    el('distrib-preview-grid').replaceChildren();
    el('distrib-preview-open').setAttribute('aria-expanded','false');
  }
  function previewText(parent,tag,value,css){
    const node=document.createElement(tag);
    if(css)node.className=css;
    node.textContent=String(value??'');
    parent.append(node);
    return node;
  }
  function previewImageMap(){
    const element=el('distrib-product-visuals');
    if(!element)return {};
    try{
      const mapping=JSON.parse(element.textContent||'{}');
      return mapping&&typeof mapping==='object'&&!Array.isArray(mapping)?mapping:{};
    }catch{return {};}
  }
  function renderStorePreview(){
    // Read-only, current-session data only: never expose private drafts via a public URL.
    const company=companies.find(row=>row.id===companySelect.value);
    if(!accessToken||!company)return closeStorePreview();
    el('distrib-preview-company').textContent=company.name||'NextGen';
    el('distrib-preview-wilaya').textContent=company.wilaya?catalogueWords.previewWilaya+' : '+company.wilaya:'';
    const logo=el('distrib-preview-logo');
    logo.alt=company.name||'';
    void displayPrivateMedia(logo,shopLogoPath);
    el('distrib-preview-count').textContent=String(catalogueDrafts.length+customProducts.length);
    const grid=el('distrib-preview-grid');
    grid.replaceChildren();
    el('distrib-preview-empty').hidden=catalogueDrafts.length+customProducts.length>0;
    const lookup=new Map(catalogueSkus.map(sku=>[sku.skuId,sku]));
    const visuals=previewImageMap();
    for(const draft of catalogueDrafts){
      const sku=lookup.get(draft.fenek_sku_id);
      const article=document.createElement('article');
      article.className='partner-preview-product';
      const path=sku?.productSlug&&Object.hasOwn(visuals,sku.productSlug)
        ?visuals[sku.productSlug]:null;
      if(typeof path==='string'&&path.startsWith('/images/illustrations/produits/')
        &&/^[a-z0-9-]+[.]webp$/.test(path.slice('/images/illustrations/produits/'.length))){
        const media=document.createElement('div');
        media.className='partner-preview-image';
        const img=document.createElement('img');
        img.src=path;
        img.alt=sku.productRef||draft.fenek_sku_id;
        img.loading='lazy';
        img.decoding='async';
        img.width=400;
        img.height=400;
        img.addEventListener('error',()=>{media.hidden=true;},{once:true});
        media.append(img);
        article.append(media);
      }
      previewText(article,'span',sku?rangeTitle(sku.range):'FENEK','partner-preview-range');
      previewText(article,'h5',sku?.productRef||draft.fenek_sku_id);
      previewText(article,'p',catalogueWords.previewPack+': '+
        (sku?[sku.packaging,sku.unit].filter(Boolean).join(' · '):catalogueWords.previewMissing));
      previewText(article,'p',draftPrice(draft),'partner-preview-price');
      previewText(article,'p',catalogueWords.previewAvailability+': '+
        (catalogueWords[draft.stock_status]||catalogueWords.on_request));
      previewText(article,'p',catalogueWords.previewMinimum+': '+String(draft.minimum_quantity??1));
      previewText(article,'p',sku?.saleReady?catalogueWords.previewReady:catalogueWords.previewAwait,'partner-preview-review');
      grid.append(article);
    }
    for(const product of customProducts){
      const translated=productDisplay(product);
      const article=document.createElement('article');
      article.className='partner-preview-product';
      if(validShopMediaPath(product.image_path)){
        const media=document.createElement('div');media.className='partner-preview-image';
        const fallback=previewText(media,'span',clientWords.photo,'partner-image-fallback');
        const img=document.createElement('img');img.alt=product.name||'';
        img.loading='lazy';img.decoding='async';
        img.addEventListener('error',()=>{img.hidden=true;fallback.hidden=false;});
        media.append(img);article.append(media);
        void displayPrivateMedia(img,product.image_path,product.id).then(()=>{
          fallback.hidden=!img.hidden;
        });
      }
      previewText(article,'span',product.brand_name||'Autres marques','partner-preview-range');
      previewText(article,'h5',translated.name);
      previewText(article,'p',catalogueWords.previewPack+': '+(translated.packaging||'—'));
      if(translated.description)previewText(article,'p',translated.description);
      previewText(article,'p',draftPrice(product),'partner-preview-price');
      previewText(article,'p',catalogueWords.previewAvailability+': '+
        (catalogueWords[product.stock_status]||catalogueWords.on_request));
      previewText(article,'p',catalogueWords.previewMinimum+': '+String(product.minimum_quantity??1));
      previewText(article,'p',catalogueWords.previewAwait,'partner-preview-review');
      grid.append(article);
    }
  }

  // Customer-facing layout rendered solely inside the authenticated dashboard.
  // No shareable preview URL, private token persistence, public API or order writes.
  const clientWords={
    fr:{all:'Toutes les marques',fenek:'FENEK',other:'Autres marques',photo:'Photo à ajouter',pack:'Conditionnement',stock:'Disponibilité',minimum:'Commande minimale',description:'Description du produit',phone:'Téléphone',whatsapp:'WhatsApp',facebook:'Facebook',website:'Site web',address:'Adresse',hours:'Horaires',draft:'Brouillon privé · non publié'},
    ar:{all:'جميع العلامات',fenek:'FENEK',other:'ماركات أخرى',photo:'الصورة قيد الإضافة',pack:'التعبئة',stock:'التوفر',minimum:'الحد الأدنى للطلب',description:'وصف المنتج',phone:'الهاتف',whatsapp:'واتساب',facebook:'فيسبوك',website:'الموقع الإلكتروني',address:'العنوان',hours:'ساعات العمل',draft:'مسودة خاصة · غير منشورة'},
    en:{all:'All brands',fenek:'FENEK',other:'Other brands',photo:'Photo not added',pack:'Packaging',stock:'Availability',minimum:'Minimum order',description:'Product description',phone:'Phone',whatsapp:'WhatsApp',facebook:'Facebook',website:'Website',address:'Address',hours:'Opening hours',draft:'Private draft · unpublished'},
  }[lang];
  function updateClientPreviewAvailability(){
    for(const id of ['distrib-client-open','distrib-client-open-catalogue']){
      const button=el(id);
      if(button)button.disabled=!(accessToken&&clientCatalogueReady&&clientShopReady);
    }
  }
  function closeClientPreview(){
    const modal=el('distrib-client-dialog');
    if(!modal)return;
    if(modal.open)modal.close();
    for(const id of ['distrib-client-cover-image','distrib-client-logo']){
      const img=el(id);
      if(img){img.hidden=true;img.removeAttribute('src')}
    }
    for(const id of ['distrib-client-company','distrib-client-region',
      'distrib-client-description','distrib-client-address','distrib-client-hours']){
      const field=el(id);if(field)field.textContent='';
    }
    for(const id of ['distrib-client-grid','distrib-client-contacts','distrib-client-brand']){
      const field=el(id);if(field)field.replaceChildren();
    }
    el('distrib-client-count').textContent='0';
  }
  function clientImage(article,path,productId=null){
    const media=document.createElement('div');media.className='partner-client-image';
    const placeholder=previewText(media,'span',clientWords.photo,'partner-client-image-placeholder');
    const img=document.createElement('img');img.alt=article.dataset.productName||'';
    img.loading='lazy';img.decoding='async';img.hidden=true;
    img.addEventListener('error',()=>{img.hidden=true;placeholder.hidden=false;});
    media.append(img);article.append(media);
    if(productId){
      if(validShopMediaPath(path)){
        void displayPrivateMedia(img,path,productId).then(()=>{
          placeholder.hidden=!img.hidden;
        });
      }
    }else if(typeof path==='string'
      &&path.startsWith('/images/illustrations/produits/')
      &&/^[a-z0-9-]+[.]webp$/.test(path.slice('/images/illustrations/produits/'.length))){
      img.src=path;
      img.hidden=false;placeholder.hidden=true;
    }
  }
  function renderClientOffers(){
    const grid=el('distrib-client-grid'),choice=el('distrib-client-brand').value;
    grid.replaceChildren();
    const lookup=new Map(catalogueSkus.map(item=>[item.skuId,item]));
    const visuals=previewImageMap();
    const all=[
      ...catalogueDrafts.map(item=>({type:'fenek',item,sku:lookup.get(item.fenek_sku_id)})),
      ...customProducts.map(item=>({type:'other',item,sku:null})),
    ];
    const filtered=all.filter(({type,item})=>
      choice==='all'||choice==='fenek'&&type==='fenek'
        ||type==='other'&&choice==='brand:'+(item.brand_name||clientWords.other));
    el('distrib-client-count').textContent=String(filtered.length);
    el('distrib-client-empty').hidden=filtered.length!==0;
    for(const {type,item,sku} of filtered){
      const product=type==='other'?productDisplay(item):null;
      const title=type==='fenek'?(sku?.productRef||item.fenek_sku_id):(product.name||item.name||'');
      const article=document.createElement('article');article.className='partner-client-card';
      article.dataset.productName=title;
      const path=type==='fenek'&&sku?.productSlug?visuals[sku.productSlug]:
        type==='other'?item.image_path:null;
      clientImage(article,path,type==='other'?item.id:null);
      previewText(article,'p',type==='fenek'?'FENEK · '+rangeTitle(sku?.range||''):
        (item.brand_name||clientWords.other),'partner-client-brand');
      previewText(article,'h4',title);
      const packaging=type==='fenek'?[sku?.packaging,sku?.unit].filter(Boolean).join(' · '):
        product.packaging;
      if(packaging)previewText(article,'p',clientWords.pack+': '+packaging);
      if(type==='other'&&product.description){
        const details=document.createElement('details');
        previewText(details,'summary',clientWords.description);
        const content=previewText(details,'p',product.description);
        const source=item.content_i18n?.[lang]?.description?lang:
          item.content_i18n?.source_lang||'fr';
        content.lang=source;content.dir=source==='ar'?'rtl':'ltr';
        article.append(details);
      }
      previewText(article,'p',draftPrice(item),'partner-client-price');
      previewText(article,'p',clientWords.stock+': '+
        (catalogueWords[item.stock_status]||catalogueWords.on_request));
      previewText(article,'p',clientWords.minimum+': '+String(item.minimum_quantity??1));
      const status=type==='fenek'?clientWords.draft
        :item.moderation_status==='approved'
          ?(customOfferStatus.get(item.id)==='published'?shopReviewWords.productPublished:
            customOfferStatus.get(item.id)==='paused'?shopReviewWords.productPaused:
              shopReviewWords.productApproved)
          :shopReviewWords.draft;
      previewText(article,'p',status,'partner-client-unpublished');
      grid.append(article);
    }
  }
  function renderClientPreview(){
    const company=companies.find(item=>item.id===companySelect.value);
    if(!accessToken||!clientCatalogueReady||!clientShopReady||!company)return;
    const p=shopProfile||{},q=shopPoint||{};
    el('distrib-client-company').textContent=company.name||'NextGen';
    el('distrib-client-region').textContent=[q.commune,q.wilaya].filter(Boolean).join(' · ')
      ||company.wilaya||'';
    el('distrib-client-description').textContent=p['description_'+lang]||p.description_fr||'';
    el('distrib-client-address').textContent=q.address?clientWords.address+': '+q.address:'';
    el('distrib-client-hours').textContent=q.opening_hours?clientWords.hours+': '+q.opening_hours:'';
    void displayPrivateMedia(el('distrib-client-logo'),shopLogoPath);
    void displayPrivateMedia(el('distrib-client-cover-image'),shopCoverPath);
    const contacts=el('distrib-client-contacts');contacts.replaceChildren();
    for(const [value,label] of [[p.contact_phone,clientWords.phone],
      [p.whatsapp_number,clientWords.whatsapp],[p.facebook_url,clientWords.facebook],
      [p.website_url,clientWords.website]]){
      if(typeof value==='string'&&value.trim())
        previewText(contacts,'span',label+': '+value.trim());
    }
    const brand=el('distrib-client-brand'),saved=brand.value;
    brand.replaceChildren();
    const option=(value,label)=>{
      const item=document.createElement('option');item.value=value;item.textContent=label;
      brand.append(item);
    };
    option('all',clientWords.all);
    option('fenek',clientWords.fenek);
    for(const name of [...new Set(customProducts.map(x=>x.brand_name||clientWords.other))].sort())
      option('brand:'+name,name);
    brand.value=[...brand.options].some(opt=>opt.value===saved)?saved:'all';
    renderClientOffers();
  }
  function openClientPreview(event){
    if(!accessToken||!clientCatalogueReady||!clientShopReady)return;
    clientPreviewOpener=event?.currentTarget||el('distrib-client-open');
    const modal=el('distrib-client-dialog');
    renderClientPreview();
    if(!modal.open)modal.showModal();
    el('distrib-client-close').focus();
  }

  function openStorePreview(){
    if(!accessToken||!companies.some(row=>row.id===companySelect.value))return;
    const panel=el('distrib-store-preview');
    renderStorePreview();
    panel.hidden=false;
    el('distrib-preview-open').setAttribute('aria-expanded','true');
    panel.scrollIntoView({behavior:'smooth',block:'start'});
    el('distrib-preview-close').focus({preventScroll:true});
  }
  function draftPrice(row) {
    if(row.price_on_request)return catalogueWords.priceRequest;
    const val=Number(row.unit_price_dzd);
    return Number.isFinite(val)?new Intl.NumberFormat(lang==='ar'?'ar-DZ':'fr-DZ',{
      maximumFractionDigits:2,minimumFractionDigits:2,
    }).format(val)+' DZD':'—';
  }
  function chooseDraft(skuId) {
    const form=el('distrib-draft-form');
    const select=el('distrib-draft-sku');
    if(!catalogueSkus.some(s=>s.skuId===skuId))return;
    if(!Array.from(select.options).some(o=>o.value===skuId)){
      resetSkuFilters();
      renderSkuChoices();
    }
    select.value=skuId;
    const draft=catalogueDrafts.find(x=>x.fenek_sku_id===skuId);
    const request=el('distrib-draft-price-request');
    request.checked=draft?draft.price_on_request===true:true;
    const unitPrice=el('distrib-draft-price');
    unitPrice.disabled=request.checked;
    unitPrice.value=draft?.unit_price_dzd==null?'':String(draft.unit_price_dzd);
    el('distrib-draft-stock-status').value=draft?.stock_status||'on_request';
    el('distrib-draft-stock').value=draft?.stock_quantity==null?'':String(draft.stock_quantity);
    el('distrib-draft-minimum').value=draft?.minimum_quantity==null?'1':String(draft.minimum_quantity);
    draftMessage(draft?catalogueWords.draftSelected:'');
    if(!form.hidden){
      select.focus();
      form.scrollIntoView({behavior:'smooth',block:'start'});
    }
  }
  function normalizedDraftSearch(value){
    return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim();
  }
  function resetDraftFilters(){
    el('distrib-draft-filter').value='';
    el('distrib-draft-filter-status').value='all';
    el('distrib-draft-filter-range').value='all';
  }
  function renderCatalogueDrafts() {
    const tbody=el('distrib-draft-rows');
    tbody.replaceChildren();
    el('distrib-draft-count').textContent=String(catalogueDrafts.length);
    el('distrib-draft-pulse').hidden=catalogueDrafts.length===0;
    el('distrib-draft-total').textContent=String(catalogueDrafts.length);
    el('distrib-draft-request-count').textContent=String(catalogueDrafts.filter(x=>x.price_on_request===true).length);
    el('distrib-draft-stock-count').textContent=String(catalogueDrafts.filter(x=>x.stock_status==='in_stock').length);
    el('distrib-no-drafts').hidden=catalogueDrafts.length>0;
    el('distrib-draft-filters').hidden=catalogueDrafts.length===0;
    const lookup=new Map(catalogueSkus.map(s=>[s.skuId,s]));
    const search=normalizedDraftSearch(el('distrib-draft-filter').value);
    const availability=el('distrib-draft-filter-status').value;
    const wantedRange=el('distrib-draft-filter-range').value;
    const filtered=catalogueDrafts.filter(draft=>{
      const sku=lookup.get(draft.fenek_sku_id);
      const reference=sku?skuLabel(sku):draft.fenek_sku_id;
      return (!search||normalizedDraftSearch(reference+' '+draft.fenek_sku_id).includes(search))
        &&(availability==='all'||draft.stock_status===availability)
        &&(wantedRange==='all'||String(sku?.range||'').toLowerCase()===wantedRange);
    });
    el('distrib-draft-filter-empty').hidden=catalogueDrafts.length===0||filtered.length>0;
    el('distrib-draft-filter-count').textContent=filtered.length+' / '+catalogueDrafts.length;
    for(const draft of filtered){
      const sku=lookup.get(draft.fenek_sku_id);
      const tr=document.createElement('tr');
      cell(tr,sku?skuLabel(sku):draft.fenek_sku_id);
      cell(tr,sku?rangeTitle(sku.range):'—');
      cell(tr,draftPrice(draft));
      cell(tr,typeof draft.stock_quantity==='number'||draft.stock_quantity!==null
        ? String(draft.stock_quantity??'—')+' · '+
          (catalogueWords[draft.stock_status]||catalogueWords.on_request)
        : catalogueWords[draft.stock_status]||catalogueWords.on_request);
      cell(tr,catalogueWords.draft);
      const editedAt=Date.parse(draft.updated_at||'');
      cell(tr,Number.isFinite(editedAt)?new Intl.DateTimeFormat(lang==='ar'?'ar-DZ':lang==='en'?'en-GB':'fr-DZ',{
        dateStyle:'medium',
      }).format(new Date(editedAt)):'—');
      const td=document.createElement('td');
      if(catalogueEditor&&sku){
        const edit=document.createElement('button');
        edit.type='button';edit.className='partner-draft-edit';
        edit.textContent=catalogueWords.edit;
        edit.setAttribute('aria-label',catalogueWords.edit+' · '+(sku?skuLabel(sku):draft.fenek_sku_id));
        edit.addEventListener('click',()=>chooseDraft(draft.fenek_sku_id));
        td.append(edit);
      }else{td.textContent='—';}
      tr.append(td);tbody.append(tr);
    }
  }
  async function loadCatalogue(companyId){
    closeStorePreview();
    el('distrib-preview-open').disabled=true;
    resetDraftFilters();
    resetSkuFilters();
    const select=el('distrib-draft-sku');
    select.replaceChildren();
    el('distrib-draft-price-request').checked=true;
    el('distrib-draft-price').disabled=true;
    el('distrib-draft-price').value='';
    el('distrib-draft-stock-status').value='on_request';
    el('distrib-draft-stock').value='';
    el('distrib-draft-minimum').value='1';
    el('distrib-draft-rows').replaceChildren();
    el('distrib-draft-count').textContent='0';
    el('distrib-draft-pulse').hidden=true;
    el('distrib-draft-filters').hidden=true;
    el('distrib-sku-tools').hidden=true;
    draftMessage('');
    const tokenForLoad=accessToken;
    el('distrib-catalogue-summary').textContent=catalogueWords.loading;
    const form=el('distrib-draft-form');
    form.hidden=true;
    try{
      const [source,privateData]=await Promise.all([
        call('catalogue-source?distributor_id='+encodeURIComponent(companyId),{auth:true}),
        call('offer-drafts?distributor_id='+encodeURIComponent(companyId),{auth:true}),
      ]);
      if(tokenForLoad!==accessToken||companySelect.value!==companyId)return;
      if(!Array.isArray(source.items)||!Array.isArray(privateData.drafts))throw Error('INVALID_MASTER');
      catalogueSkus=source.items;
      catalogueDrafts=privateData.drafts;
      clientCatalogueReady=true;updateClientPreviewAvailability();
      catalogueEditor=privateData.canEdit===true;
      el('distrib-preview-open').disabled=false;
      const count=Number(source.summary?.saleReadySkus)||0;
      el('distrib-catalogue-summary').textContent=catalogueSkus.length
        ?catalogueWords.summary(catalogueSkus.length,count):catalogueWords.noProducts;
      const range=el('distrib-sku-range');
      range.replaceChildren();
      const all=document.createElement('option');
      all.value='all';all.textContent=catalogueWords.allRanges;range.append(all);
      for(const key of [...new Set(catalogueSkus.map(sku=>String(sku.range||'').toLowerCase()))].sort()){
        const option=document.createElement('option');
        option.value=key;option.textContent=rangeTitle(key);range.append(option);
      }
      const draftRange=el('distrib-draft-filter-range');
      draftRange.replaceChildren();
      for(const option of range.options){
        const copy=document.createElement('option');
        copy.value=option.value;copy.textContent=option.textContent;
        draftRange.append(copy);
      }
      el('distrib-sku-tools').hidden=!catalogueEditor||!catalogueSkus.length;
      renderSkuChoices();
      form.hidden=!catalogueEditor||!catalogueSkus.length;
      el('distrib-draft-save').disabled=!catalogueEditor||!catalogueSkus.length;
      renderCatalogueDrafts();
      draftMessage(catalogueEditor?'':catalogueWords.readonly);
    }catch{
      if(tokenForLoad!==accessToken||companySelect.value!==companyId)return;
      catalogueSkus=[];catalogueDrafts=[];catalogueEditor=false;
      clientCatalogueReady=false;updateClientPreviewAvailability();
      closeStorePreview();
      el('distrib-preview-open').disabled=true;
      el('distrib-sku-tools').hidden=true;
      el('distrib-draft-pulse').hidden=true;
      el('distrib-catalogue-summary').textContent=catalogueWords.unavailable;
      el('distrib-draft-rows').replaceChildren();
      el('distrib-draft-count').textContent='0';
      el('distrib-draft-filters').hidden=true;
      el('distrib-draft-filter-empty').hidden=true;
      draftMessage(catalogueWords.unavailable,true);
    }
  }
  async function saveCatalogueDraft(event) {
    event.preventDefault();
    if(!catalogueEditor||catalogueBusy)return;
    const skuId=el('distrib-draft-sku').value;
    const sku=catalogueSkus.find(x=>x.skuId===skuId);
    if(!sku)return draftMessage(catalogueWords.select,true);
    const priceOnRequest=el('distrib-draft-price-request').checked;
    const unitPriceDzd=priceOnRequest?null:Number(el('distrib-draft-price').value);
    if(!priceOnRequest&&(!Number.isFinite(unitPriceDzd)||unitPriceDzd<=0))
      return draftMessage(catalogueWords.invalidPrice,true);
    const statusCode=el('distrib-draft-stock-status').value;
    const stockRaw=el('distrib-draft-stock').value.trim();
    const stockQuantity=stockRaw===''?null:Number(stockRaw);
    if((stockQuantity!==null&&(!Number.isFinite(stockQuantity)||stockQuantity<0))
       ||(statusCode==='in_stock'&&!(stockQuantity>0))
       ||(statusCode==='out_of_stock'&&stockQuantity!==0))
      return draftMessage(catalogueWords.invalidStock,true);
    const minimumQuantity=Number(el('distrib-draft-minimum').value);
    if(!Number.isFinite(minimumQuantity)||minimumQuantity<=0)
      return draftMessage(catalogueWords.saveError,true);
    const distributorId=companySelect.value;
    const tokenBefore=accessToken;
    catalogueBusy=true;
    el('distrib-draft-save').disabled=true;
    draftMessage(catalogueWords.loading);
    try{
      await call('offer-drafts',{auth:true,method:'POST',
        body:{distributorId,skuId,priceOnRequest,unitPriceDzd,stockQuantity,
          minimumQuantity,stockStatus:statusCode}});
      if(tokenBefore!==accessToken||companySelect.value!==distributorId)return;
      const result=await call('offer-drafts?distributor_id='+encodeURIComponent(distributorId),{auth:true});
      if(tokenBefore!==accessToken||companySelect.value!==distributorId)return;
      catalogueDrafts=Array.isArray(result.drafts)?result.drafts:[];
      renderCatalogueDrafts();
      if(!el('distrib-store-preview').hidden)renderStorePreview();
      if(el('distrib-client-dialog').open)renderClientPreview();
      chooseDraft(skuId);
      draftMessage(catalogueWords.saved);
    }catch{
      if(tokenBefore===accessToken)draftMessage(catalogueWords.saveError,true);
    }finally{
      catalogueBusy=false;
      el('distrib-draft-save').disabled=!catalogueEditor;
    }
  }

  async function loadCompany() {
    // Prevent a company switch from displaying the prior seller's private drafts.
    closeClientPreview();
    clientCatalogueReady=false;clientShopReady=false;updateClientPreviewAvailability();
    closeStorePreview();
    el('distrib-preview-open').disabled=true;
    shopReset();
    const id = companySelect.value;
    const session = accessToken;
    const stillSelected=()=>accessToken===session&&companySelect.value===id;
    const company = companies.find(x => x.id === id);
    if (!company) return;
    status(labels.loading);
    el('distrib-order-detail').hidden=true;
    el('distrib-order-detail-content').replaceChildren();
    const offers = await call('offers?distributor_id=' + encodeURIComponent(id), { auth: true });
    if(!stillSelected())return;
    const offerList=Array.isArray(offers.offers)?offers.offers:[];
    customOfferStatus=new Map(offerList.filter(x=>x.custom_product_id)
      .map(x=>[x.custom_product_id,x.publication_status]));
    renderRows(offerList, 'distrib-offer-rows', [
      x => x.fenek_sku_id || x.custom_product_id || labels.unknown,
      price, x => x.stock_quantity ?? labels.onRequest, x => x.publication_status,
    ], 'distrib-no-offers');
    let orderList=null;
    if (['owner','manager','sales','viewer'].includes(company.role)) {
      const orders = await call('orders?distributor_id=' + encodeURIComponent(id), { auth: true });
      if(!stillSelected())return;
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
    void loadCatalogue(id);
    void loadShopExtras(id);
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
      automaticTranslationAvailable=cfg.translationAvailable===true;
      el('distrib-custom-translate').disabled=!automaticTranslationAvailable;
      shopStatus('distrib-custom-translate-status',
        automaticTranslationAvailable?'':trWords.missing,!automaticTranslationAvailable);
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
  const partnerTabs=Array.from(document.querySelectorAll('[data-partner-tab]'));
  for(const [i,tab]of partnerTabs.entries()){
    tab.addEventListener('click',()=>openPanel(tab.dataset.partnerTab));
    tab.addEventListener('keydown',event=>{
      let target=-1;
      const rtl=getComputedStyle(el('distrib-tabs')).direction==='rtl';
      if(event.key==='Home')target=0;
      else if(event.key==='End')target=partnerTabs.length-1;
      else if(event.key==='ArrowRight')target=(i+(rtl?-1:1)+partnerTabs.length)%partnerTabs.length;
      else if(event.key==='ArrowLeft')target=(i+(rtl?1:-1)+partnerTabs.length)%partnerTabs.length;
      if(target<0)return;
      event.preventDefault();
      const nextTab=partnerTabs[target];
      openPanel(nextTab.dataset.partnerTab);
      nextTab.focus();
    });
  }
  document.querySelectorAll('[data-open-partner]').forEach(button=>{
    button.addEventListener('click',()=>{
      const section=button.dataset.openPartner;
      openPanel(section);
      // Shortcuts are outside the tab list: bring keyboard and screen-reader
      // users directly to the newly exposed section.
      el('distrib-panel-'+section)?.focus();
    });
  });
  el('distrib-draft-form').addEventListener('submit',saveCatalogueDraft);
  el('distrib-shop-profile-form').addEventListener('submit',saveShopProfile);
  el('distrib-shop-location-form').addEventListener('submit',saveShopLocation);
  el('distrib-custom-form').addEventListener('submit',saveCustomProduct);
  el('distrib-custom-source').addEventListener('change',()=>{
    recordSourceFields();
    activeCustomSource=el('distrib-custom-source').value;
    updateSourcePanel(activeCustomSource);
    el('distrib-custom-reviewed').checked=false;
  });
  for(const id of [...Object.values(customFieldIds),
    ...customLangs.flatMap(code=>Object.values(customFields)
      .map(field=>'distrib-custom-'+code+'-'+field))]){
    el(id).addEventListener('input',()=>{el('distrib-custom-reviewed').checked=false});
  }
  el('distrib-custom-translate').addEventListener('click',()=>{void suggestCustomTranslations()});
  el('distrib-custom-request').addEventListener('change',()=>{
    const isRequest=el('distrib-custom-request').checked;
    el('distrib-custom-price').disabled=isRequest;
    if(isRequest)el('distrib-custom-price').value='';
  });
  for(const id of ['distrib-client-open','distrib-client-open-catalogue'])
    el(id).addEventListener('click',openClientPreview);
  el('distrib-client-brand').addEventListener('change',renderClientOffers);
  el('distrib-client-close').addEventListener('click',closeClientPreview);
  el('distrib-client-dialog').addEventListener('close',()=>{
    const opener=clientPreviewOpener;clientPreviewOpener=null;
    if(accessToken&&opener&&!opener.disabled)opener.focus();
  });
  el('distrib-shop-share-copy').addEventListener('click',()=>{void copyShopShare()});
  el('distrib-preview-open').addEventListener('click',openStorePreview);
  el('distrib-preview-close').addEventListener('click',()=>{
    closeStorePreview();
    el('distrib-preview-open').focus();
  });
  el('distrib-sku-range').addEventListener('change',renderSkuChoices);
  el('distrib-sku-search').addEventListener('input',renderSkuChoices);
  el('distrib-draft-filter').addEventListener('input',renderCatalogueDrafts);
  el('distrib-draft-filter-status').addEventListener('change',renderCatalogueDrafts);
  el('distrib-draft-filter-range').addEventListener('change',renderCatalogueDrafts);
  el('distrib-draft-sku').addEventListener('change',()=>{
    const selected=el('distrib-draft-sku').value;
    if(selected)chooseDraft(selected);
  });
  el('distrib-draft-price-request').addEventListener('change',()=>{
    const requested=el('distrib-draft-price-request').checked;
    const price=el('distrib-draft-price');
    price.disabled=requested;
    if(requested)price.value='';
  });
  el('distrib-draft-stock-status').addEventListener('change',()=>{
    const state=el('distrib-draft-stock-status').value;
    if(state==='out_of_stock')el('distrib-draft-stock').value='0';
    if(state==='on_request')el('distrib-draft-stock').value='';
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
