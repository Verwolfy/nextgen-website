# NextGen — Réseau de distribution dans le Supabase ERP existant

Lot 1 exécuté le **7 décembre 2026** : 15 tables nouvelles préfixées **`site_distrib_`** créées exclusivement dans `public`, au sein du projet Supabase ERP `erp-mortier`.

- [Cahier des charges V1](../docs/commerce/CAHIER_DES_CHARGES_V1.md)
- [SQL appliqué](spec/site_distrib_v1_applied.sql)
- [Contrats de sécurité statiques](../tests/test_commerce_v1_contract.py)

Liaison **directe** par clés étrangères à `public.site_produits(pf_id)` et `public.sku_conditionnement(sku_id)`. Le catalogue FENEK de référence n'est pas dupliqué. Les offres, prix, stocks et commandes appartiennent aux distributeurs et ne modifient pas les transactions ERP.

Sécurité vérifiée : 15/15 tables avec RLS activé, aucune permission de lecture ou d'insertion pour `anon`, aucune insertion de distributeur ni commande. La publication commerciale FENEK reste bloquée tant que les références et les SKU ne sont pas explicitement approuvés.

**Aucune route de commande ni authentification client n'est active sur le site.** La prochaine étape est la recette multi-utilisateurs des politiques RLS, les API sécurisées et la validation du cadre légal. Toute API `service_role` devra revalider les droits, car cette clé contourne RLS.

Migration Supabase déjà appliquée : `site_distrib_v1_structures_securisees_20261207`. Ne pas exécuter manuellement le SQL sur la base déjà migrée.

- Portail préparé et double verrouillage d'accès : [docs/commerce/PORTAIL_DISTRIBUTEUR_PILOTE.md](../docs/commerce/PORTAIL_DISTRIBUTEUR_PILOTE.md)

## Administration du réseau (Lot 2)

- Migration SQL appliquée : [commerce/spec/site_distrib_v2_admin.sql](spec/site_distrib_v2_admin.sql).
- [Cahier des charges opérationnel admin](../docs/commerce/ADMIN_RESEAU_V2.md).
- [Worker de limitation interne déployé et désactivé côté portail](workers/README.md).
- Trois nouvelles tables site_distrib_* : administrateurs, invitations, audit. **Aucun administrateur encore nommé.**
- Routes /fr/admin/reseau/, /ar/admin/reseau/, /en/admin/reseau/ non générées en production sans activation explicite.
- Les invitations par e-mail sont déclenchées depuis Supabase Auth Dashboard : la plateforme associe ensuite une identité déjà invitée. Aucune invitation e-mail automatique à ce stade.

## Protection Cloudflare du pilote (Lot 3)

Le Worker de limitation des tentatives `nextgen-distrib-login-limit` a été déployé sur Cloudflare avec son binding natif `NEXTGEN_DISTRIB_RATE_BINDING` ; son secret partagé et le Service Binding Pages ont été configurés. Un widget Turnstile pour `nextgen-buildingsolutions.com` et les variables de connexion Supabase non privilégiées sont provisionnés. **Aucun drapeau d'activation n'a été défini.** Voir [runbook de validation et premier administrateur](../docs/commerce/ACTIVATION_PILOTE_V3.md).

## Administrateur principal — préparation de votre compte (Lot 5)

Une route privée de définition initiale du mot de passe a été ajoutée en FR/AR/EN : /fr|ar|en/admin/reseau/activation/. Elle ne génère **aucun droit administrateur**. Le rôle network_admin n'est accordé que via le script SQL manuel et sécurisé [site_distrib_admin_bootstrap_manual.sql](spec/site_distrib_admin_bootstrap_manual.sql) une fois l'adresse e-mail du propriétaire **confirmée par Supabase Auth**.

[Procédure de création du premier administrateur](../docs/commerce/ADMIN_PRINCIPAL_BOOTSTRAP.md). La recette GitHub privée compile désormais **12 pages**. Aucun drapeau n'est activé en production et aucun compte réel n'est créé.
