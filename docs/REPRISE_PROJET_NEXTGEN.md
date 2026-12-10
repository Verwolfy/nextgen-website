# NextGen Building Solutions — point de reprise opérationnel

**Dernière mise à jour : 10 décembre 2026 (UTC).**  
**Document de référence PRIORITAIRE pour reprendre ce projet dans une nouvelle discussion.**
Ce fichier présente **l'état courant** ; le journal historique plus détaillé est dans [`docs/ETAT_AVANCEMENT.md`](ETAT_AVANCEMENT.md). Certaines notes historiques antérieures sont devenues obsolètes et ne doivent pas être traitées comme le dernier état.

## 1. Où reprendre

- **Site de production :** https://nextgen-buildingsolutions.com/
- **Dépôt :** https://github.com/Verwolfy/nextgen-website — Astro 6, FR / AR (RTL) / EN, branche `main`.
- **Déploiement :** GitHub `main` → Cloudflare Pages, projet `nextgen-website`.
- **Backend distributeurs :** Supabase, projet `wenydirqtmkywbxbxfal`, mêmes données ERP avec tables `site_distrib_*` séparées et RLS.
- **URLs :**
  - Annuaire public : `/fr/distributeurs/` (également `/ar/`, `/en/`).
  - Boutique publique : `/fr/distributeurs/boutique/?vendeur=ets-benamara-fils`.
  - Espace distributeur privé : `/fr/espace-distributeur/`.
  - Administration réseau : `/fr/admin/reseau/`.
  - Accès en en-tête : **N-G Membres** animé, avec accès administrateur/distributeur.
- **État du dernier déploiement de CODE attesté avant ce document :** Cloudflare Pages **réussi**, commit `93d989889f3c02632c30392b70cc804415852bcc`, 10/12/2026, déploiement `39ed0ee5-cc32-4652-a474-97c0f8599445`. **Après toute mise à jour documentaire, revérifier le nouvel SHA de production : la mention précédente n'atteste pas un commit ultérieur.**

## 2. Avancement fonctionnel (au 10/12/2026)

| Chantier | État et limites |
| --- | --- |
| Site vitrine, navigation, langue | Présent en FR/AR/EN ; catalogue FENEK de **50 références** et maquettes produits existantes. Ne pas considérer les FT/FDS/performances comme des homologations techniques. |
| N-G Membres | Logo N-G animé en en-tête, menu administrateur/distributeur, intégration à la navigation et au mobile. |
| Annuaire distributeurs | Public pour entreprises approuvées et visibles uniquement. Recherche, filtre de wilaya, logos personnels validés, localisation réelle du magasin, téléphone, itinéraire GPS, site web ; Facebook et WhatsApp uniquement si renseignés. |
| Boutique publique | Couverture et logo personnels validés, texte, coordonnées, itinéraire, offres et filtre multimarque. **Aucune offre n'est automatiquement publiée.** |
| Espace distributeur | Compte Supabase Auth, rôles, tableaux de bord, catalogue FENEK par gamme et SKU, recherche/filtres, brouillons privés, aperçu de boutique avec packshots FENEK, édition des brouillons. |
| Boutique personnalisée — option B | Onglets **Ma boutique**, **Mon magasin**, **Autres marques** : logo, couverture, description, contacts, Facebook, WhatsApp, téléphone, adresse, horaires, GPS ; import photos et brouillons de produits tiers. |
| Administration | Gestion réseau, validation commerciale manuelle des boutiques et produits tiers, précontrôle des brouillons FENEK, contrôles d'accès. |
| Publication | Un produit tiers requiert **validation explicite NextGen**, puis **publication explicite par le distributeur**. FENEK : autorisations produit/SKU, validation technique, offres publiées distinctes des brouillons. Commandes/paiements/livraisons ne doivent jamais être affirmés opérationnels sans recette ciblée. |

### Données de production : relevé en lecture seule le 10/12/2026

- **1 distributeur** approuvé et visible (pilote public : **ETS BENAMARA & FILS**).
- **2 brouillons d'offres FENEK** privés.
- **1 produit tiers**, **approuvé** (mais pas nécessairement mis en vente).
- **1 profil de boutique** approuvé et publication demandée ; **1 point de vente**.
- **0 offre publiée**. L'annuaire peut donc afficher le magasin tandis que la boutique indique « aucune offre publiée » : **c'est normal**.
- Ne pas recopier dans ce dépôt public les téléphones privés, identifiants de connexion, mots de passe, jetons, clés, GPS précis, contenus clients ou autres données confidentielles. Relire la base pour connaître les dernières valeurs ; elles peuvent changer entre les discussions.

## 3. Architecture et fichiers à connaître

- Annuaire / boutique publique : `src/pages/[lang]/[section].astro`, `src/pages/[lang]/distributeurs/boutique/index.astro`, `public/scripts/site-distrib-directory.js`.
- APIs publiques : `functions/api/site-distrib/directory.js`, `functions/api/site-distrib/public-catalogue.js`.
- Espace distributeur : `src/pages/[lang]/espace-distributeur/index.astro`, `public/scripts/site-distrib-portal.js`.
- APIs privées : `functions/api/site-distrib/catalogue-source.js`, `offer-drafts.js`, `shop-profile.js`, `shop-media.js`, `custom-products.js`, `custom-publish.js`.
- Administration : `src/pages/[lang]/admin/reseau/index.astro`, `public/scripts/site-distrib-admin.js`, `functions/api/site-distrib/admin/shop-review.js`, `admin/draft-review.js`.
- Gestion des autorisations : `src/server/site-distrib-shared.js`, `src/server/site-distrib-admin.js`, `src/server/site-distrib-shop.js`.
- Maquettes FENEK : `public/images/illustrations/produits/`, `src/lib/catalogue-projets.ts`.
- Base : `public.site_distrib_distributeurs`, `site_distrib_membres`, `site_distrib_brouillons_offres`, `site_distrib_produits_tiers`, `site_distrib_profils_boutique`, `site_distrib_points_vente`, `site_distrib_offres`, `site_distrib_moderation_journal`.
- Spécifications détaillées : `docs/commerce/CATALOGUE_BROUILLONS_DISTRIBUTEURS_V4.md`, `docs/commerce/INTEGRATION_RESEAU_PUBLIC_V1.md`, `docs/commerce/CAHIER_DES_CHARGES_V1.md`.
- Tests : `npm run test:distributors`, build Astro, tests `tests/site_distrib_directory.test.mjs`, `tests/site_distrib_shop_v1.test.mjs`, `tests/site_distrib_shop_flow.test.mjs`, `tests/site_distrib_catalogue_drafts.test.mjs` et autres suites dans `package.json`.

## 4. Prochaines étapes — ordre conseillé

1. **Recette métier connectée** : tester avec un vrai compte distributeur puis administrateur : édition des profils, image, coordonnées et GPS, brouillon tiers, approbation, affichage public, publication manuelle puis suspension. Ne pas confondre tests simulés et vraie recette navigateur.
2. **Protection des images non publiées** : le bucket Supabase `site-distrib-media` est actuellement **public** ; une URL d'objet connue peut donc ouvrir une photo avant validation. Prévoir un stockage privé pour les médias en brouillon ou une stratégie de publication séparée et des URL signées avant de garantir la confidentialité des photos. Ne pas promettre que les octets image sont privés tant que ce point n'est pas traité.
3. **Publication pilote maîtrisée** : aucune offre publiée au relevé. Vérifier le produit externe approuvé, puis laisser au distributeur la décision explicite de le publier. Ne jamais publier de son propre chef.
4. **Compléter la fiche magasin** : confirmer les coordonnées publiables, la page Facebook, WhatsApp professionnel et les horaires ; ne pas inventer ni corriger ces données sans source ou validation du distributeur. Revoir éventuellement la couverture si le distributeur le souhaite.
5. **Qualité et sécurité** : tests end-to-end FR/AR/EN et mobile (320/390 px), RTL, focus, retours d'erreur upload, droits RLS par rôle et séparation entreprises, audit des clés/service-role et du mécanisme de modération/publication ; vérifier les alertes Supabase / Cloudflare.
6. **Commandes et opérations** : préciser et tester le cycle complet commande → vendeur → facture → livraison avant toute déclaration de fonctionnalité « prête » ; le modèle choisi est **chaque distributeur vend, facture et livre directement**.

## 5. Règles de continuité entre discussions (obligatoires)

- **Au démarrage d'une nouvelle discussion :** lire **ce fichier en premier**, puis les chemins utiles ci-dessus ; vérifier la branche `main`, l'état du dernier déploiement Cloudflare et les données Supabase utiles. Ne pas reconstruire depuis zéro ni exiger de relire tout l'historique des discussions.
- **À la fin de chaque lot livré :** mettre à jour **ce document dans GitHub** dans le même travail (date UTC, ce qui fonctionne, ce qui manque, éventuels incidents, SHA déployé et vérifié, prochaines actions). Ajouter les détails historiques importants à `docs/ETAT_AVANCEMENT.md` si nécessaire.
- **Avant de répondre « terminé » :** vérifier les tests, la compilation, la publication Cloudflare du dernier commit et, lorsque possible, le comportement réel des pages/API. Si le déploiement est encore en cours, le dire explicitement.
- **Préserver l'existant :** les deux brouillons FENEK du pilote, les images choisies, la charte/logo NextGen et les trois langues ; aucun prix, autorisation ou publication fictifs.
- **Sécurité :** le dépôt est **public** ; n'y publier aucun secret, donnée personnelle ou détail commercial privé. Toutes les actions sensibles restent soumises aux autorisations requises.
- **Style de travail :** privilégier les opérations directes GitHub / Supabase / Cloudflare et les changements de code réels ; rendre un bilan français succinct « Fait / Reste à faire / Action utilisateur » sans redemander les informations déjà établies.

## 6. Reprise express à copier dans un nouveau chat

> Nous reprenons le projet NextGen Building Solutions. Lis d'abord `https://github.com/Verwolfy/nextgen-website/blob/main/docs/REPRISE_PROJET_NEXTGEN.md` sur `main`, vérifie les états GitHub/Cloudflare/Supabase, puis continue la première tâche non terminée de la section 4. Après chaque lot, mets à jour ce même document et le suivi des points restants. Ne publie aucune offre sans validation explicite. Utilise les connecteurs directs, pas TinyFish.

## 7. Dernier jalon constaté

**10 décembre 2026 :** annuaire public affichant le logo du distributeur, sa localisation magasin et des actions directes réellement configurées : téléphone, itinéraire GPS, site web. Logo vérifié au chargement ; déploiement Cloudflare correspondant au commit `93d989889f3c02632c30392b70cc804415852bcc` réussi. Le numéro commercial et la localisation sont des données vivantes : ne pas figer leurs valeurs dans ce journal.
