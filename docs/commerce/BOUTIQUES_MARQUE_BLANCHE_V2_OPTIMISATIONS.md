# Boutiques indépendantes V2 — optimisation du parcours public

**Date : 12 décembre 2026 · Statut : code développé, recette de production à consigner après livraison.**

## Décision d'architecture inchangée

Toutes les boutiques conservent l'adresse `https://nextgen-buildingsolutions.com/{fr|ar|en}/boutique/{slug}/`. Aucun domaine marchand personnel, sous-domaine, certificat externe ou table de mapping Host n'est nécessaire. Le vendeur reste seul responsable de ses ventes, factures et livraisons. Aucune offre, commande, prix ou validation commerciale n'a été créée/modifiée par ce lot.

## Réalisations V2

1. **Projection publique par vendeur** — `/api/site-distrib/directory?seller=slug` accepte un slug strict et ajoute les filtres `slug=eq.` et `distributor_id=eq.` aux requêtes Supabase. Une boutique inexistante retourne une liste vide après une lecture, sans télécharger les profils ou lieux de tout le réseau. L'annuaire public non filtré continue de fonctionner. `/api/site-distrib/public-catalogue?seller=slug` réduit la réponse aux offres autorisées de ce vendeur, après tous les contrôles de statut public et de SKU/produit. Slug invalide = HTTP 400 sans lecture. Les endpoints restent `no-store` : approbations et suspensions sont prises en compte à chaque requête. Les permissions privées Supabase restent inchangées.
2. **Isolation de marque et retrait** — Le chemin marchand `/{lang}/boutique/{slug}/` prend le dessus sur un éventuel `?vendeur=autre` contradictoire. Une fiche distributeur sans **profil de boutique validé et publication demandée** n'affiche plus de bouton de boutique dans l'annuaire. Une URL vers une boutique sans profil approuvé ou un vendeur suspendu n'affiche pas le faux bandeau « partenaire agréé » : l'interface passe à l'état indisponible. Les anciens liens `/{lang}/distributeurs/boutique/?vendeur=slug` réorientent le navigateur vers la vitrine actuelle ; la route reste techniquement compatible.
3. **Expérience client** — Recherche libre dans les noms, marques, références et descriptions des articles réellement publiés ; filtre par marques présents seulement si utile ; décompte de produits et message de zéro résultat distinct du catalogue vide. Aucun brouillon n'est ajouté à la grille. Les cartes commerciales proposent, si un vrai WhatsApp vendeur est enregistré, un lien de demande d'informations pré-rempli sur la référence, **sans constituer une commande**.
4. **Contact visible** — Dans la couverture, accès à la section contact et partage ; barre de contacts au-dessous de la bannière avec **Appeler**, **WhatsApp**, **Itinéraire GPS**, chacun affiché uniquement si le canal a été enregistré et validé. Le bouton de partage utilise l'API Web Share native sur mobile, sinon copie le lien public en HTTPS, avec retour explicite en cas d'échec.
5. **Présentation professionnelle du catalogue vide** — La boutique pilote sans offre publiée invite à contacter directement le magasin pour les disponibilités, plutôt que d'utiliser le jargon « aucune offre publiée ». L'action principale de la couverture conduit alors au contact ; la recherche/les filtres restent masqués.
6. **Performance, mobile, accessibilité** — Chargement `eager` et `fetchPriority=high` pour la vraie couverture et les logos ; autres photos restent `lazy`. Liens d'évitement, navigation clavier, listes avec annonces `aria-live`, libellés FR/AR/EN, ancres tenant compte de l'en-tête sticky, cadrage haut de la photo optimisé. Aucune image d'un autre fabricant n'est utilisée comme repli.

## Fichiers du lot

- `functions/api/site-distrib/directory.js` — filtre serveur et lecture ciblée.
- `functions/api/site-distrib/public-catalogue.js` — réduction de la projection serveur par vendeur, autorisations conservées.
- `src/pages/[lang]/boutique/index.astro` — UI marchande, recherche, contact, partage et responsive.
- `public/scripts/site-distrib-directory.js` — recherche/filtre, CTA, chargements média, état de retrait, URL canonique.
- `tests/site_distrib_directory.test.mjs`, `tests/site_distrib_public_catalogue.test.mjs`, `tests/site_distrib_brand_store.test.mjs` — tests d'isolation et d'UX.

## Recette obligatoire

- [ ] Cloudflare Pages build complet et tests automatisés verts.
- [ ] API publique `directory?seller=<slug>` → 1 vendeur ; `directory?seller=inconnu` → 0 ; `directory?seller=bad%20slug` → 400.
- [ ] API publique `public-catalogue?seller=<slug>` → uniquement offres autorisées du vendeur (pilotage réel : zéro offre).
- [ ] Boutique FR/AR RTL/EN × 320px/390px/desktop : logo et couverture chargés, pas de débordement, en-tête marchand.
- [ ] Boutique sans produits : bouton contact, absence de faux catalogue, lien direct magasin.
- [ ] URL boutique à slug inconnu ou profil non publié : aucune identité marchande ni badge d'approbation visible.
- [ ] Ancien lien public redirige vers le mini-site blanc, toutes langues.
- [ ] Recherche, marque, demande WhatsApp sur données de **test synthétiques** (aucune offre commerciale réelle publiée).
- [ ] Share Web Share et copie: scénario navigateur ; test physique du QR et session vendeur encore distincts.

## Risques et développements volontairement non entrepris

- Les offres FENEK nécessitent validation physique/technique, droits produits et SKU ; la publication tiers historique nécessite trois traductions relues et correction de sa photo. Ce lot **ne contourne aucun** de ces contrôles.
- Une palette graphique choisie et persistante par vendeur exigerait un stockage spécifique avec RLS, un flux de modération ou un mécanisme de version publique validée ; l'enregistrer directement sur le profil approuvé ferait disparaître la boutique lors de sa revalidation (problème métier déjà identifié). **Ne pas introduire de changement de couleur non contrôlé** avant ce workflow.
- Les previews sociaux OpenGraph/SEO par slug nécessitent un rendu HTML serveur dédié ; la vitrine statique commune fournit encore des métadonnées génériques et le site reste volontairement `noindex`, jusqu'à décision de lancement. Une architecture SSR/Functions ne doit pas être introduite implicitement.
- Le panier, les commandes, la facturation, la livraison, les notifications vendeur ne sont pas opérationnels ; ne pas afficher de paiement, de disponibilité garantie ou de CTA « Commander ».
- L'accès multi-comptes avec deux identités distributeurs, le QR scanné et le partage après connexion réelle restent une recette séparée.
