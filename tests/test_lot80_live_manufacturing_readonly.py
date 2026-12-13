"""Offline tests for read-only verification of approved manufacturing artwork."""
import unittest
from pathlib import Path
from unittest.mock import patch
ROOT = Path(__file__).resolve().parents[1]
from scripts import check_public_manufacturing_approach as live

class LiveManufacturingApproachAudit(unittest.TestCase):
    def test_fixed_origin_and_trilingual_copy(self):
        self.assertEqual(live.ORIGIN, "https://nextgen-buildingsolutions.com")
        self.assertEqual(set(live.PAGES), {"fr", "ar", "en"})
        self.assertEqual(live.ASSETS, ("industrial-nextgen-scenes.avif",))
        self.assertEqual(len(live.SECTION_MARKERS), 5)
        code = (ROOT / "scripts/check_public_manufacturing_approach.py").read_text(encoding="utf-8")
        for unsafe in ("wrangler", "subprocess", "SUPABASE_SERVICE_ROLE_KEY"):
            self.assertNotIn(unsafe, code)
        self.assertIn("deployment_performed", code)
        self.assertIn("release_commit_exactly_verified", code)

    def test_current_pages_and_exact_asset_bytes_pass(self):
        def fake(url):
            for lang, markers in live.PAGES.items():
                if f"/{lang}/a-propos/" in url:
                    markup = " ".join(markers + live.SECTION_MARKERS)
                    markup += ' <meta name="robots" content="index,follow">'
                    return ({"status": 200, "oversized": False}, markup.encode("utf-8"))
            for name in live.ASSETS:
                if "/" + name + "?" in url:
                    return ({"status": 200, "oversized": False},
                            (ROOT / "public/images/illustrations/approche" / name).read_bytes())
            raise AssertionError("Unexpected external request: " + url)
        with patch.object(live, "inspect_url", side_effect=fake) as fetch:
            result = live.audit_once()
        self.assertEqual(fetch.call_count, 4)
        self.assertTrue(result["new_industrial_section_verified"])
        self.assertTrue(result["assets"][0]["sha256_matches_source"])
        self.assertFalse(result["release_commit_exactly_verified"])
        self.assertTrue(result["read_only"])
        self.assertFalse(result["deployment_performed"])

    def test_old_page_does_not_download_artwork_or_pass(self):
        with patch.object(live, "inspect_url", return_value=({"status": 200}, b"old content")) as fetch:
            result = live.audit_once()
        self.assertFalse(result["new_industrial_section_verified"])
        self.assertEqual(fetch.call_count, 3)
        self.assertEqual(result["assets"], [])

    def test_redirect_does_not_claim_public_release(self):
        with patch.object(live, "inspect_url", return_value=({"status": 302}, b"")):
            result = live.audit_once()
        self.assertFalse(result["new_industrial_section_verified"])
        self.assertEqual({p["http"] for p in result["pages"]}, {302})

if __name__ == "__main__":
    unittest.main()
