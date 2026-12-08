/* Invite completion: handle the access token in the URL fragment in memory,
   immediately remove the fragment, and never persist password/session. */
(() => {
  'use strict';
  const root = document.getElementById('site-distrib-activation');
  if (!root) return;
  const lang=['fr','ar','en'].includes(root.dataset.lang)?root.dataset.lang:'fr';
  const mode=root.dataset.mode==='admin' ? 'admin' : 'distributor';
  const copy={
    fr:{invalid:'Le lien est absent ou a expiré. Contactez NextGen pour une nouvelle invitation.',
      mismatch:'Les mots de passe ne correspondent pas.',
      weak:'Choisissez au moins 12 caractères.',
      loading:'Activation sécurisée en cours…',
      done:'Votre mot de passe est défini. Vous pouvez maintenant vous connecter.',
      denied:'Activation impossible. Vérifiez le lien ou contactez NextGen.'},
    ar:{invalid:'الرابط غير متوفر أو انتهت صلاحيته. اتصل بـ NextGen للحصول على دعوة جديدة.',
      mismatch:'كلمتا المرور غير متطابقتين.',weak:'اختر 12 حرفًا على الأقل.',
      loading:'جار التفعيل الآمن…',done:'تم تعيين كلمة المرور. يمكنك الآن تسجيل الدخول.',
      denied:'تعذر التفعيل. تحقق من الرابط أو اتصل بـ NextGen.'},
    en:{invalid:'Invitation link missing or expired. Contact NextGen for a new invite.',
      mismatch:'Passwords do not match.',weak:'Choose at least 12 characters.',
      loading:'Activating securely…',
      done:'Your password is set. You can now sign in.',
      denied:'Activation failed. Check the link or contact NextGen.'}
  }[lang];
  const $=id=>document.getElementById(id);
  let token=null,submitting=false,recovery=false;
  const raw=window.location.hash;
  // URL fragment is never sent to the origin; remove it before any API calls.
  window.history.replaceState(null,'',window.location.pathname);
  try {
    const params=new URLSearchParams(raw.startsWith('#')?raw.slice(1):'');
    const candidate=params.get('access_token');
    const type=params.get('type');
    if ((type==='invite'||type==='recovery') &&
        candidate&&candidate.length>=32&&candidate.length<=4096&&
        /^[A-Za-z0-9_.-]+$/.test(candidate)) { token=candidate; recovery=type==='recovery'; }
  }catch{/* malformed invitation link */}
  function message(value,error=false){
    const target=$('activation-message');
    target.textContent=value;
    target.dataset.error=String(error);
  }
  function clear(){
    token=null;
    $('activation-password').value='';
    $('activation-confirm').value='';
  }
  if(!token){
    message(copy.invalid,true);
    return;
  }
  $('activation-fields').hidden=false;
  $('activation-submit').addEventListener('click',async()=>{
    if(submitting||!token)return;
    const password=$('activation-password').value;
    if(password.length<12||password.length>128)return message(copy.weak,true);
    if(password!==$('activation-confirm').value)return message(copy.mismatch,true);
    submitting=true;$('activation-submit').disabled=true;
    message(copy.loading);
    try{
      // Recovery links authorize Supabase Auth to update only the token owner's password.
      // The API key below is public/publishable, not a server secret.
      const isRecovery=mode==='admin' && recovery;
      const endpoint=isRecovery
        ? 'https://wenydirqtmkywbxbxfal.supabase.co/auth/v1/user'
        : (mode==='admin' ? '/api/site-distrib/admin/activate' : '/api/site-distrib/activate');
      const response=await fetch(endpoint,{
        method:isRecovery?'PUT':'POST',
        headers:{
          authorization:'Bearer '+token,'content-type':'application/json',
          ...(isRecovery?{apikey:'sb_publishable_0XU4jGiknVn6hTV_AantTg_KzmpW7hb'}:{}),
        },
        body:JSON.stringify({password}),cache:'no-store',
        credentials:'omit',redirect:'error',
      });
      if(!response.ok)throw Error('Activation rejected');
      const data=await response.json();
      if(isRecovery ? !data?.id : !data?.ok)throw Error('Activation rejected');
      // Logout invalidates the one-time session refresh token where supported;
      // the access JWT is discarded locally immediately afterwards.
      try{
        await fetch('/api/site-distrib/logout',{
          method:'POST',headers:{authorization:'Bearer '+token},
          cache:'no-store',credentials:'omit',redirect:'error',
        });
      }catch{/* Always clear local token. */}
      clear();
      $('activation-fields').hidden=true;
      message(copy.done);
    }catch{
      clear();
      $('activation-fields').hidden=true;
      message(copy.denied,true);
    }finally{
      submitting=false;$('activation-submit').disabled=false;
    }
  });
  window.addEventListener('pagehide',clear);
})();
