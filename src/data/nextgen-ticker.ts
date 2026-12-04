import type { Lang } from './site';

/** Verified and dated APS editorial facts reviewed 2026-12-04. Bank quotes refreshed by CI. No visitor network requests. */
export type TickerCategory = 'btph' | 'economy' | 'innovation';
type RecordEntry = {
  id: string;
  category: TickerCategory;
  published: string;
  expires: string;
  source: string;
  sourceUrl: string; // Provenance only; NEVER emitted as a clickable site link.
  text: Record<Lang, string>;
};
const entries: RecordEntry[] = [
  {
    id:'tunisia-infrastructure-talks',category:'btph',published:'2026-12-03',expires:'2026-12-24',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mx7n1gm8-djellaoui-examine-la-cooperation-bilaterale-avec-le-ministre-tunisien-de-l-equipement-et-de-l-habitat',
    text:{fr:"Algérie–Tunisie : coopération en travaux publics et infrastructures examinée",ar:"الجزائر وتونس تبحثان التعاون في الأشغال العمومية والمنشآت القاعدية",en:"Algeria and Tunisia discuss public works and infrastructure cooperation"},
  },
  {
    id:'alger-urban-resilience',category:'btph',published:'2026-12-02',expires:'2026-12-23',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mx6b8jcp-lancement-d-un-projet-d-elaboration-d-une-strategie-de-renforcement-de-la-resilience-urbaine-de-la-wilaya-d-alger',
    text:{fr:"Alger : lancement d'un projet de stratégie de résilience urbaine",ar:"الجزائر العاصمة: إطلاق مشروع لإعداد استراتيجية تعزيز الصمود الحضري",en:"Algiers launches a project to develop an urban resilience strategy"},
  },
  {
    id:'aps-mx6at8ke',category:'btph',published:'2026-12-02',expires:'2026-12-23',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mx6at8ke-ouverture-de-la-3e-edition-du-salon-national-de-l-habitat-de-l-urbanisme-et-de-la-promotion-immobiliere',
    text:{fr:"Ouverture de la 3e édition du Salon national de l'habitat, de l'urbanisme et de la promotion immobilière",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Ouverture de la 3e édition du Salon national de l'habitat, de l'urbanisme et de la promotion immobilière",en:"APS headline in French: Ouverture de la 3e édition du Salon national de l'habitat, de l'urbanisme et de la promotion immobilière"},
  },
  {
    id:'annaba-port-update',category:'btph',published:'2026-12-02',expires:'2026-12-23',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mx5zadi4-djellaoui-preside-une-reunion-de-suivi-de-la-realisation-des-projets-d-infrastructures-portuaires',
    text:{fr:"Port phosphatier d'Annaba : point d'étape sur l'extension et le quai minéralier",ar:"ميناء عنابة الفوسفاتي: متابعة تقدم مشروع التوسعة والرصيف المعدني",en:"Annaba phosphate port: extension and mineral quay progress reviewed"},
  },
  {
    id:'aps-mx3cwi9l',category:'btph',published:'2026-11-30',expires:'2026-12-21',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mx3cwi9l-djellaoui-recoit-une-delegation-de-la-baii',
    text:{fr:"Djellaoui reçoit une délégation de la BAII",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Djellaoui reçoit une délégation de la BAII",en:"APS headline in French: Djellaoui reçoit une délégation de la BAII"},
  },
  {
    id:'eur-dzd',category:'economy',published:'2026-12-03',expires:'2026-12-10',source:'Banque d’Algérie',
    sourceUrl:'https://www.bank-of-algeria.dz/taux-de-change-journalier/',
    text:{fr:'EUR/DZD : 150,0683 DA, cotation officielle du 03/12',ar:'يورو/دينار: 150.0683 دج، السعر الرسمي 03/12',en:'EUR/DZD: 150.0683 DZD, official quotation 03 Dec'},
  },
  {
    id:'usd-dzd',category:'economy',published:'2026-12-03',expires:'2026-12-10',source:'Banque d’Algérie',
    sourceUrl:'https://www.bank-of-algeria.dz/taux-de-change-journalier/',
    text:{fr:'USD/DZD : 138,0255 DA, cotation officielle du 03/12',ar:'دولار/دينار: 138.0255 دج، السعر الرسمي 03/12',en:'USD/DZD: 138.0255 DZD, official quotation 03 Dec'},
  },
  {
    id:'sinaa-industry-innovation',category:'innovation',published:'2026-12-01',expires:'2026-12-22',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/industrieenergie-et-mines/mx4rfmvo-l-innovation-industrielle-au-c%C5%93ur-du-salon-sinaa-expo-industries-2026-d-alger',
    text:{fr:"SINAA Expo Industries 2026 : plus de 220 exposants et des innovations industrielles",ar:"معرض الصناعة SINAA 2026: أكثر من 220 عارضا وابتكارات صناعية",en:"SINAA Expo Industries 2026: over 220 exhibitors and industrial innovations"},
  },
];
const categories: Record<Lang,Record<TickerCategory,string>> = {
  fr:{btph:'BTPH',economy:'Économie',innovation:'Innovation'},
  ar:{btph:'البناء',economy:'الاقتصاد',innovation:'ابتكار'},
  en:{btph:'Construction',economy:'Economy',innovation:'Innovation'},
};
const labels:Record<Lang,{label:string;fallback:string}>={
  fr:{label:'Fil BTPH et économie — informations datées',fallback:'Informations en cours d’actualisation'},
  ar:{label:'شريط أخبار البناء والاقتصاد — معلومات مؤرخة',fallback:'يجري تحديث المعلومات'},
  en:{label:'Construction and economy — dated updates',fallback:'Information being updated'},
};
export const tickerRecords=entries; // Trusted editorial register, not sent as client JS.
export const tickerContent=Object.fromEntries((['fr','ar','en'] as const).map(lang=>[
  lang,{...labels[lang],items:entries.map(item=>({
    id:item.id,category:categories[lang][item.category],
    text:item.text[lang],source:item.source === 'APS' ? (lang === 'ar' ? 'وأج' : 'APS') : (lang === 'ar' ? 'بنك الجزائر' : lang === 'en' ? 'Bank of Algeria' : item.source),date:item.published,expires:item.expires,
  }))},
])) as Record<Lang,{label:string;fallback:string;items:{id:string;category:string;text:string;source:string;date:string;expires:string}[]}>;
