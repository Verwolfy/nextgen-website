"""Automatic official APS BTPH ticker renewal, fail-closed and idempotent."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("refresh_btph_daily", ROOT / "scripts/refresh_btph_daily.py")
btph = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(btph)


def sample(index: int, when: str = "vendredi 04 décembre 2026", category: str = "economie/habitat-et-infrastructure") -> dict[str, str]:
    url = f"https://www.aps.dz/fr/{category}/mxabc{index:03d}-projet-routier-regional"
    html = f"<html><main><article><h1>Travaux de modernisation du réseau routier régional numéro {index}</h1><p>{when}</p><p>ALGER - Les travaux sont suivis.</p></article></main></html>"
    return {"url": url, "html": html}


class SafeBTPhAutomation(unittest.TestCase):
    def test_listing_extract_links_and_duplicates(self):
        a, b = sample(1), sample(2)
        listing = f'<a href="{a["url"][len("https://www.aps.dz"):]}">A</a><a href="{a["url"]}">A</a><a href="{b["url"]}">B</a>'
        self.assertEqual(btph.extract_urls(listing), [a["url"], b["url"]])

    def test_collects_up_to_15_articles_across_two_official_categories(self):
        from datetime import date
        class Response:
            def __init__(self, url, text):
                self.url, self.text = url, text
            def raise_for_status(self):
                pass
        categories = btph.CATEGORY_URLS
        articles = [sample(i, category=("economie/habitat-et-infrastructure" if i <= 12 else "algerie/developpement")) for i in range(1, 25)]
        mapping = {v["url"]: v["html"] for v in articles}
        for category in categories:
            links = [item for item in articles if item["url"].startswith(category + "/")]
            mapping[category] = "<main>" + "".join(
                f'<a href="{v["url"]}">Voir plus</a>' for v in links
            ) + "</main>"
        calls = []
        def get(url, **kwargs):
            calls.append(url)
            return Response(url, mapping[url])
        found = btph.fetch_verified_articles(date(2026, 12, 4), get=get)
        self.assertEqual(len(found), 15)
        self.assertEqual(len({x["id"] for x in found}), 15)
        self.assertEqual(calls[:2], list(categories))
        self.assertTrue(any("/algerie/developpement/" in x["sourceUrl"] for x in found))
        self.assertTrue(all(x["published"] == "2026-12-04" for x in found))

    def test_15_verified_sources_keep_five_visible_and_audit_all(self):
        from argparse import Namespace
        with tempfile.TemporaryDirectory() as folder:
            db = Path(folder) / "ticker.ts"
            initial = (ROOT / "src/data/nextgen-ticker.ts").read_text(encoding="utf-8")
            db.write_text(initial, encoding="utf-8")
            fixture = Path(folder) / "fifteen.json"
            fixture.write_text(json.dumps({"articles": [sample(i, category=("economie/habitat-et-infrastructure" if i <= 12 else "algerie/developpement")) for i in range(1, 16)]}), encoding="utf-8")
            report = Path(folder) / "report.json"
            args = Namespace(today="2026-12-04", fixture=str(fixture), dry_run=False, report=str(report))
            with patch.object(btph, "TICKER", db):
                self.assertEqual(btph.run(args), 0)
            audit = json.loads(report.read_text(encoding="utf-8"))
            self.assertEqual(audit["target_verified"], 15)
            self.assertEqual(audit["verified"], 15)
            self.assertEqual(len(audit["verified_urls"]), 15)
            self.assertEqual(len(audit["selected_urls"]), 5)
            new = db.read_text(encoding="utf-8")
            self.assertEqual(new.count("category:'btph'"), 5)
            self.assertEqual(new.count("category:'economy'"), 2)
            self.assertEqual(new.count("category:'innovation'"), 1)

    def test_article_date_and_source_validation(self):
        from datetime import date
        record = sample(1)
        result = btph.parse_aps_article(record["html"], record["url"], date(2026, 12, 4))
        self.assertEqual(result["published"], "2026-12-04")
        self.assertEqual(result["expires"], "2026-12-25")
        for bad in ("vendredi 05 décembre 2026", "mardi 01 septembre 2026"):
            with self.assertRaises(ValueError):
                btph.parse_aps_article(sample(1, when=bad)["html"], record["url"], date(2026, 12, 4))
        with self.assertRaises(ValueError):
            btph.parse_aps_article(record["html"], "https://example.com/fr/fake", date(2026, 12, 4))

    def test_atomic_rewrite_preserves_fx_and_innovation_and_transparency(self):
        from datetime import date
        current = (ROOT / "src/data/nextgen-ticker.ts").read_text(encoding="utf-8")
        data = [btph.parse_aps_article(sample(i)["html"], sample(i)["url"], date(2026, 12, 4)) for i in range(1, 6)]
        edited, replaced = btph.rewrite_btph(current, data, date(2026, 12, 4))
        self.assertEqual(replaced, 5)
        self.assertEqual(edited.count("category:'btph'"), 5)
        self.assertEqual(edited.count("category:'economy'"), 2)
        self.assertEqual(edited.count("category:'innovation'"), 1)
        self.assertIn("عنوان وكالة الأنباء الجزائرية بالفرنسية:", edited)
        self.assertIn("APS headline in French:", edited)
        self.assertIn("id:'eur-dzd'", edited)
        again, count = btph.rewrite_btph(edited, data, date(2026, 12, 4))
        self.assertEqual(again, edited)
        self.assertEqual(count, 0)

    def test_insufficient_sources_never_mutate_register(self):
        from argparse import Namespace
        with tempfile.TemporaryDirectory() as folder:
            db = Path(folder) / "ticker.ts"
            initial = (ROOT / "src/data/nextgen-ticker.ts").read_text(encoding="utf-8")
            db.write_text(initial, encoding="utf-8")
            fixture = Path(folder) / "few.json"
            fixture.write_text(json.dumps({"articles": [sample(1)]}), encoding="utf-8")
            report = Path(folder) / "report.json"
            args = Namespace(today="2026-12-04", fixture=str(fixture), dry_run=False, report=str(report))
            with patch.object(btph, "TICKER", db):
                self.assertEqual(btph.run(args), 0)
            self.assertEqual(db.read_text(encoding="utf-8"), initial)
            self.assertEqual(json.loads(report.read_text(encoding="utf-8"))["status"], "insufficient_sources")

    def test_no_visitor_fetch_in_astros(self):
        component = (ROOT / "src/components/HeroWelcomeVideo.astro").read_text(encoding="utf-8")
        self.assertNotIn("fetch(", component)
        self.assertIn("freshItems = ticker.items.filter", component)


if __name__ == "__main__":
    unittest.main()
