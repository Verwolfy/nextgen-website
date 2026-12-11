# Produits tiers — descriptions et fiches trilingues FR / AR / EN

**11 décembre 2026 — NextGen Building Solutions**, Option B (distributeur vend/facture/livre).

## Décision fonctionnelle

Le distributeur choisit la langue de saisie de sa fiche produit (français, arabe ou anglais) puis renseigne **nom, description et conditionnement**. Le **nom de la marque** n'est jamais traduit. Dans son tableau de bord, il peut demander des **suggestions automatiques** pour les deux autres langues, puis modifier librement les neuf champs trilingues. La case « J'ai vérifié les trois versions et les données techniques » est explicite et ne peut être précochée par la traduction automatique.

Sauvegarder reste un **brouillon privé**, sans offre ni publication. **NextGen approuve** le produit tiers seulement lorsque la traduction dans les trois langues est complète et déclarée relue. **Le vendeur publie ensuite explicitement** son offre ; l'administrateur ne publie jamais à sa place.

## Structure Supabase

Table existante `public.site_distrib_produits_tiers`, champ JSONB **déjà existant** `content_i18n` :

```json
{
  "source_lang": "fr",
  "reviewed": true,
  "fr": {"name": "Nom français", "description": "Texte français", "packaging": "Sac 25 kg"},
  "ar": {"name": "الاسم", "description": "الوصف", "packaging": "كيس 25 كغ"},
  "en": {"name": "English name", "description": "English description", "packaging": "25 kg bag"}
}
```

Les champs historiques `name`, `description` et `packaging_label` demeurent le **texte original de la langue source**, pour compatibilité. `brand_name` est conservé tel quel.

**Produit pilote déjà approuvé :** son ancien `content_i18n={}` et son approbation ne sont PAS modifiés automatiquement. L'interface publique utilise alors les valeurs historiques comme repli dans les trois langues. Pour obtenir une fiche réellement traduite, une version trilingue doit être saisie et soumise dans le parcours autorisé ; ne pas forcer la remise en validation du pilote en production.

## Traduction automatique — état et activation

Code implémenté : `POST /api/site-distrib/custom-translate`, réservé aux membres éditeurs authentifiés, **sans écriture Supabase**. **Modèle retenu après essai comparatif : Cloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it`**, appelé **une seule fois** pour les deux langues cibles (nom, description, conditionnement). La réponse JSON est validée strictement (langues attendues, champs, tailles, erreurs ou réponse tronquée) et les suggestions restent systématiquement **`reviewed:false`**. Le modèle initial `@cf/meta/m2m100-1.2b` a été retiré après un essai montrant de graves contresens arabes sur les termes de chantier. Gemma 4 a donné un meilleur rendu FR → AR/EN sur « mortier de réparation pour béton » et « sac 25 kg », mais ces essais ne remplacent pas une validation technique humaine. La liaison Cloudflare Pages `AI` est active et le modèle Gemma est disponible sur Workers Free sous réserve de quotas et des conditions Cloudflare.

**État constaté le 11/12/2026 à 12 h 54 UTC :** la liaison Workers AI de **production** est maintenant configurée sous le nom exact `AI` sur Cloudflare Pages `nextgen-website`. Déploiement de production **réussi** `914d0334-43ff-4c6a-a319-ca4a0fee08ea`, commit de code `340c47c505c57fa1617fc14ca03840587b24307c`. L'API `config.js` annonce `translationAvailable:true` lorsque l'objet `env.AI.run` est effectivement accessible. **Contrôle HTTP réel :** le 11/12/2026 à 12 h 56 UTC, `GET https://nextgen-buildingsolutions.com/api/site-distrib/config` a répondu **200** avec `ok:true` et `translationAvailable:true` depuis un navigateur Cloudflare indépendant. **Restent non vérifiés :** clic du bouton avec une vraie session éditeur, génération des deux suggestions et qualité des six directions de traduction. La saisie manuelle FR/AR/EN reste opérationnelle en alternative. Aucune traduction n'est enregistrée ni approuvée automatiquement.

**Liaison en production : ACTIVÉE et redéployée.** Prévisualisation : liaison non configurée lors du contrôle. **Contrôle du paramétrage : FAIT** (`GET /api/site-distrib/config` → HTTP 200, `translationAvailable:true`). **Recette restante :** générer des suggestions FR → AR/EN, AR → FR/EN et EN → FR/AR dans une session éditeur réelle. Vérifier les unités et les termes techniques, et conserver les traductions non relues comme brouillons. Le service Workers AI peut être facturé selon l'utilisation.

**Réserve technique :** la traduction automatique n'est pas une validation des performances du matériau. Un test neutre de la traduction de termes de construction a confirmé que des mots techniques peuvent être mal interprétés. Les performances, normes, dosages, unités, restrictions, mentions sanitaires et procédures de mise en œuvre doivent être contrôlés avant approbation.

## Conditions d'approbation

Migration appliquée : `commerce/spec/site_distrib_v9_product_i18n_approval.sql`.

- Nouveau passage à `moderation_status='approved'` refusé en base si `reviewed` n'est pas `true`, si l'une des trois langues manque, si les titres sont vides, si la description/conditionnement attendus ne sont pas traduits ou si les textes source ne correspondent pas au produit original.
- La validation est **imposée par un trigger PostgreSQL**, même pour un accès qui contournerait l'interface d'administration.
- Une ligne **déjà approuvée** n'est pas invalidée rétroactivement. Le produit pilote approuvé avec `content_i18n={}` reste intact.
- Le tableau de bord NextGen affiche trois versions côte à côte, avec un avertissement et le bouton d'approbation désactivé si la fiche n'est pas prête. Le refus reste possible.
- La boutique publique choisit la langue de la page et présente titre, conditionnement et description dépliable. Les autres marques et les prix ne sont jamais traduits. **Le catalogue public reste filtré** sur les offres explicitement publiées et les produits approuvés.

## Contrôles

Tests automatisés `tests/site_distrib_custom_i18n.test.mjs` : textes FR/AR/EN, champs obligatoires, **une génération Gemma simulée et deux langues retournées**, refus des JSON malformés ou tronqués, champ vide jamais enrichi artificiellement, suggestions AI non validées, accès membre, repli historique, API publication/administration. Les tests sont ajoutés à `npm run test:distributors`.

**Test réel SQL du 11/12, avec `BEGIN … ROLLBACK`** : tentative d'approuver une nouvelle version non traduite rejetée, puis simulation de trois contenus relus acceptée. Après `ROLLBACK` : **1 produit tiers approuvé historique, `content_i18n={}`, 0 offre publiée**, sans modification des données clients.

**Restant :** essai du bouton depuis une **vraie session distributeur**, qualité des six directions FR/AR/EN sur des produits de construction réels, révision humaine, revue administrateur et test mobile FR/AR RTL/EN. **Liaison Production `AI` active, redéploiement `914d0334-43ff-4c6a-a319-ca4a0fee08ea` réussi et `translationAvailable:true` confirmé par HTTP 200.** Le nouveau moteur Gemma a été testé depuis l'API du compte Cloudflare et des tests de l'API NextGen avec modèle simulé ; une vraie requête authentifiée du navigateur à la passerelle Pages reste à réceptionner. Aucune publication automatique. **Suivre le quota gratuit Workers AI et les erreurs 503 du moteur.**

## Lot de fiabilisation — 11 décembre 2026, 14 h 35–14 h 40 UTC

- **Essai réel Cloudflare Workers AI, sans données client :** trois appels directs au modèle Gemma 4, en partant du français, de l'arabe et de l'anglais. Chacun a fourni les deux langues cibles : **six sens de traduction** vérifiés sur une fiche fictive de mortier de réparation pour béton. Nom, description, épaisseur **5 à 10 mm**, restriction **5 °C** et emballage **25 kg** conservés dans ces six résultats. Ces essais valident le moteur mais **pas** le bouton en session distributeur ni la correction de toutes les fiches techniques.
- **Contrôle automatique de fidélité ajouté** à `functions/api/site-distrib/custom-translate.js` : comparer les valeurs numériques par champ (dont décimales FR/EN, chiffres arabes/occidentaux et température négative) ainsi que les codes techniques alphanumériques comme `C2TE` et `S1` avant de retourner les suggestions. Réponse incohérente → erreur contrôlée, **aucune sauvegarde en base**. Cela ne remplace pas la relecture des normes, des restrictions et du vocabulaire.
- **Protection des corrections humaines :** le portail mémorise l'identifiant du produit en cours et le contenu des trois langues lors de l'appel. Une réponse tardive ne remplace pas la fiche d'un autre produit ni les corrections effectuées pendant la génération.
- **Tests de régression :** scénarios ajoutés dans `tests/site_distrib_custom_i18n.test.mjs` pour nombres, décimales, chiffres arabes, températures négatives, classes techniques, et protection des modifications saisies. Déploiement CI Cloudflare déclenché sur `main` ; vérifier le statut final de son commit avant de déclarer la recette complète.
- **Supabase, lecture seule :** 1 produit tiers, 2 brouillons FENEK, **0 offre** ; aucune donnée commerciale modifiée lors de ce lot.

**Limites restantes :** erreur d'unités sémantiques, contresens malgré des nombres identiques, normes et emplois interdits nécessitent une relecture humaine ; session réelle distributeur + revue administrateur non testées. Pas d'approbation ou publication automatique.

## Code principal

`src/server/site-distrib-translations.js`, `functions/api/site-distrib/custom-translate.js`, `functions/api/site-distrib/custom-products.js`, `functions/api/site-distrib/public-catalogue.js`, `functions/api/site-distrib/admin/shop-review.js`, `public/scripts/site-distrib-portal.js`, `public/scripts/site-distrib-directory.js`, `public/scripts/site-distrib-admin.js`, `src/pages/[lang]/espace-distributeur/index.astro`.

**Continuité obligatoire :** après activation de l'IA et la recette connectée, mettre à jour `docs/REPRISE_PROJET_NEXTGEN.md` avec le commit réellement déployé, les constats, les éventuels écarts de traduction et les tâches restantes.
