# FDS FENEK — reprise de travail / lot d'enrichissement (13 décembre 2026)

## Décision du propriétaire
- **Le dépôt `Verwolfy/nextgen-website` reste PUBLIC.** Les brouillons FDS peuvent y demeurer.
- Ne pas utiliser TinyFish pour ce projet.
- Ne pas transformer les brouillons en FDS officielles ni les inscrire comme FDS validées dans l'ERP sans vérifications réelles.
- Les PDF de travail sont générés comme artefact Actions (non destinés à être servis automatiquement dans `public/`).

## État du dépôt au terme du lot
- 50 fichiers individuels `supports/fds/dossiers-travail/<code>.md`.
- 50 fiches de collecte complémentaires individualisées dans `supports/fds/matrice-hse-50.json`, avec contrôles ciblés en rubriques **3** (composants), **8** (exposition) et **9** (propriétés).
- Références documentaires comparatives : fabricants Mapei/Sika, à utiliser pour la méthode et les questions de revue, **pas** pour attribuer des classifications FENEK.
- PDF A4 reprenant la palette et le logo NextGen de la charte des FT via `scripts/render_fenek_fds_drafts.py`; le générateur insère trois encadrés de recherche spécifiques au produit.
- Workflow `.github/workflows/fenek-fds-drafts.yml` : génère 50 HTML et 50 PDF et vérifie la présence des encadrés.
- `package.json` : les anciennes gardes de confidentialité bloquantes ont été retirées.
- Un test ancien `tests/test_supports.py` a été adapté aux 50 brouillons dans le dépôt public.

## Références comparatives retrouvées en documentation fabricant
- MAPEI KERAFLEX, colle cimentaire, page documentaire : https://www.mapei.com/no/en-no/products-and-solutions/products/product-details/keraflex
- Sika ViscoCrete 10, adjuvant : https://gbr.sika.com/en/construction/concrete/concrete-technology/fair-faced-concrete/sika-viscocrete-10gb.html
- SikaLatex, liant latex : https://usa.sika.com/en/construction/repair-protection/bonding-agents/acrylic-bonding-agents/sikalatex.html
- Sikadur 33, époxy bicomposant, SDS A/B : https://usa.sika.com/en/construction/repair-protection/multi-purpose-epoxies/adhesives/sikadur-33.html
- Sikaflex PRO-3 Purform, mastic PU : https://gbr.sika.com/en/distribution/sealants/specialist/sikaflex-pro-3-purform.html
- Sikalastic 515 AC, revêtement acrylique : https://usa.sika.com/sarnafil/en/products-systems/liquid-applied-products/roof-coatings/acrylic-coatings/sikalastic-515-ac.html
- Structure réglementaire 16 rubriques : https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32020R0878

## Travaux HSE restant nécessaires
1. Recueillir la **composition exacte** des 50 formulations, ainsi que les compositions de chaque composant dans les systèmes A/B.
2. Déterminer la classification propre à chaque mélange avec les FDS des matières premières et les justificatifs HSE.
3. Qualifier les mesures physiques, limites d'exposition, toxicologie, écologie, premiers secours, transport et élimination par produit.
4. Revoir la conformité applicable au marché algérien et autres marchés cibles.
5. Traduire et vérifier FR/AR/EN le texte maître, avant validation signée et versionnée.
6. Ne définir `fds_validee=true` dans Supabase qu'après cette validation.

**IMPORTANT :** l'existence d'un dossier avec 16 rubriques, même avec des encadrés de collecte, ne constitue pas une FDS prête à être employée sur chantier.
