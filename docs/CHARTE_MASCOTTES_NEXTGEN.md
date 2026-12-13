# Charte d’intégration visuelle — NextGen Building Solutions

**Version 3 — 13 décembre 2026.** Illustration industrielle validée par l'utilisateur, appliquée au composant `src/components/AboutStory.astro`.

## Référence créative

Le montage industriel choisi montre les personnages FENEK dans trois scènes coordonnées : conception avec une table de dessin, production avec convoyeur et contrôle technique, distribution près du camion. Le rendu est une **illustration conceptuelle**, non une photographie d'installation réelle de NextGen.

Fichier optimisé utilisé par le site : `public/images/illustrations/approche/industrial-nextgen-scenes.avif` (1350 × 306 px, 18,3 Ko). Il provient du visuel validé, recadré pour supprimer les anciens titres et cartes intégrés aux pixels. Les trois visuels SVG antérieurs et l'image de référence `public/images/Nexo-Geno.webp` restent conservés dans le dépôt pour d'autres usages.

## Mise en page de la section

Le composant `AboutStory.astro` affiche un en-tête industriel, une scène panoramique en trois parties parfaitement contiguës, une ligne de progression lumineuse, puis **trois cartes en HTML réel**, numérotées 01, 02 et 03. Les textes, étiquettes et CTA ne sont jamais figés dans une image. Le bandeau se termine par le lien vers `/{lang}/contact/` ; toutes les informations sont localisées en français, arabe et anglais.

**Consigne éditoriale explicite : aucun nom de mascotte dans les textes de cette section**, y compris dans les sous-titres, les rôles visibles et les trois langues. Leur identité est visuelle. Ne pas réintroduire des libellés nominatifs lors d'une traduction.

## Charte et intégrité de marque

- Préserver les personnages dans l'illustration de référence et le vrai logo NextGen présent dans l'en-tête du site. Ne pas présenter les bâtiments et machines illustrés comme des installations réelles.
- Couleurs : bleu nuit industriel, contrastes blanc clair, accent vert lumineux. Trois étapes faciles à distinguer, sans éléments qui semblent cliquables mais ne le sont pas.
- **Desktop :** panorama unique avec trois portions issues du même fichier, puis trois cartes vitrées indépendantes pour le texte.
- **Mobile :** une carte après l'autre, chacune montrant le tiers correspondant du panorama (une seule ressource téléchargée et mise en cache).
- **Arabe :** lecture et cartes en RTL, sans miroir du texte imprimé dans le décor ni inversion de visage. Centrage logique à vérifier sur chaque format.
- Sémantique accessible : vraie liste ordonnée, titres de niveaux corrects, texte éditorial maintenu dans le DOM, lien de contact focusable, médias purement décoratifs ou scène globale étiquetée.
- Ne pas ajouter de JavaScript client ou d'images haute résolution sans justification. Garder un asset compact (cible sous 60 Ko) et privilégier CSS responsive.

## Vérifications et retour arrière

- `tests/test_about_mascots.py` : asset local, absence des noms dans les textes du composant, carte et parcours responsive.
- `tests/test_lot79_manufacturing_approach.py` et `tests/test_illustrations_layout.py` : présence et signature de l'AVIF, conservation des anciennes illustrations.
- `tests/test_lot80_live_manufacturing_readonly.py` et `scripts/check_public_manufacturing_approach.py` : contrôle sans écriture des trois pages et du SHA256 du fichier réellement servi.
- `scripts/check_browser_pages.py` : trois cartes, étiquettes, CTA, débordement horizontal, mobile et RTL.
- `AUDIT.md` et `docs/REPRISE_PROJET_NEXTGEN.md` : mesures, statut CI/Cloudflare, limites et décisions.
- En cas de régression, utiliser `git revert` du lot front-end et vérifier le déploiement Cloudflare. Aucune opération sur Supabase n'est requise.
