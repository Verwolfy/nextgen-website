# FENEK-BOND C2FT — étape 2 : correction éditoriale et contrôle visuel V2

**Date : 13 décembre 2026. Statut : mise à jour éditoriale sur `main` ; nouveau sprite non approuvé/non déployé.**

## Correction du parcours déjà visible avec l'illustration historique

- Les six **photos historiques** restent identiques et conservent leur SHA : `public/images/illustrations/application-upgraded/fenek-bond-c2ft-steps.webp`.
- Les titres et descriptions de la page web et de la page imprimable (FR/AR/EN) ont été **réalignés sur les gestes visibles**, dans `src/data/fenek-v3-reviewed.ts`, via l'overlay `c2ft`.
- Le manifeste historique `src/data/fenek-v3-manuals.json` demeure inchangé et continue d'être utilisé comme preuve d'origine (ne pas le réécrire pour corriger l'affichage).
- Ces modifications ne changent pas les méthodes, durées ou quantités en base de données.
- Les guides sont toujours marqués `BROUILLON`, sans certification technique ni autorisation de publication de FDS.

| N° | Image existante | Nouveau titre FR d'affichage |
|---:|---|---|
| 1 | Aspirateur et préparation du support | Nettoyer et vérifier le support |
| 2 | Poudre versée dans un seau | Incorporer la poudre à l'eau préparée |
| 3 | Mélange mécanique | Malaxer jusqu'à homogénéité |
| 4 | Peignage de colle | Étaler la colle avec une spatule crantée |
| 5 | Pose du carrelage | Poser et presser les carreaux |
| 6 | Contrôle au niveau | Contrôler l'alignement et la planéité |

La précaution liée aux EPI est expliquée dans l'étape 1 comme condition **avant** la manipulation, plutôt que d'assigner l'étape 2 à une image montrant un versement de poudre.

## Prototype d'illustrations V2 (hors site)

- Un prototype photographique **sans titres ni étiquettes intégrés** a été produit en six panneaux ; il conserve le même opérateur en bleu marine/vert et un même chantier.
- Les panneaux 2 et 3 montrent mieux l'eau préparée et la poudre introduite au gâchage.
- **Refus de publication** de cette V2 pour les raisons suivantes : panneau 4 montrant encore une pâte trop coulante et une protection respiratoire incohérente ; dimensions de panneaux initiales 1:1, alors que le site attend 3:2 ; cadrages de conversion 3:2 tronquant certains visages/outils.
- Les variantes d'affiches générées après le prototype sont **rejetées** : elles inscrivent des titres et génèrent des logos/packshots approximatifs dans les pixels, et ne conviennent pas à l'architecture du site.
- Ne pas confondre un aperçu visuel avec un guide de mise en œuvre approuvé.

## Suite

1. Réaliser **une photo seule** de consistance de mortier-colle non coulante, masque cohérent avec le reste, pâte tenant sur la spatule, sans texte.
2. Recomposer ensuite six scènes natives 3:2 sans couper le geste ni la tête.
3. Contrôler références d'outils, étiquette officielle, cohérence des EPI selon FT/FDS (pas de valeurs de dosage inventées).
4. Après validation technique/graphique, générer WebP 1620×720, mettre à jour source sprite + SHA manifestes et faire tourner les tests Cloudflare ; les PDF doivent correspondre au nouveau rendu.
5. Passer ensuite à la référence critique suivante, `BOND-C2TE-S1`.

L'étape actuelle fournit un gain immédiat **image/titre** en conservant intégralement les images de production précédentes.
