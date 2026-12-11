# Recette de l'option B — boutique distributeur multimarque

**Date : 11 décembre 2026 (UTC)**  
**Projet :** NextGen Building Solutions — `Verwolfy/nextgen-website`, `main` / Cloudflare Pages / Supabase `wenydirqtmkywbxbxfal`.  
**Principe non négociable :** chaque distributeur vend, facture et livre directement ; NextGen approuve les fiches mais ne publie jamais une offre en son nom.

## Résultat

**La recette technique automatisée et les contrôles des API publiques sont validés.**  
**La recette utilisateur connectée ne doit pas être annoncée comme terminée** tant qu'un propriétaire distributeur et un administrateur n'ont pas essayé leurs écrans en conditions réelles.

### Matrice de contrôles

| Test / attendu | Type de contrôle | Résultat au 11/12/2026 |
| --- | --- | --- |
| `main` déployé via Cloudflare Pages | Déploiement Cloudflare | **OK** — dernier code vérifié : `20e596a7e2aa6127bc1a06c38de56cc60643b671`, déploiement `4d332d21-dfaa-45dd-a79b-cc59d5a6de23`. |
| Accès propriétaire aux données de son entreprise | **RLS réel** : `SET LOCAL ROLE authenticated`, UUID du membre actif dans la session SQL, puis `ROLLBACK` | **OK** — un profil, un magasin, un produit tiers et les deux brouillons FENEK sont visibles. |
| Accès utilisateur non membre | **RLS réel** : UUID sans rattachement dans une transaction annulée | **OK** — 0 membre, profil, magasin, produit tiers, brouillon et offre visibles. |
| Changement de localisation | **RLS propriétaire réel**, mise à jour de test dans transaction annulée | **OK** — la fiche passe automatiquement à `draft`, puis `ROLLBACK` restaure son approbation. |
| Édition par le propriétaire d'un produit tiers déjà approuvé | **RLS réel**, tentative de modification annulée | **OK** — 0 ligne modifiable tant que le produit demeure approuvé. |
| Photos privées / séparation entre distributeurs | Tests unitaires, **triggers SQL réels** et requêtes sous rôle propriétaire | **OK** — stockage privé, nouveaux chemins `logos|covers|products/<distributor_uuid>/<object_uuid>.<ext>` ; propriété du vendeur vérifiée en base (un autre vendeur est rejeté même sans passer par l'API). |
| Images historiques (sans réimport) | Contrôle des anciens chemins et chargement sur le site public | **OK** — le logo approuvé se charge en `image/jpeg`, HTTP 200, depuis `/api/site-distrib/media`. |
| Contrôle SQL des anciens et nouveaux chemins de médias | Migrations appliquées `site_distrib_v7_db_media_owner_guard.sql` et `site_distrib_v7b_media_path_constraints.sql`, tests dans transaction SQL annulée | **OK** — les nouvelles images sous-dossier vendeur sont acceptées ; tentative d'appropriation inter-entreprises rejetée, les anciens chemins déjà attribués restent utilisables. |
| Enregistrement simultané « boutique + magasin » | Nouvelle RPC `site_distrib_save_storefront_v1` en `SECURITY INVOKER`, tests réels sous rôle propriétaire dans transaction SQL annulée | **OK** — une sauvegarde inchangée conserve l'approbation ; une modification des horaires demande une nouvelle validation ; une erreur de GPS annule aussi la modification du profil, sans écriture partielle. |
| Appel de la RPC par un compte non membre | Contrôle de permission SQL réel avec identité sans rattachement | **OK** — appel refusé ; la fonction est exécutable par `authenticated` uniquement, pas par `anon`. |
| Produit tiers approuvé sans offre publiée | Test HTTP public réel sur le produit pilote | **OK** — image HTTP 404, aucune offre visible. |
| API membre/admin sans connexion | Tests HTTP publics réels | **OK** — HTTP 401. |
| Catalogue public | Test HTTP sur la boutique anglaise | **OK** — HTTP 200 avec **0 offre**, aucun brouillon divulgué. |
| Mobile / arabe RTL | Navigateurs Cloudflare sur les pages sans session, 320 et 390 px ; navigation des onglets simulée dans le DOM | **OK dans ce périmètre** — pas de défilement horizontal ; flèche en RTL sélectionne la rubrique correcte. |
| Boutique en anglais, largeur 390 px | Test réel du navigateur Cloudflare | **OK** — `scrollWidth` = 390 px. |
| Espace distributeur français à 320 px | Test du navigateur de production sans connexion, tableau de bord exposé seulement dans la session éphémère d'audit | **OK** — 7 onglets, End active Entreprise, focus correct, une seule zone sélectionnée, aucun débordement horizontal. |
| Administration anglaise à 390 px | Test de navigateur sans session, structure et ligne factice uniquement insérées côté navigateur pour mesurer la mise en page | **OK** — grille et zone de modération présentent 0 débordement ; langue LTR correcte. |
| Téléversement d'une photo depuis une **vraie session** propriétaire | Écran connecté réel requis | **Non vérifié avec un vrai jeton utilisateur**. |
| Consultation des photos en **vraie session** distributeur et admin | Écrans connectés réels requis | **Non vérifié avec un vrai jeton utilisateur**. |
| Modération par le vrai administrateur, puis publication et suspension par le vendeur | Deux sessions connectées, décision humaine nécessaire | **Non effectuée**. Aucun objet commercial n'est publié pour faciliter la recette. |
| Commande → facture → livraison | Cycle opérationnel non livré et non certifié | **Non vérifié ; ne pas présenter comme opérationnel.** |

## Modification de sécurité des images

Les fichiers restent dans le **bucket Supabase privé** `site-distrib-media`.

- **Nouveaux téléversements** : chemins par entreprise, par exemple `products/<distributor_uuid>/<object_uuid>.webp`, identifiant objet aléatoire côté serveur.
- **Attachement à la boutique ou à un produit** : la fonction `canAttachMedia` n'autorise un nouveau fichier que si le préfixe correspond à l'entreprise authentifiée. Un ancien chemin plat peut être conservé **uniquement si l'enregistrement de ce même vendeur mentionne déjà exactement ce fichier**.
- **Lecture publique** : toujours via `/api/site-distrib/media`, après vérification du statut du distributeur, de la boutique ou de l'offre.
- **Lecture privée** : jeton vérifié, RLS, téléchargement en `blob:` temporaire et révocation au changement de session ; l'ancien nom de stockage public ne suffit pas.

Sources : `src/server/site-distrib-media-paths.js`, `functions/api/site-distrib/shop-media.js`, `shop-profile.js`, `custom-products.js`, `media.js`, `tests/site_distrib_media_access.test.mjs`, `tests/site_distrib_shop_flow.test.mjs`.

## Correctifs techniques complémentaires du 11 décembre 2026

**Sécurité du stockage renforcée dans PostgreSQL.** Le contrôle du nom de fichier n'est plus uniquement dans l'API du site : deux triggers `BEFORE INSERT OR UPDATE` sur `site_distrib_profils_boutique` et `site_distrib_produits_tiers` rejettent les images dont le préfixe ne correspond pas au distributeur. Les trois contraintes `CHECK` ont été adaptées pour accepter les nouveaux chemins à deux UUID, sans refuser les anciens chemins déjà en production. La compatibilité des photos historiques a été vérifiée.

**Enregistrement atomique des coordonnées.** L'API `POST /api/site-distrib/shop-profile` appelle maintenant `rpc/site_distrib_save_storefront_v1` avec le JWT du distributeur, sans clé privilégiée. La fonction conserve les politiques RLS et enregistre le profil commercial et le point de vente dans une **unique transaction**. Une erreur dans l'adresse/GPS empêche aussi l'enregistrement du profil. L'état d'approbation retourné est relu **après** la mise à jour du magasin pour refléter une éventuelle remise en validation.

Les essais sur l'entreprise pilote ont été exécutés dans des transactions `BEGIN … ROLLBACK`, sans modifier son profil approuvé. Les nouvelles règles ne certifient pas encore la recette navigateur en session authentifiée.

Fichiers sources à utiliser pour la reprise : `commerce/spec/site_distrib_v7_db_media_owner_guard.sql`, `commerce/spec/site_distrib_v7b_media_path_constraints.sql`, `commerce/spec/site_distrib_v8_atomic_shop_save.sql`, `functions/api/site-distrib/shop-profile.js`, `tests/site_distrib_shop_flow.test.mjs`, `tests/site_distrib_media_access.test.mjs`.

## Recette connectée à réaliser avec deux sessions réelles

1. Se connecter au compte distributeur sur `/fr/espace-distributeur/`. Vérifier les sept onglets, le logo, la couverture, le point de vente, le produit externe et les deux brouillons FENEK.
2. Importer une **nouvelle image de test** et vérifier son affichage privé, son association au bon distributeur et le refus d'association à un second distributeur. Ne pas remplacer le logo officiel durant l'essai.
3. Modifier un champ de test avec accord de la personne responsable ; constater `draft` et la disparition temporaire de la personnalisation non approuvée sur le site public.
4. Se connecter **séparément** avec le compte administrateur et vérifier l'aperçu des images privées, les coordonnées et la version exacte de la demande. Approuver uniquement après vérification de la fiche.
5. Vérifier que la version approuvée redevient visible publiquement et que les données d'un autre distributeur restent isolées. Tester les refus de permissions.
6. **Ne pas publier une offre pour la recette sans décision explicite du vendeur.** Si une publication de test est autorisée, vérifier la fiche et le devis, puis suspendre l'offre et confirmer son retrait du catalogue.
7. Répéter les écrans de connexion et de tableau de bord en FR, AR RTL, EN sur téléphone étroit (320/390 px) et ordinateur, en vérifiant les messages d'erreur et le focus clavier.

## État des données à conserver

Au dernier relevé : **2 brouillons FENEK, 1 produit tiers approuvé, 1 boutique approuvée, aucune offre publiée, bucket médias privé.** Les photos historiques restent intactes. Il existait **4 fichiers non référencés sur 7** au précédent inventaire ; aucune suppression ni rotation de média n'est autorisée sans vérification et validation séparées.

**Limite volontaire :** aucun mot de passe, jeton de session, adresse privée, montant commercial ou identifiant utilisateur personnel n'est consigné dans ce dépôt public.

## Après chaque recette

Mettre à jour `docs/REPRISE_PROJET_NEXTGEN.md` avec les résultats observés, la date et le commit Cloudflare réellement déployé. Les tests simulés et les contrôles SQL sous rôle ne doivent pas être confondus avec une connexion utilisateur complète.
