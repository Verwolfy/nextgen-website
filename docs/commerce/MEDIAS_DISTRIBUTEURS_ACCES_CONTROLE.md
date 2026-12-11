# NextGen — Médias des distributeurs : contrôle d'accès

**Mise en œuvre en production : 10 décembre 2026** (lot de sécurisation après boutique multimarque Option B).

## Objectif

Empêcher qu'un logo, une couverture ou une photo de produit déposés par un distributeur soient téléchargeables directement depuis Supabase Storage avant les validations pertinentes.

Le bucket Supabase Storage **`site-distrib-media` est privé** (`storage.buckets.public=false`). Les chemins historiques des objets demeurent inchangés ; aucune réimportation des images existantes n'a été réalisée et les images de la boutique approuvée ont été préservées.

## API unique pour afficher les images

`GET /api/site-distrib/media?visibility=<public|member|admin>&kind=<logo|cover|product>&seller=<uuid>[&id=<uuid>]`

Cette API vérifie la session/l'approbation puis récupère l'objet depuis le bucket privé **côté serveur**. Aucun secret n'est renvoyé au navigateur et le chemin de l'objet n'est jamais pris directement depuis les paramètres de l'URL.

- `visibility=public` :
  - `logo` / `cover` : entreprise approuvée et visible **et** profil approuvé avec demande de publication.
  - `product` : entreprise approuvée et visible, produit tiers approuvé **et** offre de ce produit explicitement publiée. Un simple produit approuvé mais sans offre publiée renvoie 404.
  - Activation respectueuse des flags de l'annuaire et du catalogue publics existants.
- `visibility=member` : authentification Supabase Auth, vérification de l'appartenance active à l'entreprise ; lecture sous RLS pour identifier l'objet autorisé. Les images sont récupérées via `fetch` avec jeton et présentées sous URL `blob:` locale temporaire, révoquée au changement de compte ou déconnexion.
- `visibility=admin` : session administrateur réseau active, rôle `network_admin` ou `network_viewer`. La revue commerciale récupère également les miniatures au moyen d'un `fetch` authentifié.
- Réponses sans cache (`Cache-Control: private, no-store`) et contrôle du type et de la taille des images. Les nouvelles réponses de téléversement ne contiennent plus de lien public de stockage.

**Surfaces raccordées** : annuaire, boutique publique, catalogue des offres, aperçu et éditeur privés du distributeur, modération administrateur. Fichiers à consulter : `functions/api/site-distrib/media.js`, `directory.js`, `public-catalogue.js`, `admin/shop-review.js`, `shop-media.js`, `public/scripts/site-distrib-directory.js`, `site-distrib-portal.js`, `site-distrib-admin.js`.

## Vérifications effectuées

- Cloudflare Pages : déploiement de code **réussi** `56caa3fa00cb5d48dd1633810fa44cad8270ab2f` (`7950d35b-637c-4a8b-b2ab-33fab56e8001`).
- Après passage du bucket en privé : logo et couverture approuvés via nouvelle API **HTTP 200** ; photo de produit sans offre publiée **HTTP 404** ; image privée sans authentification **HTTP 401** ; ancien lien direct non autorisé au bucket Storage **HTTP 400** dans le contrôle navigateur.
- SQL en lecture seule : bucket privé ; 7 objets présents ; 0 offre publiée ; 2 brouillons FENEK préservés.
- Suite de tests : `tests/site_distrib_media_access.test.mjs` ajoutée à `npm run test:distributors`. Les contrôles mockés ne remplacent pas une vraie session propriétaire/administrateur.

## Évolution du 11 décembre 2026 — propriété des nouveaux objets

Les anciens objets `logos/<uuid>.<ext>`, `covers/<uuid>.<ext>`, `products/<uuid>.<ext>` restent lisibles lorsque les enregistrements approuvés les référencent.

**Nouveau contrat d'upload** : `logos|covers|products/<distributor_uuid>/<object_uuid>.<ext>` avec identifiants générés par le serveur. L'API de sauvegarde refuse toute image dont le préfixe distributeur est différent de l'entreprise authentifiée. Un ancien chemin plat ne peut plus être associé à une nouvelle fiche ; seul l'enregistrement qui possédait déjà exactement cette image peut la conserver sans la réimporter. Cette validation est centralisée dans `src/server/site-distrib-media-paths.js`.

Les APIs publiques, privées et d'administration acceptent les **deux formats uniquement pour lire un objet déjà référencé**. Le bucket est toujours privé, sans réouverture d'URL Storage publique.

Tests automatisés : upload tenant-scope, tentative d'association inter-entreprises, tentative d'injection d'un ancien chemin, compatibilité des photos historiques, et cas d'image privée approuvée non publiée. La recette connectée de l'upload reste à accomplir : voir `RECETTE_OPTION_B_2026_12_11.md`.

## Défense en profondeur : contrôle PostgreSQL direct (11 décembre 2026)

Le contrôle `canAttachMedia` côté API ne suffit pas, car un membre autorisé pourrait également tenter une écriture PostgREST directe sur les tables RLS. Pour empêcher l'association transversale d'images privées, la base contient désormais :

- **`site_distrib_enforce_media_owner`**, déclenchée `BEFORE INSERT OR UPDATE` sur les profils de boutique et sur les produits tiers : vérifie le nom du distributeur dans chaque nouvel objet image.
- **Compatibilité historique contrôlée** : un chemin plat d'origine reste autorisé uniquement si **la même ligne** le contenait déjà avant l'écriture. Un chemin plat provenant d'une autre fiche ne peut pas être réutilisé.
- **Contraintes `CHECK` adaptées** pour logos, couvertures et photos : prise en charge de l'ancien chemin historique et du nouveau chemin incluant le UUID vendeur, tout en gardant un format strict.
- **Vérification en base réelle** sous rôle `authenticated` et en transaction annulée : chemin vendeur accepté, chemin étranger rejeté, approbation initiale du pilote préservée. Un contrôle de produit approuvé a également confirmé l'acceptation de son nouveau format de chemin et le refus d'une autre entreprise.

SQL de référence dans `commerce/spec/site_distrib_v7_db_media_owner_guard.sql` et `commerce/spec/site_distrib_v7b_media_path_constraints.sql`. Les migrations ont été appliquées en production **sans migration ni suppression d'objets Storage**.

## Restant à faire

1. **Recette avec des sessions réelles**, rôle propriétaire puis administrateur : afficher logo/couverture/photos après authentification ; importer une nouvelle photo, modifier une fiche, contrôler une photo en attente, puis vérifier qu'aucune photo non publiée n'est accessible anonymement.
2. Vérifier les anciens liens déjà diffusés et les éventuels caches CDN historiques. Le passage en privé bloque les nouveaux accès directs observés, mais ne garantit pas l'effacement instantané de toutes copies précédemment mises en cache.
3. Auditer les chemins d'objets orphelins (7 fichiers, certains logos/couvertures remplacés) et prévoir une suppression contrôlée après sauvegarde/validation. **Ne pas supprimer de photos sans confirmation**.
4. Ajouter une vérification visuelle mobile/RTL et des tests de révocation/revalidation des médias dans le parcours de modération.

## Retour arrière d'urgence

**Ne pas rouvrir simplement le bucket au public** : cela exposerait les brouillons et les anciennes images. En cas de panne de téléchargement, corriger l'API de lecture, les credentials **côté serveur**, ou restaurer un précédent build de l'interface en conservant le bucket privé. Revalider ensuite les écrans avant toute remise en service.
