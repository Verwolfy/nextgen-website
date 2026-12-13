# FDS FENEK — Politique de confidentialité (dépôt PUBLIC)

Date : 13 décembre 2026.

Les **dossiers de travail** FDS FENEK ne doivent plus être hébergés dans ce dépôt public ni dans les pages Cloudflare, ni dans un artefact d'action GitHub de ce dépôt.

- Dépôt privé d'instruction HSE : `Verwolfy/ng-formulation`, dossier `sds/`.
- 50 dossiers migrés, avec générateur, catalogue source, logo et matrice d'audit. Aucun fichier de travail à publier sans validation HSE et réglementaire.
- Les 56 anciens fichiers `supports/fds/`, le générateur de PDF et le workflow GitHub public ont été retirés de la branche `main` dans le commit `d813277`.
- Ancien artefact GitHub Actions public ID `16692534956` supprimé le 13 décembre 2026 par le workflow ponctuel `Security - remove legacy public FDS artifact`, run `49155180761` : succès ; la liste des artefacts du run de génération public est vide. Workflow de suppression ponctuel ensuite retiré.
- Contrôle fail-closed `scripts/check_fds_confidentiality.mjs` exécuté avant et après `astro build`. Il empêche la diffusion de fichiers FDS internes dans les assets `public/` et `dist/`, et bloque les sources sous les répertoires publics interdits.
- Vérification `NextGen Astro build + security checks` réussie sur le commit `1894029` : https://github.com/Verwolfy/nextgen-website/actions/runs/49155286450

## Limite résiduelle importante

Les FDS ajoutées à un dépôt historiquement public peuvent rester accessibles par les anciens SHA/commits/forks ou caches. **La suppression de la branche `main` ne purge pas l'historique Git.** Une confidentialité historique stricte exige de traiter l'historique du dépôt avec une opération de purge coordonnée (ou de le rendre privé), après évaluation des effets sur GitHub Actions, Cloudflare et les copies locales. Cette action n'a pas été réalisée automatiquement car elle modifie l'historique de l'ensemble du projet.

## Interdictions

1. Ne pas recopier les FDS du dépôt privé vers `public/`, `dist/`, `src/`, `supports/fds/` ni dans les scripts du site.
2. Ne pas fournir de lien direct public, QR ou API de téléchargement avant émission réelle des FDS.
3. Ne pas définir `fds_validee=true` dans `site_produits` à partir des dossiers préparatoires.
4. Ne pas assimiler les fiches des concurrents à une classification FENEK.
