"""Commerce V1: enforce the applied site_distrib_* ERP-local module contract."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SQL = ROOT / "commerce/spec/site_distrib_v1_applied.sql"
DOC = ROOT / "docs/commerce/CAHIER_DES_CHARGES_V1.md"

TABLES = {
    "site_distrib_distributeurs", "site_distrib_membres",
    "site_distrib_autorisations_fenek", "site_distrib_autorisations_sku",
    "site_distrib_produits_tiers", "site_distrib_offres",
    "site_distrib_zones_livraison", "site_distrib_commandes",
    "site_distrib_lignes_commande", "site_distrib_contacts_commande",
    "site_distrib_evenements_commande", "site_distrib_propositions",
    "site_distrib_documents", "site_distrib_notifications",
    "site_distrib_synchros_catalogue",
}


class CommerceFoundationContract(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sql = SQL.read_text(encoding="utf-8")
        cls.doc = DOC.read_text(encoding="utf-8")

    def test_fifteen_tables_are_named_and_rls_protected(self):
        names = set(re.findall(r"create table public\.(site_distrib_[a-z_]+)\s*\(", self.sql))
        self.assertEqual(names, TABLES)
        self.assertEqual(self.sql.count("create table public.site_distrib_"), 15)
        self.assertIn("enable row level security", self.sql)
        for table in TABLES:
            self.assertIn("'" + table + "'", self.sql)
        self.assertIn("revoke all on table public.%I from public, anon, authenticated", self.sql)
        self.assertNotIn("grant usage on schema public", self.sql)
        self.assertNotIn("revoke all on all tables in schema public", self.sql)

    def test_existing_erp_products_are_referenced_not_recreated(self):
        self.assertIn("references public.site_produits(pf_id)", self.sql)
        self.assertIn("references public.sku_conditionnement(sku_id)", self.sql)
        self.assertIn("site_distrib_verifier_rattachement_sku", self.sql)
        for name in ("site_produits", "sku_conditionnement", "produits", "clients", "commandes_ventes"):
            self.assertNotRegex(self.sql, rf"(?im)^\s*(?:create|alter|drop|truncate)\s+table\s+(?:if exists\s+)?public\.{name}\b")
        self.assertNotIn("create schema if not exists commerce", self.sql)
        self.assertNotIn("public.commerce_", self.sql)

    def test_cross_tenant_foreign_keys_and_commercial_gates(self):
        for token in (
            "foreign key (order_id, distributor_id)",
            "foreign key (offer_id, distributor_id)",
            "foreign key (custom_product_id, distributor_id)",
            "site_distrib_guard_offer_publication",
            "a_sku.sale_authorized and a_fenek.sale_authorized",
            "sku.actif, '')) = 'OUI'",
            "p.produit_reel_confirme and p.publie",
            "p.statut_technique = 'valide'",
            "p.fiche_technique_validee and p.fds_validee",
            "m.user_id = (select auth.uid())",
            "with check (exists",
            "site_distrib_lignes_immuables",
            "site_distrib_evenements_immuables",
            "tracking_token_hash",
        ):
            self.assertIn(token, self.sql, token)
        self.assertNotIn("security definer", self.sql.lower())

    def test_distributor_cannot_change_publication_or_tenant_key(self):
        match = re.search(
            r"grant update \((.*?)\)\s*on public\.site_distrib_offres to authenticated;",
            self.sql, re.S | re.I,
        )
        self.assertIsNotNone(match)
        for blocked in ("publication_status", "distributor_id", "fenek_sku_id", "custom_product_id"):
            self.assertNotIn(blocked, match.group(1))

    def test_exact_erp_project_and_no_web_ordering_are_documented(self):
        self.assertIn("projet Supabase ERP existant", self.doc)
        self.assertIn("15 tables", self.doc)
        self.assertIn("3 entreprises distinctes", self.doc)
        self.assertIn("FR / AR RTL / EN", self.doc)
        self.assertIn("Aucune écriture inverse", self.doc)
        self.assertIn("Ne pas rejouer manuellement ce SQL", self.doc)


if __name__ == "__main__":
    unittest.main()
