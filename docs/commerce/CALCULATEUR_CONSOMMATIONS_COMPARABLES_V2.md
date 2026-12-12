# Calculateur FENEK — valeurs de consommation de produits comparables (V2)

**Date : 12 décembre 2026.** Mise à disposition de valeurs de **référence issues de notices de fabricants tiers** dans les formulaires du calculateur NextGen, sans les attribuer à une mesure de rendement FENEK. La valeur saisie automatiquement reste librement modifiable selon le chantier.

## Références et méthodes

Le registre technique, versionné en code, est `public/scripts/fenek-comparables.mjs`. Il indique pour chaque référence ciblée : `code`, `rate` (ou `density`), `volRate` éventuel, `unit`, `product`, `method` et `source` HTTPS. Chaque source est visible sur la page et incluse dans la copie d'estimation ; le résultat imprimable indique également le fabricant modèle. **La source sert uniquement à documenter le comparable.**

| Référence FENEK associée | Valeur proposée pour le calcul | Produit comparable et application | Source fabricant |
| --- | --- | --- | --- |
| BOND-C1T | 3 kg/m² | Webercol dur, simple encollage, peigne 6 mm | [Webercol dur](https://www.fr.weber/pose-du-carrelage/les-colles-en-poudre-mortiers-colles/webercol-dur) |
| BOND-C1TE | 3 kg/m² | Webercol dur, formule C1T **voisine**, mêmes conditions hypothétiques | [Webercol dur](https://www.fr.weber/pose-du-carrelage/les-colles-en-poudre-mortiers-colles/webercol-dur) |
| BOND-C2FT | 5,5 kg/m² | Webercol rapid, milieu d'une plage 5–6, conditions de pose rapide | [Weber rapid](https://www.fr.weber/pose-du-carrelage/poser-du-carrelage-avec-des-delais-reduits) |
| BOND-C2TE | 4,5 kg/m² | Webercol plus, simple encollage sur grand carreau au peigne 9 mm | [Webercol plus](https://www.fr.weber/pose-du-carrelage/les-colles-en-poudre-mortiers-colles/webercol-plus) |
| BOND-C2TE-S1 | 5,5 kg/m² | Webercol flex enaé, plage 5–6, déformable | [Weber flex](https://www.fr.weber/pose-du-carrelage/poser-du-carrelage-sur-un-ancien-revetement-de-sol-interieur) |
| BOND-CG1 | coefficient de masse volumique 1,5 kg/L | Méthode géométrique de jointoiement, Keracolor FF/SF | [Mapei, outil joint](https://www.mapei.com/fr/fr-fr/vos-outils/joints/calculateur-de-consommation-joints) |
| BOND-CG2WA | coefficient 1,6 kg/L | Méthode géométrique de jointoiement, Ultracolor Plus | [Mapei, outil joint](https://www.mapei.com/fr/fr-fr/vos-outils/joints/calculateur-de-consommation-joints) |
| BOND-CT-C25-F5 | 1,6 kg/m²/mm (équiv. géométrique : 1 600 kg/m³) | Weberniv réno, ragréage | [Weber ragréage](https://www.fr.weber/hub-ragreage) |
| BOND-GP-CSII | 1,4 kg/m²/mm (1 400 kg/m³) | Webermur plus, enduit | [Weber](https://www.fr.weber/renovation-de-facade/renover-les-enduits-reliefs-avec-un-revetement-organique) |
| BOND-GR-HR | 1,95 kg/m²/mm (1 950 kg/m³) | SikaGrout-212 R, mortier de calage | [SikaGrout](https://fra.sika.com/fr/construction/reparation-renforcement-scellement/scellement-et-calage/scellement-hydraulique/sikagrout-212-r.html) |
| BOND-OC-CSIII | 1,3 kg/m²/mm (1 300 kg/m³) | Weberdress LG, mortier de façade **voisin** | [Weberdress LG](https://www.fr.weber/renovation-de-facade/les-sous-enduits/weberdress-lg) |
| BOND-R2, BOND-R3, BOND-R4 | 2,1 kg/m²/mm (2 100 kg/m³) | Sika MonoTop-4200 Multi Flow, réparation béton ; référence proche, non spécifique aux classes | [Sika MonoTop](https://dza.sika.com/fr/construction/reparation-du-beton/sika-monotop-4200multiflow.html) |
| FLOW-CURE | 0,15 L/m² | SikaCem Cure, conversion indicative à partir d'une plage en g/m² et de la densité fabricant | [SikaCem Cure](https://fra.sika.com/fr/construction/genie-civil-infrastructures/travaux-ferroviaires/sikacem-cure.html) |
| PAINT-ENT-L | 1,1 kg/m²/mm (1 100 kg/m³) | Webermur pâte G, enduit de lissage | [Weber](https://www.fr.weber/gros-oeuvre-travaux-publics-et-genie-civil/realiser-la-finition-des-betons) |
| PAINT-INT-M | 0,15 kg/m²/couche | FOX INOVA CHANTIER, peinture acrylique mate intérieure | [FOX](https://foxbau.com/fr/produits/inno-paint/fox-inova-chantier) |
| PAINT-FAC-EL | 0,30 kg/m²/couche | Sikagard-550 W Elastic, milieu de 0,25–0,35 | [Sika (FT PDF)](https://fra.sika.com/content/dam/dms/fr01/t/sikagard-550-w-elastic.pdf) |
| PAINT-FAC-M | 0,225 kg/m²/couche | Sikagard-675 W ElastoColor, milieu de 0,20–0,25 | [Sika](https://fra.sika.com/fr/construction/nettoyage-protection/protection-exterieure-ouvrages-beton/sikagard-675-w-elastocolor.html) |
| PAINT-PRIM-A | 0,125 kg/m²/couche | Sikagard-552 W AquaPrimer, milieu de 0,10–0,15 | [Sika](https://fra.sika.com/fr/construction/nettoyage-protection/protection-exterieure-ouvrages-beton/sikagard-675-w-elastocolor.html) |
| PAINT-TXT-F | 2,5 kg/m²/couche de texture | Webertene ST, finition texturée complète | [Weber](https://www.fr.weber/renovation-de-facade/renover-les-enduits-reliefs-avec-un-revetement-organique) |
| PROOF-ACR-RF | 0,5 kg/m²/couche (2 couches par défaut) | SikaFill-01, 1 kg/m²/2 couches | [SikaFill](https://fra.sika.com/fr/construction/nettoyage-protection/protection-toiture-facade/sikafill-01.html) |
| PROOF-CM-O1P | 2 kg/m²/couche (2 couches par défaut) | SikaTop-107 Protection, système cimentaire de référence, formulation bicomposante distincte | [Sika](https://fra.sika.com/fr/construction/tp-voirie-genie-civil/assainissement/sikatop-107-protection.html) |

**23 codes produit** ont désormais un préremplissage selon le mode de calcul. Pour les **27 autres références**, seules les dimensions sont renseignées automatiquement ; les dosages, rendements ou paramètres absents restent à saisir. Pas de coefficient transposé aux adjuvants FLOW lorsque la notice exprime le dosage en % de masse et le conditionnement en L sans masse volumique de référence utilisable.

**Conversions :** 1 kg/m²/mm = 1 000 kg/m³ pour un matériau de consommation massique exprimé de façon cohérente, pure conversion géométrique des volumes ; ce n'est pas une nouvelle mesure. Les coefficients « kg/L » des joints sont les coefficients de la méthode Mapei de calcul, pas la certification de la densité de la formule FENEK.

## Expérience utilisateur

- Lors de la sélection d'une référence, taux ou coefficient proposé selon l'usage et la méthode retenue, toujours modifiable.
- Source fabricant **directement liée** sous le formulaire et nom du comparable visible, en FR, AR RTL, EN. Libellés courts « Consommation de référence · produit comparable », et lien « Voir la source fabricant ».
- Résultat : quantités et emballages arrondis, rappel du comparable dans l'export impression et texte/copier, sans grandes répétitions d'avertissements. Les chiffres de marché ne sont pas présentés comme rendement mesuré FENEK.
- Aucun changement des fiches techniques FENEK, des 50 présentations de conditionnement, des données Supabase, du compte d'un distributeur ou de sa publication.
- Deux modes de calcul ont été réalignés avec la consommation : BOND-CT-C25-F5 (épaisseur pour ragréage) et PAINT-TXT-F (surface/couche pour finition texturée). Validation des calculs, unités, et protection des kits inchangée.

## Tests et prochaines opérations

- `tests/fenek_calculator_comparables.test.mjs` : intégrité des 23 lignes, URL HTTPS, modes et unités, taux physiques et produit absent, provenance visible et copiée ; lancé conjointement avec les tests de calcul existants via `npm run test:calculator` avant chaque CI Cloudflare.
- Vérifier la compilation finale, les résultats des tests, puis consigner ici le commit et le déploiement **réellement vérifiés**.
- Vérifier ultérieurement les interactions dans un vrai navigateur sur FR/AR/EN et 320 px (Cloudflare Browser Rendering avait atteint son quota 429).
- Lot de gouvernance à venir : mettre en correspondance une FT FENEK définitive avec le code, une preuve de consommation par usage, une version et une approbation, puis remplacer la référence de marché concernée.

**Garde-fou permanent : les références fabricants comparables ne constituent pas des résultats d'essais FENEK.** La source externe demeure accessible chaque fois qu'un coefficient comparable est prérempli.
