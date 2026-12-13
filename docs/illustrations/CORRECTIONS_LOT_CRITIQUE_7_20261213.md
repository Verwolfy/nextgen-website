# Reprise des parcours illustrés — lot des 7 références critiques (13 décembre 2026)

## Décision et portée
- Dépôt public `Verwolfy/nextgen-website`, branche `main` directement. **Aucun usage de TinyFish**.
- Les six scènes des **7 références critiques** ont été reprises dans les assets WebP du site ; les 43 autres références restent à corriger conformément à `docs/AUDIT_PARCOURS_ILLUSTRES_50_300_SCENES_20261213.md`.
- Ne pas considérer ces illustrations comme une validation d'essais ou d'une formulation FENEK : les guides demeurent `BROUILLON`.
- Les textes d'étapes sont affichés via `src/data/fenek-v3-reviewed.ts` et `src/data/fenek-critical-editorial.json` en FR, AR et EN ; **aucune durée ni dosage inventé**.

## Résultat par planche
| Référence | Nouveau travail visuel | Correction des légendes |
|---|---|---|
| BOND-C2FT | **Six nouvelles scènes photographiques** 3×2, 1620×720 WebP, de préparation à la pose ; aucune légende incrustée. | Six titres et descriptions indépendants FR/AR/EN, réalignés et plus précis. |
| BOND-C2TE-S1 | **Recadrage depuis la source historique** des six images : numéros IA et légendes AR/EN/FR supprimés des pixels ; panneau 3:2 par étape. | Suivi de support, eau, malaxage, peignage, double encollage si nécessaire, pose. |
| PROOF-EP-PRIM | Nouvelle version WebP ré-encodée à partir des scènes existantes (pas de nouvelle photographie). | Préparation mécanique → aspiration → introduction A/B → malaxage → répartition → uniformisation au rouleau ; sablage éventuel mentionné uniquement selon système. |
| PROOF-EP-SR | Nouvelle version WebP ré-encodée à partir des scènes existantes (pas de nouvelle photographie). | Préparation → primaire compatible si prévu → mélange A/B → versement → répartition → débullage. |
| FLOW-SP-PF | Nouveau WebP : panneau 6 remplacé par un **schéma** de machine de compression et d'éprouvette, plutôt que de présenter une inspection visuelle comme essai de résistance. | Textes trilingues explicites sur essais et réserve que le dessin ne constitue pas une donnée d'essai FENEK. |
| FLOW-RT | Nouveau WebP : panneau 6 remplacé par un **schéma** de mesure de résistance à la pénétration sur mortier, pas un cône d'affaissement. | Explication des mesures à échéances successives et absence de résultats attribués à FENEK. |
| FLOW-AC | Nouveau WebP : panneau 6 remplace le thermomètre infrarouge trompeur par une **vue schématique d'éprouvette avec armatures** et préparation des contrôles. | Les contrôles de prise et de compatibilité acier doivent être établis par essais pertinents, sans prétendre que l'image les certifie. |

## Vérifications techniques
- Tous les WebP attendus ont une grille 3 colonnes × 2 rangées, **1620 × 720**, six fenêtres 540 × 360.
- Pour chaque modification, les empreintes SHA-256 ont été synchronisées entre `src/data/fenek-v3-manuals.json` et `src/data/fenek-enhanced-artwork.json` : intégrité de la page et du PDF via le manifeste révisé.
- Générateur de reprise `scripts/rebuild_fenek_critical_artwork.py`, workflow `.github/workflows/fenek-critical-illustration-repair.yml`, intégration Astro dans `src/data/fenek-v3-reviewed.ts` + `src/data/fenek-critical-editorial.json`.
- La **source d'archive** `sourceV3Sha256` reste inchangée, la traçabilité d'origine des 50 illustrations est conservée.
- Le sous-lot époxy est **une correction éditoriale**, non une refonte photographique complète.
- Les schémas FLOW sont techniquement plus explicites que les images remplacées, mais une harmonisation future avec les photos semi-réalistes reste souhaitable pour une homogénéité esthétique totale.

## Reprise
- **7/50 références critiques prises en charge et 7/7 WebP remplacés**, correction éditoriale FR/AR/EN pour les six autres références, plus C2FT propre.
- Restent **43 références** de l'audit initial (31 majeures et 12 modérées) nécessitant un programme de remplacement distinct.
- Ne pas faire passer le statut `BROUILLON` à validé uniquement à partir d'images.
- Exécuter build, vérification du rendu sur les fiches FR/AR/EN, en RTL arabe et les impressions PDF après tout nouveau commit.
