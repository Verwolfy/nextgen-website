# NextGen · Espace distributeur — Brouillons de catalogue privés

Date : 9 décembre 2026. Site : `https://nextgen-buildingsolutions.com/`.

## Usage

Dans « Mon catalogue », un distributeur connecté peut sélectionner les
**conditionnements actifs du catalogue maître FENEK** puis préparer :

- son prix en DZD, ou l'option « Prix sur demande » ;
- la quantité en stock et le statut de disponibilité ;
- la quantité minimale par commande.

Les brouillons sont privés, modifiables et propres à chaque entreprise.
Les rôles `owner`, `manager` et `catalog_editor` peuvent les modifier ;
`sales` et `viewer` ont uniquement lecture. Le tableau de bord ne présente
aucune entreprise ni donnée fictive. Une référence de démonstration dont le
produit maître FENEK n'existe pas est exclue du sélecteur.

## Architecture

- Table : `public.site_distrib_brouillons_offres`, créée par la migration
  `site_distrib_v4_private_offer_drafts` (source versionnée dans
  `commerce/spec/site_distrib_v4_brouillons_offres.sql`).
- RLS activée : membre actif, société approuvée/visible, rôle éditeur pour
  INSERT/UPDATE ; aucun accès `anon` et aucune permission de modifier
  `distributor_id` ou `fenek_sku_id` après la création.
- GET `/api/site-distrib/catalogue-source` : projection ERP minimale après
  authentification et validation de l'appartenance, sans clé secrète côté JS.
- GET/POST `/api/site-distrib/offer-drafts` : lecture/écriture sous jeton
  Supabase Auth du membre ; aucune écriture service_role.
- Activation d'écriture indépendante :
  `NEXTGEN_DISTRIB_DRAFTS_ENABLED=true` en Production Cloudflare.
- Les formulaires ne sont visibles qu'après connexion. Aucun jeton n'est
  conservé dans `localStorage`.

## Interdits et conditions de mise en vente

**Enregistrer un brouillon ne crée jamais une offre commerciale :**
cela ne modifie ni `site_distrib_offres`, ni les autorisations FENEK/SKU,
ni les commandes, prix des produits maîtres ou tables ERP clients.

La vente et la publication passent ultérieurement par :
validation technique + FT/FDS du produit FENEK, approbation NextGen, SKU actif,
autorisations commerciales explicites et publication contrôlée. Les API
publiques ne lisent jamais les brouillons.

## Tests et exploitation

- `npm run test:distributors` : tests d'accès privé, rôles, validation,
  prix et stocks, absence de publication et société incorrecte.
- `npm run build` : vérification des pages FR/AR/EN ; autorise uniquement
  ce formulaire **privé** et interdit les formulaires de collecte publics.
- L'utilisateur doit tester une sauvegarde réelle dans sa session,
  avec un SKU FENEK actif, avant que l'édition soit déclarée validée de bout
  en bout. Aucun prix ni stock fictif n'est injecté en production.

Retour arrière : désactiver `NEXTGEN_DISTRIB_DRAFTS_ENABLED` et redéployer ;
les brouillons existants sont conservés, mais aucun nouvel enregistrement
ne sera accepté.

## Lot d’ergonomie catalogue — 10 décembre 2026

Dans **Mon catalogue** après authentification, le sélecteur du catalogue maître FENEK propose désormais :

- un filtre par gamme `FENEK-BOND`, `FENEK-PROOF`, `FENEK-FLOW`, `FENEK-PAINT`, dérivé du champ `gamme` de `site_produits` ;
- une recherche locale de référence, SKU et conditionnement ; les options sont regroupées par gamme ;
- le maintien de la sélection courante lorsqu’un filtre masque temporairement son option ;
- la réouverture d’un brouillon qui préremplit les champs sans confondre les données entre deux distributeurs.

La liste des brouillons affiche les **compteurs privés** (total, prix sur demande, en stock), la **date de dernière modification**, la gamme et des filtres de recherche, disponibilité et gamme. Ces calculs se font dans le navigateur à partir des seuls brouillons retournés après authentification. Les contrôles restent adaptés aux petits écrans et traduits en français, arabe et anglais.

**Limites inchangées :** aucune nouvelle table, écriture ERP, publication d’offre, création de commande ou modification d’autorisation. Les indicateurs ne signifient jamais qu’un article est autorisé à la vente. L’accès est protégé par le même contrôle d’entreprise, de rôle et de RLS que les brouillons V4.

Les tests de non-publication, de sélection, de filtres et de libellés sont intégrés à `tests/site_distrib_catalogue_drafts.test.mjs`. La vérification navigateur publique ne permet pas de conclure à une recette réelle d’enregistrement et d’édition sans session distributeur.

## Pré-contrôle administratif des brouillons — 10 décembre 2026

Un écran **« Brouillons des distributeurs · contrôle préalable »** apparaît uniquement après authentification dans l'administration réseau, en FR/AR/EN. Il présente le nombre de brouillons, les vérifications encore incomplètes et les vérifications complètes, puis une liste des entreprises, SKU FENEK et dernières modifications.

L'API GET `/api/site-distrib/admin/draft-review` exige une identité Supabase Auth dont l'e-mail est vérifié et un rôle actif `network_admin` ou `network_viewer`. Elle croise en lecture seule les brouillons privés, le catalogue maître, les SKU et les autorisations existantes ; elle ne transmet pas les prix chiffrés, quantités ni clés privées.

Les indicateurs évaluent séparément : distributeur approuvé et visible, conditionnement actif, produit réel et documenté, autorisation produit et autorisation SKU. **« Contrôles complets » signifie seulement que les données existantes passent ces vérifications ; cela n'est ni une approbation manuelle de l'offre ni une autorisation de publication.**

La revue est **strictement en lecture seule** : aucune action d'approbation d'offre, aucune insertion dans `site_distrib_offres`, aucune modification d'autorisation, aucun e-mail ni nouvelle table. Avant toute future commercialisation : validation des documents techniques, revue humaine des conditions commerciales du vendeur, audit des permissions et activation explicite d'un mécanisme distinct et sécurisé.
