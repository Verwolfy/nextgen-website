# NextGen — Préparation de l'ouverture du pilote distributeurs (Lot 3)

**État constaté le 7 décembre 2026** — infrastructure de protection Cloudflare réellement provisionnée, fonctionnalités commerciales toujours désactivées.

## Services effectivement configurés

| Ressource | État | Remarque |
|---|---|---|
| Projet Cloudflare Pages `nextgen-website` | En production | Astro statique inchangé |
| Worker `nextgen-distrib-login-limit` | **Déployé** | Sans accès autorisé au module tant que les drapeaux restent absents |
| Binding natif Worker `NEXTGEN_DISTRIB_RATE_BINDING` | **Configuré** | 5 tentatives par 60 secondes et par clé opaque, namespace `27180601` |
| Service Binding Pages `NEXTGEN_DISTRIB_LIMIT_SERVICE` | **Configuré** | Pointe vers `nextgen-distrib-login-limit` |
| Secret partagé `NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET` | **Configuré** | Secrets Worker et Pages, valeur non inscrite dans Git |
| Widget Turnstile | **Créé** | Mode managed, domaine `nextgen-buildingsolutions.com` |
| `NEXTGEN_DISTRIB_TURNSTILE_SITE_KEY` et `NEXTGEN_DISTRIB_TURNSTILE_SECRET_KEY` | **Configurés** | Clé publique et secret côté Cloudflare Pages |
| `NEXTGEN_DISTRIB_RATE_SALT` | **Configuré** | Secret HMAC aléatoire, jamais en dépôt |
| `NEXTGEN_DISTRIB_SUPABASE_URL` | **Configuré** | `https://wenydirqtmkywbxbxfal.supabase.co` |
| `NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY` | **Configurée** | Clé moderne publishable, enregistrée côté serveur |
| `NEXTGEN_DISTRIB_EXPECTED_HOSTNAME` | **Configuré** | Domaine principal uniquement |
| `NEXTGEN_DISTRIB_ENABLED` | **ABSENT** | API non activées (503) |
| `NEXTGEN_DISTRIB_ADMIN_ENABLED` | **ABSENT** | Administrateur non activé (503) |
| `NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY` | **ABSENT** | Aucune écriture d'administration disponible |
| `NEXTGEN_DISTRIB_PORTAL_BUILD` | **ABSENT** | Portail distributeur non généré |
| `NEXTGEN_DISTRIB_ADMIN_PORTAL_BUILD` | **ABSENT** | Portail administrateur non généré |

Les **18 tables** `public.site_distrib_*` continuent d'exister dans **la même base Supabase ERP**. Aucun nouveau projet Supabase.

## État des identités et des données

- `auth.users` : **0** au contrôle initial. Il n'existe aucun utilisateur pouvant légalement être promu premier administrateur.
- `site_distrib_admins` : 0 ; `site_distrib_distributeurs` : 0 ; `site_distrib_invitations` : 0 ; `site_distrib_commandes` : 0.
- Aucune entreprise, invitation, commande ou membre fictif n'a été enregistré.

## Première identité administrateur — procédure encadrée

**Action humaine indispensable** : NextGen doit désigner l'adresse e-mail professionnelle du responsable réseau. Ne jamais inventer cette identité, récupérer un compte ERP interne par hypothèse ou attribuer un rôle sur la base du seul `user_metadata`.

1. **Supabase Auth > Users** : inviter la véritable adresse e-mail administrateur via la console sécurisée. Confirmer que les e-mails d'invitation fonctionnent, que le lien de retour est vers une route contrôlée et que la procédure permet de définir un mot de passe. Ne pas communiquer de mot de passe dans le chat ou Git.
2. Vérifier que l'adresse et son `user_id` proviennent bien de `auth.users` et que l'e-mail a été validé.
3. En session SQL Supabase restreinte au projet `erp-mortier`, attribuer **une seule** ligne `public.site_distrib_admins`, avec le `user_id` confirmé, `role='network_admin'`, `active=true`. Exiger une revue à deux personnes et conserver une justification hors du système commercial. Ne pas ajouter d'administrateur dans une autre table ERP.
4. Configurer `NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY` comme secret Pages uniquement. Ne jamais envoyer cette clé au navigateur, dans les messages ou au dépôt.
5. Tester le parcours de l'invitation (définition du mot de passe / réinitialisation). Le portail de connexion actuel exige un **mot de passe existant** ; son flux de définition initiale doit être validé avant toute invitation réelle.
6. Tester un compte administrateur autorisé, un compte sans rôle, deux distributeurs pilotes et un utilisateur révoqué : vérifier les réponses 200/401/403/404, l'isolement RLS, l'absence de fuite des noms, données et commandes.
7. Tester en préproduction les bindings Pages et Worker **sur une requête réelle**, le statut HTTP 429 et la résistance à l'absence des secrets. Les réglages vérifiés par l'API de gestion Cloudflare ne remplacent pas une recette fonctionnelle d'authentification.
8. Réaliser une revue des obligations légales (commerce électronique, hébergement et protection des données en Algérie) avant d'exposer les boutiques et les commandes aux acheteurs.
9. N'activer les deux drapeaux de fonctionnalité et les builds des pages **qu'après** ces validations, et uniquement dans un environnement pilote contrôlé.

## Mesures de sûreté

Le Worker de limitation accepte uniquement les clés HMAC-SHA256 ou UUID envoyées par l'application serveur avec le secret partagé. Une requête sans secret ou sans binding natif est refusée. L'absence de Worker, de Turnstile, d'administrateur ou de configuration de session empêche l'accès. La limitation des tentatives par e-mail ne remplace pas une protection WAF/IP globale ; à compléter avant activation.

L'administrateur en lecture peut uniquement consulter les données commerciales autorisées. L'écriture exige en plus une clé serveur et une requête same-origin. Chaque fonction SQL vérifie explicitement le rôle `network_admin` actif et enregistre les décisions dans le journal.

Aucune ouverture publique, aucun paiement, aucune émission de facture NextGen.

## Suivi dans le dépôt

- `commerce/workers/site-distrib-limit-worker.js` : référence de la logique de limitation.
- `commerce/spec/site_distrib_v2_admin.sql` : migration de schéma déjà appliquée.
- `docs/commerce/ADMIN_RESEAU_V2.md` : fonction et API administrateur.
- `tests/site_distrib_gateway.test.mjs`, `tests/site_distrib_admin.test.mjs`, `tests/site_distrib_limit_worker.test.mjs` : garanties hors connexion.
