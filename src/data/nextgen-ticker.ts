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
    id:'aps-mxnf7oqu',category:'btph',published:'2026-12-14',expires:'2027-01-04',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mxnf7oqu-pres-de-60-000-visiteurs-au-salon-international-de-la-promotion-immobiliere-et-de-l-habitat-moderne',
    text:{fr:"Près de 60.000 visiteurs au Salon international de la promotion immobilière et de l’habitat moderne",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Près de 60.000 visiteurs au Salon international de la promotion immobilière et de l’habitat moderne",en:"APS headline in French: Près de 60.000 visiteurs au Salon international de la promotion immobilière et de l’habitat moderne"},
  },
  {
    id:'aps-mxne5bdr',category:'btph',published:'2026-12-14',expires:'2027-01-04',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mxne5bdr-un-programme-d-extension-du-reseau-national-a-pres-de-10-000-km',
    text:{fr:"Un programme d'extension du réseau national à près de 10.000 km",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Un programme d'extension du réseau national à près de 10.000 km",en:"APS headline in French: Un programme d'extension du réseau national à près de 10.000 km"},
  },
  {
    id:'eur-dzd',category:'economy',published:'2026-12-16',expires:'2026-12-23',source:'Banque d’Algérie',
    sourceUrl:'https://www.bank-of-algeria.dz/taux-de-change-journalier/',
    text:{fr:'EUR/DZD : 150,1645 DA, cotation officielle du 16/12',ar:'يورو/دينار: 150.1645 دج، السعر الرسمي 16/12',en:'EUR/DZD: 150.1645 DZD, official quotation 16 Dec'},
  },
  {
    id:'usd-dzd',category:'economy',published:'2026-12-16',expires:'2026-12-23',source:'Banque d’Algérie',
    sourceUrl:'https://www.bank-of-algeria.dz/taux-de-change-journalier/',
    text:{fr:'USD/DZD : 139,6749 DA, cotation officielle du 16/12',ar:'دولار/دينار: 139.6749 دج، السعر الرسمي 16/12',en:'USD/DZD: 139.6749 DZD, official quotation 16 Dec'},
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
