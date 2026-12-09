# NextGen — Activation du premier distributeur réel

**État vérifié le 9 décembre 2026.** ETS BENAMARA & FILS (slug `ets-benamara-fils`) est approuvé et visible dans `public.site_distrib_distributeurs`. L'annuaire public le présente déjà. Aucun compte membre ni offre n'a encore été créé.

## Parcours recommandé : aucun UUID ni mot de passe partagé

1. Administrateur réseau : ouvrir `/fr/admin/reseau/` et sélectionner **ETS BENAMARA & FILS**.
2. Dans **Activer un accès distributeur**, renseigner **l'adresse e-mail professionnelle réelle** et choisir le rôle **owner** (responsable) pour le premier contact de l'entreprise.
3. Cliquer explicitement sur **Envoyer une invitation** puis confirmer l'adresse et l'entreprise.
4. La fonction `POST /api/site-distrib/admin/invite` est protégée par l'authentification network_admin, le contrôle d'origine, la limitation de débit et la vérification que le distributeur est approuvé et visible. L'e-mail n'est jamais envoyé au simple chargement de la page.
5. Supabase Auth envoie l'e-mail d'invitation. Le lien revient vers la Site URL `https://nextgen-buildingsolutions.com/fr/` configurée précédemment. La page française reconnaît le fragment `type=invite` et redirige vers `/fr/espace-distributeur/activation/`, qui définit le mot de passe via un jeton Auth personnel.
6. Supabase confirme l'adresse, l'identité Auth et la correspondance de l'e-mail avec le UUID avant de lier le membre dans `site_distrib_membres` à l'aide de la RPC contrôlée. L'utilisateur se connecte ensuite à `/fr/espace-distributeur/` et voit uniquement sa société.
7. Si une ancienne identité Supabase Auth a déjà été invitée et confirmée, l'association manuelle par email+UUID reste accessible sous **Option avancée**. Ne jamais créer d'utilisateur fictif.

## Contrôles de sécurité et de publication

- Les clés secrètes Supabase demeurent exclusivement côté serveur Cloudflare, hors du HTML et du JavaScript public.
- Le rôle de membre `owner` ne donne **jamais** de droits `network_admin`.
- La liaison et le journal sont atomiques ; l'absence de compte ou de correspondance email/UUID interdit l'association.
- L'envoi d'e-mail requiert les deux variables serveur `NEXTGEN_DISTRIB_AUTO_INVITES_ENABLED=true` et `NEXTGEN_DISTRIB_INVITE_ACTIVATION_ENABLED=true`; la page d'activation nécessite `NEXTGEN_DISTRIB_INVITE_BUILD=true`.
- L'offre FENEK, les prix, les stocks, les commandes et la facturation sont des processus distincts. L'approbation de l'entreprise n'enclenche aucune vente ni publication automatique.
- Le lien d'invitation est personnel, temporaire et ne doit pas être envoyé dans un chat.
- Si l'invitation est refusée ou le lien a expiré, vérifier les journaux d'administration et l'identité Auth avant une nouvelle tentative.

## Recette avant activité commerciale

- Vérifier la réception de l'e-mail réel, la redirection depuis la Site URL, la définition du mot de passe, la connexion et l'accès isolé à une entreprise.
- Vérifier qu'un autre utilisateur non rattaché est refusé.
- Ne pas publier de produits non validés, ni activer commandes, paiements ou livraison sans recette métier séparée.
