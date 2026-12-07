# NextGen Réseau Distributeurs — Cahier des charges technique V1

**Lot 1, 7 décembre 2026 : les 15 tables `site_distrib_*` sont créées dans la base Supabase ERP existante.** Aucune route publique, aucun compte distributeur et aucune commande ne sont activés. Les tables ERP existantes et leurs données ne sont pas modifiées.

## Modèle commercial
Chaque distributeur vend, facture, encaisse et livre directement. NextGen fournit le catalogue central FENEK, valide les entreprises et supervise la conformité de publication. Chaque commande concerne un seul vendeur. Les prix et stocks appartiennent au vendeur. Les produits tiers exigent une modération préalable.

## Architecture
- Vitrine : site Astro 6 statique existant, FR / AR RTL / EN, Cloudflare Pages.
- API transactionnelle : Cloudflare Worker distinct, contrôles d'identité Supabase Auth, autorisations par vendeur et vérification Turnstile / limitation de débit.
- Base de données : **projet Supabase ERP existant `erp-mortier`**, schéma `public`, 15 tables exclusivement dédiées au commerce dont les noms commencent par `site_distrib_`. Isolation multi-distributeur par RLS et contrôles API. Aucun nouveau projet Supabase.
- Liaison directe : `site_distrib_autorisations_fenek.source_pf_id` référence `site_produits.pf_id` et `site_distrib_autorisations_sku.source_sku_id` référence `sku_conditionnement.sku_id`. Les descriptions FENEK, les fiches techniques et les conditionnements restent dans leurs tables maîtresses. **Aucune écriture inverse** des commandes des vendeurs dans la comptabilité de NextGen.
- Publication FENEK : statut commercial + validation technique + confirmation produit réel + conditionnement autorisé ; il faut lever explicitement les blocages des 50 produits actuellement en brouillon.
- Les 15 tables `site_distrib_*` sont dans `public` mais **RLS est actif sur les 15 et le rôle `anon` n'a aucun droit SELECT/INSERT**. Le Worker doit filtrer les informations publiques. Le rôle `service_role` ne doit jamais être exposé au navigateur.

## Écrans à réaliser
| Écran | Accès | Exigence essentielle |
|---|---|---|
| Annuaire distributeurs | Public | Recherche par wilaya et gamme ; approuvés seulement |
| Boutique distributeur | Public | Identité légale du vendeur ; offres publiées seulement |
| Offres FENEK par SKU | Public | Fiche centrale, tarifs vendeurs séparés |
| Panier mono-vendeur | Public | Bloquer les offres d'un autre vendeur |
| Commande | Public | Vérification anti-abus, consentement, prix et quantités figés |
| Suivi | Client | Jeton secret non prédictible, validation des abus |
| Connexion / invitation | Distributeur | Sessions vérifiées ; aucun choix libre d'entreprise |
| Tableau de bord | Distributeur | Indicateurs uniquement pour sa société |
| Mon catalogue | Distributeur | Assortiment FENEK + produits tiers modérés |
| Prix et stocks | Distributeur | Saisie par conditionnement ; prix sur devis possible |
| Commandes | Distributeur | Confirmation, refus, préparation, livraison |
| Collaborateurs / boutique | Distributeur | Rôles, horaires, zones, identité légale |
| Réseau / modération | NextGen | Validation et suspension documentées |
| Audit de publication | NextGen | Suivi des autorisations et modifications |

## Modèle de données
Le fichier `commerce/spec/site_distrib_v1_applied.sql` correspond à la migration Supabase `site_distrib_v1_structures_securisees_20261207` appliquée sur **le projet ERP existant**. Les **15 tables dédiées** sont :

- `public.site_distrib_distributeurs`
- `public.site_distrib_membres`
- `public.site_distrib_autorisations_fenek`
- `public.site_distrib_autorisations_sku`
- `public.site_distrib_produits_tiers`
- `public.site_distrib_offres`
- `public.site_distrib_zones_livraison`
- `public.site_distrib_commandes`
- `public.site_distrib_lignes_commande`
- `public.site_distrib_contacts_commande`
- `public.site_distrib_evenements_commande`
- `public.site_distrib_propositions`
- `public.site_distrib_documents`
- `public.site_distrib_notifications`
- `public.site_distrib_synchros_catalogue`

Les clés composées (order_id, distributor_id) et (offer_id, distributor_id) empêchent de rattacher à une commande les offres d'une autre entreprise. Un produit d'offre est soit un SKU FENEK soit un produit privé, jamais les deux. Les instantanés de commande et les événements sont immuables. Les propositions commerciales révisées demandent une nouvelle acceptation par le client. Tous les prix de la V1 sont en DZD (nombre décimal exact).

## Contrat d'API V1 — endpoints envisagés, pas encore développés
| Méthode | Route | Autorisation |
|---|---|---|
| GET | /v1/distributors | Public, vendeur approuvé et visible |
| GET | /v1/distributors/{slug}/offers | Public, offres vérifiées et publiées |
| GET | /v1/fenek/{pfId}/availability | Public, variants autorisés et zones |
| POST | /v1/orders | Public + Turnstile, idempotency-key obligatoire |
| POST | /v1/orders/track | Secret de suivi à forte entropie ; accès limité |
| GET | /v1/me/distributors | Session valide, adhésions actives |
| GET | /v1/sellers/{id}/offers | Membre du distributeur |
| PATCH | /v1/sellers/{id}/offers/{offerId} | Owner / manager / catalog_editor |
| GET | /v1/sellers/{id}/orders | Owner / manager / sales ; données privées selon le rôle |
| POST | /v1/sellers/{id}/orders/{orderId}/decision | Owner / manager / sales |
| POST | /v1/sellers/{id}/orders/{orderId}/proposals | Owner / manager / sales |
| POST | /v1/admin/distributors/{id}/approval | Administrateur NextGen vérifié |
| POST | /v1/admin/fenek/sync | Compte technique seulement |

Une API utilisant service_role doit contrôler elle-même autorisations, statuts FENEK, prix et quantités, car service_role contourne RLS. Les clés privilégiées ne vont jamais dans le navigateur.

## Parcours de commande
1. Sélection d'un vendeur et de ses offres publiées.
2. Panier mono-vendeur et saisie des coordonnées et de la livraison.
3. Soumission après vérification et consentement ; instantanés immuables et numéro de suivi.
4. Confirmation ou refus du distributeur ; toute modification de prix passe par une proposition distincte et une nouvelle acceptation client.
5. Livraison, facture et SAV pris en charge par le distributeur, pas par NextGen.

## Tests de recette obligatoires
- 3 entreprises distinctes, 2 comptes par entreprise, un acheteur sans compte.
- Une entreprise ne peut pas lire les offres privées, commandes, contacts ou documents d'une autre.
- Une ligne de commande A ne peut pas viser une offre B, même via API.
- Client anonyme ne peut pas accéder aux tables Commerce.
- Un SKU FENEK non confirmé ou produit tiers non approuvé ne peut pas être publié.
- Le prix d'une commande reste inchangé après modification du catalogue.
- Notifications sans divulgation ; tests FR, arabe RTL et anglais ; accessibilité mobile.

## Conditions avant activation
1. Revue des obligations juridiques de commerce électronique et protection des données en Algérie, domaine et hébergement transactionnel.
2. Accord sur conservation, notifications et identité/facturation de chaque vendeur.
3. Confirmer l'audit des **tables `site_distrib_*` existantes**, sans octroyer de droits globaux sur l'ERP.
4. Réaliser des tests PostgreSQL/RLS avec deux identités distributeurs distinctes et vérifier l'absence de fuite inter-entreprises.
5. Développer le Worker sécurisé avec vérification des rôles (même si `service_role` est utilisé côté serveur) et les interfaces FR/AR/EN.
6. Recette pilote fermé et validation légale avant toute ouverture de commandes publiques.

**État réel :** la migration de création a été appliquée au projet `erp-mortier` le 7 décembre 2026. Les 15 tables et leurs droits ont été vérifiés dans PostgreSQL ; elles sont vides à la création et aucun flux commercial n'est activé. **Ne pas rejouer manuellement ce SQL**. Les essais réels multi-utilisateurs RLS et la sécurité de l'API sont encore à compléter.
