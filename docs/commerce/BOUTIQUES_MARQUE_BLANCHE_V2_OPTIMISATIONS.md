# Boutiques indépendantes V2 — optimisation du parcours public

**Date : 12 décembre 2026 · Statut : code V2 déployé et recette publique complète, dernier correctif de microcopy et tests CI réussis.**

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

- [x] Cloudflare Pages build complet et tests automatisés verts sur le dernier commit de code V2 `5502d2ea041cc0b9bf4bb9f05a99d72afdb94166` (déploiement `28e01ecf-f26e-4036-8ca6-726789377472`). Correctif du pluriel et du retour de partage également vérifié en navigateur réel.
- [x] API publique depuis le navigateur : `directory?seller=<slug>` → 200 avec 1 vendeur ; `directory?seller=inconnu` → 200 avec 0 ; `directory?seller=invalid%20slug` → 400. Les filtres publics ne révèlent aucune fiche d'un autre vendeur.
- [x] API publique depuis le navigateur : `public-catalogue?seller=<slug>` → 200 avec 0 offre (situation réelle). Isolation sur données simulées couverte par tests unitaires et cas navigateur synthétique.
- [x] Navigateur réel FR/AR RTL/EN × 320/390/1280 px : HTTP 200, identité et liens de langue du bon vendeur, logo et couverture présents, image de couverture `loading=eager`, 0 débordement horizontal, aucune barre institutionnelle NextGen.
- [x] Vitrine FR réelle avec 0 offre : statut final professionnel « Pour connaître les produits disponibles et leurs prix, contactez directement notre magasin », bouton principal dirigé vers Contact, recherche masquée, aucun produit fictif affiché.
- [ ] URL à slug inconnu : écran de contenu et contact masqués (test navigateur confirmé). Profil retiré/suspendu : même protection implémentée côté projection publique, mais recette avec vraie révocation d'un compte test reste nécessaire.
- [ ] Ancien lien FR redirige effectivement vers le mini-site blanc en navigateur. Code commun à AR/EN et tests statiques couvrent toutes langues, mais redirection navigateur AR/EN à confirmer.
- [ ] Deux offres synthétiques injectées uniquement via interception réseau du navigateur (aucune offre Supabase publiée) : recherche 2→1, filtre TestMarque, résultat vide, packshot FENEK officiel et compteur validés. Lien de demande WhatsApp conditionné à un numéro vendeur réel est couvert côté code ; test UI avec WhatsApp présent encore à compléter.
- [ ] Web Share **et copie presse-papiers** testés avec stubs navigateurs : titre ETS BENAMARA & FILS, URL personnelle correcte, message « Partage terminé. » après Web Share et « Lien de la boutique copié. » après copie ; compteur singulier vérifié « 1 produit trouvé ». Reste à tester le scan physique du QR et le partage depuis une **session vendeur authentifiée réelle**.

**Complément technique :** les premières requêtes HTTP exécutées via le contexte API séparé du navigateur distant ont renvoyé 404, alors que les vraies requêtes `fetch()` de la page et ses événements réseau renvoyaient 200 (400 pour slug invalide). Pour la recette fonctionnelle, seules les requêtes effectuées dans le contexte de la page sont retenues. Le statut « chargement des partenaires » a également été vérifié **jusqu'à son état final** avant de conclure au bon fonctionnement.

## Risques et développements volontairement non entrepris

- Les offres FENEK nécessitent validation physique/technique, droits produits et SKU ; la publication tiers historique nécessite trois traductions relues et correction de sa photo. Ce lot **ne contourne aucun** de ces contrôles.
- Une palette graphique choisie et persistante par vendeur exigerait un stockage spécifique avec RLS, un flux de modération ou un mécanisme de version publique validée ; l'enregistrer directement sur le profil approuvé ferait disparaître la boutique lors de sa revalidation (problème métier déjà identifié). **Ne pas introduire de changement de couleur non contrôlé** avant ce workflow.
- Les previews sociaux OpenGraph/SEO par slug nécessitent un rendu HTML serveur dédié ; la vitrine statique commune fournit encore des métadonnées génériques et le site reste volontairement `noindex`, jusqu'à décision de lancement. Une architecture SSR/Functions ne doit pas être introduite implicitement.
- Le panier, les commandes, la facturation, la livraison, les notifications vendeur ne sont pas opérationnels ; ne pas afficher de paiement, de disponibilité garantie ou de CTA « Commander ».
- L'accès multi-comptes avec deux identités distributeurs, le QR scanné et le partage après connexion réelle restent une recette séparée.
