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
    id:'aps-mxri56ax',category:'btph',published:'2026-12-17',expires:'2027-01-07',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/algerie/developpement/mxri56ax-les-programmes-de-logement-au-centre-d-une-reunion-du-conseil-executif',
    text:{fr:"Les programmes de logement au centre d'une réunion du Conseil exécutif",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Les programmes de logement au centre d'une réunion du Conseil exécutif",en:"APS headline in French: Les programmes de logement au centre d'une réunion du Conseil exécutif"},
  },
  {
    id:'aps-mxqh1siu',category:'btph',published:'2026-12-16',expires:'2027-01-06',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/algerie/developpement/mxqh1siu-tourisme-a-aflou-d-importantes-potentialites-aux-perspectives-prometteuses',
    text:{fr:"Tourisme à Aflou: d'importantes potentialités aux perspectives prometteuses",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Tourisme à Aflou: d'importantes potentialités aux perspectives prometteuses",en:"APS headline in French: Tourisme à Aflou: d'importantes potentialités aux perspectives prometteuses"},
  },
  {
    id:'aps-mxp1ur3w',category:'btph',published:'2026-12-15',expires:'2027-01-05',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/algerie/developpement/mxp1ur3w-sayoud-et-rabehi-examinent-les-projets-d-amenagement-de-la-baie-d-alger',
    text:{fr:"Sayoud et Rabehi examinent les projets d'aménagement de la baie d'Alger",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Sayoud et Rabehi examinent les projets d'aménagement de la baie d'Alger",en:"APS headline in French: Sayoud et Rabehi examinent les projets d'aménagement de la baie d'Alger"},
  },
  {
    id:'aps-mxp1in4k',category:'btph',published:'2026-12-15',expires:'2027-01-05',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mxp1in4k-installation-d-un-comite-de-pilotage-pour-le-suivi-de-la-realisation-de-la-ligne-ferroviaire-laghouat-tamanrasset',
    text:{fr:"Installation d'un comité de pilotage pour le suivi de la réalisation de la ligne ferroviaire Laghouat-Tamanrasset",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Installation d'un comité de pilotage pour le suivi de la réalisation de la ligne ferroviaire Laghouat-Tamanrasset",en:"APS headline in French: Installation d'un comité de pilotage pour le suivi de la réalisation de la ligne ferroviaire Laghouat-Tamanrasset"},
  },
  {
    id:'aps-mxnl5lng',category:'btph',published:'2026-12-14',expires:'2027-01-04',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mxnl5lng-poursuite-de-la-dynamique-de-realisation-et-reception-de-nombreux-grands-projets-en-2027',
    text:{fr:"Poursuite de la dynamique de réalisation et réception de nombreux grands projets en 2027",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Poursuite de la dynamique de réalisation et réception de nombreux grands projets en 2027",en:"APS headline in French: Poursuite de la dynamique de réalisation et réception de nombreux grands projets en 2027"},
  },
  {
    id:'eur-dzd',category:'economy',published:'2026-12-17',expires:'2026-12-24',source:'Banque d’Algérie',
    sourceUrl:'https://www.bank-of-algeria.dz/taux-de-change-journalier/',
    text:{fr:'EUR/DZD : 150,0434 DA, cotation officielle du 17/12',ar:'يورو/دينار: 150.0434 دج، السعر الرسمي 17/12',en:'EUR/DZD: 150.0434 DZD, official quotation 17 Dec'},
  },
  {
    id:'usd-dzd',category:'economy',published:'2026-12-17',expires:'2026-12-24',source:'Banque d’Algérie',
    sourceUrl:'https://www.bank-of-algeria.dz/taux-de-change-journalier/',
    text:{fr:'USD/DZD : 139,7833 DA, cotation officielle du 17/12',ar:'دولار/دينار: 139.7833 دج، السعر الرسمي 17/12',en:'USD/DZD: 139.7833 DZD, official quotation 17 Dec'},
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
