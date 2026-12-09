# NextGen — Incident d'invitation Supabase Auth

**Date : 2026-12-09.**

## Symptôme

L'interface `/fr/admin/reseau/` affichait « Opération refusée » après
« Envoyer une invitation ». Le courriel pouvait pourtant avoir été envoyé,
puisque l'API réalisait deux étapes indépendantes :

1. Supabase Auth `POST /auth/v1/invite` : crée et invite le compte.
2. PostgREST `site_distrib_admin_lier_invitation` : vérifie l'identité et
   l'entreprise, associe le rôle et journalise l'opération.

Les journaux PostgreSQL montraient `permission denied for table users`
à l'étape 2. L'ancienne fonction invoker consultait `auth.users` sous
`service_role` sans disposer des droits de lecture du schéma Auth.

## Correction appliquée à la base

Migration Supabase : `site_distrib_invite_auth_read_secure_v2`.

La fonction existante
`public.site_distrib_admin_lier_invitation(uuid,uuid,text,uuid,text)`
est désormais `SECURITY DEFINER`, détenue par `postgres`, avec
`search_path` fixé à la chaîne vide. **EXECUTE est refusé à PUBLIC,
`anon` et `authenticated` ; seul `service_role` peut appeler
cette fonction via l'API.**

Le corps du RPC vérifie toujours :
- un administrateur réseau actif comme auteur ;
- un distributeur approuvé et visible ;
- la concordance entre identifiant et e-mail dans `auth.users` ;
- le rôle membre autorisé ;
- l'écriture atomique du membre, de l'invitation et du journal.

Aucun accès général à `auth.users` n'a été accordé à `service_role`.
Les autres fonctions et politiques RLS n'ont pas été modifiées.

## Reprise sans invitation en double

Pour un envoi de courriel déjà réussi mais une liaison échouée, ne
pas renvoyer `POST /invite` (le compte peut déjà exister).
Rattacher l'identité existante **par le RPC contrôlé**, après vérification
de l'identité Auth invitée et de l'entreprise approuvée.
Le destinataire doit accepter le lien et choisir son mot de passe :
aucun mot de passe ne doit être créé ou transmis par l'administrateur.

Le formulaire administrateur distingue désormais `INVITATION_NOT_SENT`
et `INVITATION_RECONCILIATION_REQUIRED` pour éviter les renvois en double.

## Vérifications

À confirmer à chaque changement :
- compte invité exactement une fois, invitation au bon distributeur ;
- rôle métier `owner` ou autre rôle choisi, membership actif ;
- événement `member_invited` dans le journal ;
- avant validation de l'invitation, `email_confirmed_at` reste vide ;
- après validation, activation du mot de passe et connexion à l'espace
  distributeur uniquement dans son entreprise.
