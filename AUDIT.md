# AUDIT.md — NextGen Building Solutions, audit full-stack

**Date UTC : 2026-12-12.**  
**Branche isolée :** `audit/fullstack-2026-12-12` (base `main`).  
**Statut :** audit partiel ; **production non modifiée**. Mettre à jour ce fichier à chaque lot, sans secrets ni données personnelles.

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
