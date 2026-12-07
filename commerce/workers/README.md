# Worker interne de limitation de débit — NextGen Distributeurs

La version actuelle utilise Cloudflare Pages Functions pour les API. Pages n'expose pas directement le binding natif de limitation de débit des Workers. Les API utilisent donc un **Service Binding** Pages vers un Worker dédié.

Configuration réalisée le 7 décembre 2026 :
1. **Déployé** : Worker Cloudflare distinct `nextgen-distrib-login-limit` ; référence source `commerce/workers/site-distrib-limit-worker.js`.
2. **Configuré** : binding natif Workers Rate Limiting `NEXTGEN_DISTRIB_RATE_BINDING`, namespace `27180601`, limite de **5 requêtes / 60 secondes / clé**.
3. **Configuré** : `NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET`, secret généré de manière aléatoire, identique dans les secrets Worker et Pages, jamais écrit dans Git.
4. **Configuré** : Pages Service Binding `NEXTGEN_DISTRIB_LIMIT_SERVICE` vers ce Worker.
5. **Restant** : validation de bout en bout avec une requête réelle et les scénarios HTTP 429 et panne en préproduction, avant activation des connexions.

Les identifiants de limitation sont un HMAC-SHA256 de l'adresse e-mail (connexion) ou l'identifiant UUID de l'administrateur (actions admin). Aucun mot de passe ni jeton d'authentification n'est transmis au Worker.

Ne pas activer `NEXTGEN_DISTRIB_ENABLED` ou `NEXTGEN_DISTRIB_ADMIN_ENABLED` tant que les comptes, le flux Auth, les tests d'intégration, le cadre juridique et les limites WAF/IP ne sont pas validés. Le Worker est **déployé**, mais les drapeaux d'activation sont absents. Voir `docs/commerce/ACTIVATION_PILOTE_V3.md`.
