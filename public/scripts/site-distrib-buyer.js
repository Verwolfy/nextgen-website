/* NextGen buyer pilot: read-only offer discovery and ephemeral local basket.
 * No credentials, storage, tracking, payment or order creation.
 */
(() => {
  'use strict';
  const root=document.getElementById('ng-buyer-catalogue');
  if(!root)return;
  const lang=root.dataset.lang;
  const $=id=>document.getElementById(id);
  const t=JSON.parse($('ng-buyer-copy').textContent);
  const list=$('ng-buyer-products');
  const basket=$('ng-buyer-items');
  const chosen=new Map();
  let offers=[];
  function node(tag,text,css) {
    const n=document.createElement(tag);
    if(text!==undefined)n.textContent=String(text);
    if(css)n.className=css;
    return n;
  }
  function money(amount) {
    const x=Number(amount);
    return Number.isFinite(x)
      ?new Intl.NumberFormat(lang==='ar'?'ar-DZ':lang==='en'?'en-DZ':'fr-DZ',
        {maximumFractionDigits:2,minimumFractionDigits:2}).format(x)
      :t.onRequest;
  }
  function renderBasket() {
    $('ng-buyer-preview-status').textContent='';
    basket.replaceChildren();
    let total=0,hasUnknownPrice=false;
    for(const [id,qty] of chosen) {
      const offer=offers.find(x=>x.offerId===id);
      if(!offer)continue;
      const price=Number(offer.unitPriceDzd);
      if(offer.priceOnRequest||offer.unitPriceDzd===null||!Number.isFinite(price))hasUnknownPrice=true;
      else total+=price*qty;
      const product=offer.product;
      const title=product.name||product.reference||'—';
      const row=node('div',offer.seller.name+' · '+title+' × '+qty,'buyer-entry');
      const remove=node('button',lang==='ar'?'حذف':lang==='en'?'Remove':'Retirer','btn btn-outline');
      remove.type='button';
      remove.addEventListener('click',()=>{chosen.delete(id);renderBasket();});
      row.append(remove);basket.append(row);
    }
    $('ng-buyer-basket-empty').hidden=chosen.size>0;
    $('ng-buyer-total').textContent=money(total)+(hasUnknownPrice?' + '+t.onRequest:'');
  }
  function render() {
    list.replaceChildren();
    $('ng-buyer-empty').hidden=offers.length!==0;
    for(const offer of offers) {
      const card=node('article',undefined,'buyer-card');
      const product=offer.product;
      card.append(node('h3',product.name||product.reference||'—'));
      card.append(node('p',t.seller+' : '+offer.seller.name+' · '+offer.seller.wilaya));
      card.append(node('p',t.price+' : '+(offer.priceOnRequest?t.onRequest:money(offer.unitPriceDzd))));
      card.append(node('p',t.stock+' : '+offer.stockStatus));
      const label=node('label',t.quantity);
      const input=node('input');
      const minimum=Math.max(1,Math.ceil(Number(offer.minimumQuantity)||1));
      input.type='number';input.min=String(minimum);input.max='10000';input.step='1';input.value=String(minimum);
      label.append(input);
      card.append(label);
      const add=node('button',t.add,'btn');
      add.type='button';
      add.addEventListener('click',()=>{
        const qty=Number(input.value);
        if(!Number.isSafeInteger(qty)||qty<minimum||qty>10000)return;
        chosen.set(offer.offerId,qty);
        renderBasket();
      });
      card.append(add);
      list.append(card);
    }
  }
  async function init() {
    $('ng-buyer-status').textContent='';
    try {
      const response=await fetch('/api/site-distrib/public-catalogue',{
        method:'GET',credentials:'omit',cache:'no-store',redirect:'error',
      });
      if(!response.ok)throw Error('Unavailable');
      const data=await response.json();
      if(data?.ok!==true||!Array.isArray(data.offers))throw Error('Invalid');
      offers=data.offers;
      render();
    }catch{
      offers=[];
      render();
      $('ng-buyer-status').textContent=t.loadError;
    }
  }
  $('ng-buyer-verify').addEventListener('click',async()=>{
    const status=$('ng-buyer-preview-status');
    status.textContent='';
    if(chosen.size===0)return status.textContent=t.cartEmpty;
    if($('ng-buyer-wilaya').value.trim().length<2)return status.textContent=t.rejected;
    const button=$('ng-buyer-verify');
    button.disabled=true;
    try{
      const body={
        items:[...chosen].map(([offerId,quantity])=>({offerId,quantity})),
        wilaya:$('ng-buyer-wilaya').value.trim(),
        commune:$('ng-buyer-commune').value.trim(),
        deliveryMethod:$('ng-buyer-delivery-method').value,
      };
      const response=await fetch('/api/site-distrib/quote-preview',{
        method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
        headers:{'content-type':'application/json'},body:JSON.stringify(body),
      });
      const data=await response.json();
      if(!response.ok||data?.ok!==true||data?.previewOnly!==true||data?.orderCreated!==false)
        throw Error('Preview rejected');
      status.textContent=t.verified+' · '+data.seller.name+' · '+
        t.total+' : '+money(data.totalKnownDzd)+
        (data.hasRequestPrice?' + '+t.onRequest:'');
    }catch{
      status.textContent=t.rejected;
    }finally{button.disabled=false;}
  });
  window.addEventListener('pagehide',()=>chosen.clear());
  init();
})();
