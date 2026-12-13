# NextGen — Aperçu privé des boutiques depuis Admin / Réseau

Date : 13 décembre 2026. Branche : `main`.

## Parcours
1. Administrateur ou lecteur réseau autorisé : connexion sur `/{lang}/admin/reseau/`.
2. Dans **Distributeurs**, cliquer sur **Aperçu privé** à côté de n'importe quelle société (pending, approved, suspended ou rejected), ou sélectionner une société puis **Aperçu privé de la boutique**.
3. Le panneau affiche le nom, le profil graphique (logo, couverture), l'adresse, la présentation et le téléphone, les brouillons FENEK et les produits tiers en cours de préparation avec photos privées, tarifs et stock.
4. **Fermer l'aperçu** revient au tableau de bord. Changer de distributeur, quitter la session ou recharger la page détruit la vue et libère les URLs temporaires des médias.
5. Si la boutique est approuvée et visible, **Voir la boutique publique** reste accessible séparément. Les visiteurs voient uniquement les contenus autorisés par les APIs publiques.

## Sécurité
- `GET /api/site-distrib/admin/store-preview?distributor_id=UUID` passe par `adminContext`, la session Supabase et le rôle réseau actifs, avec validation UUID et filtrage systématique par distributeur.
- Route strictement GET, données non mises en cache côté client, aucune écriture, commande, publication ni usurpation de session.
- Médias privés demandés via l'API `/api/site-distrib/media?visibility=admin` avec authentification administrateur. Les blobs locaux sont révoqués à la fermeture.
- FR, AR (RTL), EN. Tests statiques intégrés à `npm run test:distributors`.

## Recette de production à finaliser
- Attendre la réussite des workflows GitHub `NextGen Astro build + security checks` et `NextGen Distributeurs - recette privée des 12 écrans`.
- Vérifier avec un compte `network_admin` et `network_viewer`, un distributeur en brouillon, un approuvé et un suspendu.
- Vérifier le refus sans jeton, après expiration, avec UUID invalide et après révocation.
- Vérifier le rendu visuel et les médias dans les trois langues sur le domaine Cloudflare Pages.
- Aucun changement de base de données ERP n'a été requis.
