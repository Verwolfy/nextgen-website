# NextGen — Connexion administrateur sans CAPTCHA bloquant

Mise à jour : 9 décembre 2026.

## Constat

Le widget Cloudflare Turnstile pouvait échouer en boucle sur le navigateur
d'un administrateur légitime et empêcher l'ouverture du réseau.

## Configuration de production

- `NEXTGEN_DISTRIB_ADMIN_PASSWORD_LOGIN_ENABLED=true` : seul le mode
  `network_admin` peut présenter des identifiants sans jeton Turnstile.
- `NEXTGEN_DISTRIB_ADMIN_ENABLED=true` et `NEXTGEN_DISTRIB_ENABLED=true`
  restent obligatoires.
- `NEXTGEN_DISTRIB_RATE_SALT`, `NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET` et
  le service binding `NEXTGEN_DISTRIB_LIMIT_SERVICE` restent **obligatoires**.
  Toute erreur ou dépassement de limite refuse la connexion.
- Supabase Auth vérifie toujours e-mail et mot de passe. Ensuite le serveur
  contrôle l'e-mail confirmé, l'identité de l'utilisateur, la correspondance
  de l'adresse et une ligne `site_distrib_admins` active avec le rôle
  `network_admin` ou `network_viewer`.
- Aucun compte n'est créé et aucune attribution de droits n'est possible
  depuis cet écran. Les jetons restent en mémoire, pas de stockage local.
- Le mode **distributeur** continue de requérir le jeton Turnstile validé
  côté serveur, les adhésions actives et l'approbation de son entreprise.

La propriété `adminPasswordLoginAvailable` dans la configuration publique
permet uniquement à l'interface administrateur de ne pas lancer le widget.
Elle n'accorde aucune permission au navigateur : le serveur recalcule
ses propres conditions sur chaque requête.

## Retour arrière

Désactiver la variable Cloudflare
`NEXTGEN_DISTRIB_ADMIN_PASSWORD_LOGIN_ENABLED` puis redéployer la version
concernée : le site réutilise le parcours administrateur Turnstile.
Ne pas désactiver le limiteur de tentatives, la vérification d'identité,
les politiques RLS ni le service binding.

## Recette obligatoire

- Authentification du véritable administrateur sur le domaine de production.
- Mot de passe invalide, adresse non confirmée, rôle absent et limite de tentatives
  doivent refuser l'accès.
- Une connexion distributeur sans Turnstile doit rester refusée.
- Les contrôles de sécurité et le build Astro doivent réussir.

Aucune identité réelle ni aucun secret n'est enregistré dans ce fichier.
