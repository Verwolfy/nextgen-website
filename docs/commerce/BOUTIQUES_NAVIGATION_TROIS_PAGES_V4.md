# Boutique distributeur — 3 pages indépendantes (V4)

**12 décembre 2026.** Correction du problème signalé : les boutons Accueil, Nos produits et Notre magasin étaient trois ancres d'une seule page. Ils sont maintenant trois vues statiques distinctes avec des URLs propres au vendeur.

## URLs de la boutique pilote

| Vue | URL FR (également AR et EN) |
| --- | --- |
| Accueil | /fr/boutique/ets-benamara-fils/ |
| Nos produits | /fr/boutique/ets-benamara-fils/produits/ |
| Notre magasin | /fr/boutique/ets-benamara-fils/magasin/ |

Chaque langue est construite avec trois sorties HTML physiques : les wrappers Astro boutique/index.astro, boutique/produits/index.astro et boutique/magasin/index.astro. Les trois utilisent src/components/DistributorStorefront.astro pour préserver un seul système graphique et le même filtre d'identité approuvée.

Le navigateur conserve le slug vendeur et la vue lorsqu'il change de langue. Le logo et Accueil ouvrent la page d'accueil du vendeur ; Nos produits et Notre magasin ouvrent leurs propres URLs ; Retour NextGen ouvre /{lang}/. Les anciennes URLs de boutique restent compatibles.

Douze nouvelles réécritures Cloudflare 200 dans public/_redirects servent les pages /produits/ et /magasin/, avec ou sans slash, par FR/AR/EN ; six réécritures racines sont conservées. scripts/verify_fenek_deployment.mjs autorise strictement ces 18 routes et continue de vérifier les redirections historiques. Le build Cloudflare confirme 109 règles valides.

Accueil : identité, bannière, présentation, partage et cartes vers les deux autres pages. Nos produits : uniquement offres réellement autorisées/publiées, recherche, marques, photos FENEK contrôlées, message de contact si aucune offre. Notre magasin : uniquement adresse, horaires, GPS et contacts du profil public validé. L'appel Supabase catalogue est évité sur Accueil et Notre magasin ; une demande d'identité publique ciblée par vendeur est conservée sur les trois vues. Vendeur absent ou suspendu : pas de fausse identité publique et message d'indisponibilité.

## Validation

- Build Astro, CI et tests automatisés du site : SUCCESS, commit 5b3f428211a00dd8438c44ec0c39f17219d47e32, déploiement Cloudflare 3750764b-be07-42e8-b5db-c7e060bf74c5.
- Trois modèles HTML FR/AR/EN générés, 109 règles Cloudflare reconnues.
- Test de clic réel 320/390px et RTL restant à faire : Cloudflare Browser Rendering était limité par HTTP 429 ; vérification Web n'a pas accédé aux URLs non indexées. Ne pas prétendre ce test effectué.
- Aucune écriture Supabase, publication d'offres, commande, changement de prix, DNS personnalisé ou sous-domaine marchand.

**Fichiers :** src/components/DistributorStorefront.astro, src/pages/[lang]/boutique/{index,produits/index,magasin/index}.astro, public/scripts/site-distrib-directory.js, public/_redirects, scripts/verify_fenek_deployment.mjs et tests/site_distrib_brand_store.test.mjs.