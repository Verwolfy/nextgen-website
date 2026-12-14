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
  'PAINT-PRIM-A':{rate:0.125,unit:'kg/m²/couche',product:'Sikagard-552 W AquaPrimer',method:'milieu de 0,10–0,15 kg/m², primaire acrylique',source:'https://fra.sika.com/fr/construction/nettoyage-protection/protection-exterieure-ouvrages-beton/sikagard-675-w-elastocolor.html'},
  'PAINT-TXT-F':{rate:2.5,unit:'kg/m²/couche',product:'Webertene ST (enduit organique texturé)',method:'finition texturée, 2,5 kg/m² pour une couche de texture finie',source:'https://www.fr.weber/renovation-de-facade/renover-les-enduits-reliefs-avec-un-revetement-organique'},
  'PROOF-CM-O1P':{rate:2,unit:'kg/m²/couche',product:'SikaTop-107 Protection (système cimentaire)',method:'2 kg/m² par couche, application en 2 couches ; système comparable, composition différente',source:'https://fra.sika.com/fr/construction/tp-voirie-genie-civil/assainissement/sikatop-107-protection.html'},
  'PROOF-ACR-RF':{rate:0.5,unit:'kg/m²/couche',product:'SikaFill-01 (membrane acrylique)',method:'référence 1 kg/m² pour 2 couches de finition, soit 0,5 kg/m² par couche',source:'https://fra.sika.com/fr/construction/nettoyage-protection/protection-toiture-facade/sikafill-01.html'}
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
