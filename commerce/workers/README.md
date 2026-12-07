# Worker interne de limitation de débit — NextGen Distributeurs

La version actuelle utilise Cloudflare Pages Functions pour les API. Pages n'expose pas directement le binding natif de limitation de débit des Workers. Les API utilisent donc un **Service Binding** Pages vers un Worker dédié.

Préparation avant ouverture :
1. Déployer **commerce/workers/site-distrib-limit-worker.js** comme un Worker Cloudflare distinct.
2. Attacher au Worker un binding natif Workers Rate Limiting nommé NEXTGEN_DISTRIB_RATE_BINDING, avec une politique de limitation adaptée aux essais de connexion et aux actions administratives.
3. Définir NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET (secret aléatoire de plus de 32 caractères) dans les secrets du Worker **et** de Pages.
4. Dans Pages, créer le Service Binding **NEXTGEN_DISTRIB_LIMIT_SERVICE** pointant vers ce Worker.
5. Vérifier les réponses autorisées, les HTTP 429 et le refus en cas d'indisponibilité : les authentifications doivent échouer fermées.

Les identifiants de limitation sont un HMAC-SHA256 de l'adresse e-mail (connexion) ou l'identifiant UUID de l'administrateur (actions admin). Aucun mot de passe ni jeton d'authentification n'est transmis au Worker.

Ne pas activer NEXTGEN_DISTRIB_ENABLED ou NEXTGEN_DISTRIB_ADMIN_ENABLED avant le déploiement et les tests du service. Ce dossier prépare le Worker ; il n'est pas encore déployé.
