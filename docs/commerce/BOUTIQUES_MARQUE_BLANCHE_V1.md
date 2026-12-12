# Boutiques indépendantes des distributeurs — lot V1 (12 décembre 2026)

**Suite V2 déjà livrée :** [BOUTIQUES_MARQUE_BLANCHE_V2_OPTIMISATIONS.md](BOUTIQUES_MARQUE_BLANCHE_V2_OPTIMISATIONS.md) — recherche, contacts, partage, isolation API par vendeur et recette FR/AR/EN. Ce document V1 demeure une archive de conception.

## Objectif

Fournir à chaque distributeur **une vitrine publique visuellement autonome** : le visiteur doit reconnaître la marque et le magasin du vendeur, pas une page institutionnelle NextGen. NextGen continue d'héberger la solution et les données centralisées Supabase ; le distributeur vend/facture/livre pour son propre compte.

## Parcours désormais implémenté

1. La page autonome trilingue `/[fr|ar|en]/boutique/<slug>/` utilise `src/pages/[lang]/boutique/index.astro`, sans `Layout.astro` institutionnel et donc sans menu NextGen, N-G Membres, barre de recherche NextGen ni pied de page institutionnel. Elle présente un en-tête portant le nom et le logo approuvés du vendeur, une couverture photographique, son texte, ses contacts et coordonnées réels, et un petit crédit technique NextGen en pied de page.
2. Les liens d'annuaire `public/scripts/site-distrib-directory.js` ouvrent la vitrine autonome sur une **adresse propre**. Six règles de proxy interne Cloudflare Pages dans `public/_redirects` réécrivent `/<lang>/boutique/<slug>/` vers la page statique commune, tout en conservant le chemin marchand dans la barre d'adresse. Le JavaScript résout le slug dans le chemin, avec compatibilité de l'ancien paramètre `?vendeur=`. L'ancienne boutique `/[lang]/distributeurs/boutique/?vendeur=<slug>` est **toujours accessible**, sans rupture des liens historiques.
3. FR, AR RTL, EN sont disponibles via un sélecteur trilingue qui conserve la référence du vendeur. Le design est responsive et les images publiques sont toujours chargées depuis l'API média existante.
4. L'identité (nom, photos, description, liens, horaires, GPS) passe **uniquement** par l'API publique `/api/site-distrib/directory`, qui ne retourne que les distributeurs actifs, approuvés, visibles, avec les éléments de boutique autorisés et approuvés. Le navigateur vérifie les paramètres `vendeur` (slug). Aucune clé Supabase ni donnée privée n'est utilisée par la page.
5. Les articles proviennent uniquement de `/api/site-distrib/public-catalogue` : offres **published** dont le vendeur et le produit sont encore autorisés. Un vendeur n'a pas accès aux brouillons, à une vente automatique ou à des commandes créées par cette vitrine. Pour les références FENEK commercialement autorisées, les visuels WebP sont ceux déjà validés dans `src/lib/catalogue-projets.ts` / `public/images/illustrations/produits/` ; les photos des marques tierces proviennent du stockage privé via l'API qui vérifie l'approbation et la publication. Aucun mélange de packshots.
6. Le vendeur connecté trouve sous **Ma boutique → Mon lien de boutique** le lien canonique public, un bouton copier, un lien ouvrir, un lien de partage WhatsApp volontaire et un **QR code SVG local** généré à partir de la librairie MIT `src/lib/qrcodegen.ts` sans transmission à un fournisseur tiers. Le QR est téléchargeable. Le partage n'est activé que quand `review_status='approved'` et `publication_requested=true`, avec slug vérifié. Changer de société ou se déconnecter vide immédiatement le lien et le QR.
7. L'ancien aperçu privé « Voir ma boutique comme un client », avec brouillons FENEK et produits tiers non publiés, reste distinct de la vitrine partageable ; aucune donnée privée n'est intégrée dans l'URL du QR.

La disponibilité réelle des redirections internes 200 doit être contrôlée sur le déploiement Cloudflare et en navigateur dans les trois langues ; avant ce contrôle, la présence des règles dans le dépôt ne prouve pas que la route est active.

## Garanties et limites

- La nouvelle boutique **ne publie aucun produit**. Elle affiche l'état public réel. Au 11/12, la boutique pilote est autorisée, mais elle n'a aucune offre publiée : la vitrine affiche donc un message de préparation.
- Le titre SEO vendeur est modifié à l'exécution côté navigateur ; les métadonnées d'une route Astro statique restent génériques. Le site est toujours bloqué à l'indexation via robots.txt, X-Robots-Tag et méta noindex, conformément au maintien délibéré en pré-lancement. **Ne pas retirer ces protections sans accord SEO/juridique.** Pour une indexation des vitrines, les méta, canonical, OpenGraph et hreflang doivent être générés côté serveur pour chaque vendeur et chaque domaine.
- Les couleurs du lot V1 reprennent l'univers graphique professionnel bleu-vert NextGen, mais **l'identité est bien celle du marchand** : son logo et sa couverture approuvés apparaissent en premier. La sélection de palettes personnalisées vendeur n'est pas encore enregistrée dans Supabase ; cela exigera un nouveau schéma, un contrôle de contraste et une approbation de design.
- L'achat/paiement/commande, la facturation et la livraison ne sont pas activés par ce lot. L'activation commerciale nécessite d'abord le chantier distinct de publication des offres et de commande de bout en bout, sous responsabilité du vendeur.
- **Aucun nouveau domaine DNS, sous-domaine wildcard, certificat ou table Supabase de mapping de domaines n'a été créé automatiquement.** Aucun nom de domaine appartenant à un commerçant n'est connu/vérifié à ce jour.

## Décision du propriétaire : conserver le domaine NextGen (12 décembre 2026)

**Choix retenu et définitif pour le périmètre actuel :** toutes les vitrines indépendantes utilisent une adresse courte sous le domaine principal NextGen, par exemple `https://nextgen-buildingsolutions.com/fr/boutique/ets-benamara-fils/`. Les traductions utilisent `/ar/` ou `/en/`, avec le même slug.

Il **n'est pas prévu** de connecter un domaine de magasin, de créer un sous-domaine spécifique, de gérer des certificats pour des domaines tiers ou de déployer Cloudflare for SaaS. Il n'est donc pas nécessaire de créer de table Supabase `site_distrib_domaines_boutique`, ni de système de routage par en-tête Host.

La **marque blanche est visuelle et commerciale**, et non une propriété de domaine : chaque vendeur garde son logo, sa bannière, son contenu et son catalogue approuvé. L'adresse publique propre, le QR code et les boutons de partage actuellement livrés constituent le parcours officiel.

L'ancienne étude de domaines personnels est classée **non retenue** ; ne la réintroduire qu'en cas de demande explicite du propriétaire.

## Recette et critères d'acceptation V1

- [x] FR/AR/EN HTTP 200 pour la boutique approuvée ; nom vendeur et contacts publics corrects, logo/couverture chargés (test image complete + naturalWidth), sans menu institutionnel NextGen.
- [x] FR/AR/EN conservent le même vendeur ; tests réels 320/390px sans débordement ni erreur JS, arabe RTL correct.
- [x] Ancienne boutique répond HTTP 200 et le nouvel annuaire pointe vers `/fr/boutique/ets-benamara-fils/` ; proxy 200 fonctionne et préserve la barre d'adresse.
- [ ] Test du vendeur introuvable : aucune identité ni offre privée exposée (vérifié) ; compléter plus tard les cas de suspension et retrait avec deux vrais comptes.
- [ ] Avec 0 offre publiée, état vide confirmé en production (vérifié). Offres publiées/révoquées : tests API simulés réussis, recette commerciale réelle à faire.
- [ ] QR SVG généré localement et bouton de téléchargement activé dans le navigateur (événement de test vérifié). Reste à tester l'affichage conditionné à une vraie session vendeur, la copie, WhatsApp et le scan du QR sur téléphone.
- [ ] Un compte distributeur A ne peut pas accéder aux données privées du vendeur B ; l'annuaire public n'expose pas les données ERP.

Tests unitaires `tests/site_distrib_brand_store.test.mjs` et tests préexistants `npm run test:distributors`. Le **test navigateur anonyme** ne remplace pas la recette réelle du partage sous session distributeur.

**Livraison contrôlée au 12/12/2026 :** code déployé Cloudflare Pages avec succès au commit `da747dd6f1244c4dd67b9244213a4956c3e9c01f` (déploiement `bd11c299-0df0-4c49-9f67-9757df8f99ff`). Playwright réel : trois langues × 320/390px, titre/nom/logo/couverture du vendeur approuvé, média complet (logo largeur 513px, couverture largeur 1568px), barre institutionnelle absente, zéro offre publiée, annuaire + ancien lien, QR SVG local dans le portail sans authentification simulée. **Aucun domaine tiers, aucune offre ni commande activés.**

## Fichiers du lot

- `src/pages/[lang]/boutique/index.astro` — page autonome trilingue.
- `public/scripts/site-distrib-directory.js` — projection publique réutilisée, changements de langue, identité vendeur et visuels FENEK.
- `src/pages/[lang]/espace-distributeur/index.astro` — partage, QR SVG local, lien WhatsApp.
- `public/scripts/site-distrib-portal.js` — lien conditionné à la publication approuvée, copie et nettoyage de session.
- `tests/site_distrib_brand_store.test.mjs`, suite existante et `package.json`.

## Restant et sécurité des données

Les développements de marque blanche n'ont pas besoin de recopier les profils Supabase ni le catalogue NextGen. Tous les appels lisent la projection publique filtrée. Préserver l'absence de publication automatique et ne pas inventer de logo ou de conditions commerciales. Une personnalisation couleur persistante (avec version publique approuvée) et les commandes réelles restent des chantiers ultérieurs soumis aux validations métier. **Les domaines et sous-domaines personnels ne sont pas prévus**, conformément à la décision du 12/12/2026.
