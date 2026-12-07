# NextGen Réseau Distributeurs — Cahier des charges technique V1

**Lot 1, 7 décembre 2026 : spécification préparatoire NON ACTIVÉE.** La base ERP, le site public, les comptes et les commandes de production restent inchangés.

## Modèle commercial
Chaque distributeur vend, facture, encaisse et livre directement. NextGen fournit le catalogue central FENEK, valide les entreprises et supervise la conformité de publication. Chaque commande concerne un seul vendeur. Les prix et stocks appartiennent au vendeur. Les produits tiers exigent une modération préalable.

## Architecture
- Vitrine : site Astro 6 statique existant, FR / AR RTL / EN, Cloudflare Pages.
- API transactionnelle : Cloudflare Worker distinct, contrôles d'identité Supabase Auth, autorisations par vendeur et vérification Turnstile / limitation de débit.
- Base de données : **nouveau projet Supabase Commerce**, séparé du projet ERP existant, schéma privé commerce et isolation multi-distributeur avec RLS.
- Synchronisation en lecture du référentiel ERP : identités produits (pf_id) et conditionnements (sku_id), documents techniques uniquement validés. **Aucune écriture inverse** des commandes des vendeurs dans la comptabilité de NextGen.
- Publication FENEK : statut commercial + validation technique + confirmation produit réel + conditionnement autorisé ; il faut lever explicitement les blocages des 50 produits actuellement en brouillon.
- La Data API publique ne doit pas exposer le schéma commerce. Les produits et offres rendus publics passent par une API serveur à champs filtrés.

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
Le fichier commerce/spec/commerce_v1_draft.sql propose 15 tables : distributors, distributor_memberships, fenek_products, fenek_skus, custom_products, seller_offers, seller_delivery_zones, orders, order_items, order_contacts, order_events, order_proposals, seller_documents, notification_outbox, catalogue_sync_runs.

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
3. Créer un projet Supabase Commerce **distinct**, avec accès minimal.
4. Générer une migration officielle par la CLI Supabase et exécuter le SQL en base de test uniquement.
5. Vérifier de vraies politiques RLS avec deux utilisateurs de vendeurs différents, contrôles de privilèges et audits.
6. Développer le Worker sécurisé et les interfaces ; recette pilote fermé avant commandes publiques.

**NE PAS EXÉCUTER le SQL sur l'ERP existant.** Le fichier est une proposition contrôlable dans Git, pas une migration appliquée ni une preuve de validité SQL ou d'isolation réelle.
