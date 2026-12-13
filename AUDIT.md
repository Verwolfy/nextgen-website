# AUDIT.md — NextGen Building Solutions, audit full-stack

**Date UTC : 2026-12-12.**  
**Branche isolée :** `audit/fullstack-2026-12-12` (base `main`).  
**Statut actuel :** optimisations du code fusionnées sur `main` et publiées sur Cloudflare Pages. Les sections suivantes conservent l'historique des passes et ne doivent pas être interprétées comme l'état actuel. Aucun changement SQL, DNS, SSL ou donnée utilisateur. Mettre à jour ce fichier à chaque lot, sans secrets ni données personnelles.

## 0. Capacités réellement vérifiées

| Domaine | Lecture | Modification / exécution | Limite |
| --- | --- | --- | --- |
| GitHub `Verwolfy/nextgen-website` | Dépôt, fichiers, historique, workflows | Branche créée, commits/PR possibles | Aucun clone local complet, pas de certitude de disponibilité de tous les artefacts CI |
| Supabase `erp-mortier`, ref `wenydirqtmkywbxbxfal` | Métadonnées de tables, advisors, SQL en lecture | Connexion SQL possiblement autorisée | **Aucune migration ou écriture en production** ; dump intégral et restauration non vérifiés |
| Cloudflare Pages `nextgen-website` | Configuration Pages et stages de déploiement | API de configuration existante (non utilisée pour écrire) | Ne pas modifier DNS/SSL/domaines/cache privé |
| HTTP/Lighthouse | Fichiers du site, CI existante | Lighthouse GitHub Action existant | Accès direct réseau depuis conteneur indisponible (échec DNS) ; navigateur externe non mesuré |

## 1. Contexte, architecture

Astro 6 statique, trois langues FR / AR RTL / EN, 50 produits FENEK BOND/PROOF/FLOW/PAINT, calculateur, ressources, annuaire et boutiques personnalisées. Cloudflare Pages / Functions, GitHub, Supabase pour réseau distributeurs et ERP. Parcours publics : accueil → catalogue → produit → calculateur ; annuaire → boutique → produits/magasin → contact. Parcours privés : espace membre, administrateur, distributeur. Ne jamais mettre en cache des réponses privées, ni publier des brouillons commerciaux.

Configuration Cloudflare Pages constatée via API (secrets **non lus**) :
- Projet `nextgen-website`, source GitHub, branche production `main`, build `npm run build`, sortie `dist`, répertoire racine `.`.
- Domaines observés `nextgen-buildingsolutions.com`, `www.nextgen-buildingsolutions.com`, sous-domaine Pages `nextgen-website-8te.pages.dev`. **Aucun changement DNS, SSL, domaine**.
- Date de compatibilité Pages production et preview : `2026-11-01`.
- Configuration production : variables sensibles et drapeaux fonctionnels existants, **valeurs non inspectées**. Preview ne présente pas ces variables dans la réponse API consultée. Les préversions ne doivent pas lancer de migrations ou commandes test vers la base live.
- Dernier déploiement production : à rafraîchir à chaque lot.

## 2. Base de données : constat et verrou de sauvegarde

Supabase projet de production `erp-mortier` actif, PostgreSQL 17, région `eu-west-1`. Une base test `erp-mortier-test` est **inactive**, pas un clone attesté de production.

Inventaire SQL (lecture seule) : 124 tables ordinaires en `public`, 124 avec RLS, 27 politiques RLS, 182 index, 94 contraintes de clé étrangère. Le catalogue distributeur vit dans `site_distrib_*`, l'ERP partage la même base.

**Sauvegarde intégrale exploitable : NON EFFECTUÉE, NON VÉRIFIÉE.** Le connecteur disponible peut consulter des tables et exécuter des requêtes SQL, mais ne propose ni export `pg_dump` complet vers coffre privé, ni restauration de contrôle, ni export vérifié des objets Storage. Il serait dangereux de copier des données privées dans ce dépôt GitHub public. **Verrou : aucune modification DDL/DML de production tant qu'une sauvegarde chiffrée hors dépôt n'a pas été testée par une restauration isolée.** Procédure de sauvegarde documentée ci-dessous, à exécuter par un opérateur autorisé dans un environnement privé :
1. Produire via l'outil officiel Supabase/PG un dump complet des rôles/schémas/données nécessaires et les objets Storage ; ne jamais enregistrer de secret dans le dépôt.
2. Vérifier checksum, taille non nulle, inventaire du contenu, et restaurer sur une **base isolée dédiée** (jamais le projet de production).
3. Comparer nombre de tables, relations, contraintes, extensions, lignes et stratégies RLS à l'original ; enregistrer résultat et date sans aucune donnée personnelle dans un journal privé.
4. Autoriser seulement ensuite d'éventuelles migrations testées, avec SQL de retour arrière explicite.

## 3. Mesures initiales (pas de chiffres inventés)

- Lighthouse mobile / desktop, quatre catégories : **non mesuré** à ce stade. Le workflow `.github/workflows/v3-lighthouse-audit.yml` audite uniquement performance/accessibilité/best-practices en laboratoire, sur quatre URL locales, pas le SEO et pas la production.
- LCP / CLS / INP réels, requêtes HTTP et temps de réponse : **non mesurés**. Tentative de `curl` externe depuis le conteneur : `Could not resolve host`.
- Console navigateur / formulaires connectés / tests manuels sur préversion : **non vérifiés**.
- Build GitHub CI : à vérifier sur la PR de cette branche ; pas encore de réussite attribuable à cette branche.
- Erreurs Supabase : consulter les conseillers et les journaux en lecture seule ; ne pas assimiler absence de logs à absence d'erreurs.

## 4. Constats triés par priorité

| Gravité | Problème / preuve | Action |
| --- | --- | --- |
| **Critique SEO** | `public/robots.txt` interdit tous les robots ; `public/_headers` applique `X-Robots-Tag: noindex,nofollow,noarchive` à tout le site et `Layout.astro` émet `noindex,nofollow`. Indexation publique impossible tant que les trois contrôles restent actifs. | Préparer correction publique et exclusion des espaces privés, soumise aux tests CI et recette des pages accessibles ; elle ne contourne pas l'authentification. |
| Élevé sécurité | Conseiller Supabase : `auth_leaked_password_protection` désactivé (warning). | Activation via configuration Auth après revue de l'impact et sauvegarde des paramètres, **pas de changement à l'aveugle**. [Guide](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). |
| Performance | Conseiller : 45 clés étrangères sans index couvrant. | Évaluer volume, plan réel et fréquence avant migrations ; pas d'index indiscriminés sur 124 tables. |
| Information RLS | 106 tables RLS sans policies selon conseiller. | RLS demeure active et peut signifier « deny all » voulu pour l'ERP. **Ne pas ouvrir les accès** pour éteindre l'alerte. |
| Process CI | Pas de script `lint` ou `typecheck` dédié dans `package.json` ; Lighthouse en labo n'a pas de catégorie SEO ni simulation mobile + desktop systématique. | Ajouter contrôles non destructifs et rapport mesurable en CI. |
| Revue à poursuivre | Secrets, CSP, API Functions, dépendances, cache public/privé, liens, images, DB plans, tests RTL, WCAG. | Analyse ciblée par petits lots sans déploiement prématuré. |

## 5. Passes et historique

- **Passe 0** : accès GitHub/Supabase/Cloudflare confirmés, branche dédiée créée ; inventaire et contrôles RLS/advisors consultés ; constat SEO bloquant vérifié dans le code. **Aucun backup complet, aucun test Lighthouse, aucun déploiement.**
- **Passe 1** : en préparation sur branche. Toute mesure future doit indiquer `source / environnement / date / méthode`, et clairement distinguer laboratoire et terrain.
- **Passe 2** : non exécutée.

## 6. Règles de publication et retour arrière

Ne fusionner vers `main` qu'après validation de la CI sur la branche, contrôle de préversion, sauvegarde/restauration vérifiée si migrations DB, et absence de régression. Pas de push forcé. Pour une régression du code, **revert** du commit ou rollback du déploiement Pages vers le précédent identifiant connu sain ; préserver les données, ne jamais « restaurer » la DB sans plan métier. Pas de changement de DNS/SSL.

## 7. Reste à faire, critères d'arrêt

- Prouver une sauvegarde restaurable hors production (bloque toute modification DB).
- Lighthouse quatre catégories à >= 95 **sur mobile et desktop**, deux passes, sur les pages cibles et une préversion puis production ; absence de preuve = non atteint.
- Mesurer LCP < 2,5 s, CLS < 0,1 et INP < 200 ms sur données pertinentes ; aucune affirmation sans mesures réelles.
- Auditer et corriger erreurs console, liens, formulaires, failles élevées/critiques, alertes Supabase et routes privées, puis refaire deux passes ou documenter stagnation.
- Comparer réellement l'avant/après et noter risques et opérations humaines nécessaires.


## 8. Passe 1 — corrections sur branche et preuves (2026-12-12)

**Commits / PR :** [PR #165](https://github.com/Verwolfy/nextgen-website/pull/165), **draft**, aucun merge. Toutes les modifications ci-dessous concernent exclusivement `audit/fullstack-2026-12-12`.

### SEO / confidentialité — proposé, non publié en production
- Correction de l'interdiction globale d'indexation : `robots.txt` permet les URL publiques, `Layout.astro` émet `index,follow` uniquement sur pages non privées et `noindex,nofollow,noarchive` sur `admin`, `espace-pro`, `espace-distributeur` dans FR/AR/EN.
- En-têtes `_headers` : pas de `X-Robots-Tag` global, routes privées en `X-Robots-Tag: noindex,nofollow,noarchive` et `Cache-Control: private, no-store`. Les réponses JSON distributeurs ont été examinées : `reply()` renvoie déjà `cache-control: no-store, private`, `Vary: Authorization`. **Ne pas imposer de cache sur `/api/*`.**
- Nouveau sitemap XML depuis les seules pages Astro effectivement générées avec `index,follow`, exclusion explicite des routes privées, `hreflang` FR/AR/EN et `x-default`. Test `tests/site_seo_indexing.test.mjs`. Une première exécution CI a détecté l'exclusion erronée des racines locales, corrigée au commit `55495751d316`.
- **Décision de publication :** le catalogue de présentation n'est pas une preuve de disponibilité ou de validation technique FENEK. La suppression du noindex global est une décision de visibilité publique à risque réputationnel. Ne pas fusionner si des pages privées, provisoires ou fiches commerciales non validées peuvent être indexées : faire une recette préversion réelle sur l'ensemble des routes candidates et le sitemap avant publication.

### CI / qualité de code
- Réparé les contrôles historiques qui ciblaient l'ancien composant catalogue, l'ancienne navigation, les anciennes redirections, l'absence de formulaires privés, le blocage SEO général et la forme ancienne du build. **Aucun test n'a été supprimé ni désactivé.** Les quatre formulaires du workspace distributeur sont maintenant explicitement inventoriés sous la zone privée masquée, et les formulaires de calcul local sont distingués de la collecte de données.
- Résultat observé sur les tests Python de la PR : **16 échecs / 384 tests** lors de la première exécution ; puis **3 échecs / 384** ; corrections des 3 derniers introduites dans les commits `01eaec9484`, `caafe29b27`, `904d4b2c6f`. Leur nouvelle exécution n'était pas terminée à l'instant du premier relevé.
- Cloudflare Pages : préversion automatique de branche **SUCCESS** sur commit `ee80eb64160d`, URL de contrôle `https://df06e263.nextgen-website-8te.pages.dev`. **Cela confirme le build Pages, pas la conformité sécurité, Lighthouse ni les parcours réels.**
- Lighthouse GitHub Actions : changé l'environnement `ubuntu-latest` (passé sur Ubuntu 26.04 incompatible avec Playwright 1.56) pour `ubuntu-24.04`. Audit maintenant sur six scénarios (quatre mobiles + deux desktops) et quatre catégories, dont SEO. **Aucun score confirmé à ce stade** ; résultats Lighthouse en laboratoire seulement, pas de données réelles INP.
- Ajout de `npm audit --omit=dev --audit-level=high` dans `.github/workflows/site-check.yml` : **échec réel et légitime** au commit `ee80eb64160d` (workflow run 49031620240, étape Audit production dependency vulnerabilities). Rapport npm : **6 vulnérabilités au total (1 faible, 3 modérées, 1 élevée, 1 critique)**. Notamment paquet `astro@6.4.6`, `sharp`, `esbuild`, `css-what` ; npm propose `astro@7.5.1` via mise à jour majeure. **Ne pas contourner ni masquer ce seuil**. Migration Astro 7 + lockfile doit être faite sur branche, validée par tests fonctionnels, compilation, sécurité et navigateur avant fusion. La simple compilation Astro 6 ne garantit pas l'absence de faille, même si l'usage statique peut limiter certaines voies d'exploitation.
- CI production principale observée à titre de comparaison : le push `main` commit `b6ab4d925e` avait aussi des workflows site-check et navigateur en échec, alors que la smoke production read-only était verte. Cela ne permet pas d'attribuer tous les échecs à cette branche.

### Supabase et Cloudflare
- Advisories consultés : sécurité 106 tables RLS sans politique explicite **INFO**, 1 avertissement `auth_leaked_password_protection` désactivé ; performance 45 FKs sans index, 12 index inutilisés **INFO** ; santé sans alerte. **Les tables « deny-all » voulues doivent garder leur RLS**, ne jamais créer de policies permissives pour faire disparaître des avertissements.
- Droits SQL publics : 21 fonctions `SECURITY DEFINER`, **0** exécutable par `anon` et **0** par `authenticated` lors de la vérification des privilèges. Cela ne prouve pas que tout le schéma soit sûr, mais exclut un risque évident sur ces deux rôles.
- Logs Supabase agrégés sur fenêtre par défaut de 24 h : 660 edge, 289 pgbouncer, 108 storage, 16 postgres, 14 postgrest ; aucune chaîne `error`/`fatal` dans le seul champ `event_message`. **Pas une mesure de latence ni une preuve de zéro erreur**.
- Cloudflare zone active plan Free, source Pages GitHub `main`. API des entrypoints cache/firewall/rate-limit a retourné 404 : **pas de conclusion fiable sur l'existence de règles à d'autres niveaux**. Aucune configuration changée.
- Base Supabase **aucune migration**, aucune donnée copiée, aucune sauvegarde complète ou restauration validée. Ce verrou demeure strict.

### Mesures avant/après comparables
| Indicateur | Initial vérifié | Après passe 1 |
| --- | --- | --- |
| Pages publiques indexables | **Non** par `robots.txt`, meta et X-Robots-Tag dans le dépôt | Correction sur branche, préversion Pages SUCCESS ; **production inchangée** |
| Tests historiques Python | 16 échecs / 384 puis 3 / 384 | Tests corrigés sur branche ; dernier verdict CI à renseigner |
| Vulnérabilités npm production | Pas de contrôle dans CI | Audit activé, **1 critique / 1 élevée** détectées ; non corrigées |
| Lighthouse 4 catégories mobile/desktop | Pas de métrique exploitable | Workflow corrigé, audit en cours ; **scores non disponibles** |
| Base ERP | 124 tables public, 124 RLS, 27 policies, 182 index, 94 FK | Invariantes, aucune écriture |
| Sauvegarde restaurée | Non | **Non — bloque toute migration DB** |
| Production Cloudflare | Branche main active | **Aucun déploiement volontaire depuis l'audit** |
| Parcours mobile, RTL, vendeur connecté | Non mesurés sur préversion | Non certifiés |

### Décisions, suite et arrêt
La boucle n'a **pas** satisfait les critères d'arrêt : aucune double passe complète de Lighthouse/UX, 1 critique + 1 élevée à corriger, absence de backup restaurable, et parcours connectés non exécutés. Pas de fusion ni de rollback en production (aucune modification prod dans cette session). Pour annuler les changements préparés : ne pas fusionner la PR #165 ; pour abandonner, fermer la PR. Si publication ultérieure et régression : faire un commit revert de la fusion et rollback Cloudflare Pages vers son déploiement précédent vérifié ; ne jamais écrire/effacer en base sans migration testée.


## 9. Mesures Lighthouse réelles du laboratoire, passe 1

Source : GitHub Actions [run 49031620259](https://github.com/Verwolfy/nextgen-website/actions/runs/49031620259), commit `ee80eb64160d`, compilation locale sous Ubuntu 24.04 et Lighthouse 13.6.0 avec Chromium Playwright, six scénarios. **Les valeurs ci-dessous ne sont NI les mesures terrain de la production NI une preuve d'INP**.

| Scénario | Mode | Performance | Accessibilité | Bonnes pratiques | SEO | LCP ms | CLS |
|---|---|---:|---:|---:|---:|---:|---:|
| /fr/ | mobile | 98 | 100 | 100 | 100 | 2103.84 | 0 |
| /ar/ | mobile | 99 | 100 | 100 | 100 | 1955.00 | 0.00126 |
| /fr/catalogue/ | mobile | 96 | 96 | 100 | 100 | 2256.30 | 0 |
| /en/catalogue/fenek-proof-ep-anc/ | mobile | 100 | 100 | 100 | 100 | 1502.47 | 0 |
| /fr/ | desktop | 100 | 100 | 100 | 100 | 567.24 | 0 |
| /fr/catalogue/ | desktop | 100 | 96 | 100 | 100 | 484.62 | 0 |

**Interprétation :** 6/6 scénarios synthétiques satisfont >=95 pour les quatre catégories, LCP de laboratoire <2500 ms et CLS <0,1. L'INP réel et la production ne sont pas mesurés. Le script de contrôles de navigation protégé a échoué ensuite sur une assertion obsolète `noindex,nofollow` sur pages publiques ; cinq attentes du navigateur alignées sur `index,follow` dans le commit `6b9f030c0e`. Reste à obtenir un passage complet du navigateur après ce commit. Une deuxième passe des mesures Lighthouse et une mesure de production restent requises.

**Sécurité prioritaire après mesures :** audit npm de la branche `ee80eb64160d` bloque la CI avec 1 vulnérabilité critique et 1 élevée (6 findings au total). On ne peut donc **ni considérer la branche publiable, ni dire « zéro faille élevée »**, même si les scores Lighthouse dépassent 95. Un upgrade majeur Astro 7 avec lockfile cohérent, puis tests complets et audit de dépendances sans faille élevée est nécessaire. Le conteneur de travail ne peut pas contacter le registre npm (DNS indisponible), il n'est pas prudent de modifier artificiellement le lockfile. La CI conserve le contrôle bloquant.


## 10. Corrections additionnelles — contraste et contrôles statiques

- Lighthouse (run `49031620259`) : deux profils catalogue (FR mobile et desktop) notés 96 en accessibilité ; diagnostic concret `color-contrast` sur les numéros des cartes de gammes `.range-number` (01–04, fond blanc). Couleur de premier plan remplacée `#7d91a1` par `#4e6878` dans `src/styles/site.css`. Nouveau test `tests/site_accessibility_contrast.test.mjs` exige contraste WCAG AA >=4,5:1 contre fond blanc et est ajouté au build. **Ne pas annoncer un score amélioré avant nouvel audit Lighthouse.**
- Workflow `site-check.yml` : vérification syntaxique `node --check` sur les modules JavaScript Cloudflare et public, `python -m compileall` sur scripts/tests, et `npm audit --omit=dev --audit-level=high` toujours bloquant pour failles élevées. Ces contrôles **ne remplacent pas** un véritable lint ESLint, une vérification TypeScript ni les parcours navigateur.
- Test navigateur préversion (run `49031620205`) a échoué initialement à cause de cinq assertions `noindex,nofollow` encore présentes sur les pages publiques après correction SEO ; assertions mises à jour en `index,follow` dans `scripts/check_browser_pages.py`. Il faut obtenir un verdict complet sur la nouvelle version.
- Dernier commit code/audit répertorié avant cette mise à jour : `aa0aba05ea54`. Production Cloudflare confirmée par lecture API sur `main`, déploiement canonique `4077f8a7-b6fc-41e7-94bf-2f8d57a5affc` depuis commit `b6ab4d925e7e`, **pas de modification de production liée à l'audit**.


## 11. Seconde passe Lighthouse et SQL de performance

Deuxième mesure de laboratoire réussie, source GitHub Actions [run 49032016131](https://github.com/Verwolfy/nextgen-website/actions/runs/49032016131), commit `a9072450e15e` contenant la correction de contraste, même méthodologie Lighthouse 13.6.0 sous Ubuntu 24.04.

| Scénario | Profil | Performance | Accessibilité | Bonnes pratiques | SEO | LCP ms | CLS |
|---|---|---:|---:|---:|---:|---:|---:|
| /fr/ | mobile | 99 | 100 | 100 | 100 | 1955.46 | 0 |
| /ar/ | mobile | 98 | 100 | 100 | 100 | 2101.88 | 0 |
| /fr/catalogue/ | mobile | 96 | **100** | 100 | 100 | 2253.27 | 0 |
| /en/catalogue/fenek-proof-ep-anc/ | mobile | 100 | 100 | 100 | 100 | 1502.20 | 0 |
| /fr/ | desktop | 100 | 100 | 100 | 100 | 570.00 | 0 |
| /fr/catalogue/ | desktop | 100 | **100** | 100 | 100 | 492.97 | 0 |

**Gains mesurés** : accessibilité catalogue FR mobile et desktop **96 → 100**, après changement du contraste `.range-number`. Deux passes consécutives de laboratoire sur les six scénarios sont toutes >=95 pour quatre catégories, LCP de laboratoire <2,5 s, CLS <0,1. **Ne pas assimiler à Core Web Vitals réels, ni au 100% de toutes les routes et interactions : aucune mesure INP sur trafic utilisateur.**

SQL production **lecture seule** sur `pg_stat_statements` : extension disponible, reset de statistiques le 19/08/2026. Cumul observé : **3 442 signatures de requêtes**, **181 176 appels**, **603 096,6 ms de temps d'exécution cumulé**, valeur moyenne maximale d'une signature **1298,9 ms**. Filtre des seules requêtes textuelles contenant `site_distrib_` et au moins 5 appels : parmi les 12 plus coûteuses en temps total, la plus coûteuse a **48 appels, moyenne 1,37 ms, total 65,8 ms, maximum 12 ms** ; la plus appelée dans ce groupe a 191 appels. **Ce sont des statistiques SQL agrégées sur plusieurs mois, ni des latences HTTP ni des tests de charge ; elles ne justifient pas la création aveugle des 45 index signalés par conseiller.** Aucun SQL de requête individuel, identifiant personnel ou donnée client n'a été committé.

**Statut d'arrêt :** deux passes Lighthouse de laboratoire satisfont les seuils de scores pour six scénarios ; autres critères non atteints : faille critique/élevée Astro, absence de sauvegarde restaurable, pas de test mobile complet validé ni INP terrain, pas de preuve zéro erreur dans tous les parcours. Donc **NE PAS marquer audit terminé ni fusionner**.


## 12. Mise à niveau sécurité Astro 7.5.1 — état actuel après intervention

**Fait, dans la branche d'audit uniquement :** migration du graphe de production `astro: 6.4.6 → 7.5.1`, `package-lock.json` régénéré par `npm install --package-lock-only` sur runner GitHub isolé, sans divulgation de secrets. Le premier probe (run `49032371638`) a réussi `npm ci`, `npm audit --omit=dev --audit-level=high` et `npm run build`. Une action temporaire branchée strictement sur `audit/fullstack-2026-12-12` a committé uniquement les deux manifestes **après ces tests** ; ses workflows temporaires ont ensuite été **supprimés** (fichiers créés pour cette opération seulement, pas de fichiers utilisateur). Aucun force push, aucune écriture de production, aucun coût de runner premium.

Sur le commit `a0d60d139b3a7952634631875d960277a4ea789a`, la CI complète « NextGen Astro build + security checks » **SUCCESS** ([run 49032876372](https://github.com/Verwolfy/nextgen-website/actions/runs/49032876372)) après adaptation des assertions historiques verrouillant Astro 6 et correction du contrôle de release Pages (en-têtes et formulaires). Le contrôle npm **ne détecte plus de vulnérabilité élevée ou critique dans la branche testée**. La préversion Cloudflare correspondant à ce commit est **SUCCESS**, `https://ac13faba.nextgen-website-8te.pages.dev`. **Le déploiement de production demeure sur `main` avec son ancienne version**, faute de sauvegarde restaurée et de recette intégrale.

Lighthouse Astro 7 : [run 49032876386](https://github.com/Verwolfy/nextgen-website/actions/runs/49032876386), six scénarios de laboratoire, tous **performance >=97**, **accessibilité=100**, **bonnes pratiques=100**, **SEO=100**, LCP labo max environ 2102,8 ms, CLS=0. La migration n'a pas réduit les résultats au-dessous des seuils. Ce sont des mesures locales, pas le Core Web Vitals de visiteurs ni l'INP réel.

**Recette de navigation encore ouverte :** run `49032876467` a échoué sur une attente d'une seule note éditoriale dans le catalogue, alors que le composant de gammes intégré contient une seconde note distincte. L'assertion a été corrigée pour contrôler **deux notes non vides** sans masquer le contenu ni retirer la protection rédactionnelle. L'ancienne route `/gammes/` redirige désormais en 301 Cloudflare vers `/catalogue/`, donc le test navigateur local ne doit plus tenter son index statique inexistant ; il contrôle désormais la grille des gammes dans le catalogue. Run final de navigation à contrôler. Le fait que Lighthouse et build passent ne valide pas encore tous les parcours ni la console.

**Règle de sécurité :** si la migration Astro 7 révèle une régression navigateur, conserver la branche isolée et ne PAS fusionner, plutôt que d'effacer les tests ou de rétrograder en silence vers Astro 6 vulnérable. Ne pas publier les pages provisoires indexables avant revue éditoriale de la visibilité externe. La mise à niveau doit être relue en regard de [la migration officielle Astro 7](https://docs.astro.build/en/guides/upgrade-to/v7/).

**Blocages résiduels empêchant de déclarer la mission achevée :**
1. Backup/restauration intégrale et isolée Supabase **non prouvées**, empêchant toute migration base et, conformément à l'étape 0 demandée, la promotion en production.
2. Auth Supabase, protection contre les mots de passe compromis encore signalée `warning`. Aucun secret/mot de passe changé ; activation nécessitera contrôle du fonctionnement des comptes.
3. Index conseillés non appliqués sans plans réels, données personnelles non exportées. Les échantillons `pg_stat_statements` du catalogue distributeur sont rapides et ne justifient pas 45 index ajoutés sans preuve.
4. Tests navigateur de tous les parcours critiques et reprise RTL à terminer ; ni session de vendeur réel ni transaction facturée n'ont été provoquées. INP terrain absent.
5. Les scores Lighthouse mesurés concernent seulement six scénarios ; **95+ sur toutes les pages, tous les appareils et visites réelles n'est pas établi**.

**Décision autonome :** laisser [PR #165](https://github.com/Verwolfy/nextgen-website/pull/165) **en brouillon non fusionné** ; ne pas publier de code qui pourrait rendre indexables des informations commerciales de présentation sans sauvegarde/recette adéquate. Sans modification de `main`, retour arrière immédiat = abandonner/fermer la PR, production inchangée.


## 13. Recette navigateur : nettoyage des attentes obsolètes et état de livraison

Le test de navigateur `scripts/check_browser_pages.py` a été conservé actif et corrigé de manière causale pour les évolutions déjà livrées :
- Les pages publiques sont désormais attendues avec `index,follow`, pas avec le `noindex` global obsolète ; les espaces privés conservent le blocage.
- Les filtres locaux de l'annuaire ne sont pas considérés comme des formulaires de collecte ; les vrais formulaires sont toujours interdits sur les pages publiques.
- La section catalogue contient **deux notes éditoriales distinctes** (gammes et produits) vérifiées par leur rôle et texte non vide, et non une seule.
- Les quatre gammes sont intégrées au catalogue, tandis que `/gammes/` est une redirection Cloudflare 301 ; le test navigateur ne réclame plus une ancienne page HTML autonome.
- Nombre de scénarios principaux de navigation mobile/desktop/langues recalculé de **42 à 36** (6 pages publiques × 3 langues × 2 tailles), sans supprimer les vérifications de sécurité, responsive ou RTL propres aux pages restantes. Les autres parcours techniques du script sont toujours présents.
- Test statique historique `tests/test_editorial_hubs.py` aligné sur ce nouvel inventaire.

**Important :** une assertion adaptée ne constitue pas un succès de recette ; contrôler le statut du dernier run « NextGen protected browser recipe » sur [PR #165](https://github.com/Verwolfy/nextgen-website/pull/165). Si un nouveau défaut apparaît, il reste à corriger ; ne pas annoncer zéro erreur console avant un verdict complet.

**Priorisation de la suite :** sécurité des dépendances résolue sur branche et Lighthouse laboratoire satisfaisant, mais la priorité de publication est maintenant (1) démonstration d'une sauvegarde/restauration Supabase hors production, (2) revue d'indexation publique des contenus provisoires, (3) CI navigateur verte et vérification de préversion, (4) audit Auth Supabase. **Ni suppression de données ni modification DNS/SSL ou production n'a eu lieu.**

## 14. Décision du propriétaire : phase de tests (12/12/2026)

Le propriétaire confirme que NextGen est encore en phase de tests avec des données non sensibles. Il autorise à poursuivre les optimisations sans **imposer** une sauvegarde préalable ni une branche de test permanente, et demande d'achever le déploiement après contrôles. Cette précision lève le verrou de **processus de publication du code uniquement**, mais ne supprime pas les règles d'intégrité : aucun effacement de données, pas de migration SQL en production, pas de modification DNS/SSL, pas d'ouverture RLS, pas de secret exposé, pas de modification tarifaire ou de messages envoyés aux vrais utilisateurs.

Méthode retenue : terminer les contrôles de la PR #165 (déjà préparée), puis fusionner **uniquement si** build, sécurité, recette navigateur et préversion passent. Après ce lot, les petites corrections futures seront faites directement sur `main` comme demandé. Sauvegarde/restauration reste **non faite**, mais non présentée comme un blocage pour une mise à niveau d'Astro et d'autres assets statiques sans manipulation de données. Les risques d'une perte fortuite de données non sauvegardées demeurent acceptés par le propriétaire pour la phase de tests ; aucun faux statut « sauvegardé » n'est inscrit.

Dernier échec navigateur constaté sur commit `01fba261` antérieur à relance : nombre de liens du menu attendu 7 alors que `Layout.astro` définit désormais 6 sections. Le test a été aligné sur les 6 entrées dans le commit `27106cd7`. Verdict navigateur du nouveau commit à vérifier avant fusion.


## 15. Livraison finale du lot full-stack — production, 12 décembre 2026

**Décision actuelle :** le propriétaire a précisé que NextGen est en phase de tests, avec données provisoires, et ne souhaite pas imposer sauvegardes ou branches de test pour les optimisations courantes. En conséquence, les changements **sans modification de base de données** ont été publiés sur `main`. Cette décision ne vaut pas autorisation d'effacer les données, désactiver RLS, révéler des secrets ou modifier DNS/SSL.

### Modifications effectivement publiées
- [PR #165](https://github.com/Verwolfy/nextgen-website/pull/165) fusionnée par squash sur `main`, commit `b2918f0b8219bbec06d598804fd8104c5e7cf251`.
- `astro` passé de **6.4.6 à 7.5.1**, lockfile versionné ; audit `npm audit --omit=dev --audit-level=high` **SUCCESS** dans GitHub Actions sur le lot, aucune vulnérabilité critique ou élevée détectée dans les dépendances de production à ce contrôle.
- SEO : `robots.txt`, en-têtes, meta robots et sitemap trilingue adaptés à l'indexation des pages publiques, tout en conservant `noindex` et `Cache-Control: private,no-store` pour les espaces privés. Les réponses API distributeurs conservent `no-store,private`. Aucun cache de données personnelles ajouté.
- Accessibilité : contraste AA des numéros de gammes amélioré ; tests sur la navigation, la langue arabe RTL et les pages locales mis en cohérence avec l'architecture actuelle. Les contrôles historiques obsolètes ont été **corrigés, non désactivés**.
- CI : vérification des dépendances de production, tests de publication et sécurité, sitemap, erreurs de syntaxe et recette navigateur conservés.

### Vérifications réelles après fusion
- **Cloudflare Pages production** : déploiement `7473b1aa-fbce-406f-863f-02c647512b06` du commit de fusion `b2918f0b` : **SUCCESS**.
- Test en production : le premier run a échoué parce que son script attendait encore `noindex` sur les pages publiques. Correction sur `main` du script et des fixtures, sans changer la logique de sécurité. Les commits ultérieurs `e5923a6c`, `6ad91940`, `00c1924f`, `49a5d14d` ont remis le contrôle à jour ; la dernière exécution du lot `49a5d14dee446dade8a2dd06dd5d8222c4640e53` a confirmé les trois workflows suivants **SUCCESS** :
  - [build et vérifications sécurité](https://github.com/Verwolfy/nextgen-website/actions/runs/49036008980),
  - [smoke HTTP en production](https://github.com/Verwolfy/nextgen-website/actions/runs/49036009029),
  - [recette Chromium desktop/mobile](https://github.com/Verwolfy/nextgen-website/actions/runs/49036008994).
- Déploiement Cloudflare production de ce dernier commit fonctionnel `49a5d14d` : `8e0b7a73-5cfc-46b0-a70f-bd560ed07bd7`, statut **SUCCESS**.
- Lighthouse **sur six scénarios de laboratoire**, deux passes pré-fusion et une passe sur Astro 7 : quatre catégories >=95, meilleures corrections 96 → 100 en accessibilité catalogue, LCP labo <2,5 s, CLS <0,1. **Pas de mesure d'INP réel ni de Lighthouse systématique sur chaque URL en production.**

### Limites / risques restant ouverts — pas de faux « zéro risque »
1. **Supabase Free** : pas de sauvegarde planifiée ; pas de sauvegarde complète testée par restauration, risque accepté pour phase de tests. **Aucune migration ni modification des données** réalisée dans ce lot.
2. **Auth** : avertissement Supabase `auth_leaked_password_protection` restant à résoudre par configuration d'authentification après vérification d'impact. Pas de mot de passe ou secret affiché ou changé.
3. **Base** : 45 FKs sans index couvrant selon le conseiller ; analyse de charge et plans de requêtes requis avant ajout. 106 tables RLS sans politique explicite peuvent être volontairement deny-all, **ne pas les ouvrir** juste pour réduire les alertes.
4. **Observabilité** : aucune preuve de zéro erreur console sur toutes les pages et tous les utilisateurs, ni Core Web Vitals réels et INP <200 ms ; Lighthouse lab ne suffit pas pour les certifier.
5. **Business** : compatibilité automatique des systèmes FENEK, véritables commandes distributeurs, disponibilité commerciale et rendements FENEK mesurés ne sont pas certifiés par ce lot.

### Retour arrière
Pour toute régression du code, conserver les données Supabase intactes. Faire un `git revert` du/des commits de `main` concernés (sans force push) puis vérifier le nouveau déploiement Cloudflare. Le déploiement Pages antérieur au lot est identifié par `4077f8a7-b6fc-41e7-94bf-2f8d57a5affc` (commit `b6ab4d925e7e`). Ne pas restaurer la base sans plan de reprise des données.

**État opérationnel :** lot de code et déploiement clôturés avec tests verts. L'audit de l'intégralité des performances terrain, de la sécurité Auth et des index de production reste **ouvert**, et ne peut pas être déclaré satisfait sans nouvelles preuves.


## 16. Reprise et clôture opérationnelle du lot — 13 décembre 2026 (UTC)

**Relecture de la situation réelle (et non de l'ancien état de la PR) :** [PR #165](https://github.com/Verwolfy/nextgen-website/pull/165) est **fusionnée et fermée** ; sa branche a été supprimée. Le dernier code du lot de sécurité/SEO Astro 7.5.1 était déjà en production sur `main`, déploiement Pages vérifié au commit `8a577b1ee49b902d0ddf00a6a2e2ec1771a83a3d`, stage **SUCCESS**, et ses trois workflows de build, recette navigateur et smoke HTTP étaient **SUCCESS**. Les avertissements historiques plus haut affirmant « PR brouillon/non déployée » sont dépassés.

**Nouveau lot livré sans migration DB** : extension de `scripts/check_live_browser.py` pour une recette **sur le domaine réel**, dans les trois langues FR/AR/EN et deux largeurs (390 et 1440 px), en lecture seule :
- Recherche Pagefind C1T, navigation au clavier et absence de connexion directe Supabase.
- Calculateur : référence FENEK-BOND C1T, description affichée, saisie de 40 m², résultat et conditionnements, ajout à un projet, plusieurs zones avec déduction d'ouverture, calcul inverse et absence de débordement horizontal.
- Contrôle des erreurs JavaScript non interceptées, des langues et de l'orientation RTL, et interdiction de toute requête HTTP d'écriture métier durant le parcours.
- Exception strictement limitée à `POST https://nextgen-buildingsolutions.com/cdn-cgi/rum`, balise native Cloudflare Browser Insights observée durant le test. Aucune autre méthode d'écriture permise dans l'assertion. Aucun devis, commande, e-mail ou paiement effectué.

**Preuves vérifiées :**
- Commit `b85063e19374cb8a71670e68f2e2f6b6d743e9b3` déployé automatiquement sur `main`.
- [GitHub Actions build + sécurité, run 49093898740](https://github.com/Verwolfy/nextgen-website/actions/runs/49093898740) : **SUCCESS**, y compris `npm audit --omit=dev --audit-level=high`.
- [GitHub Actions smoke de production, run 49093898739](https://github.com/Verwolfy/nextgen-website/actions/runs/49093898739) : **SUCCESS** ; log observé avec 6 lignes « PASS live calculator » et 6 lignes « PASS live Chromium » pour FR/AR/EN × 390/1440 px, vérification release SHA et assets publics.
- Les tests navigateur **locaux** du commit documenté peuvent se terminer indépendamment ; ne pas assimiler le test d'accueil et calculateur réel aux parcours distributeur connecté.
- Au contrôle Cloudflare, le commit de production `97ddc2d475c55b17722029f9f5d42c4956ff02ed` était SUCCESS ; vérifier le déploiement du commit ultérieur `b85063e1` après mise à jour de cette entrée.

**Supabase — nouveaux conseillers relus** : sécurité 1 INFO (`rls_enabled_no_policy`) + 1 WARN (`auth_leaked_password_protection`), performance 2 INFO (`unindexed_foreign_keys`, `unused_index`), santé 0. Les 106 tables sans policies explicites et les 45 clés étrangères sans index couverts sont un **inventaire de recommandations**, pas des vulnérabilités démontrées. Aucun changement SQL/DML/DDL exécuté ; RLS conservée. Aucune fonction disponible dans l'accès actuel ne permet d'activer proprement l'option de protection contre mots de passe compromis et d'en réaliser un test de non-régression avec utilisateur de test.

**Limites réelles / critères de clôture :** deux passes Lighthouse de labo sur six scénarios ont dépassé 95, le dernier build et smoke public sont réussis ; cela **ne constitue pas** une mesure field-INP <200 ms, ni une preuve zéro erreur sur toutes les pages, toutes les sessions authentifiées, toutes les offres/commandes ou toutes les requêtes Supabase. L'avertissement Supabase Auth reste ouvert et la sauvegarde restaurable n'a pas été effectuée, acceptée comme non obligatoire pendant la phase de tests, sans prétendre que les données sont sauvegardées. Les changements courants passent directement sur `main` comme demandé ; restent interdits suppression de données, désactivation RLS, modifications DNS/SSL et migration risquée. Si régression, faire un commit de revert du dernier lot, contrôler Cloudflare (précédent commit production vérifié `8a577b1e`) ; aucun rollback de base nécessaire pour ce lot (aucune écriture DB).


## 17. Sécurité des API distributeurs et décision d'index — 13 décembre 2026

**Lot livré directement sur `main` sans migration ni modification des données Supabase.**

### Contrôles ajoutés
- `scripts/check_live_production.py` : deux GET publics sans jeton vers `/api/site-distrib/me` et `/api/site-distrib/orders`. Exiger un refus HTTP 401/403/503, réponse JSON `ok:false`, code d'erreur simple, `Cache-Control: private, no-store`, `Vary: Authorization`, aucune liste de commandes, membres, utilisateurs ou jetons. La réponse doit être bornée à 4096 octets. Aucun POST, aucune connexion ni commande effectuée.
- `tests/test_lot120_cloudflare_live_smoke.py` : tests négatifs pour HTTP 200, 302, 404, 500, mises en cache publiques, mauvais type de contenu, variance `Authorization` absente et données privées dans la réponse. Aucune protection désactivée.

### Mesures vérifiées
- Commit fonctionnel `d1a4c613dce5b4076a81ed4f831bec22f008dc35` et Cloudflare Pages production **SUCCESS**, ID `d20add85-bd34-4e3a-abad-62da39bf8b90`.
- GitHub Actions build + audit de sécurité [run 49094875994](https://github.com/Verwolfy/nextgen-website/actions/runs/49094875994) **SUCCESS**.
- GitHub Actions smoke HTTP et Chromium en **production** [run 49094876216](https://github.com/Verwolfy/nextgen-website/actions/runs/49094876216) **SUCCESS** : `/api/site-distrib/me` HTTP 401, `/api/site-distrib/orders` HTTP 401, tous les deux avec cache privé/no-store. 6/6 parcours publics calculateur et 6/6 recherche Pagefind FR/AR/EN sur 390 et 1440 px également **PASS**.
- La recette navigateur exhaustive locale du commit peut se terminer séparément : ne pas la présenter comme passée avant lecture de son verdict.

### Supabase : avis de performance motivé par la volumétrie
- Lecture SQL agrégée (non nominative) : **1 distributeur, 1 membre, 1 produit tiers, 0 offre, 0 commande**. Aucun volume significatif dans le module marchand.
- Les 45 clés étrangères sans index annoncées par le conseiller concernent la base partagée ERP ; **aucun ajout massif d'index** n'est justifié pour les tables distributeurs de quelques lignes. Index supplémentaires à réexaminer uniquement après mesures de requêtes réellement lentes et augmentation de charge.
- Conseillers consultés : sécurité 1 WARN `auth_leaked_password_protection` (toujours ouvert), 1 INFO `rls_enabled_no_policy` (106 tables), performance 2 INFO (`unindexed_foreign_keys` et `unused_index`), santé aucune alerte.
- Aucun SQL de mutation, aucune désactivation RLS, aucun changement de secret, DNS, SSL ou domaine.

### Limites et retour arrière
La protection Supabase Auth contre les mots de passe compromis n'est pas pilotable par les actions actuellement connectées : elle reste à activer via la configuration d'authentification Supabase, puis à tester en connexion. Les tests anonymes ne valident pas l'intégralité des parcours vendeurs authentifiés, ni les performances INP sur trafic réel. La sauvegarde restaurable Supabase reste non effectuée, acceptée comme non bloquante en phase de tests ; elle n'est pas affirmée existante.

En cas de régression uniquement due à ce lot : réversion Git des deux commits fonctionnels `3a0330e1` et `d1a4c613` (sans réécrire l'historique), puis vérifier Cloudflare et les smokes. Aucune intervention sur la base n'est nécessaire.


## 18. Mascottes Nexo & Geno — intégration « Démarche industrielle » (13/12/2026)

**Périmètre : front public uniquement**. Composant `src/components/AboutStory.astro` modernisé avec Nexo (étude/conception), le duo (organisation industrielle) et Geno (distribution/chantier) à partir de l'image déjà présente `public/images/Nexo-Geno.webp`. Les trois SVG de conception / fabrication / distribution restent intacts ; aucune fausse photographie d'usine ou nouveau logo n'a été créée. Résultat : trois cartes à hiérarchie renforcée, rôle visible et numéroté, connecteurs non interactifs discrets, deux repères par carte, CTA catalogue/réseau/contact, informations techniques accessibles en `<details>`, réduction de mouvement et adaptations mobile/AR RTL. Aucun script client ni appel réseau additionnel, en dehors de l'image existante réutilisée.
 
**Textes** : `src/data/editorial.ts` simplifié en FR/AR/EN tout en conservant la terminologie BTPH arabe et les mentions de validation techniques, non présentées en bandeau dominant. **Charte** : `docs/CHARTE_MASCOTTES_NEXTGEN.md`. **Tests** : nouveau `tests/test_about_mascots.py`, correctifs du contrôle `tests/test_lot80_live_manufacturing_readonly.py`, contrôle de production `scripts/check_public_manufacturing_approach.py` et workflow `live-approach-readonly.yml` (trois langues, étapes/ambassadeurs, trois SVG et source Nexo-Geno WebP par hash SHA256, meta publique indexable). Cette mise à jour a corrigé des attentes CI obsolètes sans désactiver les contrôles.

**Mesures et vérifications** : build Astro et audit npm GitHub sur le commit `db4c3321a7f64e110521c4325f4e7d21b7e9a077` **SUCCESS** ([run 49123676767](https://github.com/Verwolfy/nextgen-website/actions/runs/49123676767)). Contrôle public des trois langues **SUCCESS** ([run 49123676747](https://github.com/Verwolfy/nextgen-website/actions/runs/49123676747)). Cloudflare Pages production avait confirmé SUCCESS pour le commit `5ab036f1f68f4340ba24eaef7cf821e2a7883f91` et doit être contrôlé sur le dernier commit de documentation avant clôture. **Ne pas déduire une réussite visuelle Pixel Perfect, un score Lighthouse particulier ou une recette complète à partir de la compilation** ; ceux-ci nécessitent leur preuve séparée.

**Risques restant ouverts** : qualité exacte de la composition des vignettes sur les appareils réels à confirmer sur captures, performances terrain INP non mesurées ; l'authentification et les avertissements Supabase sont inchangés. Retour arrière : `git revert` sélectif des commits de la section et du texte éditorial, sans impact base de données.


## 19. Refonte graphique « Notre démarche industrielle » — concept 3 (13 décembre 2026)

**Demande utilisateur : appliquer le troisième rendu validé, un parcours industriel continu (storytelling), et éliminer l'effet collage dû aux miniatures de Nexo/Geno sur les trois cartes.**

### Modification sur `main`
- `src/components/AboutStory.astro` : remplacement des trois cartes illustrées indépendantes par **un seul paysage panoramique** réunissant les trois illustrations SVG officielles dans une même ambiance, via fondus progressifs et un horizon bleu commun. Chemin lumineux courbe SVG décoratif avec trois jalons alignés (01 étude/conception, 02 production, 03 distribution). Sous le paysage, trois textes réunis dans une frise commune et reliés par un trait de progression, pas des cartes à bordures séparées.
- Le fichier original `public/images/Nexo-Geno.webp` est affiché **une seule fois**, au centre du panorama, avec halo lumineux, fondu radial et mélange des couches CSS ; plus de mosaïque de vignettes découpées autour des illustrations. Les rôles des personnages restent explicitement annoncés au niveau des trois étapes, dans FR/AR/EN. Logo NextGen, images industrielles SVG et véritable présentation des personnages restent inchangés.
- Trois liens vers catalogue, distributeurs et contact, affichage adaptatif desktop/mobile, frise verticale sous 700 px, adaptation RTL sans inversion de la photo d'origine, focus clavier, note technique accessible par `<details>`. Aucun nouveau script client, aucune API, aucune nouvelle ressource externe ni intervention sur la base Supabase.
- `tests/test_about_mascots.py` vérifie l'unité panoramique, l'image officielle, l'absence d'anciennes vignettes et la frise mobile ; `scripts/check_browser_pages.py` vérifie trois jalons, trois scènes SVG, mascottes uniques, trajet lumineux et CTA ; `tests/test_editorial_hubs.py` a été aligné sur les nouveaux jalons. Ancienne assertion de lien contact conservée par une modification purement syntaxique.
- La charte `docs/CHARTE_MASCOTTES_NEXTGEN.md` est passée en version 2, cohérente avec ce rendu.

### État des vérifications
- Le premier commit de maquette `656ccd6b` a nécessité une correction de compatibilité avec les tests anciens, puis les tests ont été adaptés à la nouvelle structure. Le commit `2af3d5b4` a passé le build + sécurité GitHub, avant la mise à jour documentaire.
- Les workflows complets GitHub (build, navigateur, Lighthouse laboratoire, contrôle public) et Cloudflare du **dernier commit documentaire** doivent être vérifiés sur leur SHA exact ; ne pas prétendre que la recette visuelle est passée avant constat.
- Le contrôle dédié de production sur l'ancienne maquette Nexo/Geno restait compatible avec les trois rôles, les trois SVG et l'image officielle, désormais conservés dans une composition commune. Pour juger la fidélité pixel à pixel au concept illustré, une inspection de captures réelles desktop/mobile demeure souhaitable.

### Limites et retour arrière
Il s'agit d'une refonte front-end sans changement de la base ERP/Supabase, des politiques RLS, du DNS ni du SSL. Si une régression est constatée, revenir au composant antérieur par un commit de réversion de la refonte sur `main` et contrôler à nouveau Cloudflare. Aucun retour arrière de la base n'est nécessaire.


## 20. Rendu industriel approuvé — photographie illustrative intégrée (13 décembre 2026)

**Décision utilisateur :** appliquer à la section `Notre démarche industrielle` la composition graphique expressément fournie (scènes de conception, production et distribution avec personnages) et **ne plus mentionner les noms des deux mascottes dans les textes**.

**Réalisation sur `main` (sans changement des données) :**
- Panorama illustratif issu du visuel approuvé, **détouré pour n'en conserver que le décor et les personnages**, sans capturer le texte, les encarts ou les CTA dans une image non éditable. Ressource locale `public/images/illustrations/approche/industrial-nextgen-scenes.avif`, largeur 1350 px, **18 328 octets** ; JPEG/PNG de présentation non transféré au domaine public. L'illustration est une mise en scène conceptuelle, **pas une photographie d'une installation industrielle réelle**. Fichier AVIF versionné dans GitHub via objet blob, puis référencé dans le composant public.
- `src/components/AboutStory.astro` : section agrandie et immersive, décor industriel unifié, trois parties photographiques sans miroir RTL, lueur et ligne de progression ; trois encarts vitrés numérotés conservant les textes éditoriaux réels et les étiquettes, en `<ol>` accessible, et bandeau final de contact. Sur mobile, chaque encart reçoit la partie correspondante du même panorama (une seule ressource en cache). Les textes ne contiennent ni `Nexo`, ni `Geno` (FR, AR, EN). Logo officiel du site inchangé. Le lien de contact ouvre la vraie page locale et non un élément graphique inerte.
- `src/data/editorial.ts` : texte FR aligné sur la proposition validée (titre, introduction, trois étapes et conclusion) ; variantes AR/EN cohérentes ; autres familles FENEK inchangées.
- Tests stricts actualisés : `tests/test_about_mascots.py`, `tests/test_lot79_manufacturing_approach.py`, `tests/test_lot80_live_manufacturing_readonly.py`, `tests/test_illustrations_layout.py`, `tests/test_editorial_hubs.py`, `scripts/check_browser_pages.py`, `scripts/check_public_manufacturing_approach.py`. Les tests vérifient que le nouvel asset existe, fait moins de 60 Ko, que les trois images découpées sont affichées, que les trois textes sont authentiques et qu'aucun nom des mascottes n'apparaît dans la section. Le contrôle distant vérifie l'AVIF servi par hash SHA256 exact (pas seulement HTTP 200). Les trois SVG historiques restent en place, sans suppression.
- Contrôle de source WebP/PNG : un transfert intermédiaire temporaire a été utilisé pour déposer l'AVIF via l'API GitHub ; **le fichier temporaire Google Drive a été placé à la corbeille après dépôt vérifié**, aucun hébergement externe pour le site.

**Tests et publication :**
- Le premier build de travail a identifié un test d'inventaire obsolète (`approche` comptait trois fichiers, il y en a maintenant quatre), corrigé avec une vérification explicite de l'en-tête AVIF.
- Nouveau run build et sécurité [49135809279](https://github.com/Verwolfy/nextgen-website/actions/runs/49135809279) : **SUCCESS** sur le commit `2866298270b3ff0b7145a9aff37fee85eb5cb163`.
- Les contrôles Chromium, production HTTP et Cloudflare Pages de cette livraison doivent être **vérifiés sur le SHA exact du dernier commit**, pas seulement sur une version précédente. Si nécessaire, ne pas présenter comme réussie la recette visuelle sans inspection concrète.

**Retour arrière :** Git revert des commits de cette section sur `main` et vérification du déploiement Cloudflare précédent, sans intervention sur Supabase. Aucun secret, paiement, DNS, SSL, domaine ou donnée ERP modifié.


## 21. Réorganisation des vues et du menu principal — 13/12/2026

**Demande :** « À propos » sans « de NextGen », « Gamme FENEK » comme titre du catalogue, puis pictogramme « Calculateur Chantier » positionné immédiatement après le pictogramme distributeur.

**Livré dans le code public `main` :**
- `src/layouts/Layout.astro` : ordre desktop ET mobile `a-propos → catalogue → ressources → contact → distributeurs → calculateur`. Les deux derniers restent des pictogrammes sur ordinateur, avec nom accessible `aria-label` / `title` ; sur mobile, ils ont leur libellé complet. Routes inchangées.
- `src/data/site.ts` : menu FR « À propos » et « Gamme FENEK », avec équivalents AR (`من نحن`, `مجموعة FENEK`) et EN (`About`, `FENEK Range`).
- `src/data/catalogue-content.ts` : titre de vue catalogue « Gamme FENEK » ; le nombre 50 et les 4 catégories restent affichés. Traductions harmonisées.
- `src/pages/[lang]/calculateur/index.astro` : titre de page « Calculateur Chantier » en FR, « حاسبة الورشة » en AR et « Jobsite Calculator » en EN. Le titre de présentation « Calculez votre besoin en matériaux » reste inchangé et les calculs ne sont pas modifiés.
- Contrats éditoriaux de test actualisés dans `tests/test_lot110_about_video_staging.py`, `tests/test_lot112_about_copy_silent.py`, `tests/test_lot18_arabic_polish.py`, `tests/site_catalogue_navigation_merge.test.mjs`. Aucun test désactivé.

**État final confirmé au 13/12/2026 :** correction d'une ancienne assertion Chromium arabe qui exigeait « كتالوج » malgré le nouveau titre « مجموعة FENEK », remplacée par des contrôles stricts des titres des vues catalogue en FR/AR/EN ; ajout de vérifications navigateur de l'ordre exact des six liens, des URL, du placement des deux pictogrammes et de l'infobulle/nom accessible « Calculateur Chantier » (AR/EN traduits) sur écrans 320, 390, 1280, 1440 px. **Dernier commit de code `73391397e871d2c1b991cfc673cfab757c169e61`**, Cloudflare Pages **SUCCESS** (déploiement `842c55c3-5bff-41fe-bdff-8f8a38570cd0`), build/sécurité [run 49140390856](https://github.com/Verwolfy/nextgen-website/actions/runs/49140390856) **SUCCESS**, smoke HTTP de production [run 49140390885](https://github.com/Verwolfy/nextgen-website/actions/runs/49140390885) **SUCCESS**, recette Chromium [run 49140390831](https://github.com/Verwolfy/nextgen-website/actions/runs/49140390831) **SUCCESS** : 36 parcours pages/écrans, 6 changements de langue, 9 menus responsive et 46 captures générées. Les URLs des trois vues restent inchangées, aucune modification Supabase/DNS/SSL.

**Risques/retour arrière :** risques limités à la présentation du menu et à ses traductions. Aucun changement Supabase, DNS, SSL, donnée client ou authentification. En cas de régression, revert ciblé des commits du lot sur `main`, sans réécriture Git ; vérifier à nouveau le SHA Cloudflare et les contrôles navigateur.
