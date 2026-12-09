# NextGen — Connexion distributeur fiable sans défi Turnstile bloquant

Date : 9 décembre 2026.

## Problème corrigé

Sur certains navigateurs, le script de Cloudflare Turnstile reste
indisponible ou échoue malgré un compte Supabase Auth confirmé, empêchant
le responsable d'une entreprise agréée d'accéder au tableau de bord.

La connexion distributeur peut désormais fonctionner **sans widget visible**,
avec un mode explicitement activé **en production** :
`NEXTGEN_DISTRIB_PASSWORD_LOGIN_ENABLED=true`.

## Sécurité inchangée / renforcée

Aucune création publique de compte. Le serveur continue d'exiger :

1. `NEXTGEN_DISTRIB_ENABLED=true`, domaine et projet Supabase validés.
2. POST même origine, corps de requête borné et validé.
3. Limiteur Cloudflare `NEXTGEN_DISTRIB_LIMIT_SERVICE` et secrets de
   limitation existants. **Échec fermé** si le limiteur est indisponible.
4. Authentification Supabase Auth par e-mail et mot de passe personnel.
5. E-mail confirmé et concordant avec l'identité Auth renvoyée.
6. Membre `site_distrib_membres` actif et entreprise
   `site_distrib_distributeurs` approuvée et visible (contrôle serveur).
7. Pas de stockage local des jetons, pas de refresh token fourni au JS.

Le drapeau distinct `NEXTGEN_DISTRIB_ADMIN_PASSWORD_LOGIN_ENABLED` gère le
mode administrateur. Les deux modes sont indépendants. Aucune donnée ERP
ni aucun droit supplémentaire n'est exposé dans le nouvel écran.

La clé Turnstile et son secret sont **conservés** pour un retour arrière.

## Retour arrière

Régler `NEXTGEN_DISTRIB_PASSWORD_LOGIN_ENABLED=false` dans
Cloudflare Pages Production, puis déclencher un **nouveau déploiement**.
Le distributeur revient à la vérification Turnstile de l'ancien parcours.

Ne jamais désactiver le limiteur, la validation des rôles, les filtres
de visibilité, les politiques Supabase RLS ou le contrôle de domaine.

## Vérifications

- `tests/site_distrib_gateway.test.mjs` : activation conditionnelle,
  protection du mode administrateur, authentification, adhésion,
  société approuvée et confirmation d'e-mail.
- `tests/site_distrib_visual_preview.test.mjs` : séparation des modes
  administrateur/distributeur et présence des contrôles.
- `npm run test:distributors`, build Astro et recette Cloudflare.
- Validation réelle avec un compte de distributeur approuvé, sans
  exposition du mot de passe aux outils ni aux journaux.
