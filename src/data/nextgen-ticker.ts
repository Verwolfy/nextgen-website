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
    id:'alger-urban-resilience',category:'btph',published:'2026-12-02',expires:'2026-12-23',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mx6b8jcp-lancement-d-un-projet-d-elaboration-d-une-strategie-de-renforcement-de-la-resilience-urbaine-de-la-wilaya-d-alger',
    text:{fr:"Alger : lancement d'un projet de stratégie de résilience urbaine",ar:"الجزائر العاصمة: إطلاق مشروع لإعداد استراتيجية تعزيز الصمود الحضري",en:"Algiers launches a project to develop an urban resilience strategy"},
  },
  {
    id:'annaba-port-update',category:'btph',published:'2026-12-02',expires:'2026-12-23',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mx5zadi4-djellaoui-preside-une-reunion-de-suivi-de-la-realisation-des-projets-d-infrastructures-portuaires',
    text:{fr:"Port phosphatier d'Annaba : point d'étape sur l'extension et le quai minéralier",ar:"ميناء عنابة الفوسفاتي: متابعة تقدم مشروع التوسعة والرصيف المعدني",en:"Annaba phosphate port: extension and mineral quay progress reviewed"},
  },
  {
    id:'tunisia-infrastructure-talks',category:'btph',published:'2026-12-03',expires:'2026-12-24',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mx7n1gm8-djellaoui-examine-la-cooperation-bilaterale-avec-le-ministre-tunisien-de-l-equipement-et-de-l-habitat',
    text:{fr:"Algérie–Tunisie : coopération en travaux publics et infrastructures examinée",ar:"الجزائر وتونس تبحثان التعاون في الأشغال العمومية والمنشآت القاعدية",en:"Algeria and Tunisia discuss public works and infrastructure cooperation"},
  },
  {
    id:'alger-development-projects',category:'btph',published:'2026-12-03',expires:'2026-12-24',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/algerie/developpement/mx7bw763-la-mise-en-%C5%93uvre-des-programmes-de-developpement-au-centre-d-une-reunion-du-conseil-executif',
    text:{fr:"Wilaya d'Alger : suivi de l'avancement des programmes de développement",ar:"ولاية الجزائر: متابعة تقدم تنفيذ برامج التنمية",en:"Algiers province reviews progress on development programmes"},
  },
  {
    id:'roads-airports-review',category:'btph',published:'2026-11-29',expires:'2026-12-20',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mx2a7gm9-djellaoui-preside-une-reunion-d-evaluation',
    text:{fr:"Réseau routier et aéroports : évaluation des programmes d'entretien et de développement",ar:"الطرق والمطارات: تقييم برامج الصيانة والتطوير",en:"Road and airport maintenance and development programmes reviewed"},
  },
  {
    id:'eur-dzd',category:'economy',published:'2026-12-02',expires:'2026-12-09',source:'Banque d’Algérie',
    sourceUrl:'https://www.bank-of-algeria.dz/taux-de-change-journalier/',
    text:{fr:'EUR/DZD : 150,1317 DA, cotation officielle du 02/12',ar:'يورو/دينار: 150.1317 دج، السعر الرسمي 02/12',en:'EUR/DZD: 150.1317 DZD, official quotation 02 Dec'},
  },
  {
    id:'usd-dzd',category:'economy',published:'2026-12-02',expires:'2026-12-09',source:'Banque d’Algérie',
    sourceUrl:'https://www.bank-of-algeria.dz/taux-de-change-journalier/',
    text:{fr:'USD/DZD : 137,5966 DA, cotation officielle du 02/12',ar:'دولار/دينار: 137.5966 دج، السعر الرسمي 02/12',en:'USD/DZD: 137.5966 DZD, official quotation 02 Dec'},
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
