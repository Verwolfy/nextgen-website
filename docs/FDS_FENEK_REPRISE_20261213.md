# Point de reprise — FDS FENEK (13 décembre 2026)

## Réalisé

- 50 dossiers individualisés avec rubriques FDS 1–16 : `supports/fds/dossiers-travail/{code}.md`.
- Source des identités produit : `src/data/catalogue-projets.json`.
- Sources comparatives par famille : `docs/FDS_FENEK_PROGRAMME_50_20261213.md`.
- Générateur A4 privé `scripts/render_fenek_fds_drafts.py` : logo officiel NextGen depuis `supports/assets/Logo1.jpg`, palette et hiérarchie documentaire des FT existantes.
- CI `fenek-fds-private-drafts.yml` : exécution GitHub Actions **réussie**, run 49154079168, 50 HTML et 50 PDF privés créés ; contrôle du nombre, de l'en-tête PDF et de la taille réussi.
- Artefact ZIP : `fenek-fds-50-dossiers-travail-NON-VALIDES`, ID 16692534956, expiration **20 décembre 2026** : https://github.com/Verwolfy/nextgen-website/actions/runs/49154079168
- Build + security NextGen sur le commit `0ff0695` : réussi (run 49154079170).
- Aucun PDF de travail placé dans le répertoire public du site ; aucun statut de validation FDS dans Supabase n'a été modifié.

## Étapes nécessaires avant émission de vraies FDS

1. Obtenir les compositions réelles exactes et versions de formule des 50 produits (y compris parties A/B des kits).
2. Examiner les FDS récentes des fournisseurs de matières premières, données d'analyse HSE, classification et exigences réglementaires des pays de vente.
3. Rédiger complètement chacune des 16 sections avec des données vérifiées, sans reprendre les classifications d'autres marques.
4. Vérifier que les notices FT/FDS de marché concurrent ne sont pas prises pour des analyses de formule FENEK.
5. Traduire FR/AR/EN sur une version maître validée, réaliser revue visuelle et pagination PDF, signer/date/versionner.
6. Seulement après signature : publier les FDS finales et activer les indicateurs de validation côté ERP.

## Vigilance

Les dossiers générés comportent des listes d'informations à établir, **pas** des conseils de sécurité définitifs destinés aux utilisateurs. Les 50 PDF générés sont des maquettes de travail internes, pas 50 FDS conformes prêtes à être remises aux clients.
