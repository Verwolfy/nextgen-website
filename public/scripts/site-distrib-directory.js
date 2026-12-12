/* NextGen public distribution directory and storefront.
 * Reads approved seller projections only; never touches ERP clients or Auth.
 */
(() => {
  'use strict';
  const directory=document.getElementById('ng-public-distributors');
  const shop=document.getElementById('ng-public-shop');
  const standalone=shop?.dataset.standaloneShop==='true';
  if(!directory&&!shop)return;
  const root=directory||shop;
  const lang=['fr','ar','en'].includes(root.dataset.lang)?root.dataset.lang:'fr';
  const $=id=>document.getElementById(id);
  const translations={
    fr:{loading:'Recherche des partenaires agréés…',unavailable:'La liste des partenaires est momentanément indisponible.',
      empty:'Aucun distributeur agréé n’est actuellement affiché. Contactez NextGen pour être orienté.',
      noMatch:'Aucun distributeur ne correspond à votre recherche.',
      approved:'Partenaire agréé NextGen',view:'Voir la boutique',all:'Toutes les wilayas',
      storeMissing:'Ce distributeur n’est pas disponible dans l’annuaire.',
      offersEmpty:'Aucune offre publiée pour ce distributeur actuellement.',
      catalogueUnavailable:'Les offres commerciales ne sont pas consultables actuellement.',
      onRequest:'Prix sur demande',price:'Prix',stock:'Disponibilité',
      in_stock:'En stock',out_of_stock:'Épuisé',on_request:'À confirmer',
      facebook:'Facebook',website:'Site web',whatsapp:'WhatsApp',route:'Itinéraire GPS',hours:'Horaires',brand:'Marque',allBrands:'Toutes les marques',fenek:'FENEK',other:'Autres marques',phone:'Téléphone',email:'E-mail',location:'Localisation',offer:'Références disponibles'},
    ar:{loading:'جارٍ البحث عن الموزعين المعتمدين…',unavailable:'قائمة الشركاء غير متاحة حالياً.',
      empty:'لا يوجد موزعون معتمدون معروضون حالياً. تواصل مع NextGen للمساعدة.',
      noMatch:'لا يوجد موزعون يطابقون البحث.',
      approved:'شريك معتمد من NextGen',view:'زيارة المتجر',all:'كل الولايات',
      storeMissing:'هذا الموزع غير متاح في الدليل.',
      offersEmpty:'لا توجد عروض منشورة لهذا الموزع حالياً.',
      catalogueUnavailable:'العروض التجارية غير متاحة حالياً.',
      onRequest:'السعر عند الطلب',price:'السعر',stock:'التوفر',
      in_stock:'متوفر',out_of_stock:'نفد المخزون',on_request:'يؤكد عند الطلب',
      facebook:'فيسبوك',website:'الموقع الإلكتروني',whatsapp:'واتساب',route:'المسار GPS',hours:'ساعات العمل',brand:'العلامة',allBrands:'جميع العلامات',fenek:'FENEK',other:'ماركات أخرى',phone:'الهاتف',email:'البريد الإلكتروني',location:'الموقع',offer:'المنتجات المتوفرة'},
    en:{loading:'Finding approved partners…',unavailable:'The partner directory is temporarily unavailable.',
      empty:'No approved distributors are currently listed. Contact NextGen for assistance.',
      noMatch:'No distributor matches your search.',
      approved:'Approved NextGen partner',view:'View store',all:'All wilayas',
      storeMissing:'This distributor is not available in the directory.',
      offersEmpty:'This distributor has no published offers at present.',
      catalogueUnavailable:'Commercial offers are not available at present.',
      onRequest:'Price on request',price:'Price',stock:'Availability',
      in_stock:'In stock',out_of_stock:'Out of stock',on_request:'Check availability',
      facebook:'Facebook',website:'Website',whatsapp:'WhatsApp',route:'GPS directions',hours:'Opening hours',brand:'Brand',allBrands:'All brands',fenek:'FENEK',other:'Other brands',phone:'Phone',email:'Email',location:'Location',offer:'Available references'},
  }[lang];
  const el=(tag,value,cls)=>{
    const n=document.createElement(tag);
    if(value!==undefined)n.textContent=String(value);
    if(cls)n.className=cls;
    return n;
  };
  async function dataFrom(path){
    const response=await fetch('/api/site-distrib/'+path,{
      method:'GET',cache:'no-store',credentials:'omit',redirect:'error',
    });
    if(!response.ok)throw Error('Unavailable');
    const data=await response.json();
    if(data?.ok!==true)throw Error('Invalid response');
    return data;
  }
  const locationOf=s=>{
    const place=s.shop||{};
    const shopLocation=[place.commune,place.wilaya].filter(Boolean).join(' · ');
    return shopLocation||[s.commune,s.wilaya].filter(Boolean).join(' · ');
  };
  const regionOf=s=>s.shop?.wilaya||s.wilaya||'';
  const storeUrl=s=>'/'+lang+'/boutique/'+encodeURIComponent(s)+'/';
  function link(label,href,css){
    const a=el('a',label,css);a.href=href;return a;
  }
  function trustedImage(url){
    if(typeof url!=='string')return null;
    try{
      const parsed=new URL(url,location.origin);
      if(parsed.origin!==location.origin||parsed.pathname!=='/api/site-distrib/media')return null;
      const p=parsed.searchParams;
      const kind=p.get('kind'),seller=p.get('seller'),id=p.get('id');
      if(p.get('visibility')!=='public'||!['logo','cover','product'].includes(kind)
        ||!/^[0-9a-f-]{36}$/.test(seller||'')
        ||(kind==='product'?!/^[0-9a-f-]{36}$/.test(id||''):id!==null)
        ||[...p.keys()].some(key=>!['visibility','kind','seller','id'].includes(key)))return null;
      return parsed.pathname+parsed.search;
    }catch{return null}
  }
  function publicMedia(url,css,alt){
    const image=el('img',undefined,css);
    image.src=url;image.alt=alt;image.loading='lazy';image.decoding='async';
    image.addEventListener('error',()=>image.remove(),{once:true});
    return image;
  }
  function trustedSocial(url,kind){
    if(typeof url!=='string'||url.length>400)return null;
    try{
      const parsed=new URL(url);
      if(parsed.protocol!=='https:'||parsed.username||parsed.password)return null;
      if(kind==='facebook'&&!['facebook.com','www.facebook.com'].includes(parsed.hostname))return null;
      return parsed.href;
    }catch{return null}
  }
  function validGps(shop){
    if(!shop||shop.latitude===null||shop.longitude===null
      ||shop.latitude===undefined||shop.longitude===undefined)return null;
    const lat=Number(shop.latitude),lon=Number(shop.longitude);
    return Number.isFinite(lat)&&Number.isFinite(lon)&&lat>=-90&&lat<=90&&lon>=-180&&lon<=180
      ?lat+','+lon:null;
  }
  function addPublicContactActions(container,seller){
    // Show only approved, present links. A missing channel must never become
    // a fake business URL or a real-time device location request.
    const coords=validGps(seller.shop);
    if(coords){
      const a=link(translations.route,
        'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(coords),
        'directory-action-link directory-location-link');
      a.target='_blank';a.rel='noopener noreferrer';container.append(a);
    }
    const whatsapp=String(seller.whatsapp||'').replace(/[^0-9]/g,'');
    if(whatsapp.length>=8&&whatsapp.length<=15){
      const a=link(translations.whatsapp,'https://wa.me/'+whatsapp,
        'directory-action-link');
      a.target='_blank';a.rel='noopener noreferrer';container.append(a);
    }
    for(const [value,label,kind]of [
      [seller.facebook,translations.facebook,'facebook'],
      [seller.website,translations.website,'website']
    ]){
      const url=trustedSocial(value,kind);
      if(!url)continue;
      const a=link(label,url,'directory-action-link');
      a.target='_blank';a.rel='noopener noreferrer';container.append(a);
    }
  }
  function contactLinks(container,seller){
    if(seller.phone&&/^\+?[0-9 ()-]{6,40}$/.test(seller.phone))
      container.append(link(translations.phone+': '+seller.phone,
        'tel:'+seller.phone.replace(/[^+0-9]/g,''),'directory-contact'));
    if(seller.email&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(seller.email))
      container.append(link(translations.email+': '+seller.email,
        'mailto:'+seller.email,'directory-contact'));
  }
  if(directory){
    const list=$('ng-directory-list'),status=$('ng-directory-status');
    const search=$('ng-directory-search'),wilaya=$('ng-directory-wilaya');
    let sellers=[];
    const render=()=>{
      list.replaceChildren();
      const query=search.value.trim().toLocaleLowerCase();
      const w=wilaya.value;
      const filtered=sellers.filter(s=>(!w||regionOf(s)===w)&&(!query||
        [s.name,locationOf(s)].join(' ').toLocaleLowerCase().includes(query)));
      for(const seller of filtered){
        const card=el('article',undefined,'directory-card');
        // Only the approved public cover URL is eligible for the decorative watermark.
        // A missing or revoked cover leaves the readable neutral card intact.
        const coverUrl=trustedImage(seller.coverUrl);
        if(coverUrl){
          const cover=publicMedia(coverUrl,'directory-card-cover','');
          cover.setAttribute('aria-hidden','true');
          cover.fetchPriority='low';
          card.append(cover);
        }
        const top=el('div',undefined,'directory-card-head');
        const logo=el('span',undefined,'directory-store-icon');
        logo.setAttribute('aria-hidden','true');logo.textContent='▦';
        const heading=el('div');
        heading.append(el('h3',seller.name));
        heading.append(el('p',locationOf(seller)||'Algérie'));
        const logoUrl=trustedImage(seller.logoUrl);
        if(logoUrl){
          const img=publicMedia(logoUrl,'directory-logo-image',seller.name);
          img.addEventListener('error',()=>{logo.textContent='▦'}, {once:true});
          logo.replaceChildren(img);
        }
        top.append(logo,heading);card.append(top);
        card.append(el('span',translations.approved,'directory-approved'));
        const actions=el('div',undefined,'directory-card-actions');
        actions.append(link(translations.view,storeUrl(seller.slug),'btn'));
        contactLinks(actions,seller);
        addPublicContactActions(actions,seller);
        card.append(actions);
        list.append(card);
      }
      status.textContent=filtered.length?'':sellers.length?translations.noMatch:translations.empty;
    };
    const init=async()=>{
      status.textContent=translations.loading;
      try{
        const data=await dataFrom('directory');
        if(!Array.isArray(data.distributors)||data.distributors.length>500)throw Error('Invalid');
        sellers=data.distributors.filter(s=>typeof s.slug==='string'&&
          /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s.slug)&&typeof s.name==='string');
        const regions=[...new Set(sellers.map(regionOf).filter(Boolean))].sort(
          (a,b)=>a.localeCompare(b,lang));
        for(const region of regions){
          const opt=el('option',region);opt.value=region;wilaya.append(opt);
        }
        render();
      }catch{list.replaceChildren();status.textContent=translations.unavailable;}
    };
    search.addEventListener('input',render);
    wilaya.addEventListener('change',render);
    init();
  }
  if(shop){
    const routeSlug=location.pathname.match(/^\/(?:fr|ar|en)\/boutique\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/)?.[1];
    const slug=new URL(window.location.href).searchParams.get('vendeur')||routeSlug||'';
    const name=$('ng-shop-title'),region=$('ng-shop-location'),
      contacts=$('ng-shop-contacts'),list=$('ng-shop-offers'),
      status=$('ng-shop-status');
    const init=async()=>{
      if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>90){
        status.textContent=translations.storeMissing;return;
      }
      status.textContent=translations.loading;
      let seller;
      try{
        const data=await dataFrom('directory');
        seller=data.distributors?.find(x=>x.slug===slug);
        if(!seller)throw Error('Unknown seller');
      }catch{
        status.textContent=translations.storeMissing;return;
      }
      name.textContent=seller.name;
      if(standalone){
        // Seller branding is projected from the approved directory only.
        const topName=$('ng-shop-top-name'),operator=$('ng-shop-operator');
        if(topName)topName.textContent=seller.name;
        if(operator)operator.textContent=seller.name;
        for(const a of document.querySelectorAll('[data-shop-lang]')){
          const language=a.dataset.shopLang;
          if(['fr','ar','en'].includes(language))
            a.href='/'+language+'/boutique/'+encodeURIComponent(seller.slug)+'/';
        }
      }
      const place=seller.shop||{};
      // Prefer the published store location over the legacy administrative
      // wilaya code. Do not show contradicting locations in the same header.
      const shopLocation=[place.commune,place.wilaya].filter(Boolean).join(' · ');
      region.textContent=shopLocation||locationOf(seller);
      const logoUrl=trustedImage(seller.logoUrl),coverUrl=trustedImage(seller.coverUrl);
      const brand=$('ng-shop-brand');
      brand.replaceChildren();
      if(logoUrl){
        brand.append(publicMedia(logoUrl,'shop-brand-logo',seller.name));
        if(standalone){
          const topLogo=$('ng-shop-top-logo');
          if(topLogo)topLogo.replaceChildren(publicMedia(logoUrl,'shop-top-logo-image',''));
        }
      }
      const cover=$('ng-shop-cover');
      cover.replaceChildren();
      if(coverUrl)cover.append(publicMedia(coverUrl,'shop-cover-image',seller.name));
      const description=(seller.description||{})[lang]||(seller.description||{}).fr||'';
      $('ng-shop-description').textContent=description;
      contactLinks(contacts,seller);
      for(const [value,label,kind]of [
        [seller.facebook,translations.facebook,'facebook'],[seller.website,translations.website,'website']
      ]){
        const safe=trustedSocial(value,kind);
        if(safe){const a=link(label,safe,'directory-contact');a.target='_blank';a.rel='noopener noreferrer';contacts.append(a)}
      }
      const phone=String(seller.whatsapp||'').replace(/[^0-9]/g,'');
      if(phone.length>=8&&phone.length<=15){
        const a=link(translations.whatsapp,'https://wa.me/'+phone,'directory-contact');
        a.target='_blank';a.rel='noopener noreferrer';contacts.append(a);
      }
      const baseAddress=String(place.address||'').trim();
      const parts=[baseAddress];
      for(const part of [place.commune,place.wilaya]){
        const text=String(part||'').trim();
        if(text&&!baseAddress.toLocaleLowerCase().includes(text.toLocaleLowerCase())
           &&!parts.some(x=>x.toLocaleLowerCase()===text.toLocaleLowerCase()))
          parts.push(text);
      }
      const address=parts.filter(Boolean).join(' · ');
      $('ng-shop-address').textContent=address;
      $('ng-shop-hours').textContent=place.hours?translations.hours+': '+place.hours:'';
      const directions=$('ng-shop-directions');
      const coords=validGps(place);
      directions.hidden=!coords;
      if(coords)directions.href='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(coords);
      else directions.removeAttribute('href');
      document.title=standalone
        ?seller.name+' · '+(lang==='ar'?'المتجر':lang==='en'?'Official store':'Boutique')
        :seller.name+' · NextGen Building Solutions';
      let items;
      try{
        const data=await dataFrom('public-catalogue');
        if(!Array.isArray(data.offers))throw Error('Unavailable');
        items=data.offers.filter(x=>x.seller?.slug===slug);
      }catch{status.textContent=translations.catalogueUnavailable;return;}
      // The static FENEK packshot map is generated from the very same
      // reviewed assets as the NextGen catalogue. Never substitute a packshot
      // from an unrelated brand or an unapproved user upload.
      let fenekPackshots={};
      try{
        const node=document.getElementById('ng-shop-fenek-visuals');
        const mapping=node?JSON.parse(node.textContent||'{}'):{};
        if(mapping&&typeof mapping==='object'&&!Array.isArray(mapping))
          fenekPackshots=mapping;
      }catch{/* A broken map must not block the public storefront. */}
      const brandSelect=$('ng-shop-brand-filter');
      brandSelect.closest('label').hidden=items.length===0;
      brandSelect.replaceChildren();
      const all=el('option',translations.allBrands);all.value='all';brandSelect.append(all);
      const fenek=el('option',translations.fenek);fenek.value='fenek';brandSelect.append(fenek);
      const brands=[...new Set(items.filter(x=>x.product?.type==='third_party').map(x=>x.product.brand||translations.other))].sort();
      for(const name of brands){const option=el('option',name);option.value='brand:'+name;brandSelect.append(option)}
      function renderOffers(){
        list.replaceChildren();
        const choice=brandSelect.value;
        const visible=items.filter(x=>choice==='all'||choice==='fenek'&&x.product?.type==='fenek'
          ||choice.startsWith('brand:')&&x.product?.type==='third_party'
            &&(x.product.brand||translations.other)===choice.slice(6));
        for(const item of visible){
        const product=item.product||{};
        const i18n=product.i18n||{};
        const localized=i18n[lang]||i18n[i18n.source_lang]||{};
        const localizedText=(key,fallback)=>typeof localized?.[key]==='string'
          &&localized[key].trim()?localized[key].trim():fallback||'';
        const card=el('article',undefined,'shop-offer-card');
        const label=product.type==='fenek'?product.reference
          :localizedText('name',product.name)||product.reference;
        const productImage=trustedImage(product.imageUrl);
        if(productImage)card.append(publicMedia(productImage,'shop-product-image',label||''));
        else if(product.type==='fenek'&&typeof product.productSlug==='string'
          &&Object.hasOwn(fenekPackshots,product.productSlug)){
          const path=fenekPackshots[product.productSlug];
          if(typeof path==='string'&&path.startsWith('/images/illustrations/produits/')
            &&/^[a-z0-9-]+[.]webp$/.test(path.slice('/images/illustrations/produits/'.length))){
            const img=el('img',undefined,'shop-product-image');
            img.src=path;img.alt=label||'';img.loading='lazy';img.decoding='async';
            img.addEventListener('error',()=>img.remove(),{once:true});
            card.append(img);
          }
        }
        card.append(el('h3',label||'FENEK'));
        if(product.range)card.append(el('p','FENEK '+product.range,'shop-product-range'));
        if(product.type==='third_party'){
          const packaging=localizedText('packaging',product.packaging);
          if(packaging)card.append(el('p',packaging,'shop-product-packaging'));
          const description=localizedText('description',product.description);
          if(description){
            const details=el('details',undefined,'shop-product-details');
            const summary=el('summary',lang==='ar'?'وصف المنتج':lang==='en'?'Product description':'Description du produit');
            const content=el('p',description,'shop-product-description');
            const actualLanguage=typeof localized.description==='string'&&localized.description.trim()
              ?lang:(i18n.source_lang||'fr');
            content.lang=actualLanguage;content.dir=actualLanguage==='ar'?'rtl':'ltr';
            details.append(summary,content);card.append(details);
          }
        }
        const money=Number(item.unitPriceDzd);
        const priced=!item.priceOnRequest&&item.unitPriceDzd!==null&&
          Number.isFinite(money)&&money>=0;
        const amount=priced?new Intl.NumberFormat(lang==='ar'?'ar-DZ':'fr-DZ',{
          minimumFractionDigits:2,maximumFractionDigits:2,
        }).format(money)+' DZD':translations.onRequest;
        card.append(el('p',translations.price+': '+amount));
        card.append(el('p',translations.stock+': '+
          (translations[item.stockStatus]||translations.on_request)));
        if(product.type==='fenek'&&typeof product.productSlug==='string'&&
          /^[a-z0-9-]+$/.test(product.productSlug)){
          const label=lang==='ar'?'الملف الفني':lang==='en'?'Product details':'Fiche produit';
          card.append(link(label,'/'+lang+'/catalogue/'+product.productSlug+'/','shop-product-link'));
        }
        list.append(card);
        }
        status.textContent=visible.length?'':translations.offersEmpty;
        status.classList.toggle('shop-empty-state',visible.length===0);
      }
      brandSelect.addEventListener('change',renderOffers);
      renderOffers();
    };
    init();
  }
})();
