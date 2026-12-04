# Remplacement automatique du flux BTPH NextGen

Le workflow \`.github/workflows/ticker-daily-verified.yml\` se déclenche chaque jour à 06 h 37 UTC, ou à la demande.

## Fonctionnement

- \`scripts/refresh_btph_daily.py\` lit **deux rubriques officielles** APS « Habitat et Infrastructure » et « Développement » depuis GitHub Actions.
- Les URL des dépêches sont prises dans la rubrique ; le script ouvre ensuite chaque article APS et exige un **titre visible et une date de publication dans la page source**.
- Seuls les articles datés de moins de 17 jours sont acceptés ; la date d'expiration reste celle de publication + 21 jours, et non la date d'importation.
- Jusqu'à **15 articles APS** sont récupérés et vérifiés par exécution dans deux rubriques officielles (Habitat et Infrastructure ; Développement), sans doublons. Les **cinq plus récents** alimentent les cinq emplacements BTPH visibles. Le script ne modifie ni les deux cotations officielles ni l'actualité d'innovation.
- Les titres déjà approuvés et traduits restent en place si la page, la date et l'expiration n'ont pas changé.
- Pour les nouvelles entrées, le titre français exact est affiché en FR ; AR et EN affichent une mention explicite « titre APS en français » suivie du titre original. Aucun service de traduction imprécis ni clé API n'est utilisé.
- Si l'APS est indisponible, si la page n'a pas de date vérifiable, ou si moins de cinq articles convenables sont trouvés (même si l'objectif de 15 n'est pas atteint), **aucune modification n'est publiée**. Le contrôle d'expiration côté Astro et navigateur continue de masquer les nouvelles périmées.
- Les contrôles de sécurité, tests Python, build Astro et recette Chromium précèdent le commit automatique sur \`main\`. Cloudflare Pages déploie la nouvelle version selon son intégration GitHub existante.
- Les rapports privés \`.ci-artifacts/ticker-btph.json\` et \`.ci-artifacts/ticker-daily.json\` sont archivés 14 jours. Une issue GitHub est mise à jour si le renouvellement APS ne peut être assuré ou si des sujets arrivent à échéance.

## Test reproductible

\`python -m unittest tests/test_lot128_btph_auto_refresh.py -v\`

\`python scripts/refresh_btph_daily.py --dry-run --report .ci-artifacts/ticker-btph.json\`

La version publique ne contacte jamais les serveurs APS depuis le navigateur et ne transforme pas les articles en liens cliquables.

## Audit des 15 dépêches

Le rapport `ticker-btph.json` contient `target_verified: 15`, `verified` (nombre réellement vérifié), `verified_urls` (toutes les sources vérifiées), `selected_urls` (les cinq affichées) et `replaced`. Les 15 ne sont **pas une obligation de publication** : si la source n'en fournit que 8, le script en vérifie 8 et continue de conserver cinq titres affichés. La source officielle et la date sont contrôlées pour chaque dépêche.
