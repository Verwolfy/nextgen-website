/* Technical benchmarks taken from the PUBLISHED consumption/yield of named
 * third-party construction products. They are NOT FENEK declarations.
 * Never rename this field as a FENEK-certified consumption or copy these rates
 * into FENEK product technical sheets without primary FENEK measurements.
 * Source + method must remain visible whenever a benchmark is prefilled.
 */
export const comparableConsumption=Object.freeze({
  'BOND-C1T':{rate:3,unit:'kg/m²',product:'Webercol dur (C1T)',method:'simple encollage, peigne 6 mm',source:'https://www.fr.weber/pose-du-carrelage/les-colles-en-poudre-mortiers-colles/webercol-dur'},
  'BOND-C1TE':{rate:3,unit:'kg/m²',product:'Webercol dur (C1T)',method:'simple encollage, peigne 6 mm ; référence de classe C1T voisine',source:'https://www.fr.weber/pose-du-carrelage/les-colles-en-poudre-mortiers-colles/webercol-dur'},
  'BOND-C2FT':{rate:5.5,unit:'kg/m²',product:'Webercol rapid',method:'milieu de la plage 5–6 kg/m², pose rapide',source:'https://www.fr.weber/pose-du-carrelage/poser-du-carrelage-avec-des-delais-reduits'},
  'BOND-C2TE':{rate:4.5,unit:'kg/m²',product:'Webercol plus',method:'simple encollage sur carreaux de plus de 500 cm², peigne 9 mm',source:'https://www.fr.weber/pose-du-carrelage/les-colles-en-poudre-mortiers-colles/webercol-plus'},
  'BOND-C2TE-S1':{rate:5.5,unit:'kg/m²',product:'Webercol flex enaé (C2S1 ET)',method:'milieu de la plage 5–6 kg/m²',source:'https://www.fr.weber/pose-du-carrelage/poser-du-carrelage-sur-un-ancien-revetement-de-sol-interieur'},
  'BOND-CG1':{density:1.5,unit:'kg/L',product:'Mapei Keracolor FF/SF',method:'coefficient K pour le calcul géométrique des joints',source:'https://www.mapei.com/fr/fr-fr/vos-outils/joints/calculateur-de-consommation-joints'},
  'BOND-CG2WA':{density:1.6,unit:'kg/L',product:'Mapei Ultracolor Plus',method:'coefficient K géométrique (formule Mapei) pour joint ciment',source:'https://www.mapei.com/fr/fr-fr/vos-outils/joints/calculateur-de-consommation-joints'},
  'BOND-CT-C25-F5':{rate:1.6,volRate:1600,unit:'kg/m²/mm',product:'Weberniv réno (ragréage)',method:'rendement par millimètre de couche',source:'https://www.fr.weber/hub-ragreage'},
  'BOND-GP-CSII':{rate:1.4,volRate:1400,unit:'kg/m²/mm',product:'Webermur plus',method:'enduit de façade, consommation par millimètre',source:'https://www.fr.weber/renovation-de-facade/renover-les-enduits-reliefs-avec-un-revetement-organique'},
  'BOND-GR-HR':{rate:1.95,volRate:1950,unit:'kg/m²/mm',product:'SikaGrout-212 R (calage)',method:'milieu de 1,9–2 kg par litre de mortier, équivaut à 1,95 kg/m²/mm ; volume direct 1 950 kg/m³',source:'https://fra.sika.com/fr/construction/reparation-renforcement-scellement/scellement-et-calage/scellement-hydraulique/sikagrout-212-r.html'},
  'BOND-OC-CSIII':{rate:1.3,volRate:1300,unit:'kg/m²/mm',product:'Weberdress LG (sous-enduit façade)',method:'13 kg/m²/cm = 1,3 kg/m²/mm, référence de mortier de façade voisin',source:'https://www.fr.weber/renovation-de-facade/les-sous-enduits/weberdress-lg'},
  'BOND-R2':{rate:2.1,volRate:2100,unit:'kg/m²/mm',product:'Sika MonoTop-4200 Multi Flow',method:'mortier de réparation, 2,1 kg/m²/mm',source:'https://dza.sika.com/fr/construction/reparation-du-beton/sika-monotop-4200multiflow.html'},
  'BOND-R3':{rate:2.1,volRate:2100,unit:'kg/m²/mm',product:'Sika MonoTop-4200 Multi Flow',method:'mortier de réparation, 2,1 kg/m²/mm',source:'https://dza.sika.com/fr/construction/reparation-du-beton/sika-monotop-4200multiflow.html'},
  'BOND-R4':{rate:2.1,volRate:2100,unit:'kg/m²/mm',product:'Sika MonoTop-4200 Multi Flow',method:'mortier de réparation, 2,1 kg/m²/mm',source:'https://dza.sika.com/fr/construction/reparation-du-beton/sika-monotop-4200multiflow.html'},
  'FLOW-CURE':{rate:0.15,unit:'L/m²',product:'SikaCem Cure',method:'estimation volumique 0,15 L/m² calculée à partir de 100–250 g/m² et densité publiée 0,97 kg/L',source:'https://fra.sika.com/fr/construction/genie-civil-infrastructures/travaux-ferroviaires/sikacem-cure.html'},
  'PAINT-ENT-L':{rate:1.1,volRate:1100,unit:'kg/m²/mm',product:'Webermur pâte G',method:'lissage/débullage en pâte, consommation par mm',source:'https://www.fr.weber/gros-oeuvre-travaux-publics-et-genie-civil/realiser-la-finition-des-betons'},
  'PAINT-FAC-EL':{rate:0.3,unit:'kg/m²/couche',product:'Sikagard-550 W Elastic',method:'milieu de 0,25–0,35 kg/m² par couche, revêtement acrylique élastique',source:'https://fra.sika.com/content/dam/dms/fr01/t/sikagard-550-w-elastic.pdf'},
  'PAINT-FAC-M':{rate:0.225,unit:'kg/m²/couche',product:'Sikagard-675 W ElastoColor',method:'milieu de 0,20–0,25 kg/m² par couche, revêtement acrylique de protection',source:'https://fra.sika.com/fr/construction/nettoyage-protection/protection-exterieure-ouvrages-beton/sikagard-675-w-elastocolor.html'},
  'PAINT-INT-M':{rate:0.15,unit:'kg/m²/couche',product:'FOX INOVA CHANTIER (peinture intérieure mate)',method:'0,150 kg/m² par couche sur support préparé',source:'https://foxbau.com/fr/produits/inno-paint/fox-inova-chantier'},
  'PAINT-PRIM-A':{rate:0.11,unit:'kg/m²/couche',product:'Sikagard-552 W AquaPrimer',method:'Milieu de la plage 0,10–0,12 kg/m²/couche publiée pour Sikagard-552 W Aquaprimer, selon porosité; référence comparable',source:'https://fra.sika.com/fr/construction/nettoyage-protection/protection-exterieure-ouvrages-beton/sikagard-552-w-aquaprimer.html'},
  'PAINT-TXT-F':{rate:2.5,unit:'kg/m²/couche',product:'Webertene ST (enduit organique texturé)',method:'finition texturée, 2,5 kg/m² pour une couche de texture finie',source:'https://www.fr.weber/renovation-de-facade/renover-les-enduits-reliefs-avec-un-revetement-organique'},
  'PROOF-CM-O1P':{rate:2,unit:'kg/m²/couche',product:'SikaTop-107 Protection (système cimentaire)',method:'2 kg/m² par couche, application en 2 couches ; système comparable, composition différente',source:'https://fra.sika.com/fr/construction/tp-voirie-genie-civil/assainissement/sikatop-107-protection.html'},
  'PROOF-ACR-RF':{rate:0.5,unit:'kg/m²/couche',product:'SikaFill-01 (membrane acrylique)',method:'référence 1 kg/m² pour 2 couches de finition, soit 0,5 kg/m² par couche',source:'https://fra.sika.com/fr/construction/nettoyage-protection/protection-toiture-facade/sikafill-01.html'},

  // Added 2026-12-14: manufacturer-documented COMPARABLE standards only, never FENEK lab results.
  // 'method' states scope and limitations; audit captures source for each of 50 products.
  "BOND-M5":{"rate":1.85,"volRate":1850,"unit":"kg/m²/mm","product":"Lafarge Mortier prêt à l’emploi","method":"25 kg de poudre pour ~13,5 L de mortier préparé, équivalence volumique ~1,85 kg/L; ne prouve pas la classe M5","source":"https://www.lafarge.fr/mortier-et-beton-prets-a-emploi-pour-petits-travaux-courants-de-maconnerie"},
  "BOND-M10":{"rate":1.85,"volRate":1850,"unit":"kg/m²/mm","product":"Lafarge Mortier prêt à l’emploi","method":"25 kg de poudre pour ~13,5 L de mortier préparé, équivalence volumique ~1,85 kg/L; ne prouve pas la classe M10","source":"https://www.lafarge.fr/mortier-et-beton-prets-a-emploi-pour-petits-travaux-courants-de-maconnerie"},
  "FLOW-AC":{"dose":0.73,"unit":"L/100 kg de liant","product":"SikaRapid-3","method":"Dose calculée : 1 % en masse de liant à densité 1,37 kg/L (~0,73 L/100 kg), dans la plage 0,5–3 % massique ; essais de compatibilité obligatoires","source":"https://gbr.sika.com/en/construction/concrete/admixtures-for-readymixedconcrete/accelerators/sikarapid-3.html"},
  "FLOW-AE":{"dose":0.1,"unit":"L/100 kg de liant","product":"Sika AIR Air Entrainer","method":"0,10 L/100 kg dans la plage fabricant 0,007–0,400 L/100 kg ; taux d'air à mesurer sur gâchée d'essai","source":"https://usa.sika.com/en/construction-products/concrete/concrete-admixtures/durability-enhancement/air-entrainers/sika-air.html"},
  "FLOW-LAT":{"rate":0.12,"unit":"L/m²/couche","product":"SikaLatex-360","method":"Barbotine d'accrochage d'épaisseur 1 mm UNIQUEMENT : 0,120 L/m²/mm ; pas un rendement pour mortier adjuvanté","source":"https://fra.sika.com/fr/construction/tp-voirie-genie-civil/assainissement/sikalatex-360.html"},
  "FLOW-RT":{"dose":0.255,"unit":"L/100 kg de liant","product":"SikaCem Retardateur","method":"0,3 % massique / densité 1,175 kg/L = 0,255 L/100 kg ; dosage réel dépend de la température et d'essais de prise","source":"https://fra.sika.com/fr/construction/adjuvants-additifs-betons/adjuvants/retardateurs/sikacem-retardateur.html"},
  "FLOW-SP-HR":{"dose":0.8,"unit":"L/100 kg de liant","product":"Sika ViscoCrete-8590","method":"0,8 L/100 kg de liant, plage fabricant 0,5–2,0 L/100 kg ; réduction d'eau à qualifier par essais","source":"https://vnm.sika.com/en/construction/concrete-admixtures/precast/super-plasticizers/sika-viscocrete-8590.html"},
  "FLOW-SP-PF":{"dose":1,"unit":"L/100 kg de liant","product":"Sika ViscoCrete-8590","method":"Préfabriqué : 1,0 L/100 kg, au milieu de la plage fabricant 0,8–1,2 L/100 kg pour éléments centrifugés; essais requis","source":"https://vnm.sika.com/en/construction/concrete-admixtures/precast/super-plasticizers/sika-viscocrete-8590.html"},
  "FLOW-SP-RT":{"dose":1,"unit":"L/100 kg de liant","product":"Sika ViscoCrete-1050 SA","method":"1 L/100 kg de liant, plage fabricant 0,5–2,0 L/100 kg ; ouvrabilité et compatibilité à vérifier sur béton","source":"https://gcc.sika.com/en/construction/concrete/water-reducers/pce-based-super-plasticizers/sika-viscocrete-1050sa.html"},
  "FLOW-VMA":{"dose":0.25,"unit":"L/100 kg de liant","product":"Sika Stabilizer-4 R","method":"0,25 L/100 kg dans plage fabricant 0,065–0,455 L/100 kg ; stabilité à vérifier sur béton","source":"https://can.sika.com/fr/construction/adjuvants-pour-beton/adjuvants-pour-applicationsspeciales/adjuvants-modificateursdeviscositeapplicationssous-marines/sika-stabilizer-4r.html"},
  "FLOW-WP":{"dose":1,"unit":"L/100 kg de liant","product":"Hydrofuge Sika Liquide","method":"1,0 L/100 kg de ciment au sein de la plage fabricant 0,7–2,0 L/100 kg; absorption et perméabilité à tester","source":"https://fra.sika.com/fr/construction/adjuvants-additifs-betons/adjuvants/hydrofuges-masse/hydrofuge-sika-liquide.html"},
  "FLOW-WR-N":{"dose":0.5,"unit":"L/100 kg de liant","product":"SikaPlast V-210","method":"0,5 L/100 kg au sein de la plage fabricant 0,2–0,8 L/100 kg ; essais réducteur d'eau nécessaires","source":"https://zaf.sika.com/en/construction-chemicalsolutions/concrete-admixtures/concrete-technologies/sika-watertight-concrete/water-reducer/sikaplast-v-210.html"},
  "PAINT-FAC-SX":{"rate":0.225,"unit":"kg/m²/couche","product":"Zolpan Ermocryl Siloxane","method":"Rendement 4–5 m²/kg/couche, valeur médiane ~0,225 kg/m²/couche sur fond lisse; hors qualification FENEK","source":"https://www.zolpan.fr/catalogue-produits/peintures/facade-et-ite/peintures-classe-d2/ermocryl-siloxane"},
  "PAINT-INT-S":{"rate":0.133,"unit":"kg/m²/couche","product":"Zolpan Ermocryl Satin","method":"Rendement 7–8 m²/kg/couche, environ 0,133 kg/m²/couche sur support préparé","source":"https://www.zolpan.fr/catalogue-produits/peintures/interieur/peintures-satinees/ermocryl-satin"},
  "PAINT-INT-WA":{"rate":0.133,"unit":"kg/m²/couche","product":"Zolpan Ermocryl Satin","method":"Comparable peinture acrylique satinée : 7–8 m²/kg/couche; ne prouve aucune classe de lessivabilité ni d'abrasion humide du produit FENEK","source":"https://www.zolpan.fr/catalogue-produits/peintures/interieur/peintures-satinees/ermocryl-satin"},
  "PAINT-PRIM-FX":{"rate":0.11,"unit":"kg/m²/couche","product":"Sikagard-552 W Aquaprimer","method":"Primaire aqueux : milieu de plage 0,10–0,12 kg/m² ; ne certifie pas le pouvoir fixant FENEK","source":"https://fra.sika.com/fr/construction/nettoyage-protection/protection-exterieure-ouvrages-beton/sikagard-552-w-aquaprimer.html"},
  "PAINT-SOL-A":{"rate":0.25,"unit":"kg/m²/couche","product":"Sikafloor Garage","method":"Revêtement filmogène lisse : point médian 0,20–0,30 kg/m²/couche; ne valide pas le classement trafic FENEK","source":"https://fra.sika.com/fr/construction/preparation-supports-collage-revetements/revetement-de-solsetbalcons/sikafloor-garage.html"},
  "PROOF-CM-O2P":{"rate":1.5,"unit":"kg/m²/couche","product":"Sikalastic-155","method":"Système bicomposant 20+10 kg : 2,7–3 kg/m² pour DEUX couches; 1,5 kg/m²/couche de comparaison, classement O2/P FENEK non inféré","source":"https://fra.sika.com/fr/construction/preparation-supports-collage-revetements/pose-carrelage/sikalastic-155.html"},
  "PROOF-EP-PRIM":{"rate":0.4,"unit":"kg/m²/couche","product":"Sikafloor-150 Plus","method":"Primaire époxy comparatif 0,3–0,5 kg/m²/couche; le ratio des deux composants FENEK doit être confirmé","source":"https://fra.sika.com/fr/construction/sols-coules/solutions-parkings-helistations/sikafloor-150-plus.html"},
  "PROOF-PU-1K":{"rate":1.4,"unit":"kg/m²/couche","product":"Sikalastic-612","method":"Membrane liquide mono-PU comparable : ≥1,4 kg/m² en couche de base et ≥1,4 kg/m² en finition, primaire et renfort selon procédé","source":"https://mar.sika.com/fr/construction/toitures/etancheite-liquide/sikalastic-612.html"}
});
export function comparableFor(product){
  if(!product||typeof product.code!=='string')return null;
  return comparableConsumption[product.code]||null;
}

// Application-method benchmarks from an independently published manufacturer
// reference, not FENEK performance tests. Keep the reference rate separately:
// "standard" is product-specific and can legitimately equal a selected trowel
// preset for some products. A method change always updates the editable rate.
const TILE_ADHESIVE_CODES=new Set([
  'BOND-C1T','BOND-C1TE','BOND-C2FT','BOND-C2TE','BOND-C2TE-S1'
]);
export const tileAdhesiveMethodRates=Object.freeze({
  u6:Object.freeze({rate:3.5,unit:'kg/m²',product:'SikaCeram®-105 M',method:'Simple encollage, peigne U6 (6 mm)',source:'https://mar.sika.com/fr/construction/pose-des-carreaux/colle-a-carreaux/sikaceram-105-m.html'}),
  u9:Object.freeze({rate:4.5,unit:'kg/m²',product:'SikaCeram®-105 M',method:'Simple encollage, peigne U9 (9 mm)',source:'https://mar.sika.com/fr/construction/pose-des-carreaux/colle-a-carreaux/sikaceram-105-m.html'}),
  double:Object.freeze({rate:7,unit:'kg/m²',product:'SikaCeram®-105 M',method:'Double encollage au peigne U9 (9 mm)',source:'https://mar.sika.com/fr/construction/pose-des-carreaux/colle-a-carreaux/sikaceram-105-m.html'})
});
export function comparableForApplication(product,method='reference'){
  const base=comparableFor(product);
  if(!base)return null;
  if(!TILE_ADHESIVE_CODES.has(product.code))return base;
  const preset=tileAdhesiveMethodRates[method];
  return preset?{...preset}:base;
}
