# NextGen Building Solutions — point de reprise opérationnel

**Dernière mise à jour : 11 décembre 2026 (UTC).**  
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
- **Dernier déploiement de CODE vérifié :** Cloudflare Pages **succès**, commit `8aea9f003ff8f049069ce7fd8f101cdf03dac3d3`, déploiement `14bea443-12b2-4c39-9ac4-2cc6e8f0ab0f`, le **11/12/2026**. **153 tests distributeurs réussis, aucun échec**. Après tout nouveau commit documentaire, revérifier le dernier SHA de Cloudflare. Ne pas confondre publication du code et publication d'offres.

## 2. Avancement fonctionnel (au 10/12/2026)

| Chantier | État et limites |
| --- | --- |
| Site vitrine, navigation, langue | Présent en FR/AR/EN ; catalogue FENEK de **50 références** et maquettes produits existantes. Ne pas considérer les FT/FDS/performances comme des homologations techniques. |
| N-G Membres | Logo N-G animé en en-tête, menu administrateur/distributeur, intégration à la navigation et au mobile. |
| Annuaire distributeurs | Public pour entreprises approuvées et visibles uniquement. Recherche, filtre de wilaya, logos personnels validés, localisation réelle du magasin, téléphone, itinéraire GPS, site web ; Facebook et WhatsApp uniquement si renseignés. |
| Boutique publique | Couverture et logo personnels validés, texte, coordonnées, itinéraire, offres et filtre multimarque. **Aucune offre n'est automatiquement publiée.** |
| Photos distributeurs | **Sécurisées par bucket Supabase privé et API d'images contrôlée** : logo/couverture visibles seulement après validation, photos tiers publiques seulement si offre approuvée **et publiée** ; comptes privés servis sous jeton. Recette du chargement des photos avec un vrai compte encore nécessaire. |
| Espace distributeur | Compte Supabase Auth, rôles, tableaux de bord, catalogue FENEK par gamme et SKU, recherche/filtres, brouillons privés, aperçu de boutique avec packshots FENEK, édition des brouillons. |
| Boutique personnalisée — option B | Onglets **Ma boutique**, **Mon magasin**, **Autres marques** : logo, couverture, description, contacts, Facebook, WhatsApp, téléphone, adresse, horaires, GPS ; import photos et brouillons de produits tiers. |
| Administration | Gestion réseau, précontrôle des brouillons FENEK, revue des boutiques et produits tiers avec logo et couverture, adresse, GPS, téléphone, horaires, marque, prix et stock. **Validation atomique conditionnée à la révision exacte examinée** ; pas de publication automatique. |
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
- APIs publiques : `functions/api/site-distrib/directory.js`, `functions/api/site-distrib/public-catalogue.js`, et passerelle de médias publics/privés `functions/api/site-distrib/media.js`.
- Espace distributeur : `src/pages/[lang]/espace-distributeur/index.astro`, `public/scripts/site-distrib-portal.js`.
- APIs privées : `functions/api/site-distrib/catalogue-source.js`, `offer-drafts.js`, `shop-profile.js`, `shop-media.js`, `custom-products.js`, `custom-publish.js`.
- Administration : `src/pages/[lang]/admin/reseau/index.astro`, `public/scripts/site-distrib-admin.js`, `functions/api/site-distrib/admin/shop-review.js`, `admin/draft-review.js`.
- Gestion des autorisations : `src/server/site-distrib-shared.js`, `src/server/site-distrib-admin.js`, `src/server/site-distrib-shop.js`.
- Maquettes FENEK : `public/images/illustrations/produits/`, `src/lib/catalogue-projets.ts`.
- Base : `public.site_distrib_distributeurs`, `site_distrib_membres`, `site_distrib_brouillons_offres`, `site_distrib_produits_tiers`, `site_distrib_profils_boutique`, `site_distrib_points_vente`, `site_distrib_offres`, `site_distrib_moderation_journal`.
- Spécifications détaillées : `docs/commerce/CATALOGUE_BROUILLONS_DISTRIBUTEURS_V4.md`, `docs/commerce/INTEGRATION_RESEAU_PUBLIC_V1.md`, `docs/commerce/MEDIAS_DISTRIBUTEURS_ACCES_CONTROLE.md`, `docs/commerce/CAHIER_DES_CHARGES_V1.md`. Révisions commerciales : `commerce/spec/site_distrib_v6_revision_review.sql`, `commerce/spec/site_distrib_v6_revision_timestamps.sql`.
- Tests : `npm run test:distributors`, build Astro, tests `tests/site_distrib_directory.test.mjs`, `tests/site_distrib_shop_v1.test.mjs`, **`tests/site_distrib_shop_review_snapshot.test.mjs`**, `tests/site_distrib_shop_flow.test.mjs`, `tests/site_distrib_catalogue_drafts.test.mjs` et autres suites dans `package.json`.

## 4. Prochaines étapes — ordre conseillé

1. **Recette métier connectée — encore à réaliser** : tester avec un vrai compte distributeur et un vrai compte administrateur : édition du profil, images privées, adresse/GPS, produit tiers, validation, affichage public, publication manuelle puis suspension. Les tests automatisés simulant un membre propriétaire, un accès à un autre vendeur et un administrateur sont ajoutés mais **ne remplacent pas une session réelle**.
2. **Médias privés — réalisé, recette complète restante :** bucket `site-distrib-media` privé ; accès image via API contrôlée. Tests publics sur production confirmés (logo/couverture 200, produit non publié 404, accès privé anonyme 401, ancien lien direct 400). **10/12/2026 :** téléchargement des images privées désormais annulé sur changement de compte et recharge d'écran ; tests simulés pour membre, administrateur et refus d'accès inter-distributeurs. Audit non destructif : **7 images stockées, 3 référencées, 4 non référencées**. Ne supprimer aucun objet sans autorisation. Restant : recette connectée du rendu des images et contrôles historiques CDN. Voir `docs/commerce/MEDIAS_DISTRIBUTEURS_ACCES_CONTROLE.md`.
3. **Publication pilote maîtrisée** : aucune offre publiée au relevé. Vérifier le produit externe approuvé, puis laisser au distributeur la décision explicite de le publier. Ne jamais publier de son propre chef.
4. **Compléter la fiche magasin** : confirmer les coordonnées publiables, la page Facebook, WhatsApp professionnel et les horaires ; ne pas inventer ni corriger ces données sans source ou validation du distributeur. Revoir éventuellement la couverture si le distributeur le souhaite.
5. **Qualité et sécurité** : **10/12 :** modification du point de vente => validation en attente. **11/12 :** approbation admin atomique sur la version exacte (profil, GPS, produit). **11/12, lot mobile/RTL :** les 7 onglets distributeur utilisent `tablist/tab/tabpanel`, une seule entrée clavier, les flèches directionnelles RTL/LTR, Début/Fin ; raccourcis avec focus dans le panneau ; cartes administrateur adaptées aux petits écrans et zones tactiles de 44 px ; 3 tests de régression supplémentaires, **153 tests distributeurs réussis** et build Cloudflare réussi. Vérification du site en arabe : **320 px espace distributeur** et **390 px boutique publique**, RTL correct et aucun débordement horizontal de la page (parties publiques/sans connexion). **Restent :** recette avec sessions réelles pour onglets, images, modération, FR/AR/EN sur 320/390 px ; audit des droits RLS/alerte Cloudflare/Supabase, retour d'erreur upload et réglage du focus.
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

**11 décembre 2026 — Navigation clavier, adaptation mobile et arabe RTL :** corrections livrées dans `src/pages/[lang]/espace-distributeur/index.astro`, `public/scripts/site-distrib-portal.js` et `src/pages/[lang]/admin/reseau/index.astro`. Les 7 onglets du distributeur sont de vrais onglets accessibles (associations `aria-controls` et `aria-labelledby`, `tabindex` piloté, touches flèches RTL/LTR, Début/Fin, focus des raccourcis). L'interface admin ne déborde plus à cause des fiches de revue de largeur minimale rigide ; boutons accessibles au toucher sur petits écrans. Suite `tests/site_distrib_mobile_rtl_accessibility.test.mjs` intégrée aux builds, **153 réussites / 0 échec** ; Cloudflare **déploiement réussi `8aea9f003ff8f049069ce7fd8f101cdf03dac3d3`**. Vérifications indépendantes en navigateur production sur l'interface arabe non connectée : **320 px distributeur**, **390 px boutique** et **320 px administration** (structure visible avec une carte de revue de test uniquement en navigateur), RTL cohérent, `scrollWidth` = viewport, aucun débordement de fiche. **Contrôle événementiel en production (DOM public, panneau affiché uniquement pour l'audit, sans session connectée)** : sur `/ar/espace-distributeur/` à 320 px, appuyer virtuellement sur `ArrowRight` depuis « Accueil » active « Entreprise » dans le sens RTL, déplace le focus sur son onglet, garde un seul `tabIndex=0`, révèle le bon panneau et laisse `scrollWidth=320`. Cela valide le comportement du script en navigateur mais pas les données ni les permissions d'un compte réellement connecté. **Correction Astro finale :** les cartes entreprise générées par JavaScript utilisent des sélecteurs CSS `:global(.admin-entry)` pour recevoir la mise en forme responsive. Un build intermédiaire a échoué à cause d'une assertion CSS obsolète ; test mis à jour et **dernier build 153/153 réussi**. **À vérifier encore avec session authentifiée :** interaction réelle des 7 onglets, médias privés et écrans de modération ; captures des différents états sur mobile FR/AR/EN. Aucune offre publiée et aucune donnée commerciale modifiée.

**11 décembre 2026 — Lot validation administrateur et sécurité commerciale :** le panneau de modération FR/AR/EN présente désormais le logo et la couverture (images privées), les contacts, adresse, localisation GPS et horaires du magasin, ainsi que la marque, le prix, l'état du stock et le conditionnement des produits externes. Une approbation **ne peut viser qu'une version inchangée** : nouvelle fonction `site_distrib_admin_review_asset_revision` avec vérification `updated_at` du profil/produit ET de la localisation du magasin ; déclencheurs de révision contrôlés par la base contre les dates falsifiées. Migrations appliquées : `commerce/spec/site_distrib_v6_revision_review.sql` et `commerce/spec/site_distrib_v6_revision_timestamps.sql`. **Tests réels SQL en transaction `BEGIN ... ROLLBACK` réussis** : une version actuelle est acceptée, des versions obsolètes du profil, de la localisation et du produit sont rejetées ; aucun changement permanent du pilote. **Cloudflare Pages : réussite sur `e60772a9ab20980eed749838d8ceeb81d1b4eac2`**, suite de **150 tests réussis et 0 échec**. **Reste : recette d'affichage/décision avec des sessions connectées et essais mobile/RTL ; vérification navigateur Cloudflare en direct non complétée à cause d'une limite HTTP 429 de Browser Rendering.** Aucune offre commerciale publiée.

**10 décembre 2026 — Stabilisation, modération de la localisation et mémoire de projet :** migration appliquée à Supabase pour révoquer l'approbation publique lors d'une modification réelle des coordonnées du magasin, y compris via une écriture directe avec RLS ; un enregistrement inchangé du profil conserve l'état approuvé. Vérification par transaction avec `ROLLBACK` ; profil du pilote toujours approuvé, aucune offre publiée. Source `commerce/spec/site_distrib_v5_review_location.sql`. Correctifs des téléchargements privés : annulation des requêtes et neutralisation des réponses anciennes sur changement de compte ou rafraîchissement de la revue ; tests d'accès simulés ajoutés à `tests/site_distrib_media_access.test.mjs`. **Reste : vérifier le dernier build du lot sur Cloudflare**, puis recette de bout en bout avec comptes réellement connectés et revue des **4 images orphelines** sans suppression.

**10 décembre 2026 — Sécurisation des médias distributeurs :** nouveau `functions/api/site-distrib/media.js` et migration **opérationnelle** du bucket Storage existant vers `public=false` (aucune suppression des fichiers). Les URLs publiques de logos/couvertures et de produits publiés sont remplacées par la passerelle qui recalcule les approbations ; espace privé et administration affichent les images au moyen de requêtes authentifiées. Le test en production après bascule donne **200** pour logo/couverture approuvés, **404** pour photo de produit sans offre publiée, **401** sans session privée, **400** pour accès direct à l'objet via l'ancien chemin. **Dernier commit de CODE déployé avec succès :** `56caa3fa00cb5d48dd1633810fa44cad8270ab2f`. **Restant prioritaire : recette dans une vraie session** et vérifications des caches/médias historiques. Voir [la documentation d'accès contrôlé](commerce/MEDIAS_DISTRIBUTEURS_ACCES_CONTROLE.md).

**Jalon précédent (10/12/2026) :** annuaire public, logo, localisation magasin et contacts directs (téléphone, itinéraire GPS, site web) vérifiés. Ne pas figer les coordonnées et données personnelles dans ce journal.
