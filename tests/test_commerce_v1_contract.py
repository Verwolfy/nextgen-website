"""Commerce V1: static test of the UNAPPLIED multi-tenant security blueprint."""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
SQL = ROOT / "commerce/spec/commerce_v1_draft.sql"
DOC = ROOT / "docs/commerce/CAHIER_DES_CHARGES_V1.md"


class CommerceFoundationContract(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sql = SQL.read_text(encoding="utf-8")
        cls.doc = DOC.read_text(encoding="utf-8")

    def test_fifteen_tables_protected_by_rls(self):
        tables = re.findall(r"create table commerce\.([a-z_]+)\s*\(", self.sql)
        self.assertEqual(len(tables), 15)
        self.assertEqual(len(tables), len(set(tables)))
        self.assertIn("enable row level security", self.sql)
        for table in tables:
            self.assertIn("'" + table + "'", self.sql)
        self.assertIn(
            "revoke all on all tables in schema commerce from public, anon, authenticated",
            self.sql.lower(),
        )
        self.assertNotIn("grant usage on schema commerce to anon", self.sql.lower())

    def test_reference_and_cross_seller_guards(self):
        for token in (
            "foreign key (order_id, distributor_id)",
            "foreign key (offer_id, distributor_id)",
            "foreign key (custom_product_id, distributor_id)",
            "source_pf_id text primary key",
            "source_sku_id text primary key",
            "fenek_sku_id is null) <> (custom_product_id is null",
            "source_confirmed and technical_approved and commercial_approved",
            "guard_offer_publication",
            "not sale_authorized or active",
            "m.user_id = (select auth.uid())",
            "with check (exists",
            "order_items_immutable",
            "order_events_immutable",
            "tracking_token_hash",
        ):
            self.assertIn(token, self.sql)
        self.assertNotIn("security definer", self.sql.lower())

    def test_direct_seller_update_cannot_reassign_or_publish(self):
        grant = re.search(
            r"grant update \((.*?)\)\s*on commerce\.seller_offers to authenticated;",
            self.sql, re.S | re.I,
        )
        self.assertIsNotNone(grant)
        for forbidden in ("publication_status", "distributor_id", "fenek_sku_id",
                          "custom_product_id", "source_pf_id"):
            self.assertNotIn(forbidden, grant.group(1))

    def test_production_is_never_activated_by_blueprint(self):
        self.assertIn("NON APPLIQUEE", self.sql)
        self.assertIn("NOUVEAU projet Supabase Commerce", self.sql)
        self.assertIn("50 produits actuellement en brouillon", self.doc)
        self.assertIn("Aucune écriture inverse", self.doc)
        self.assertIn("3 entreprises distinctes", self.doc)
        self.assertIn("FR / AR RTL / EN", self.doc)
        self.assertIn("NE PAS EXÉCUTER", self.doc)
        self.assertNotIn("SUPABASE_SERVICE_ROLE_KEY=", self.doc)


if __name__ == "__main__":
    unittest.main()
