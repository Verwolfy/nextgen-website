# Charte d’intégration — mascottes Nexo & Geno

**NextGen Building Solutions — 13 décembre 2026.** Ce document décrit la version 1 intégrée au site, pas une nouvelle identité visuelle générée.

## Identité de référence

- **Nexo** : fennec en tenue grise à détails verts, tablette à la main, situé à gauche sur la référence d'origine. Rôle : analyse du besoin, dimensionnement, conception, repères techniques.
- **Geno** : fennec en tenue grise à détails bleus, foulard bleu, casque de chantier à la main, situé à droite sur la référence. Rôle : réalité chantier, mise en œuvre, distribution, accompagnement.
- **Le duo** : passage de la démarche technique à l'utilisation sur le terrain. Leurs noms, expressions, proportions, couleurs et accessoires ne doivent pas varier arbitrairement.
- **Référence web officielle réutilisée** : `public/images/Nexo-Geno.webp`. L'illustration est également utilisée en repli de la vidéo de présentation, dont la source `AboutVideo.astro` reste inchangée.
- Le **logo officiel NextGen** reste indépendant : ne jamais substituer un lettrage inventé dans une image générée au vrai fichier logo.

## Premier déploiement : « Notre démarche industrielle »

Fichier `src/components/AboutStory.astro` :

| Étape | Ambassadeur | Visuel industriel conservé |
| --- | --- | --- |
| 01 — conception | Nexo | `01-concevoir.svg` |
| 02 — production | Nexo & Geno | `02-produire.svg` |
| 03 — distribution | Geno | `03-distribuer.svg` |

La vignette des mascottes est découpée **visuellement par CSS** à partir du même fichier officiel, sans copie binaire supplémentaire. Les trois illustrations vectorielles existantes restent le décor ; aucune photographie fictive d'usine n'est présentée comme installation réelle NextGen.

Les textes restent dans `src/data/editorial.ts` pour FR/AR/EN ; les rôles et libellés supplémentaires sont traduits dans le composant. Les trois actions mènent au **catalogue**, au **réseau distributeurs** et au **contact**. Deux étiquettes par étape au maximum. La note de portée technique reste disponible dans un élément repliable accessible, sans fausse revendication de validation produit.

## Règles de présentation

- Conserver la charte bleu nuit, blanc cassé et vert NextGen ; les détails bleus de Geno doivent rester reconnaissables.
- Mascottes secondaires aux informations produits : ne pas masquer photos d'emballage, références, données ou contrôles d'interface.
- Aucun discours artificiellement enfantin ; pas de faux rôles d'ingénieur habilité ni de certification non obtenue.
- Images locales `loading="lazy"`, `decoding="async"`, dimensions explicites ; respecter la réduction des mouvements.
- Responsive mobile avec ordre 01→02→03, sans navigation horizontale. Respecter le sens AR RTL sans inverser Nexo et Geno à l'intérieur de la photo originale.
- L’image est décorative (`alt=""`) lorsque son rôle est déjà décrit immédiatement par un texte visible. Les liens restent au clavier avec focus apparent.
- L'aide technique future du calculateur doit rester **facultative**, non intrusive et ne jamais altérer les coefficients de calcul.

## Recette et suivi

- Test de structure : `tests/test_about_mascots.py`, ajouté à la suite Python GitHub.
- Contrôle public à lecture seule : `scripts/check_public_manufacturing_approach.py`, vérification des trois langues, des rôles, des trois SVG, du fichier WebP d’origine et de l'indexation publique.
- Vérifier la CI Astro, la recette navigateur et Cloudflare Pages sur le SHA final. Les scores Lighthouse et les contrôles sur les autres pages doivent être présentés comme tels, sans extrapolation.
- Évolutions ultérieures : scènes 3D complètes conception / fabrication / distribution avec les **mêmes visages et accessoires** à valider sur captures ; extensions calculateur et catalogue seulement après une revue de lisibilité et de performance.
- Retour arrière en cas de régression : `git revert` des commits du lot sur `main`, sans réécrire l'historique et sans intervention sur la base Supabase.
