# Boutiques distributeurs : modification sans interruption (V3)

**Date : 12 décembre 2026 — état : migration V10 appliquée à Supabase ; code V3 en production ; recette publique FR/AR/EN réussie.**

## Problème résolu

Avant V3, modifier une description, un logo, une couverture ou l'adresse du magasin déclenchait un retour immédiat de la fiche au statut `draft`. Les API publiques exigeaient `review_status='approved'` sur la **fiche de travail elle-même**, ce qui faisait disparaître la boutique jusqu'à la revalidation, même lorsqu'une version antérieure avait été dûment approuvée.

La nouvelle règle est : **un changement non encore approuvé ne remplace jamais la dernière fiche publique validée**. La modération des modifications reste obligatoire et la publication de nouvelles offres ne fait pas partie de ce lot.

## Architecture

1. Migration Supabase V10 appliquée en production : `commerce/spec/site_distrib_v10_public_shop_snapshot.sql`, migration `site_distrib_v10_public_shop_snapshot` (enregistrée le 12/12/2026). Nouvelle table de **version publique validée** `public.site_distrib_boutiques_versions_publiques` : UUID distributeur en clé primaire, JSONB d'identité commerciale explicitement autorisée (`profile`), JSONB du magasin (`point`) et `approved_at`. Il n'y a ni clés de session ni données privées ERP dans cette copie.
2. **RLS active**, aucune politique publique et aucune permission `SELECT` pour `anon` ou `authenticated`. Seul `service_role` dispose de `SELECT` ; l'écriture du snapshot est réservée au trigger PostgreSQL `site_distrib_publish_approved_profile_v1`, qui photographie les champs publics lorsque le profil passe en `approved` par le circuit administratif existant. La table a été initialisée à partir des seuls profils déjà approuvés et ayant demandé la publication, sans altérer leurs lignes d'origine.
3. **Interdiction d'auto-approbation au niveau SQL** via `site_distrib_shop_block_self_approval_v1`, déclenché sur `INSERT` et `UPDATE` de la fiche : un distributeur authentifié ne peut pas insérer un profil directement `approved`, ni transformer lui-même un `draft/rejected` en `approved` par PostgREST. Seul le contexte de service privilégié du réseau conserve ce droit, en complément de l'autorisation d'administrateur vérifiée dans l'API. Ce garde-fou concerne également les clients qui contournent le portail visuel.
4. Le circuit de sauvegarde atomique `site_distrib_save_storefront_v1`, ses RLS `owner/manager`, ses triggers de révision et la validation réseau par versions exactes restent en place. Une modification de profil ou de GPS crée une **version privée en attente**, sans toucher à la table publique. Approbation NextGen = publication atomique de la nouvelle identité et du nouveau magasin. Refus = ancienne version publique conservée ; la fiche privée peut être corrigée puis soumise à nouveau.
5. L'API `/api/site-distrib/directory` (liste complète ou `?seller=slug`) continue d'exiger un distributeur `approved,visible`, et `publication_requested=true` sur la fiche courante. Les **coordonnées, images, textes et localisation** sont désormais exclusivement ceux de `site_distrib_boutiques_versions_publiques`, jamais du brouillon en cours. Le filtre de vendeur maintient les lectures ciblées. L'API média publique `/api/site-distrib/media?visibility=public&kind=logo|cover` vérifie la même autorisation et sert l'objet du dernier snapshot validé, même si l'URL est inchangée.
6. `shop-profile` GET/POST retourne aux seuls membres autorisés le booléen `publicVersionAvailable` sans exposer le contenu interne du snapshot. Le portail garde `Mon lien de boutique`, les boutons WhatsApp et le QR code visibles tant qu'il existe une version publique approuvée **et** que le commerçant demande toujours sa publication, même si les nouvelles modifications sont en révision ou rejetées. Le tableau de bord ne propose plus un lien de magasin non approuvé. Les messages FR/AR/EN distinguent modifications en attente et modifications refusées.
7. Le rapport de conservation `scripts/audit_site_distrib_media.sql` inclut explicitement les photos/logo des snapshots dans les références **actives** : ne jamais supprimer un média public approuvé lors du nettoyage des brouillons ou doublons. Aucune suppression n'a été effectuée.

### Verrou commun des offres et des médias (V10b)

La migration Supabase `commerce/spec/site_distrib_v10b_eligible_public_sellers.sql` installe la fonction STABLE, `SECURITY INVOKER`, **réservée à `service_role`** `site_distrib_eligible_public_sellers_v1()`. Elle sélectionne les distributeurs seulement si les **quatre conditions simultanées** sont réunies : statut réseau `approved`, `visible=true`, demande de publication toujours active, et existence d'une version de boutique déjà approuvée.

- L'API `public-catalogue` appelle cette projection au lieu de l'ancienne lecture de tous les distributeurs, **sans augmenter le nombre de requêtes** : 1 si aucune offre publiée, puis 3 pour produits tiers seuls, 6 pour FENEK seuls, 7 en mode mixte. Un magasin retiré n'expose plus aucune offre via l'API, même si son catalogue avait antérieurement des offres en état `published`. Ces offres ne sont pas supprimées en base ; une réactivation reste soumise au circuit normal.
- L'API média publique utilise la même projection, puis la version approuvée du logo/de la couverture ou les règles de modération/publication des produits tiers. Un retrait coupe donc également l'accès aux médias publics, sans charger le profil éditable en supplément. Le stockage privé reste privé.
- `anon` et `authenticated` n'ont **aucun droit d'exécution** sur la fonction ; elle est consultée uniquement depuis les Functions serveur à l'aide de la clé secrète déjà stockée dans Cloudflare.
- Tests de catalogue (`tests/site_distrib_public_catalogue.test.mjs`) : vendeur retiré = réponse vide, `no-store` ; médias (`tests/site_distrib_media_access.test.mjs`) : média bloqué si vendeur non éligible ; tests de devis (`tests/site_distrib_quote_preview.test.mjs`) adaptés au vendeur autorisé. Le **parcours de commande** reste explicitement désactivé au public.

## Sécurité et comportements

| Situation | Affichage public | Espace vendeur |
|---|---|---|
| Première demande, aucun accord | Pas de boutique publiée | Brouillon et demande de modération |
| Version A approuvée, aucun changement | Version A | Lien et QR actifs |
| Version A approuvée, version B soumise | **Version A conservée** | Version B privée, en attente + lien A actif |
| Version B refusée | **Version A conservée** | Motif général de refus et possibilité de corriger |
| Version B approuvée par NextGen | **Version B affichée** | Lien inchangé, boutique actualisée |
| `publication_requested=false` | **Boutique immédiatement cachée**, médias publics bloqués | Brouillons conservés et partage désactivé |
| Distributeur suspendu / retiré | **Boutique et médias cachés**, indépendamment des snapshots | Accès soumis aux vérifications réseau |
| Produit tiers non approuvé | Jamais publié par ce mécanisme | Circuit existant inchangé |
| Offres FENEK non autorisées | Jamais publiées par ce mécanisme | Circuit existant inchangé |

## Recette

- [x] Migration Supabase installée et listée ; **1** snapshot initial pour **1** profil approuvé ; comparaison du logo, de la couverture et de l'adresse au profil approuvé : **1 correspondance**, aucune donnée de boutique pilote modifiée.
- [x] Sécurité SQL : **0** privilège de lecture `anon/authenticated`, lecture service côté backend autorisée, 2 triggers de contrôle/photographie présents. Fonction V10b éligibilité confirmée en base : 1 vendeur, exécution interdite pour `anon` et `authenticated`, autorisée pour `service_role`.
- [x] Tests du dépôt : `tests/site_distrib_directory.test.mjs` vérifie qu'un brouillon avec nouvelles coordonnées ne modifie pas les données publiques ; `tests/site_distrib_media_access.test.mjs` vérifie snapshot manquant, média public conservé et arrêt immédiat lorsque la publication est désactivée ; `tests/site_distrib_shop_flow.test.mjs` vérifie le booléen de version publique pendant une révision privée ; `tests/site_distrib_brand_store.test.mjs` couvre RLS/trigger/projection/portail ; build Pages déployé.
- [x] Navigateur anonyme : boutique pilote FR/AR RTL/EN × 320/390/1280 px HTTP 200, nom, logo, couverture et message client corrects, 0 débordement, 0 erreur JavaScript. `directory?seller=ets-benamara-fils` HTTP 200 / 1, vendeur inconnu HTTP 200 / 0, slug malformé HTTP 400.
- [ ] Recette réelle **connectée** : enregistrer une modification de la fiche pilote par son propriétaire puis la revoir comme admin, vérifier avant/après sur deux navigateurs ; **non réalisée** pour éviter de modifier sans autorisation les données de production.
- [ ] Rejet puis seconde approbation de deux versions réelles, vérification de la persistance du QR et du média antérieur après changement d'image ; tests de bout en bout à exécuter sur comptes de recette.
- [ ] Historique de versions anciennes au-delà de la dernière version publique : non introduit (une version publique courante par vendeur suffit dans le périmètre V3).

## Invariants à maintenir

- Domaine **uniquement** `nextgen-buildingsolutions.com/{lang}/boutique/{slug}/` ; pas de DNS personnalisé ou de sous-domaine.
- Les vendeurs vendent, facturent et livrent pour leur compte. Pas de paiement, achat, nouvelle commande ou publication automatique créés par V3.
- Ne pas déprotéger les objets Storage ; toutes les images publiques passent par `/api/site-distrib/media` qui valide statut vendeur, activation boutique et version approuvée. Pas de cache public persistant pour une révocation immédiate.
- Avant toute nouvelle migration de personnalisation de couleurs ou traduction, la version publique doit être prise en compte par les projections et médias, et les permissions RLS doivent être testées.
