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
    id:'aps-mxlz3pqq',category:'btph',published:'2026-12-13',expires:'2027-01-03',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mxlz3pqq-forte-affluence-au-14e-salon-international-de-la-promotion-immobiliere-des-logements-intelligents-et-de-la-decoration-elogia',
    text:{fr:"Forte affluence au 14e Salon international de la promotion immobilière, des logements intelligents et de la décoration \"Elogia\"",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Forte affluence au 14e Salon international de la promotion immobilière, des logements intelligents et de la décoration \"Elogia\"",en:"APS headline in French: Forte affluence au 14e Salon international de la promotion immobilière, des logements intelligents et de la décoration \"Elogia\""},
  },
  {
    id:'aps-mxkrz3mm',category:'btph',published:'2026-12-12',expires:'2027-01-02',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/algerie/developpement/mxkrz3mm-boudjemaa-s-enquiert-de-l-etat-d-avancement-du-projet-de-la-cour-de-justice',
    text:{fr:"Boudjemaa s’enquiert de l’état d'avancement du projet de la Cour de justice",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Boudjemaa s’enquiert de l’état d'avancement du projet de la Cour de justice",en:"APS headline in French: Boudjemaa s’enquiert de l’état d'avancement du projet de la Cour de justice"},
  },
  {
    id:'aps-mxkr9ol2',category:'btph',published:'2026-12-12',expires:'2027-01-02',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/algerie/developpement/mxkr9ol2-bouzegza-supervise-la-mise-en-service-du-systeme-de-traitement-tertiaire-de-la-step-de-guelma',
    text:{fr:"Bouzegza supervise la mise en service du système de traitement tertiaire de la STEP de Guelma",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Bouzegza supervise la mise en service du système de traitement tertiaire de la STEP de Guelma",en:"APS headline in French: Bouzegza supervise la mise en service du système de traitement tertiaire de la STEP de Guelma"},
  },
  {
    id:'aps-mxkn7zsa',category:'btph',published:'2026-12-12',expires:'2027-01-02',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mxkn7zsa-djellaoui-ordonne-d-intensifier-les-interventions-et-d-accelerer-les-travaux',
    text:{fr:"Djellaoui ordonne d'intensifier les interventions et d'accélérer les travaux",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Djellaoui ordonne d'intensifier les interventions et d'accélérer les travaux",en:"APS headline in French: Djellaoui ordonne d'intensifier les interventions et d'accélérer les travaux"},
  },
  {
    id:'aps-mxkm9ydo',category:'btph',published:'2026-12-12',expires:'2027-01-02',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mxkm9ydo-l-algerie-prend-part-aux-travaux-de-la-78e-session-du-clrt-a-n-djamena',
    text:{fr:"L'Algérie prend part aux travaux de la 78e session du CLRT à N'Djamena",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: L'Algérie prend part aux travaux de la 78e session du CLRT à N'Djamena",en:"APS headline in French: L'Algérie prend part aux travaux de la 78e session du CLRT à N'Djamena"},
  },
  {
    id:'eur-dzd',category:'economy',published:'2026-12-11',expires:'2026-12-18',source:'Banque d’Algérie',
    sourceUrl:'https://www.bank-of-algeria.dz/taux-de-change-journalier/',
    text:{fr:'EUR/DZD : 150,2002 DA, cotation officielle du 11/12',ar:'يورو/دينار: 150.2002 دج، السعر الرسمي 11/12',en:'EUR/DZD: 150.2002 DZD, official quotation 11 Dec'},
  },
  {
    id:'usd-dzd',category:'economy',published:'2026-12-11',expires:'2026-12-18',source:'Banque d’Algérie',
    sourceUrl:'https://www.bank-of-algeria.dz/taux-de-change-journalier/',
    text:{fr:'USD/DZD : 138,6954 DA, cotation officielle du 11/12',ar:'دولار/دينار: 138.6954 دج، السعر الرسمي 11/12',en:'USD/DZD: 138.6954 DZD, official quotation 11 Dec'},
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
