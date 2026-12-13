# FDS FENEK — lot 3 : mentions réutilisables sans essais de formulation

Date : 13 décembre 2026. Dépôt `Verwolfy/nextgen-website` **public** selon décision du propriétaire. Ne pas utiliser TinyFish.

## 50 dossiers réanalysés — principe
Les brouillons `supports/fds/dossiers-travail/*.md` (50 références) utilisent déjà les 16 rubriques. Les données techniques FENEK non établies ne doivent pas être remplacées par les valeurs, classification, pictogrammes, mentions H/P ou EPI des produits concurrents.

Un socle de rédaction commun est désormais stocké dans `supports/fds/mentions-standards-reutilisables.json`, avec exactement 16 entrées et des types explicites :
- `documentable` : section 1, identification fournisseur NextGen établie par les documents commerciaux ; section 16, statut du dossier/sources/révision.
- `precaution_generale` : sections 4, 6, 7, 8, 13, organisation de prévention générique **non substitutive** aux consignes de sécurité définitives.
- `reserve` : sections 2, 3, 5, 9, 10, 11, 12, 14, 15, rappels des données manquantes et des méthodes de qualification, sans conclusions infondées.

## Contenu standard réutilisable ajouté
1. Identité commerciale et coordonnées de contact du site ; adresse légale et téléphone d'urgence non inventés.
2. Classification et éléments SGH laissés indéterminés, sans pictogrammes.
3. Nomenclature de composition à établir à partir du dossier matière première.
4. Organisation de l'assistance, sans protocole de premiers secours propre au produit.
5. Méthode d'évaluation du risque incendie, sans présumer une absence de risque.
6. Gestion des intervenants et organisation de la collecte, sans procédure chimique risquée.
7. Hygiène et traçabilité des lots/contenants, sans températures de stockage inventées.
8. Réduction générale des expositions ; choix précis des EPI laissé à l'évaluation.
9. Liste des propriétés à mesurer, sans chiffre fabriqué.
10. Stabilité et incompatibilités à déterminer.
11. Propriétés toxicologiques non déterminées.
12. Propriétés écologiques non déterminées.
13. Principes de collecte et choix de filière après caractérisation réelle.
14. Classement transport non déterminé (pas de « non réglementé » par défaut).
15. Référence à la structure REACH 2020/878 seulement ; pas de présomption de conformité algérienne.
16. Révisions, sources comparatives, signatures et statut « brouillon » clairement séparés.

## Implémentation
- `scripts/render_fenek_fds_drafts.py` lit les 16 mentions et les ajoute au rendu de chaque référence, sous le libellé « Socle rédactionnel commun ».
- Les encadrés HSE individualisés en sections 3, 8 et 9 restent présents via `supports/fds/matrice-hse-50.json`.
- La charte graphique du générateur n'est pas refondue dans ce lot (seuls des encadrés de contenu s'ajoutent).
- `.github/workflows/fenek-fds-drafts.yml` vérifie que 50 HTML/PDF sont produits et que chaque HTML a 16 encadrés communs.
- `tests/test_fds_document_workflow.py` contrôle l'absence de formule/classement confirmé.
- Aucun champ `fds_validee` ERP modifié, aucune publication officielle sur Cloudflare.

## Sources de méthode
- Règlement UE 2020/878, annexe II (structure et sous-rubriques des FDS) : https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32020R0878
- Guide ECHA FDS : https://echa.europa.eu/documents/10162/2324906/sds_en.pdf/01c29e23-2cbe-49c0-aca7-72f22e101e20
- Guide OSHA FDS : https://www.osha.gov/sites/default/files/publications/OSHA3514.pdf

## Suite technique
Pour émettre des FDS utilisables par des tiers, il faut encore les compositions réelles, les FDS des matières premières, les classifications et protections par mélange, les données de transport et toxicologie, les coordonnées d'urgence, la conformité locale, les traductions et la validation HSE. Les passages communs ajoutés doivent être revus avant émission : « sans besoin de résultats d'essais » ne signifie pas « dispensé d'approbation documentaire ».
