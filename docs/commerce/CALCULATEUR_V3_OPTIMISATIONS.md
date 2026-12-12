# Calculateur NextGen / FENEK — V3, dimensionnement et devis (12 décembre 2026)

## Objectif
Faire évoluer le calculateur Astro statique FR/AR RTL/EN de 3 étapes vers un outil de projet, en conservant la provenance des données et l'indépendance de la boutique de chaque distributeur.

## Livrables de ce lot
1. **Interface essentielle/avancée** : même sélection de 50 références, mode essentiel avec paramètres non essentiels repliés si une valeur préremplie existe ; mode avancé pour éditer consommation et marge, méthode de pose des colles sélectionnable sans modifier automatiquement le taux. Les produits sans taux documenté nécessitent une saisie visible.
2. **Multi-zones** : surface connue, rectangle ou jusqu'à 40 zones (longueur × largeur moins ouvertures) pour modes surface, épaisseur et joints. Surfaces incohérentes rejetées par le moteur indépendant.
3. **Calcul inverse** : estimation des m² réalisables depuis un nombre entier de conditionnements, leur capacité, taux, couches, épaisseur et marge ; uniquement surface/épaisseur avec unité compatible, aucun calcul fictif sur kits, joints ou adjuvants.
4. **Projet multi-produits** : jusqu'à 40 lignes de résultats différents, chacune calculée à partir de ses mesures, unités et conditionnements propres ; retrait individuel. L'utilisateur compose un éventuel système. **Il n'existe pas de règle de compatibilité technique automatique** entre primaire/colle/finition ; la sélection des produits ne signifie pas validation de système FENEK.
5. **Rapport PDF** : sortie via impression du navigateur (« Enregistrer en PDF »), avec marque typographique NextGen, titre de chantier, date, produits, quantités, emballages, hypothèses et source. Aucune génération serveur ni téléversement des données de chantier.
6. **Pré-devis distributeur** : génération d'un texte local à partir des lignes, sessionStorage pendant la navigation vers l'annuaire public ; un lien « Envoyer mon estimation » utilise le WhatsApp **publié** du vendeur, ou à défaut son courriel publié. L'utilisateur choisit explicitement le destinataire et déclenche l'envoi ; **aucun ordre, paiement, stock ou devis accepté n'est créé**. Si aucun contact vendeur n'est publié, aucun bouton d'envoi n'est inventé. La boutique vendeuse conserve son URL et son identité.
7. **Tests** : moteur pur et intégrations de surfaces/inverse/projets/transfert dans `tests/fenek_calculator_project.test.mjs`, ajouté à `npm run test:calculator`.

## Fichiers
- `src/pages/[lang]/calculateur/index.astro` : rendu/print/CSS.
- `public/scripts/fenek-calculator.mjs` : moteur existant et raccordement.
- `public/scripts/fenek-calculator-project.mjs` : fonctions pures.
- `public/scripts/fenek-calculator-ui.mjs` : fonctionnalités interface.
- `public/scripts/site-distrib-directory.js` : canal de transmission facultatif.
- `tests/fenek_calculator_project.test.mjs`, `package.json`.

## Sécurité et intégrité
- Consommations comparables : 23/50 valeurs issues des publications fournisseurs tiers, non assimilées à un rendement FENEK mesuré ; icône « ? » vers la source conservée.
- Sans consommation compatible, l'utilisateur saisit lui-même une valeur. Aucune densité kg/L, rendement de kit ou compatibilité de système n'est inventée.
- Aucune migration Supabase, aucune écriture de prix, offre, facture, panier ou stock ; les vendeurs n'ont aucune obligation automatique.
- Données de projet uniquement en mémoire de session, ni URL avec chiffres de chantier ni transmission automatique.
- Validation des unités et bornes des zones/inverse ; champs DOM rendus en texte, sans HTML provenant de l'utilisateur.

## Limites et étapes suivantes
- Le rapport PDF utilise l'impression native et la commande « Enregistrer au format PDF », pas un fichier serveur dédié avec signature.
- La composition d'un système complet est manuelle (multi-produits) ; une prescription automatique primaire/mortier/finition nécessite des systèmes de produits validés par NextGen.
- Le devis est un message préparé, non une commande transactionnelle Supabase.
- Recette visuelle véritable sur écran étroit et RTL : à effectuer quand un navigateur de test sera de nouveau disponible (quota Cloudflare Browser Rendering précédemment épuisé).
- Avant d'afficher des offres/prix/stock comme disponibles, effectuer une recette vendeur connecté et contrôler la publication de chaque offre.
