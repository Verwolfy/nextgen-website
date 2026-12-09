# NextGen — Intégration du réseau distributeurs (public / privé)

**09/12/2026 — Implémentation en production, FR / AR RTL / EN.**

## Parcours et responsabilités

- **Public** : `/[lang]/distributeurs/` présente uniquement les entreprises approuvées et visibles (filtre wilaya, recherche nom/commune). La page appelle `GET /api/site-distrib/directory`.
- **Boutique liée** : `/[lang]/distributeurs/boutique/?vendeur=<slug>` est un écran statique multilingue, avec sélection du distributeur revérifiée par l'API annuaire. Elle lit `GET /api/site-distrib/public-catalogue`. Ce lien à paramètre permet de ne pas fabriquer des routes statiques par entreprise avant leur validation.
- **Espace privé** : `/[lang]/espace-distributeur/`, connexion avec Supabase Auth, Turnstile et rate limiting. Le salarié voit uniquement les offres et commandes de son distributeur selon son rôle. Après connexion : accueil, catalogue, commandes et entreprise ; un lien ramène à sa boutique publique.
- **Administration** : `/[lang]/admin/reseau/` crée et approuve les entreprises, associe les identités Auth et contrôle les validations FENEK.

## Sources de vérité et confidentialité

- `public.site_distrib_distributeurs` : statut d'approbation, visibilité, coordonnées explicitement publiques, slug.
- `public.site_distrib_offres` : prix / stocks / offres attribués au distributeur et publication.
- `public.site_produits` + `public.sku_conditionnement` : références et SKU maîtres FENEK, sans copie des fiches.
- `public.site_distrib_autorisations_fenek` + `public.site_distrib_autorisations_sku` : autorisation commerciale explicite.
- `public.site_distrib_produits_tiers` : contrôle de modération indépendant.
- `public.clients` (ERP) : **n'est jamais transmis à la page publique**. Son sélecteur reste réservé aux administrateurs.

L'API annuaire utilise une clé secrète **côté serveur seulement** et retourne une projection réduite : nom commercial, slug, wilaya, commune et contacts publics d'entreprises approuvées/visibles. Aucun RC, NIF, identifiant ERP, membre ni commande n'est renvoyé.

L'API catalogue recalcule à chaque lecture les règles de publication : approbation/visibilité du vendeur, offre publiée, validations FENEK complètes, autorisations produit/SKU explicites et SKU actif rattaché au bon produit. Les produits tiers doivent être approuvés.

## Activation Cloudflare distincte

- `NEXTGEN_DISTRIB_ENABLED=true` : passerelle générale.
- `NEXTGEN_DISTRIB_PUBLIC_DIRECTORY_ENABLED=true` : annuaire public en lecture seule.
- `NEXTGEN_DISTRIB_PUBLIC_CATALOGUE_ENABLED=true` : projection des offres publiées en lecture seule.
- **Ne pas activer** les achats ou la prévalidation des devis au simple motif de publier l'annuaire. Les créations de commandes, paiements, factures et livraisons ne font pas partie de ce lot.

La configuration Cloudflare Pages Production doit être appliquée par **un nouveau déploiement** après l'enregistrement des variables. Réessayer un ancien déploiement peut réutiliser ses anciennes liaisons de configuration.

## Recette

- Les tests `tests/site_distrib_directory.test.mjs`, `tests/site_distrib_public_catalogue.test.mjs`, `tests/site_distrib_quote_preview.test.mjs` et le reste de `npm run test:distributors` vérifient le contrôle d'accès et le comportement fermé.
- Sans distributeur approuvé ni offre publiée, les écrans publics présentent une situation réelle vide, et non des entreprises fictives.
- La boutique n'autorise pas d'achat avant une ouverture métier distincte et une recette avec de vraies entreprises.
