# Instructions de reprise NextGen (agents et nouvelles discussions)

**Lire en premier** [docs/REPRISE_PROJET_NEXTGEN.md](docs/REPRISE_PROJET_NEXTGEN.md). Ce fichier est la source de vérité de l'avancement courant, de l'architecture, des décisions et de la liste des tâches restantes. Ne pas reconstruire le contexte à partir de l'intégralité des anciens échanges ; le journal [docs/ETAT_AVANCEMENT.md](docs/ETAT_AVANCEMENT.md) est seulement historique.

## Avant d'intervenir
1. Lire le point de reprise et les documents spécialisés cités.
2. Vérifier l'état actuel de `main`, des tests, du dernier déploiement Cloudflare Pages et, si nécessaire, de Supabase. Ne pas utiliser d'anciens SHA comme preuve de déploiement courant.
3. Conserver FR/AR RTL/EN, la charte et les logos NextGen, les données du distributeur et la séparation FENEK / produits tiers.

## Pendant et après chaque lot
1. Modifier le code et les tests adaptés, puis vérifier le build, les permissions et les pages publiques.
2. **Mettre à jour `docs/REPRISE_PROJET_NEXTGEN.md` dans GitHub à la fin de CHAQUE lot** : date, ce qui a été fait, vérifications effectuées (ou non), état de Cloudflare, points bloquants et prochaines tâches. Conserver un résumé actualisé en tête et un petit jalon daté en bas.
3. Compléter `docs/ETAT_AVANCEMENT.md` pour les étapes historiques importantes, si utile.
4. Répondre en français avec un bref bilan « Fait / Reste à faire / Ce que tu dois faire » et le lien du point de reprise.

## Garde-fous
- Aucune publication d'offre, changement de prix commercial, validation technique ou approbation commerciale sans les contrôles et décisions autorisés.
- Ne jamais ajouter de clé, jeton, mot de passe, e-mail personnel, coordonnées privées, données clients ou autres secrets à ce dépôt public.
- Ne pas déclarer une fonctionnalité testée de bout en bout sur un compte connecté sur la seule base de tests simulés.
- Préférer les connecteurs GitHub, Cloudflare et Supabase directement ; ne pas utiliser TinyFish.
