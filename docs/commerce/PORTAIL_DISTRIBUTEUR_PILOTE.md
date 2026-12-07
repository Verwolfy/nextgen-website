# NextGen Distributeurs — Portail sécurisé V1

7 décembre 2026. **Les écrans et l’API sont préparés, mais l’accès n’est PAS activé.**
Les 18 tables dédiées site_distrib_* sont désormais dans le projet Supabase ERP existant. Aucune nouvelle table, entreprise, offre, commande ni compte créé ici.

## Livré
- Interface du portail FR / AR RTL / EN reprenant le design NextGen : connexion, entreprise, catalogue, commandes.
- Authentification e-mail/mot de passe d’un utilisateur **déjà invité** dans Supabase Auth ; aucune inscription publique.
- Authentification serveur : vérification de hostname et Origin, Turnstile, rate-limiting obligatoire, Supabase Auth serveur, appartenance active à une entreprise approuvée.
- JWT d’accès conservé uniquement en mémoire JavaScript, sans localStorage, sessionStorage, refresh-token ni paramètre URL. Session au maximum 60 minutes ; nouvelle connexion ensuite.
- API REST lecture : /api/site-distrib/config, /login, /me, /offers, /orders, /logout.
- JWT validé via Auth /auth/v1/user, puis requêtes PostgREST dans le contexte de ce même JWT. Les politiques RLS de site_distrib_* s’appliquent. Aucun service_role.
- Seules les entreprises approuvées et visibles et les offres/commandes du distributeur sélectionné sont consultables. Le rôle catalog_editor ne consulte pas les commandes.
- Aucun endpoint de création de commande, de publication, de gestion des prix ou de paiement n’est ouvert.

## Double verrouillage
**Construction de page :** seul un build explicitement lancé avec NEXTGEN_DISTRIB_PORTAL_BUILD=true génère /fr/espace-distributeur/, /ar/espace-distributeur/ et /en/espace-distributeur/. Le build standard ne génère aucune route et la navigation ne présente aucun lien de portail.

**Activation des API :** les endpoints refusent toute requête tant que NEXTGEN_DISTRIB_ENABLED n’est pas strictement true et les paramètres ci-dessous ne correspondent pas :
- NEXTGEN_DISTRIB_EXPECTED_HOSTNAME = nextgen-buildingsolutions.com
- NEXTGEN_DISTRIB_SUPABASE_URL = https://wenydirqtmkywbxbxfal.supabase.co
- NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY = clé publishable/anon, jamais service_role
- NEXTGEN_DISTRIB_TURNSTILE_SITE_KEY = clé publique du widget
- NEXTGEN_DISTRIB_TURNSTILE_SECRET_KEY = secret serveur Turnstile
- NEXTGEN_DISTRIB_RATE_SALT = valeur secrète d’au moins 32 caractères
- NEXTGEN_DISTRIB_LIMIT_SERVICE = **Service Binding Pages** vers le Worker dédié de limitation de débit
- NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET = secret partagé entre Pages et Worker
- Le Worker doit disposer de NEXTGEN_DISTRIB_RATE_BINDING (binding natif **Workers**, non pris en charge directement par Pages). Voir commerce/workers/README.md.

Le script public ne reçoit jamais de clé Supabase. Le mot de passe est envoyé exclusivement au endpoint same-origin de login, qui ne journalise pas les identifiants. Turnstile valide le hostname et l’action site-distrib-login. Le contrôle de débit rate-limit est requis avant toute tentative Auth.

**Attention :** le projet ERP existant doit utiliser Supabase Auth pour ces comptes partenaires. Aucun membre actif n’est actuellement enregistré dans site_distrib_membres. L’accès nécessite une procédure administrative approuvée pour inviter un utilisateur, approuver son distributeur puis créer une adhésion active. Les comptes ERP existants ne reçoivent jamais automatiquement le droit distributeur.

## Tests et prérequis
- npm run test:distributors : tests de verrouillage, origine, Auth, rattachement, refus inter-distributeurs et séparation des commandes.
- npm run build : exécute les tests de passerelle avant le build Astro standard.
- Les tests unitaires sont des simulations. L’isolation RLS doit ensuite être validée avec deux vraies sessions de vendeurs différents avant tout accès réel.
- Le jeton JWT peut rester utilisable jusqu’à son expiration après déconnexion ; une politique de session et révocation sera nécessaire.
- L'administration a désormais un registre distinct et des fonctions d'invitation : voir docs/commerce/ADMIN_RESEAU_V2.md. La liaison d'un utilisateur n'envoie pas d'e-mail ; invitation préalable via Supabase Auth Dashboard.
- Mettre en œuvre les invitations, MFA éventuel, revue juridique du commerce électronique et hébergement applicable, anti-abus IP/WAF, audit de connexion et conditions de confidentialité avant le pilote public.

**Aucune modification des tables ERP autres que site_distrib_* n’est requise.**

## Infrastructure Cloudflare déjà provisionnée

Le 7 décembre 2026, le Worker de limitation `nextgen-distrib-login-limit`, le Service Binding Pages, le widget Turnstile et les variables d'environnement pour la clé Supabase **publishable** ont été configurés. Les 18 tables restent dans le projet ERP existant. L'état réel, les contrôles nécessaires et la procédure d'activation figurent dans `docs/commerce/ACTIVATION_PILOTE_V3.md`. Les drapeaux `NEXTGEN_DISTRIB_ENABLED` et `NEXTGEN_DISTRIB_ADMIN_ENABLED` restent absents, donc aucune route authentifiée n'est ouverte.
