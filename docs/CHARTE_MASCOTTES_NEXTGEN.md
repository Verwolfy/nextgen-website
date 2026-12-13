# Charte d’intégration — mascottes Nexo & Geno

**NextGen Building Solutions — 13 décembre 2026.** Version 2 : parcours industriel continu (concept 3 approuvé), appliqué au site sans modification des mascottes ni création de fausses installations.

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

**Concept 3 — narration continue :** les trois SVG existants sont fondus dans **un seul panorama industriel** (transitions dégradées, horizon commun et chemin lumineux), sans bordures entre les illustrations ni cadres de mascottes superposés. Le duo officiel Nexo & Geno apparaît **une seule fois dans l'environnement central éclairé**, avec fondu optique ; chaque jalon nomme explicitement son ambassadeur (Nexo, le duo, Geno) sans répéter artificiellement leurs silhouettes. Une frise horizontale en trois étapes prolonge le décor puis devient verticale sur mobile. Les visuels restent ceux de NextGen : **aucune photographie fictive d'usine** présentée comme installation réelle.

Les textes restent dans `src/data/editorial.ts` pour FR/AR/EN ; les rôles et libellés supplémentaires sont traduits dans le composant. Les trois actions mènent au **catalogue**, au **réseau distributeurs** et au **contact**. Deux étiquettes par étape au maximum. La note de portée technique reste disponible dans un élément repliable accessible, sans fausse revendication de validation produit.

## Principes d'intégration visuelle approuvés

- Une **composition cohérente**, pas trois cartes-silos ni des personnages collés en coin : trois scènes fondent en un seul paysage avec tracé lumineux non cliquable.
- Un **seul fichier mascotte WebP** réutilisé : traitement CSS doux `mix-blend-mode` et `mask-image` pour éviter le rectangle blanc sur fond bleu ; pas de génération de personnages alternatifs non validés.
- Jalon 01 → 02 → 03, couleurs et typographie cohérentes, découpage par texte et non par cadres illustrés.
- L'arabe conserve le bon ordre de lecture RTL, les personnages ne sont jamais inversés dans leur photo d'origine, les liens restent localisés.
- Fond et effets réalisés en CSS/SVG décoratif léger, **sans script client** ni bibliothèque d'animation supplémentaire. Les dimensions des images évitent le déplacement de mise en page.
- Le rendu pixel par pixel exige encore une inspection visuelle de la production sur plusieurs écrans, distincte des tests de compilation et de contenu.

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
- Vérifier le build Astro, les tests de structure, la recette navigateur (jalons, trois SVG, panorama unique, trois CTA) et Cloudflare Pages sur le SHA final. Les scores Lighthouse et les contrôles sur les autres pages doivent être présentés comme tels, sans extrapolation.
- Évolutions ultérieures : scènes 3D complètes conception / fabrication / distribution avec les **mêmes visages et accessoires** à valider sur captures ; extensions calculateur et catalogue seulement après une revue de lisibilité et de performance.
- Retour arrière en cas de régression : `git revert` des commits du lot sur `main`, sans réécrire l'historique et sans intervention sur la base Supabase.
