# NextGen — Centre de validation FENEK (13 décembre 2026)

## Statut et architecture
- Branche `main` : page `/{lang}/admin/reseau/`, script `public/scripts/site-distrib-admin.js`, nouvelle API `/api/site-distrib/admin/fenek-authorization` (GET/POST).
- Migration **appliquée** au projet Supabase ERP actif `wenydirqtmkywbxbxfal` : `site_distrib_fenek_admin_authorization_20261213`.
- Nouvelle table d'audit privée avec RLS : `site_distrib_fenek_validation_journal` et fonction `site_distrib_admin_fenek_authorization` (service_role seulement, contrôles rôle `network_admin`).
- Aucun changement ni autorisation massive des 50 références n'a été effectué.

## Parcours administrateur
1. Dans « Contrôle qualité du catalogue FENEK », cliquer sur « Examiner » sur la ligne du produit.
2. Voir les six exigences : produit réel confirmé, publié dans la table ERP, validation technique datée, validation commerciale datée, FT validée avec URL, FDS validée avec URL.
3. Voir les SKU actifs et sélectionner les conditionnements.
4. Quand tous les contrôles sont satisfaits, cliquer sur « Autoriser les SKU sélectionnés ». Une confirmation explicite est nécessaire.
5. « Suspendre les autorisations » bloque le produit et ses SKU à la vente, indépendamment de leur visibilité statique sur le site.
6. Journaliser chaque autorisation et suspension et ne jamais publier de nouvelles offres automatiquement.

## Contrôles de sécurité
- API admin authentifiée, `network_admin` pour toute écriture, rate limiter et validation stricte des identifiants.
- RPC transactionnelle : toutes les autorisations SKU sont actualisées ensemble avec l'autorisation produit et le journal ; rollback à la moindre erreur.
- Les SKU doivent être actifs et appartenir au produit ; refus des doublons.
- Accès `anon` / `authenticated` interdit au journal et à la RPC ; le navigateur ne reçoit jamais la clé Supabase secrète.
- `network_viewer` peut examiner mais ne peut autoriser/suspendre.
- L'offre commerciale reste distincte : autoriser une référence ne publie pas de brouillon distributeur.

## État métier observé au contrôle
- 50 références FENEK.
- 0 produit réel confirmé, 0 validation technique, 0 FT validée, 0 FDS validée.
- 50 références avec statut commercial `valide`, mais les dates de validation doivent aussi être présentes.
- Aucun lien FT/FDS dans les colonnes dédiées au moment de l'inspection.
- Par conséquent, **aucune autorisation commerciale ne peut être déclenchée tant que les pièces et validations ne sont pas renseignées et vérifiées dans l'ERP**.
- Un appel de test utilisant un UUID administrateur inexistant a bien été rejeté ; aucune entrée au journal et aucune autorisation produit créée.

## Limites / suite
- Le panneau examine les contrôles mais ne fabrique pas d'attestations techniques ou de documents ; les valeurs documentaires doivent être établies et validées séparément par les responsables compétents.
- La publication des offres FENEK par les distributeurs est une étape distincte, non encore ajoutée à leur workflow : ne pas confondre SKU autorisé et offre publiée.
- Vérifier les workflows GitHub et Cloudflare sur le dernier commit, puis effectuer une recette réelle avec un administrateur autorisé.
