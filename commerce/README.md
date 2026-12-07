# Commerce NextGen — Lot 1 préparatoire

Aucun compte, aucune commande et aucun endpoint public activé.

- Cahier des charges : docs/commerce/CAHIER_DES_CHARGES_V1.md
- Modèle SQL à vérifier : commerce/spec/commerce_v1_draft.sql
- Contrat de sécurité statique : tests/test_commerce_v1_contract.py

Le futur espace distributeurs nécessitera un **projet Supabase Commerce distinct du projet ERP**, une API Cloudflare Worker sécurisée, des tests PostgreSQL/RLS avec de vraies sessions et une revue légale avant l'ouverture des commandes.

Le fichier SQL n'est pas une migration officielle et **ne doit pas être appliqué à l'ERP**.
