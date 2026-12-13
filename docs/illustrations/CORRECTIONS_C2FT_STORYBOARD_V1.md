# Corrections illustrées — FENEK-BOND C2FT (lot 1 / première référence)

**Statut : proposition de storyboard pour validation visuelle, aucune image du site remplacée.**
Source de vérité éditoriale : `src/data/catalogue-projets.json` (BOND-C2FT),  `src/data/fenek-v3-manuals.json` et audit `docs/AUDIT_PARCOURS_ILLUSTRES_50_300_SCENES_20261213.md`.
La FT catalogue contient des quantités d'eau et durées `[valeur à confirmer]`; **n'inventer aucun chiffre**.

## Six scènes corrigées, dans l'ordre de mise en œuvre

| Scène | Légende FR proposée | Ce qui DOIT être visible | Ce qui est INTERDIT |
|---:|---|---|---|
| 1 | Préparer et vérifier le support | Support minéral propre, sain et plan ; opérateur nettoyant avec aspirateur/brosse, inspection du support | Colle ou carrelage déjà posé |
| 2 | Préparer les EPI et doser l'eau | Opérateur avec gants et lunettes, protection respiratoire à confirmer selon FDS, seau propre et récipient gradué contenant de l'eau claire | Chiffres d'eau inventés, poussière répandue, gants absents |
| 3 | Ajouter la poudre et malaxer | Versement contrôlé de la poudre dans le seau d'eau propre et hélice de malaxage adaptée ; pâte progressive et homogène | Peignage de colle / pose de carrelage |
| 4 | Contrôler la pâte, remalaxer si prescrit | Vue rapprochée de la pâte homogène sur le mélangeur ; geste de remalaxage possible après repos **uniquement selon la procédure validée** | Temps de repos inventé, ajout d'eau après début de prise, peignage |
| 5 | Étaler au peigne adapté | Spatule crantée sur support préparé ; sillons réguliers, truelle à l'angle correct, surface de travail maîtrisée | Carreau déjà posé sans passage par l'étape de pose |
| 6 | Poser et contrôler les carreaux | Pose et pression d'un carreau céramique sur la colle fraîche, croisillons si adaptés, niveau pour contrôle final | Carreaux déjà secs ou « temps ouvert » chiffré non confirmé |

## Direction visuelle
- 6 scènes, grille technique 3 colonnes × 2 lignes, panneaux 3:2, continuité d'un même artisan et d'un même chantier intérieur.
- Photographie semi-réaliste professionnelle, lumière naturelle, veste bleu marine et vert NextGen, outils crédibles.
- **Aucun texte intégré aux images** : titres et traductions FR/AR/EN restent dans les composants Astro.
- Aucune étiquette réinventée par IA. S'il faut faire figurer le sac C2FT, utiliser uniquement le packshot approuvé `public/images/illustrations/produits/fenek-bond-c2ft.webp` ou garder la face de sac hors champ.
- Scènes de EPI = démonstrations générales uniquement ; le choix précis des protections exige la FDS approuvée.
- Éviter doigts surnuméraires, géométrie impossible, sillon de colle interrompu, outils flottants, carreaux incohérents et contamination de la surface.
- Rendu à examiner en aperçu hors ligne. **Ne pas modifier** `public/images/illustrations/application-upgraded/fenek-bond-c2ft-steps.webp` ou les SHA du manifeste avant revue de qualité.

## Critères d'acceptation
1. Chacune des six cases correspond exactement au titre.
2. Chronologie support → dosage → malaxage → contrôle → peignage → pose.
3. Un seul geste technique principal par case.
4. Emballages/identité conformes à la charte sans textes IA.
5. Lisibilité à 540×360 px par case, en version Web et PDF A4.
6. Décision éditoriale humaine avant toute substitution dans `main`.
