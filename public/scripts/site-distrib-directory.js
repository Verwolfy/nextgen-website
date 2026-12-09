/* NextGen public distribution directory and storefront.
 * Reads approved seller projections only; never touches ERP clients or Auth.
 */
(() => {
  'use strict';
  const directory=document.getElementById('ng-public-distributors');
  const shop=document.getElementById('ng-public-shop');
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
      phone:'Téléphone',email:'E-mail',location:'Localisation',offer:'Références disponibles'},
    ar:{loading:'جارٍ البحث عن الموزعين المعتمدين…',unavailable:'قائمة الشركاء غير متاحة حالياً.',
      empty:'لا يوجد موزعون معتمدون معروضون حالياً. تواصل مع NextGen للمساعدة.',
      noMatch:'لا يوجد موزعون يطابقون البحث.',
      approved:'شريك معتمد من NextGen',view:'زيارة المتجر',all:'كل الولايات',
      storeMissing:'هذا الموزع غير متاح في الدليل.',
      offersEmpty:'لا توجد عروض منشورة لهذا الموزع حالياً.',
      catalogueUnavailable:'العروض التجارية غير متاحة حالياً.',
      onRequest:'السعر عند الطلب',price:'السعر',stock:'التوفر',
      in_stock:'متوفر',out_of_stock:'نفد المخزون',on_request:'يؤكد عند الطلب',
      phone:'الهاتف',email:'البريد الإلكتروني',location:'الموقع',offer:'المنتجات المتوفرة'},
    en:{loading:'Finding approved partners…',unavailable:'The partner directory is temporarily unavailable.',
      empty:'No approved distributors are currently listed. Contact NextGen for assistance.',
      noMatch:'No distributor matches your search.',
      approved:'Approved NextGen partner',view:'View store',all:'All wilayas',
      storeMissing:'This distributor is not available in the directory.',
      offersEmpty:'This distributor has no published offers at present.',
      catalogueUnavailable:'Commercial offers are not available at present.',
      onRequest:'Price on request',price:'Price',stock:'Availability',
      in_stock:'In stock',out_of_stock:'Out of stock',on_request:'Check availability',
      phone:'Phone',email:'Email',location:'Location',offer:'Available references'},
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
  const locationOf=s=>[s.commune,s.wilaya].filter(Boolean).join(' · ');
  const storeUrl=s=>'/'+lang+'/distributeurs/boutique/?vendeur='+encodeURIComponent(s);
  function link(label,href,css){
    const a=el('a',label,css);a.href=href;return a;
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
      const filtered=sellers.filter(s=>(!w||s.wilaya===w)&&(!query||
        [s.name,s.wilaya,s.commune].join(' ').toLocaleLowerCase().includes(query)));
      for(const seller of filtered){
        const card=el('article',undefined,'directory-card');
        const top=el('div',undefined,'directory-card-head');
        const logo=el('span',undefined,'directory-store-icon');
        logo.setAttribute('aria-hidden','true');logo.textContent='▦';
        const heading=el('div');
        heading.append(el('h3',seller.name));
        heading.append(el('p',locationOf(seller)||'Algérie'));
        top.append(logo,heading);card.append(top);
        card.append(el('span',translations.approved,'directory-approved'));
        const actions=el('div',undefined,'directory-card-actions');
        actions.append(link(translations.view,storeUrl(seller.slug),'btn'));
        contactLinks(actions,seller);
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
        const regions=[...new Set(sellers.map(x=>x.wilaya).filter(Boolean))].sort(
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
    const slug=new URL(window.location.href).searchParams.get('vendeur')||'';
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
      region.textContent=locationOf(seller);
      contactLinks(contacts,seller);
      document.title=seller.name+' · NextGen Building Solutions';
      let items;
      try{
        const data=await dataFrom('public-catalogue');
        if(!Array.isArray(data.offers))throw Error('Unavailable');
        items=data.offers.filter(x=>x.seller?.slug===slug);
      }catch{status.textContent=translations.catalogueUnavailable;return;}
      list.replaceChildren();
      for(const item of items){
        const product=item.product||{};
        const card=el('article',undefined,'shop-offer-card');
        const label=product.type==='fenek'?product.reference:product.name||product.reference;
        card.append(el('h3',label||'FENEK'));
        if(product.range)card.append(el('p','FENEK '+product.range,'shop-product-range'));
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
      status.textContent=items.length?'':translations.offersEmpty;
    };
    init();
  }
})();
