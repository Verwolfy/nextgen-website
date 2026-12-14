import type { Lang } from './site';
import manualEntries from './fenek-v3-manuals.json';
import criticalEditorial from './fenek-critical-editorial.json';
import remainingEditorial from './fenek-remaining-editorial.json';

/**
 * Lot 127 — V3 product-by-product image QA, source: NEXTGEN_modes_emploi_V3.zip.
 * BROUILLON: trade illustrations only; never a certified FENEK TDS/SDS.
 * Only specifically reviewed references may use these images on the website.
 */
type Localized = Record<Lang,string>;
type ReviewStep = { title:Localized; description:Localized; image:number; icon:string };
export type ReviewedV3Guide = {
  code:string;
  slug:string;
  sprite:string;
  sha256:string;
  steps:ReviewStep[];
  status:'BROUILLON';
};
const l=(fr:string,ar:string,en:string):Localized=>({fr,ar,en});

const c1t:ReviewedV3Guide={
  code:'BOND-C1T',
  slug:'fenek-bond-c1t',
  sprite:'/images/illustrations/application-upgraded/fenek-bond-c1t-steps.webp',
  sha256:'dcb2ad187397ff0a8ae15b4ac316dfd2dc6b3596a06997b7ccfb4db060dc1fec',
  status:'BROUILLON',
  steps:[
    {image:1,icon:'brush',
      title:l('Nettoyer et vérifier le support','نظّف السطح وتأكد من سلامته واستوائه','Clean and inspect substrate'),
      description:l('Vérifier la cohésion et la planéité ; éliminer poussière et résidus.','فحص تماسك السطح واستوائه وإزالة الأتربة والبقايا.','Check soundness and flatness; remove dust and residues.')},
    {image:2,icon:'water',
      title:l("Préparer l’eau de gâchage","تحضير ماء الخلط","Prepare mixing water"),
      description:l("Verser dans un seau propre la quantité d’eau prévue par la fiche technique C1T ; porter les EPI adaptés pendant la préparation.","صب كمية ماء الخلط المحددة في النشرة الفنية لمنتج C1T في وعاء نظيف مع ارتداء معدات الوقاية المناسبة.","Pour the C1T technical-sheet quantity of water into a clean bucket; wear suitable protective equipment during preparation.")},
    {image:3,icon:'check',
      title:l("Malaxer jusqu’à obtenir une pâte homogène","خلط الملاط حتى يصبح متجانسًا","Mix to a uniform paste"),
      description:l("Incorporer progressivement la poudre à l’eau préparée et malaxer avec un mélangeur adapté selon la procédure C1T.","أضف المسحوق تدريجيًا إلى الماء المحضّر واخلط بأداة مناسبة وفق طريقة C1T.","Gradually add powder to the prepared water and use a suitable mixer, following the C1T procedure.")},
    {image:4,icon:'check',
      title:l("Contrôler la pâte préparée","فحص قوام اللاصق المحضّر","Check the prepared adhesive"),
      description:l("Observer sur la truelle la régularité et la tenue de la pâte, sans déduire de cette image une durée de repos ou un dosage.","افحص تجانس العجينة وتماسكها على المالج دون استنتاج مدة راحة أو جرعة من الصورة.","Inspect the paste on the trowel for uniformity and workability; the image does not establish resting time or mix ratio.")},
    {image:5,icon:'trowel',
      title:l('Étaler avec une spatule crantée','وزّع اللاصق بمالج مسنن','Spread with a notched trowel'),
      description:l('Utiliser le bord cranté pour former des sillons droits et parallèles dans un seul sens ; déplacer le carreau transversalement aux sillons et vérifier le transfert de colle.','استخدم الحافة المسننة لتشكيل خطوط مستقيمة متوازية باتجاه واحد، ثم حرّك البلاطة عموديًا على الخطوط وتحقق من تغطية اللاصق.','Comb with the notched edge in one direction to make straight, parallel ridges; move tiles perpendicular to the ridges and check adhesive transfer.')},
    {image:6,icon:'tile',
      title:l('Poser et presser les carreaux','ضع البلاط واضغطه جيدًا','Set and press tiles'),
      description:l('Respecter le temps ouvert confirmé par la FT ; contrôler planéité et couverture.','الالتزام بزمن الفتح المعتمد والتحقق من الاستواء والتغطية.','Observe validated open time and check flatness and tile-back coverage.')},
  ]
};

const c1te:ReviewedV3Guide={
  code:'BOND-C1TE',
  slug:'fenek-bond-c1te',
  sprite:'/images/illustrations/application-upgraded/fenek-bond-c1te-steps.webp',
  sha256:'41778fe0951f724d972f1d2b62e60d9d44df31fd18479ec565d31b13e0d82c43',
  status:'BROUILLON',
  steps:[
    {image:1,icon:'brush',
      title:l('Nettoyer et vérifier le support','نظّف السطح وتحقق من ثباته','Clean and inspect substrate'),
      description:l('Contrôler adhérence, propreté et planéité avant encollage.','التحقق من نظافة السطح وثباته واستوائه قبل الفرد.','Check that the substrate is sound, clean and flat.')},
    {image:2,icon:'water',
      title:l("Préparer l’eau de gâchage","تحضير ماء الخلط","Prepare mixing water"),
      description:l("Verser dans un seau propre la quantité d’eau prescrite par la fiche technique C1TE, en portant les EPI adaptés.","صب كمية الماء المحددة في النشرة الفنية لمنتج C1TE في وعاء نظيف مع معدات الوقاية المناسبة.","Pour the C1TE technical-sheet quantity of water into a clean bucket while using suitable PPE.")},
    {image:3,icon:'check',
      title:l("Ajouter la poudre et malaxer","إضافة المسحوق والخلط","Add powder and mix"),
      description:l("Introduire progressivement la poudre dans l’eau préparée, puis utiliser un malaxeur adapté pour homogénéiser la pâte.","أضف المسحوق تدريجيًا إلى ماء الخلط المحضّر ثم اخلط بأداة مناسبة حتى تتجانس العجينة.","Add powder gradually to the prepared water, then use a suitable mixer until the paste is uniform.")},
    {image:4,icon:'check',
      title:l("Contrôler la pâte préparée","فحص قوام اللاصق المحضّر","Check the prepared adhesive"),
      description:l("Observer sur la truelle la régularité et la tenue de la pâte, sans déduire de cette image une durée de repos ou un dosage.","افحص تجانس العجينة وتماسكها على المالج دون استنتاج مدة راحة أو جرعة من الصورة.","Inspect the paste on the trowel for uniformity and workability; the image does not establish resting time or mix ratio.")},
    {image:5,icon:'trowel',
      title:l('Étaler avec une spatule crantée','وزّع اللاصق بمالج مسنن','Spread with a notched trowel'),
      description:l('Peigner avec le bord cranté dans un seul sens en sillons droits et parallèles ; déplacer le carreau transversalement et contrôler la couverture.','مشّط اللاصق بالحافة المسننة في اتجاه واحد بخطوط مستقيمة متوازية، وحرّك البلاطة عرضيًا وتحقق من تغطية اللاصق.','Comb in one direction using the notched edge to make straight, parallel ridges; shift tiles across the ridges and check coverage.')},
    {image:6,icon:'tile',
      title:l('Poser avant la fin du temps ouvert','اضغط البلاط قبل انتهاء الزمن المفتوح','Set tiles within the open time'),
      description:l('Respecter le temps ouvert réellement validé pour C1TE ; presser et contrôler la couverture.','التزم بزمن الفتح المعتمد لهذا المرجع واضغط البلاط وتحقق من التغطية.','Set and press within the approved C1TE open time; inspect tile-back coverage.')},
  ]
};

/**
 * C2FT / C1TE: the original SOURCE illustrations have strictly identical RGB pixels
 * in rows [0..1589] of every 2048×2048 PNG; only the embedded AR/FR captions
 * (from row 1590) differ. Proof: SHA-256 of concatenated six RGB crops:
 * 6ea7fb90b80a57a5b0f293ba95e79afea2063765d5e2601563ca974758c0d321.
 * The source archive is kept for provenance; the current published six-panel
 * WebP has a distinct correctly oriented combing photo in stage 5. Captions are
 * product-specific and match each observed stage. Do not revert to the original
 * duplicated SOURCE images. Historical note from the binary upload is available. Never infer C2FT working times.
 */
// Editorial overlay for C2FT: align captions to actual existing panel contents.
// Source descriptions/titles in fenek-v3-manuals.json remain unchanged for provenance.
const c2ft:ReviewedV3Guide={
 code:'BOND-C2FT',
 slug:'fenek-bond-c2ft',
 sprite:'/images/illustrations/application-upgraded/fenek-bond-c2ft-steps.webp',
 sha256:'7e06d405f61db7ca4e3ca42fa5e0e1acd249972dc7e44ea24f57f6f1619d42a0',
 status:'BROUILLON',
 steps:[
  {image:1,icon:'brush',
    title:l('Nettoyer et vérifier le support','تنظيف السطح والتحقق من صلابته واستوائه','Clean and inspect the substrate'),
    description:l('Éliminer poussières et résidus ; vérifier la cohésion et la planéité du support. Porter les protections adaptées avant de manipuler le mortier.','إزالة الأتربة والبقايا وفحص تماسك السطح واستوائه. ارتداء معدات الوقاية المناسبة قبل التعامل مع الملاط.','Remove dust and loose residues; check substrate soundness and flatness. Wear suitable protective equipment before handling mortar.')},
  {image:2,icon:'water',
    title:l('Incorporer la poudre à l’eau préparée','إضافة المسحوق إلى ماء الخلط المُحضَّر','Add powder to the prepared mixing water'),
    description:l('Préparer la quantité d’eau indiquée dans la fiche technique applicable, puis verser progressivement la poudre dans le seau propre.','تحضير كمية الماء المحددة في النشرة الفنية المعتمدة، ثم إضافة المسحوق تدريجياً إلى الوعاء النظيف.','Prepare the quantity of water specified in the applicable technical sheet, then gradually add the powder to the clean mixing bucket.')},
  {image:3,icon:'check',
    title:l('Malaxer jusqu’à homogénéité','خلط الملاط حتى يصبح متجانساً','Mix to a uniform consistency'),
    description:l('Malaxer avec un outil adapté pour obtenir une pâte homogène, en respectant la méthode et les délais propres au C2FT.','اخلط باستخدام أداة مناسبة للحصول على عجينة متجانسة، مع احترام طريقة التحضير والأوقات المحددة للمنتج C2FT.','Use a suitable mixer to obtain a uniform paste, following the C2FT-specific method and timing.')},
  {image:4,icon:'check',
    title:l('Contrôler la pâte préparée','التحقق من قوام اللاصق المحضّر','Check the prepared adhesive'),
    description:l('Vérifier visuellement une pâte homogène et utilisable sans inventer de valeur de consistance ; respecter la méthode de préparation propre au C2FT.','تحقق بصرياً من تجانس معجون اللاصق وصلاحيته للاستعمال دون افتراض قيم غير مقاسة، مع اتباع طريقة تحضير C2FT.','Visually check a uniform, workable adhesive without inventing consistency values; follow the C2FT preparation method.')},
  {image:5,icon:'trowel',
    title:l('Peigner la colle avec une spatule crantée','تمشيط اللاصق بمالج مسنن','Comb adhesive using a notched trowel'),
    description:l('Engager la colle avec la face lisse, puis peigner au bord cranté réellement en contact, en sillons droits et parallèles dans un seul sens.','افرد اللاصق بالحافة الملساء أولاً ثم مشّطه بالحافة المسننة الملامسة للمادة بخطوط مستقيمة متوازية وفي اتجاه واحد.','Key in adhesive with the flat edge, then comb with the notched edge in actual contact, creating straight parallel ridges in a single direction.')},
  {image:6,icon:'tile',
    title:l('Poser, presser et contrôler les carreaux','تركيب البلاط والضغط عليه والتحقق منه','Set, press and check the tiles'),
    description:l('Poser sur la colle fraîche, presser et déplacer les carreaux transversalement aux sillons pour les écraser ; contrôler l’alignement et le transfert de colle.','ضع البلاط في اللاصق الطري واضغط عليه وحركه عمودياً على الخطوط لدمجها، ثم تحقق من المحاذاة وانتقال اللاصق.','Set tiles in fresh adhesive, press and shift them across the ridges to collapse them, then check alignment and adhesive transfer.')}

 ]
};

const reviewed:Readonly<Record<string,ReviewedV3Guide>>=Object.freeze((()=>{
  const all:Record<string,ReviewedV3Guide>={'BOND-C1T':c1t,'BOND-C1TE':c1te,'BOND-C2FT':c2ft};
  const seen=new Set<string>();
  for(const entry of manualEntries){
    if(seen.has(entry.code) || !/^[A-Z][A-Z0-9-]+$/.test(entry.code) || !/^fenek-[a-z0-9-]+$/.test(entry.slug))
      throw Error('Invalid or duplicate V3 reference '+entry.code+'/'+entry.slug);
    seen.add(entry.code);
    if(entry.status!=='BROUILLON' || entry.steps.length!==6 || entry.steps.some((step,i)=>step.image!==i+1))
      throw Error('Incorrect V3 source sequence '+entry.code);
    // Preserve the original approved-for-editorial-display C1T and C1TE assets.
    if(entry.code==='BOND-C1T' || entry.code==='BOND-C1TE' || entry.code==='BOND-C2FT') continue;
    all[entry.code]={
      code:entry.code,slug:entry.slug,sprite:entry.sprite,sha256:entry.sha256,
      status:'BROUILLON',
      steps:entry.steps.map((step)=>({
        image:step.image,icon:'check',title:step.title,
        // Retain source captions in the immutable archive, not in public output.
        description:step.description.fr.startsWith('Schéma') && step.description.fr.includes('FDS FENEK')
          ? {fr:'',ar:'',en:''}
          : step.description
      }))
    };
  }
  // Editorial corrections for six critical reference-specific sprites.
  // The original six-stage source archive remains immutable and auditable.
  const localizedEditorial=criticalEditorial as Record<string,{steps:Array<{title:Localized;description:Localized}>}>;
  for(const [code,override] of Object.entries(localizedEditorial)){
    const original=all[code];
    if(!original || override.steps.length!==6 ||
       override.steps.some((x)=>!x.title.fr || !x.title.ar || !x.title.en ||
                                   !x.description.fr || !x.description.ar || !x.description.en))
      throw Error('Incomplete FENEK critical storyboard '+code);
    all[code]={
      ...original,
      steps:override.steps.map((step,i)=>({
        image:i+1,icon:original.steps[i].icon,title:step.title,description:step.description
      }))
    };
  }
  // The 43 remaining photographs retain their immutable source titles in the
  // archive; only the public captions are corrected where a depicted action
  // differed from the draft title. Each action has FR/AR/EN + a safety-aware note.
  type EditorialAction={title:Localized;description:Localized};
  const remainingActions=remainingEditorial.actions as Record<string,EditorialAction>;
  const remainingMap=remainingEditorial.products as Record<string,Record<string,string>>;
  if(Object.keys(remainingMap).length!==43)
    throw Error('Expected exactly 43 remaining FENEK editorial mappings');
  for(const [code,overrides] of Object.entries(remainingMap)){
    const original=all[code];
    if(!original||Object.keys(overrides).some(key=>!['1','2','3','4','5','6'].includes(key)))
      throw Error('Unknown FENEK remaining storyboard '+code);
    all[code]={...original,steps:original.steps.map((step,i)=>{
      const actionId=overrides[String(i+1)];
      if(!actionId)return step;
      const action=remainingActions[actionId];
      if(!action || ['fr','ar','en'].some(lang=>!action.title[lang as Lang] || !action.description[lang as Lang]))
        throw Error('Incomplete FENEK action '+code+'/'+(i+1));
      return {...step,title:action.title,description:action.description};
    })};
  }
  if(seen.size!==50 || Object.keys(all).length!==50)
    throw Error('V3 source catalogue is incomplete; expected exactly 50 distinct references');
  return all;
})());
export function reviewedV3GuideFor(code:string,slug:string):ReviewedV3Guide|null{
  const guide=reviewed[code];
  if(!guide)return null;
  if(guide.slug!==slug || guide.code!==code)
    throw Error('V3 illustration/product mismatch: '+code+'/'+slug);
  if(guide.steps.length!==6 || guide.steps.some((s,i)=>s.image!==i+1))
    throw Error('Invalid V3 step sequence for '+code);
  return guide;
}
