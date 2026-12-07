# NextGen — Administration sécurisée des distributeurs (Lot 2)

**État au 7 décembre 2026 : schéma PostgreSQL appliqué dans la base ERP existante ; interface/API dans le dépôt, DÉSACTIVÉES.**

## Tables créées (18 au total pour site_distrib_)
- public.site_distrib_admins : seuls les administrateurs explicitement ajoutés par NextGen peuvent agir, rôle network_admin ou network_viewer, actif false par défaut.
- public.site_distrib_invitations : journal de liaison entre un e-mail déjà invité via Supabase Auth et un compte utilisateur exact.
- public.site_distrib_journal_admin : trace des créations, validations, suspensions, associations et révocations, conservée par défaut.

La migration SQL est conservée dans commerce/spec/site_distrib_v2_admin.sql, nom Supabase site_distrib_v2_admin_invites_audit_20261207.
RLS actif sur les trois tables ; aucun utilisateur anonyme ne peut les lire, aucun utilisateur authentifié ne peut les modifier. Une policy ne permet qu'à l'administrateur de lire sa propre ligne dans site_distrib_admins.

## Processus administratif recommandé
1. **Désigner un véritable administrateur NextGen** après contrôle de son identité et de son compte Supabase Auth existant. Ajouter manuellement son user_id à site_distrib_admins avec role=network_admin et active=true depuis la console d'administration Supabase sécurisée. Ne jamais créer d'administrateur depuis un formulaire public ou via user_metadata.
2. Créer une entreprise distributeur : la fiche est automatiquement pending / invisible.
3. Vérifier le RC, le NIF, les coordonnées et l'accord commercial. Cocher la vérification explicite puis approuver. Sans RC et NIF, l'approbation est refusée par PostgreSQL.
4. **Inviter le collaborateur depuis Supabase Authentication > Users** avec l'adresse qui lui appartient, vérifier l'identifiant user_id retourné et que le flux d'acceptation / définition du mot de passe fonctionne. Le module présent ne génère PAS l'e-mail d'invitation.
5. Dans l'administration NextGen, associer cet e-mail, cet ID et un rôle à la bonne entreprise. PostgreSQL vérifie que l'ID correspond réellement à l'e-mail dans auth.users. La création de l'adhésion, de l'invitation et du journal d'audit est **atomique** dans une RPC.
6. Pour révoquer un membre, utiliser l'action dédiée : son adhésion devient inactive et les prochaines lectures RLS sont refusées. La révocation du dernier propriétaire actif est interdite.

Les quatre RPC sont seulement exécutables par le rôle privilégié service_role (et le contrôleur serveur doit identifier et vérifier l'administrateur à chaque requête). Ne jamais exposer la clé secrète au navigateur.

## Écrans (FR / AR RTL / EN)
- /fr/admin/reseau/
- /ar/admin/reseau/
- /en/admin/reseau/

**Ils ne sont pas générés** dans la compilation Astro normale. Pour une recette isolée et autorisée : NEXTGEN_DISTRIB_ADMIN_PORTAL_BUILD=true. Aucune entrée de navigation publique n'est ajoutée.

## API en lecture ou écriture, désactivées par défaut
- GET /api/site-distrib/admin/me : rôle utilisateur admin vérifié via Auth + RLS.
- GET /api/site-distrib/admin/network : distributeurs (affichage avec informations légales).
- GET /api/site-distrib/admin/members?distributor_id=UUID : membres de la société.
- GET /api/site-distrib/admin/audit?distributor_id=UUID : journal limité à 50 événements.
- POST /api/site-distrib/admin/create : crée la fiche pending + journal.
- POST /api/site-distrib/admin/status : valide / suspend / refuse + journal, contrôle légal explicite.
- POST /api/site-distrib/admin/assign : relie une identité Supabase Auth **déjà invitée** ; ne contacte pas le serveur de courrier.
- POST /api/site-distrib/admin/revoke : désactive l'adhésion + journal.

La connexion réseau utilise l'API existante /api/site-distrib/login avec le mode network_admin. Elle exige Turnstile, limiteur et un compte explicitement présent dans site_distrib_admins. Les jetons restent en mémoire JavaScript, pas de service_role ni de refresh token sur le navigateur.

## Verrous à configurer avant recette
- NEXTGEN_DISTRIB_ENABLED=true ET NEXTGEN_DISTRIB_ADMIN_ENABLED=true (valeurs non activées).
- NEXTGEN_DISTRIB_EXPECTED_HOSTNAME et NEXTGEN_DISTRIB_SUPABASE_URL pointant uniquement vers le domaine et projet NextGen approuvés.
- NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY : requêtes Auth/RLS sous identité utilisateur.
- NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY : clé privilégiée utilisée **uniquement côté serveur**, jamais dans le client ou les assets.
- NEXTGEN_DISTRIB_TURNSTILE_SITE_KEY et NEXTGEN_DISTRIB_TURNSTILE_SECRET_KEY.
- NEXTGEN_DISTRIB_RATE_SALT : secret HMAC pour la limitation des tentatives de login.
- NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET et NEXTGEN_DISTRIB_LIMIT_SERVICE : Worker Cloudflare distinct pour limiter les essais ; voir commerce/workers/README.md. Pages Functions ne prend pas directement le binding natif Workers Rate Limiting.
- NEXTGEN_DISTRIB_SUPABASE_URL, NEXTGEN_DISTRIB_EXPECTED_HOSTNAME doivent correspondre à la configuration contrôlée dans le code.

**Cette livraison ne crée aucun compte réel, n'envoie aucun e-mail, n'autorise aucun achat et ne modifie aucune table ERP hors préfixe site_distrib_.** Les tests unitaires avec faux utilisateurs ne remplacent pas la recette manuelle avec deux véritables comptes partenaires et un administrateur.

## Statut d'activation actuel

Protection Cloudflare désormais provisionnée (Worker, rate binding natif, service binding, secret partagé, Turnstile). Les 18 tables restent dans l'ERP. Supabase Auth ne comporte aucun utilisateur au contrôle du 7 décembre 2026 : l'administrateur doit être **désigné et invité** après validation humaine. Ne pas activer le portail avant le scénario d'invitation, la recette RLS réelle et la validation juridique. Voir `docs/commerce/ACTIVATION_PILOTE_V3.md`.
