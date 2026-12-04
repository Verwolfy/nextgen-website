"""Guard the published illustrated application journeys against obsolete draft notices."""
from pathlib import Path
import json
import unittest

ROOT = Path(__file__).resolve().parents[1]
APPROVED_COMPONENT = ROOT / "src/components/FenekApplicationGuide.astro"
TECHNICAL_PAGE = ROOT / "src/components/FenekPrintApplicationPage.astro"
BANNED = (
    "Schéma indicatif. Consulter la FT et la FDS FENEK approuvées avant toute application.",
    "Schéma indicatif.",
    "Indicative diagram. Consult the approved FENEK TDS and SDS before application.",
    "Indicative diagram.",
)


class IllustratedApplicationPolish(unittest.TestCase):
    def test_no_draft_notice_in_application_templates(self):
        for path in (APPROVED_COMPONENT, TECHNICAL_PAGE):
            text = path.read_text(encoding="utf-8")
            for sentence in BANNED:
                self.assertNotIn(sentence, text, (path, sentence))
            self.assertNotIn("Schéma indicatif", text)
        component = APPROVED_COMPONENT.read_text(encoding="utf-8")
        self.assertIn("Parcours illustré de mise en œuvre", component)
        self.assertIn("applicationContextFor(product.code,lang)", component)

    def test_no_repeated_draft_captions_in_50_source_manuals(self):
        source = ROOT / "src/data/fenek-v3-manuals.json"
        manuals = json.loads(source.read_text(encoding="utf-8"))
        self.assertEqual(len(manuals), 50)
        for product in manuals:
            self.assertEqual(len(product["steps"]), 6, product["code"])
            for scene in product["steps"]:
                for lang in ("fr", "ar", "en"):
                    self.assertEqual(scene["description"][lang], "",
                                     (product["code"], scene["image"], lang))

    def test_no_draft_caption_in_storyboard_data(self):
        path = ROOT / "docs/LOT195_198_39_PRODUITS_234_SCENES_STORYBOARDS_20261113.json"
        records = json.loads(path.read_text(encoding="utf-8"))
        self.assertEqual(len(records["products"]), 39)
        for product in records["products"]:
            for scene in product["scenes"]:
                for lang in ("fr", "ar", "en"):
                    self.assertEqual(scene["sourceDescriptions"][lang], "",
                                     (product["code"], scene["scene"], lang))

    def test_no_obsolete_notice_in_generated_pages(self):
        dist = ROOT / "dist"
        if not dist.is_dir():
            self.skipTest("The site must be built before checking generated pages")
        for lang in ("fr", "ar", "en"):
            docs = dist / lang / "documentation"
            self.assertTrue(docs.is_dir(), docs)
            pages = list(docs.rglob("index.html"))
            self.assertGreaterEqual(len(pages), 50, (lang, len(pages)))
            for path in pages:
                text = path.read_text(encoding="utf-8")
                for sentence in BANNED:
                    self.assertNotIn(sentence, text, (path, sentence))


if __name__ == "__main__":
    unittest.main()
