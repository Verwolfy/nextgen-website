# Audit transversal du site, des workflows et de Supabase — 11 décembre 2026

**Statut : rapport de diagnostic, sans modification de données ni approbation commerciale.**  
**Périmètre :** NextGen Building Solutions, branche GitHub main, Astro 6 statique, Cloudflare Pages, APIs Cloudflare Pages Functions, Supabase de production (réseau site_distrib_ et tables FENEK de référence), FR/AR RTL/EN.

## 1. Méthode et limites des vérifications

- Lecture du point de reprise, des configurations robots, headers, Astro, des pages publiques et du portail, des fonctions API serveur, des gardes d'accès/RLS, du SQL en production et des derniers tests déployés. Déploiement de référence avant audit : commit 18055860e412fd79f06ce911141ef97bb6161d7e, succès Cloudflare Pages.
- Essais navigateur de production (Playwright via Cloudflare Browser Rendering) : FR/AR/EN sur le catalogue à 320, 390 et 1280 px ; 50 références, 4 gammes, filtre PROOF = 11 résultats ; autres contrôles des annuaires, boutiques et des documents, plusieurs routes HTTP publiques et APIs anonymes. Aucune erreur JS relevée sur les parcours de catalogue testés.
- SQL Supabase strictement en lecture seule : 22 tables site_distrib_ avec RLS, politiques, permissions globales **et par colonne**, fonctions RPC et triggers, relations, données de préparation commerciale, bucket média, audit des alertes Supabase et logs agrégés.
- **Non couvert de bout en bout** : session administrateur ou distributeur réellement authentifiée, téléversement privé, création de commande, validation commerciale, facturation/livraison, essai de charge, analyse de chacune des PDF/FT/FDS. Ces points exigent une recette séparée ; les tests simulés ne les prouvent pas.
- Un scénario de contrôle asynchrone de la boutique publique a lu le texte de chargement avant la fin du JS : son état final n'est pas retenu comme recette. Une relance ultérieure a rencontré le quota temporaire Browser Rendering HTTP 429 ; ceci n'établit pas un dysfonctionnement du site.

## 2. Indicateurs vérifiés

| Dimension | Résultat du 11/12/2026 |
| --- | --- |
| Production Pages | Déploiement réussi, Workers AI lié ; contrôle HTTP public : accueil FR/AR/EN, annuaire, boutique, gamme détaillée et ressources = 200. |
| Catalogue | 50 fiches FENEK avec images, 4 gammes. Sélection PROOF -> 11 fiches dans chacune des 3 langues à 320/390/1280 px ; exemple fiche FENEK-BOND C1T et documentation = 200. |
| Responsive | Aucun débordement horizontal sur catalogue FR et AR aux largeurs testées ; un débordement d'environ 2 px sur EN à 320 px, attribué au déclencheur du menu mobile. |
| APIs anonymes | config 200 et translationAvailable=true ; directory 200 et 1 partenaire ; public-catalogue 200 et 0 offre ; orders 401 AUTH_REQUIRED sans jeton, attendu. |
| Supabase | 1 vendeur, 1 membre actif, 1 admin actif, 2 brouillons FENEK, 1 fiche de produit tiers approuvée, 1 boutique approuvée, 0 offre publiée, 0 autorisation commerciale FENEK/SKU, 0 zone de livraison, 0 commande. |
| FENEK ERP | 50 références dans site_produits, 145 SKU actifs ; 0 produit réel confirmé/publié/techniquement validé, 0 FT et FDS validées dans les flags de publication. Les blocages de vente sont donc **volontaires et efficaces**. |
| Sécurité Supabase | Toutes les tables site_distrib_ ont RLS, bucket site-distrib-media **privé**, autorisations de colonnes et sans accès SELECT anon ; contrôles sécurité Supabase : protection contre mots de passe divulgués désactivée (warning), 105 notices RLS sans policy sur le périmètre étendu ERP/site (informationnelles, pas une fuite). Aucun avertissement performance/health remonté par get_issues. |
| Médias | 7 objets dans le bucket privé (environ 9,8 MiB), dont 4 actuellement non référencés par les chemins des profils ou produits ; vérifier historique avant toute purge. |
| Journaux Supabase | Échantillon de 24 h : essentiellement HTTP 200/304 ; une requête HTTP 400 et un log PostgreSQL ERROR relevés. Sans diagnostic individuel, ne pas attribuer une panne à ces comptes isolés. |

## 3. Carte des workflows réels

1. **Découverte :** visiteurs -> Astro statique FR/AR/EN -> Catalogue FENEK (fiches/maquettes) / Annuaire -> API Cloudflare directory (projection publique uniquement des vendeurs approuvés/visibles et profils de boutique approuvés).
2. **Administration réseau :** Supabase Auth -> vérification admin explicite (site_distrib_admins) -> fonctions admin Cloudflare -> invitation, rattachement, modération par version, journal. Tests automatiques disponibles mais pas de session réelle administrateur utilisée pour cette recette.
3. **Distributeur :** Supabase Auth -> membres/role et distributeur approuvé -> tableau de bord -> brouillons FENEK, profil/point de vente, fiche tiers et médias privés. Droits par colonne/RLS, édition profil+localisation via RPC atomique SECURITY INVOKER.
4. **Produit tiers :** brouillon FR/AR/EN et traductions IA proposées (jamais approuvées automatiquement) -> relecture humaine -> approbation NextGen à révision exacte -> **publication explicite owner/manager** via custom-publish -> offre visible seulement si la modération, le vendeur et la publication sont encore valides.
5. **FENEK :** deux brouillons SKU préparés -> autorisation produit ET SKU, flags de validation des références physiques/techniques/FT/FDS -> offre publiée distincte du brouillon. **Ce circuit n'est pas encore opérationnel commercialement** à cause des validations manquantes et du parcours vendeur à finaliser. Ne pas contourner les vérifications.
6. **Acheteur :** boutique publique propose actuellement identité, contacts et liste des offres publiées. Quote-preview contrôle serveur des prix, stock et zones et renvoie un calcul **sans créer de commande**. Aucun parcours public complet de création de commande/paiement/facturation/livraison n'a été constaté.

## 4. Constatations et corrections prioritaires

### P0 CONDITIONNEL — Indexation du site entièrement désactivée

**Preuves :** public/robots.txt : Disallow: / ; public/_headers : X-Robots-Tag noindex,nofollow,noarchive sur toutes les ressources ; src/layouts/Layout.astro : meta robots noindex,nofollow. HTTP 200 de production confirme X-Robots-Tag et meta sur les pages publiques FR/AR/EN. Le dossier GitHub ne contient pas de sitemap et astro.config.mjs ne déclare aucune intégration sitemap.  
**Conséquence :** si la vitrine doit être publiquement référencée, Google et les autres moteurs sont explicitement invités à ne pas indexer le site. La configuration mentionne volontairement un « draft site ».  
**Action :** obtenir l'accord formel de lancement/révision juridique ; rendre indexables **seulement** les routes publiques approuvées, conserver noindex sur Admin, espace distributeur et aperçus ; créer un sitemap FR/AR/EN et contrôler canoniques, hreflang, redirections, Search Console. **Ne pas activer l'indexation de toutes les routes en masse.**

### P1 — Fiche tiers historique publiable sans traductions validées

**Preuves :** un produit tiers historique a moderation_status=approved mais content_i18n={} (ni fr, ar, en, ni marqueurs reviewed). L'API custom-publish.js vérifie approved mais pas la complétude i18n ; le trigger de validation multilingue ne s'applique qu'à une nouvelle transition vers approved ; public-catalogue.js accepte toute fiche déjà approved.  
**Conséquence :** l'ancien produit pourrait être publié explicitement par le distributeur et afficher des textes de secours sans trois traductions contrôlées, contrairement à la règle retenue depuis le lot i18n.  
**Action :** geler **les nouvelles publications** de fiches historiques approved tant qu'une revue FR/AR/EN et la revalidation des médias n'ont pas été réalisées. Ajouter le contrôle côté API de publication et côté base/trigger selon les cas existants, avec tests de non-régression (sans rétroactivement effacer une approbation historique ni publier automatiquement).

### P1 — Visuel d'un produit tiers incohérent et correction bloquée

**Preuves :** capture pilote : la fiche Sika Top 10 montre un packshot FENEK R3 ; la base référence bien une image de ce produit (fichier privé, non un fallback automatique). custom-products.js refuse l'édition après approbation via PRODUCT_LOCKED_FOR_REVIEW.  
**Action :** créer le flux « Demander une correction / remplacer une image » : version de travail privée, nouvelle photo authentique, soumission, modération et historique ; maintenir l'offre non publiée jusqu'à correction. N'employer aucune photo arbitraire d'un autre fabricant.

### P1 — Modifier sa boutique approuvée peut masquer les données publiques

**Preuves :** trigger site_distrib_shop_rereview_on_edit et trigger de localisation changent review_status à draft après modification d'un profil approuvé ; l'API publique directory.js n'inclut le profil/point de vente que lorsque review_status=approved et publication_requested=true.  
**Conséquence :** même une correction du téléphone, des horaires ou de la couverture peut faire disparaître temporairement le logo, la présentation, les liens et les coordonnées du magasin chez les visiteurs durant la nouvelle modération. La carte du distributeur reste listée mais perd une partie de son identité commerciale.  
**Action :** séparer **version approuvée publique** et **brouillon en révision** ; continuer à servir l'ancienne version jusqu'à approbation de la nouvelle ; journaliser/auditer la bascule atomique et avertir clairement le vendeur.

### P1 — Parcours commercial acheteur incomplet

**Preuves :** 0 autorisation FENEK/SKU, 0 offre, 0 zone de livraison, 0 commande ; code public de boutique sans formulaire de commande/checkout, quote-preview.js est une simulation sans réservation, paiement ni création. 50 fiches FENEK ont encore leurs flags physiques/techniques non approuvés.  
**Action :** valider les produits et conditionnements FENEK suivant le circuit métier, habiliter les distributeurs à publier des offres distinctes après autorisation, configurer les zones de vente/livraison, créer le flux panier -> coordonnées -> confirmation vendeur -> commandes -> suivi. Prévoir états et simulations sans facturation NextGen : le distributeur vend, facture et livre directement. Ne pas présenter les commandes comme actives avant un test bout en bout.

### P2 — Sécurité des mots de passe Supabase Auth

**Preuves :** le contrôle officiel Supabase « Leaked Password Protection Disabled » est en warning.  
**Action :** activer la protection contre les mots de passe divulgués et vérifier paramètres de robustesse/réinitialisation, MFA administrateur, sans perturber les sessions en cours. Documentation : https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

### P2 — Scalabilité des projections publiques

**Preuves :** public-catalogue.js effectue sept appels REST Supabase à chaque lecture, souvent sur des tables complètes ; la réponse centrale utilise no-store. Le traitement répète des recherches de SKU et a une limite de 500 vendeurs, offres, produits (ou 2000 SKU) avec réponse 503 si dépassée. directory.js fait également plusieurs appels par requête, et le service de médias relit les droits puis transfère les octets.  
**Action :** limiter les projections aux offres réellement publiées ; index/agrégats SQL ou vues serveur spécialisées, pagination et limites à l'échelle, mise en cache brève avec invalidation sur retrait d'une approbation et cache public média contrôlé (ne jamais mettre en cache les données privées). Ajouter tests de montée en charge et latence p95.

### P2 — SEO des boutiques par distributeur à revoir au lancement

**Preuves :** toutes les boutiques utilisent une page statique /[lang]/distributeurs/boutique/?vendeur=slug ; Layout.astro calcule canonical à partir de pathname uniquement, sans slug, et les balises Open Graph sont génériques. Le titre du vendeur est ajouté en JavaScript après chargement.  
**Conséquence :** même une fois le site indexable, l'identité SEO et les aperçus sociaux des distributeurs seront insuffisants.  
**Action :** prévoir des routes publiques propres à chaque vendeur (ex. /fr/distributeurs/ets-.../) ou un rendu HTML par vendeur avec titre, canonical, OG et JSON-LD pertinents ; ne pas exposer de brouillons ou de contacts privés.

### P2 — Synchronisation ERP / qualité éditoriale

**Preuves :** 50 références site_produits mais 0 produit_reel_confirme, 0 publie, 0 statut_technique valide, 0 fiche_technique_validee, 0 fds_validee dans les indicateurs. Le site affiche des concepts visuels de catalogue tandis que le flux commercial protège les produits non approuvés.  
**Action :** établir un processus de validation de chaque référence et de synchronisation des statuts sans double saisie ; clarifier ce qui est « présenté » versus « commercialisé » et éviter de confondre maquettes et produits prêts à vendre. **Ne jamais mettre les booléens à true pour contourner les contrôles.**

### P2 — Nettoyage et cycle de vie des médias

**Preuves :** 7 objets dans le bucket privé et 4 chemins non référencés par les fiches actuelles ; format/mime et taille déjà restreints.  
**Action :** inventorier versions historiques/anciennes approbations, définir rétention, restaurations et suppression différée **seulement après validation** ; éviter les coûts inutiles et sécuriser les remplacements de visuels.

### P3 — Débordement mineur à 320 px en anglais

**Preuves :** Browser Rendering : documentWidth=322 pour viewportWidth=320 sur /en/catalogue/ ; le détail du DOM identifie le déclencheur du menu mobile à right=322. FR et AR, 320/390 px, ne débordent pas.  
**Action :** ajuster les espacements de l'en-tête ou la largeur des contrôles à 320 px sans masquer le déclencheur ni affecter RTL ; recette clavier/menu mobile après correction.

### P2 — Qualité de recette et monitoring

**Preuves :** build Pages et tests automatisés réussis ; pas d'essai de vraie commande ni de session vendeurs distincts, de modification média après approbation, de facture ou notification vendeur. Logs Supabase récents majoritairement 200/304 ; checks performance/health sans alerte, ne remplaçant pas la surveillance applicative.  
**Action :** scénario E2E avec compte admin et deux vendeurs factices (A ne lit/édite jamais B), retraite d'approbation, prix, stock, livraison, 3 langues, mobile, accessibilité ; alertes ciblées sur codes HTTP 5xx, temps de réponse Supabase/Cloudflare, erreurs JS et jobs de publication. Prévoir tests avec des identités de test et pas de données client réelles.

## 5. Contrôles rassurants et faux positifs écartés

- Les 22 tables site_distrib_ ont RLS ; le rôle anon n'a pas d'autorisation SELECT sur les tables distributeurs. Les endpoints publics appliquent des filtres sur les sociétés, approbations et offres publiées.
- **Ne pas diagnostiquer une panne de sauvegarde sur la seule absence de GRANT TABLE INSERT/UPDATE :** les permissions nécessaires existent précisément **au niveau des colonnes** des profils, lieux, produits tiers et brouillons. Les contrôles SQL ont vérifié les privilèges effectifs. La RPC de sauvegarde est SECURITY INVOKER.
- Les triggers de validation FENEK/SKU et de l'i18n pour les nouvelles approbations sont en place. Les brouillons FENEK référencent deux SKU connus et actifs, sans incohérence de stock détectée.
- Les médias sont en bucket privé et exposés au public uniquement après les vérifications d'autorisation via API ; les rôles administrateurs et vendeurs utilisent des contrôles distincts.
- La mise en production actuelle ne remonte aucune alerte officielle Supabase performance/health. Les 105 notices d'autres tables ERP avec RLS sans policy sont un **état fermé** à examiner selon les besoins métiers, pas une faille de lecture publique prouvée.

## 6. Plan d'exécution recommandé

**Lot A — Décision de lancement + conformité SEO (priorité immédiate)** : arbitrer l'indexation publique avec validation légale, préparer sitemap/SEO publics, conserver strictement les routes privées non indexées. Vérifier Google Search Console uniquement après autorisation.

**Lot B — Prépublication multimarque sécurisée (priorité immédiate)** : empêcher qu'un produit historique sans trois traductions relues soit publié, permettre la correction des images après approbation avec révision, traiter la fiche pilote erronée et couvrir les cas avec tests SQL/API.

**Lot C — Versions de boutique et continuité de service** : maintenir les profils approuvés pendant les modifications en cours de modération ; développer un circuit prévisualiser/soumettre/approuver/retirer, identité et contacts stables pour l'acheteur.

**Lot D — Mise en vente FENEK + commandes vendeur** : validation métier technique FENEK et SKU, offres FENEK commercialement autorisées, zones de livraison, parcours commande de bout en bout, confirmation, documentation et notifications, sans transfert de facturation à NextGen.

**Lot E — Fiabilisation, qualité, performances** : page boutique par vendeur SEO, cache et requêtes Supabase, MFA/password protection, médias à nettoyer sous rétention, responsive EN 320px, monitoring et recette multi-comptes.

## 7. Critères de clôture

- Site public indexable **si lancement approuvé**, partie admin et espaces privés non indexables, sitemap cohérent FR/AR/EN.
- Aucune fiche tierce historique non revue et aucun média de marque erroné publiable ; traçabilité des corrections.
- Boutique approuvée visible pendant la relecture de modifications non publiées.
- Test acheteur factice complet confirmé pour chaque type d'offre avec droits vendeur, stock, zones, commande, confirmations et contrôle multi-distributeur ; **aucun faux statut « commercialisé »**.
- RLS contrôlée avec deux identités distinctes ; aucun accès inter-distributeurs ; aucun document privé exposé.
- CI, contrôles HTML réels, 320/390/1280 px, RTL, WCAG de base, logs et rollback vérifiés.

**Conclusion :** l'architecture est fonctionnelle pour la vitrine, le réseau et les brouillons privés, mais la publication commerciale reste une étape distincte et inachevée. Le blocage SEO est actuellement volontaire, mais doit être levé sélectivement lorsqu'un lancement indexable est autorisé. Ce diagnostic ne modifie pas les données commerciales et ne remplace pas les décisions de validation NextGen.
