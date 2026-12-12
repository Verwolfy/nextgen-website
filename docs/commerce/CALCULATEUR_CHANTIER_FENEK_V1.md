# Calculateur de chantier NextGen / FENEK — lot V1

**Date : 12 décembre 2026 · Destination : `/[fr|ar|en]/calculateur/` · Catalogue de présentation de 50 références.**

## Objectif et décision produit

L'utilisateur entre une surface en m² ou des dimensions en mètres (longueur × largeur), éventuellement une épaisseur, des dimensions de joint, un volume de béton, une dose produit et une marge. Le calculateur estime la quantité **sur la base des paramètres fournis par l'utilisateur**, puis propose des nombres **entiers** de conditionnements de présentation FENEK.

**Ne pas inférer des consommations FENEK depuis les normes de classe, les références de famille, les concurrents ou un emballage.** Les 50 références actuellement dans `src/data/catalogue-projets.json` sont des présentations provisoires avec `certifie:false`, `commercialise:false`. Le calculateur refuse donc toute valeur de consommation implicite et ne garantit aucune disponibilité ou production de ces emballages. Il ne publie aucun produit ni tarif et ne passe aucune commande.

## Fonctionnement livré

- Nouvelle page statique Astro trilingue `src/pages/[lang]/calculateur/index.astro`, `Layout.astro` institutionnel et charte NextGen, liens via icône calculatrice dans le menu supérieur et entrée textuelle dans la navigation mobile.
- Mise en avant sur l'accueil et bouton « Calculer une quantité » depuis chaque fiche FENEK, **pré-sélection effective** de la référence par `?produit=<slug>` (correctif explicite de priorité sur la première option du formulaire). Le paramètre doit correspondre à une des 50 références statiques : pas de recherche Supabase au client.
- Image `conceptPackshot` existante du produit sélectionné, pas de création de visuels ou d'emprunt de photo tierce.
- Interface FR/AR RTL/EN, formulaire qui s'adapte à la famille, retour `aria-live`, unités explicites, petits écrans, libellés de garde-fou.
- Calculs **en local**, par `public/scripts/fenek-calculator.mjs`, sans API tierce, aucune requête Supabase, pas de Workers AI, aucune session ni stockage persistant. Les 50 noms, images et conditionnements sont intégrés dans le HTML statique puis lus par le navigateur.
- Résultat : quantité théorique, quantité avec marge facultative (0 à 50 %), combinaison de conditionnements complets minimisant **le surplus puis le nombre de contenants**, unités, surplus et copie de l'estimation. L'impression du navigateur offre « Imprimer / enregistrer PDF ».
- Si la référence demande un dosage système/kit non établi, ou si aucun conditionnement n'a une **unité compatible**, le calculateur bloque l'estimation emballage et propose le contact technique au lieu de convertir silencieusement kg en litres.
- Les valeurs de consommation/densité/dosage ne sont **jamais préremplies**. La marge est initialement 0 et le nombre de couches 1 (choix dimensionnel de saisie, pas une préconisation).

## Formules déterministes

| Mode | Formule | Unité du résultat |
|---|---|---|
| Surface | Surface nette m² × consommation **saisie** (kg/m²/couche ou L/m²/couche) × couches | kg ou L |
| Surface par rectangle | Longueur m × largeur m = m², puis formule Surface / Épaisseur / Joint | m² puis kg/L |
| Mortier / enduit par épaisseur | Surface m² × épaisseur mm × consommation **saisie** en kg/m²/mm | kg |
| Mortier / enduit par volume direct | Volume à remplir m³ × consommation **saisie** en kg/m³ | kg |
| Joint de carrelage | Surface m² × (longueur carreau mm + largeur carreau mm) / (longueur × largeur mm²) × largeur joint mm × profondeur joint mm × masse volumique **saisie** kg/L | kg |
| Joint linéaire | Longueur m × largeur du joint mm × profondeur du joint mm | mL |
| Adjuvant à base liant | Volume béton m³ × teneur ciment/liant kg/m³ × dosage **saisi** du produit L/100 kg liant ÷ 100 | L |

Marge appliquée **une seule fois** après formule : `total = base × (1 + marge/100)`. Les dimensions et valeurs hors bornes sont rejetées. **Le résultat issu de n'importe quelle formule est une simulation personnelle**, pas un rendement certifié de la référence FENEK.

## Conditionnements et limites

- Sacs/seaux vendus selon les formats de présentation en kg : capacités issues du champ `poids_net` strictement positif. Aucun calcul à partir d'une étiquette imaginaire.
- Bidons/fûts/IBC : extraction de la capacité en **litres** depuis le libellé original français (avec affichage traduit FR/AR/EN).
- Cartouches : capacité en **mL** issue du format, avec les doubles cartouches lorsqu'elles indiquent un volume total.
- Kits bicomposants et combinaisons sac/bidon : **pas de décomposition automatique ni rendement deviné** ; leur capacité utile n'est pas qualifiée dans la source.
- Mélange kg / L interdit sans masse volumique validée pour la formulation ; les noms des produits, emballages et visuels restent un **catalogue de présentation**.
- Optimisation : programmation dynamique à l'échelle du PGCD des capacités (au millième de l'unité) pour les demandes dans la limite de calcul. Pour très grandes quantités, solution de secours à format unique, **explicitement non annoncée comme globalement optimisée**.
- Aucune optimisation par prix, stock ou disponibilité n'est présentée car ces données ne sont pas encore autorisées et/ou absentes.

## Choix de modes par familles

Le mode mortier/enduit propose **au choix** : (a) surface et épaisseur, ou (b) volume direct en m³ et rendement kg/m³ indiqué par le professionnel. Les deux calculent un poids en kg sans conversion non qualifiée.

- BOND-CG1 et CG2WA : joints carrelage, dimensions du carreau/joint et densité fournies.
- BOND colles C1/C2 : surface et consommation kg/m²/couche **fournie**.
- Autres BOND (réparation/enduit/mortier) : surface/épaisseur et consommation kg/m²/mm **fournie**.
- PROOF-PU-SEAL : joint linéaire/cartouches 300 mL.
- PROOF en système d'injection / kits de résine et CM-O2P : **étude technique nécessaire**, aucune formule universelle.
- Autres PROOF compatibles : surface et consommation **fournie**, conditionnement quantifié uniquement quand connu.
- FLOW-CURE : surface et rendement **fourni** en L/m². Autres FLOW : volume béton, teneur ciment et dosage liquide **fournis**.
- PAINT enduits épais/texturés : surface/épaisseur ; autres PAINT : surface/couches et consommation kg/m²/couche.
- Les modes sont **indicatifs des variables nécessaires**, pas une homologation de la méthode pour un produit particulier.

## Tests

`tests/fenek_calculator.test.mjs` est exécuté par `npm run test:calculator` en premier dans `npm run build`. Il couvre :
- présence/identité des 50 références et conditionnements ;
- surfaces, rectangles, taux par couche, marges, produits de cure ;
- mortier kg/m²/mm, volume direct kg/m³ et joints géométriques ;
- adjuvant calculé à partir du liant et non de la surface ;
- emballages mixtes (ex. 20 + 5 kg), surplus minimal et nombre minimal de packs ;
- incompatibilités L/kg, kits à rendement non validé, géométrie invalide et quantités extrêmes ;
- garde-fou côté page, liens trilingues, intégration dans le catalogue et absence de requête Supabase dans le moteur.

**Tests de référence purement mathématiques** : un exemple 40 m² × 4 kg/m² = 160 kg, soit 7 sacs de 25 kg pour une simulation sans marge. **Le taux 4 kg/m² n'est PAS un taux FENEK.** Les tests ne publient pas cette consommation.

## Limites et lots suivants

1. **Validation technique produit** : créer un référentiel de paramètres par SKU / usage, avec source FT approuvée, formule et unités, plage de consommation, nombre de couches/épaisseurs admissibles, date/version/approbateur, statut `draft/in_review/approved/suspended` et historique. Seules les valeurs `approved` seront préremplies et présentées comme validées. Ne pas convertir d'anciens « repères de famille » en rendement FENEK.
2. **Chantier multi-zones** : plusieurs pièces, déductions de portes/fenêtres, longueur de joints et pertes différenciées, export d'un rapport avec hypothèses.
3. **Distributeurs et devis** : moteur identique réutilisable dans les boutiques vendeurs ; seulement les produits dont ils ont le droit de publier les offres, association au bon vendeur et partage/devis en texte ou fichier ; aucune vente, facture ou livraison automatique.
4. **Recette graphique en vrai navigateur** : FR/AR RTL/EN sur 320/390/desktop, calcul sur champs réels, sélection d'une fiche produit, copie/print. Vérifier disponibilité du Browser Rendering Cloudflare et ne pas revendiquer de test non exécuté.
5. **SEO** : site actuellement en `noindex` de pré-lancement ; ne pas lever les protections sans validation.

**Périmètre architecture :** branche main GitHub, Astro 6 statique, Cloudflare Pages, Supabase actuel **non modifié** pour ce lot, et distributeurs sous le seul domaine `nextgen-buildingsolutions.com`.
