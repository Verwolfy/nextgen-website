# NextGen — Premier administrateur du réseau distributeurs

**Préparé le 7 décembre 2026. Personne n'a encore été promu.**
Vous serez le propriétaire du rôle `network_admin` ; Supabase Auth et le module `site_distrib_*` utilisent le même projet ERP `wenydirqtmkywbxbxfal`.

## État vérifié
- Supabase Auth `auth.users` : 0 utilisateur ;
- `site_distrib_admins` : 0 compte ;
- aucune entreprise ni commande ;
- le site et les APIs d'administration sont désactivés sur Cloudflare Pages.
**Ne créer ni e-mail, ni mot de passe, ni rôle à partir d'une supposition.**

## Parcours d'activation initiale recommandé

1. Le propriétaire communique **seulement son adresse e-mail professionnelle**. Ne jamais demander son mot de passe ni partager un lien de connexion à usage unique.
2. NextGen vérifie que cette adresse lui appartient ; via **Supabase Dashboard > Authentication > Users > Invite user**, envoyer une invitation à cette adresse. Ajouter auparavant la redirection d'activation correspondant à la langue dans **Authentication > URL Configuration**.
3. Construire et déployer la page pilote **contrôlée** (pas l'espace commercial public). Un build `NEXTGEN_DISTRIB_ADMIN_PORTAL_BUILD=true` **et** `NEXTGEN_DISTRIB_ADMIN_BOOTSTRAP_BUILD=true` génère les routes :
   - `/fr/admin/reseau/activation/`
   - `/ar/admin/reseau/activation/`
   - `/en/admin/reseau/activation/`
   En production, aucune des routes n'est générée par défaut. Pour la phase d'activation uniquement, le POST est protégé par `NEXTGEN_DISTRIB_ADMIN_BOOTSTRAP_ENABLED=true`, une **exception étroite et limitée à l'endpoint d'activation** qui ne requiert pas l'ouverture du portail distributeur (`NEXTGEN_DISTRIB_ENABLED` reste absent), ainsi que la configuration stricte du hostname Supabase, la session JWT vérifiée, la confirmation e-mail, la validation d'origine et le Worker Cloudflare de limitation de débit.
4. Après clic sur l'invitation officielle, le navigateur lit le jeton contenu dans le fragment d'URL et supprime ce fragment immédiatement, sans stocker de session localement. L'utilisateur choisit un mot de passe de 12 caractères minimum. L'API **ne fait que changer le mot de passe du compte Auth ayant fourni son propre JWT** : aucune requête n'attribue des droits d'administration.
5. Vérifier dans `auth.users` que l'adresse et le `user_id` correspondent et que `email_confirmed_at` est renseigné. Après cette vérification, lancer dans **le SQL Editor Supabase authentifié**, une seule fois, le fichier `commerce/spec/site_distrib_admin_bootstrap_manual.sql` avec l'adresse exacte, **jamais** depuis une URL publique ou un navigateur.
6. Cette requête refuse les adresses fictives ou non confirmées et refuse d'ajouter automatiquement un second administrateur si un responsable principal actif existe déjà. Le rôle cible est `network_admin`, `active=true`, dans **`public.site_distrib_admins` seulement**. Aucun droit ERP général n'est attribué.
7. Pour tester ensuite la connexion administrateur, déployer sa page pilote sous contrôle d'accès, vérifier Turnstile/Worker/WAF, provisionner la clé secrète côté serveur, puis activer `NEXTGEN_DISTRIB_ADMIN_ENABLED` **uniquement après les tests**. Tester la suspension, l'audit et l'impossibilité de consulter les données internes de l'ERP.

## Distinguer activation d'identité et attribution de rôle

- **Lien d'invitation** : prouve la possession de la boîte e-mail et crée la session Auth.
- **Page d'activation** : définit le mot de passe sans toucher aux droits `site_distrib_*`.
- **SQL bootstrap contrôlé** : attribue `network_admin` à **cette identité vérifiée uniquement**.
- **Connexion réseau** : vérifier Auth, la ligne admin `active` et le rôle `network_admin` à chaque opération. Les API publiques restent inaccessibles.

## Prérequis techniques avant test réel

- Les URLs de redirection doivent appartenir à l'allowlist Supabase Auth, sans caractères génériques risqués.
- La première livraison suppose un lien d'invitation **implicite** contenant `#access_token=...` et `type=invite`. Si le template réel envoie un code PKCE, un `token_hash` ou un lien différent, compléter et tester son échange **avant** d'envoyer des invitations ; il n'y a pas encore de recette de véritable lien envoyé.
- Le domaine d'origine doit être HTTPS, sur le hostname NextGen attendu.
- Les protections Turnstile, limiteur par compte et anti-abus IP/WAF doivent être testées.
- Le `NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY` **ne doit jamais apparaître dans le dépôt, les fichiers front-end, les e-mails ou la conversation**.
- Activer MFA pour le compte administrateur si le flux Auth retenu le permet ; privilégier une connexion avec second facteur avant l'accès aux opérations privilégiées.
- Les builds et paramètres de production des autres espaces restent **inactifs** avant la recette.

## Tests automatisés
- `tests/site_distrib_admin_bootstrap.test.mjs` simule la confirmation de l'adresse, le blocage des invitations non confirmées, le rejet des requêtes externes, les protections de débit et le changement de mot de passe par JWT. Aucune RPC de création de rôle n'est présente.
- `tests/test_site_distrib_admin_static.py` vérifie les drapeaux et l'absence de stockage local de session.
- `.github/workflows/commerce-private-pilot.yml` compile **12 écrans pilotes** dans un environnement GitHub privé, sans publication de ces écrans.

**Blocage actuel non contournable : l'adresse professionnelle à vérifier n'a pas été fournie et Supabase Auth ne contient aucun compte. Aucun envoi d'invitation, aucun mot de passe défini, aucune création d'administrateur effectuée.**
