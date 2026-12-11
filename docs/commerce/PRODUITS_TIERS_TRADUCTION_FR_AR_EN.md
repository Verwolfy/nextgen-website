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

Code implémenté : `POST /api/site-distrib/custom-translate` avec vérification du compte distributeur actif et rôle éditeur, sans écriture Supabase. Modèle prévu : **Cloudflare Workers AI `@cf/meta/m2m100-1.2b`** (entrée `text,source_lang,target_lang`, sortie `translated_text`). Le compte Cloudflare a confirmé que le modèle peut être appelé par l'API Cloudflare ; cela ne prouve **pas** que le site dispose de la liaison Pages.

**État au 11/12/2026 :** la configuration du projet Cloudflare Pages `nextgen-website` ne contient **pas de liaison Workers AI**. Tant qu'elle n'est pas ajoutée, le bouton « Proposer des traductions automatiques » indique que la génération est indisponible ; les **trois langues restent éditables manuellement**. Aucune fausse traduction n'est fabriquée ni affichée à l'insu de l'utilisateur.

**Étape d'activation Cloudflare :** dans Workers & Pages → `nextgen-website` → Settings → Bindings → Production → Add → Workers AI, nom de variable exact **`AI`**, enregistrer, puis **redéployer**. Répéter pour Preview si le test hors production est souhaité. Vérifier ensuite le vrai rendu FR → AR/EN et AR/EN → autres sur une fiche test, sans approuver ni publier le pilote. Le service Workers AI peut être facturé selon l'utilisation.

**Réserve technique :** la traduction automatique n'est pas une validation des performances du matériau. Un test neutre de la traduction de termes de construction a confirmé que des mots techniques peuvent être mal interprétés. Les performances, normes, dosages, unités, restrictions, mentions sanitaires et procédures de mise en œuvre doivent être contrôlés avant approbation.

## Conditions d'approbation

Migration appliquée : `commerce/spec/site_distrib_v9_product_i18n_approval.sql`.

- Nouveau passage à `moderation_status='approved'` refusé en base si `reviewed` n'est pas `true`, si l'une des trois langues manque, si les titres sont vides, si la description/conditionnement attendus ne sont pas traduits ou si les textes source ne correspondent pas au produit original.
- La validation est **imposée par un trigger PostgreSQL**, même pour un accès qui contournerait l'interface d'administration.
- Une ligne **déjà approuvée** n'est pas invalidée rétroactivement. Le produit pilote approuvé avec `content_i18n={}` reste intact.
- Le tableau de bord NextGen affiche trois versions côte à côte, avec un avertissement et le bouton d'approbation désactivé si la fiche n'est pas prête. Le refus reste possible.
- La boutique publique choisit la langue de la page et présente titre, conditionnement et description dépliable. Les autres marques et les prix ne sont jamais traduits. **Le catalogue public reste filtré** sur les offres explicitement publiées et les produits approuvés.

## Contrôles

Tests automatisés `tests/site_distrib_custom_i18n.test.mjs` : textes FR/AR/EN, champs obligatoires, suggestions AI non validées, accès membre, repli historique, API publication/administration. Les tests sont ajoutés à `npm run test:distributors`.

**Test réel SQL du 11/12, avec `BEGIN … ROLLBACK`** : tentative d'approuver une nouvelle version non traduite rejetée, puis simulation de trois contenus relus acceptée. Après `ROLLBACK` : **1 produit tiers approuvé historique, `content_i18n={}`, 0 offre publiée**, sans modification des données clients.

**Restant :** activation de la liaison Workers AI sur Cloudflare Pages, puis recette d'une vraie session distributeur et d'une vraie session administrateur, contrôle qualitatif des six traductions générées, test navigateur mobile FR/AR RTL/EN et approbation après correction humaine. Aucune publication automatique.

## Code principal

`src/server/site-distrib-translations.js`, `functions/api/site-distrib/custom-translate.js`, `functions/api/site-distrib/custom-products.js`, `functions/api/site-distrib/public-catalogue.js`, `functions/api/site-distrib/admin/shop-review.js`, `public/scripts/site-distrib-portal.js`, `public/scripts/site-distrib-directory.js`, `public/scripts/site-distrib-admin.js`, `src/pages/[lang]/espace-distributeur/index.astro`.

**Continuité obligatoire :** après activation de l'IA et la recette connectée, mettre à jour `docs/REPRISE_PROJET_NEXTGEN.md` avec le commit réellement déployé, les constats, les éventuels écarts de traduction et les tâches restantes.
