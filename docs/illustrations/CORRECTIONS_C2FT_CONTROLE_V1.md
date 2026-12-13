# FENEK-BOND C2FT — contrôle du premier prototype illustré

**Date : 13 décembre 2026. Statut : aperçu non validé, non déployé.**

Références :
- Storyboard technique : `docs/illustrations/CORRECTIONS_C2FT_STORYBOARD_V1.md`.
- Source de catalogue : `src/data/catalogue-projets.json`, désignation **C2FT = adhérence améliorée, prise rapide, glissement réduit**.
- Illustration actuellement publiée (non touchée) : `public/images/illustrations/application-upgraded/fenek-bond-c2ft-steps.webp`.
- Données graphiques toujours inchangées dans `fenek-v3-manuals.json`, `fenek-v3-reviewed.ts` et `fenek-enhanced-artwork.json`.

## Contrôle interne du premier aperçu 3×2

| Étape | Situation dans l'aperçu | Statut |
|---|---|---|
| 01 Support | Brosse et support minéral bien visibles ; continuité du chantier crédible. | Acceptable comme proposition |
| 02 EPI et eau | Eau et récipient propres ; EPI visibles ; protection respiratoire non cohérente avec toutes les autres images. | À corriger |
| 03 Gâchage | Malaxeur visible ; **l'ajout effectif de poudre** dans l'eau n'est pas montré. | À corriger |
| 04 Contrôle de pâte | Geste de contrôle plausible, mais texture **trop fluide** pour être assumée représentative d'une colle cimentaire C2FT sans données. | À corriger |
| 05 Peignage | Peigne et sillons visibles et cohérents. | Acceptable comme proposition |
| 06 Pose | Carreau pressé dans la colle fraîche, niveau en arrière-plan. | Acceptable comme proposition |

### Non-conformités de rendu à traiter avant intégration
1. **Pas d'emballage ou de logo NextGen officiels sur les photos générées** : utiliser ultérieurement le packshot exact `public/images/illustrations/produits/fenek-bond-c2ft.webp` si un sac doit être visible ; ne jamais laisser l'IA inventer le marquage.
2. **Format** : l'aperçu généré comporte six images carrées ; le site utilise six fenêtres **3:2** dans un sprite **3×2**. Préparer les recadrages de production sans couper la main, les outils ou le geste.
3. **Équipements de protection** : les protections varient entre scènes. Un portrait photogénique ne signifie pas qu'il constitue une démonstration EPI conforme aux FDS.
4. **Formulation, temps et caractéristiques** : rejeter tout rendu qui imprime une quantité d'eau, une vitesse de malaxage, « environ 5 minutes », un délai de pose ou « temps ouvert allongé » : ces données ne sont pas validées et la désignation C2FT indique **prise rapide**, pas E (temps ouvert allongé).
5. **Aucun texte dans les photographies** : pas de chiffres, légendes ni codes de produit générés. Les légendes FR/AR/EN seront rendues par Astro, hors des pixels.

## Décision actuelle

**Non autorisé pour remplacement de l'image du site**. Garder inchangé le sprite existant, le manifeste SHA et le déploiement. La proposition visuelle est une première étape de correction **pour revue**, pas un kit de production validé.

Étape suivante du processus : corriger la cohérence EPI, le versement poudre et la consistance de la pâte ; préparer des panneaux 3:2 et valider avec une revue des gestes avant toute substitution des images.
