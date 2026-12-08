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
    id:'aps-mxetj8ff',category:'btph',published:'2026-12-08',expires:'2026-12-29',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mxetj8ff-mme-naama-preside-une-reunion-du-groupe-charge-du-suivi-de-l-operation-de-recensement-du-foncier-economique',
    text:{fr:"Mme Naama préside une réunion du groupe chargé du suivi de l'opération de recensement du foncier économique",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Mme Naama préside une réunion du groupe chargé du suivi de l'opération de recensement du foncier économique",en:"APS headline in French: Mme Naama préside une réunion du groupe chargé du suivi de l'opération de recensement du foncier économique"},
  },
  {
    id:'aps-mxen93qx',category:'btph',published:'2026-12-08',expires:'2026-12-29',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/economie/habitat-et-infrastructure/mxen93qx-examen-de-la-cooperation-dans-la-modernisation-des-systemes-ferroviaires-avec-siemens-mobility',
    text:{fr:"Examen de la coopération dans la modernisation des systèmes ferroviaires avec \"Siemens Mobility\"",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Examen de la coopération dans la modernisation des systèmes ferroviaires avec \"Siemens Mobility\"",en:"APS headline in French: Examen de la coopération dans la modernisation des systèmes ferroviaires avec \"Siemens Mobility\""},
  },
  {
    id:'aps-mxem5vgz',category:'btph',published:'2026-12-08',expires:'2026-12-29',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/algerie/developpement/mxem5vgz-rabehi-s-enquiert-de-l-etat-d-avancement-des-travaux-de-realisation-des-infrastructures-du-parc-les-grands-vents-dounia-parc',
    text:{fr:"Rabehi s'enquiert de l'état d'avancement des travaux de réalisation des infrastructures du parc \"Les Grands Vents - Dounia Parc\"",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Rabehi s'enquiert de l'état d'avancement des travaux de réalisation des infrastructures du parc \"Les Grands Vents - Dounia Parc\"",en:"APS headline in French: Rabehi s'enquiert de l'état d'avancement des travaux de réalisation des infrastructures du parc \"Les Grands Vents - Dounia Parc\""},
  },
  {
    id:'aps-mxbmss3k',category:'btph',published:'2026-12-06',expires:'2026-12-27',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/algerie/developpement/mxbmss3k-ouverture-d-un-guichet-unique-dedie-a-l-accueil-des-touristes-etrangers-a-l-entree-nord-de-la-wilaya',
    text:{fr:"Ouverture d'un guichet unique dédié à l'accueil des touristes étrangers à l'entrée nord de la wilaya",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Ouverture d'un guichet unique dédié à l'accueil des touristes étrangers à l'entrée nord de la wilaya",en:"APS headline in French: Ouverture d'un guichet unique dédié à l'accueil des touristes étrangers à l'entrée nord de la wilaya"},
  },
  {
    id:'aps-mxaqq2pd',category:'btph',published:'2026-12-05',expires:'2026-12-26',source:'APS',
    sourceUrl:'https://www.aps.dz/fr/algerie/developpement/mxaqq2pd-bouzegza-insiste-sur-la-necessite-de-faire-le-point-sur-les-projets-dans-le-cadre-d-une-vision-globale-des-differents-programmes',
    text:{fr:"Bouzegza insiste sur la nécessité de faire le point sur les projets dans le cadre d’une vision globale des différents programmes",ar:"عنوان وكالة الأنباء الجزائرية بالفرنسية: Bouzegza insiste sur la nécessité de faire le point sur les projets dans le cadre d’une vision globale des différents programmes",en:"APS headline in French: Bouzegza insiste sur la nécessité de faire le point sur les projets dans le cadre d’une vision globale des différents programmes"},
  },
  {
    id:'eur-dzd',category:'economy',published:'2026-12-08',expires:'2026-12-15',source:'Banque d’Algérie',
    sourceUrl:'https://www.bank-of-algeria.dz/taux-de-change-journalier/',
    text:{fr:'EUR/DZD : 150,4936 DA, cotation officielle du 08/12',ar:'يورو/دينار: 150.4936 دج، السعر الرسمي 08/12',en:'EUR/DZD: 150.4936 DZD, official quotation 08 Dec'},
  },
  {
    id:'usd-dzd',category:'economy',published:'2026-12-08',expires:'2026-12-15',source:'Banque d’Algérie',
    sourceUrl:'https://www.bank-of-algeria.dz/taux-de-change-journalier/',
    text:{fr:'USD/DZD : 138,4103 DA, cotation officielle du 08/12',ar:'دولار/دينار: 138.4103 دج، السعر الرسمي 08/12',en:'USD/DZD: 138.4103 DZD, official quotation 08 Dec'},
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
