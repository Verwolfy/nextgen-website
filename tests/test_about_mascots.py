"""Approved NextGen industrial story: artwork, responsive and FR/AR/EN copy."""
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
COMPONENT = ROOT / "src/components/AboutStory.astro"
EDITORIAL = ROOT / "src/data/editorial.ts"
SCENE = ROOT / "public/images/illustrations/approche/industrial-nextgen-scenes.avif"
ORIGINAL_MASCOTS = ROOT / "public/images/Nexo-Geno.webp"

class ApprovedIndustrialApproach(unittest.TestCase):
    def test_approved_scenic_asset_is_local_small_and_original_retained(self):
        source = COMPONENT.read_text(encoding="utf-8")
        self.assertTrue(SCENE.is_file())
        self.assertTrue(ORIGINAL_MASCOTS.is_file())
        self.assertGreater(SCENE.stat().st_size, 5000)
        self.assertLess(SCENE.stat().st_size, 60000)
        self.assertIn("/images/illustrations/approche/industrial-nextgen-scenes.avif", source)
        self.assertIn("industrial-scene__slice--1", source)
        self.assertIn("industrial-scene__slice--2", source)
        self.assertIn("industrial-scene__slice--3", source)
        self.assertIn("industrial-step__image--", source)
        self.assertIn("background-size:300% auto", source)
        self.assertIn("aspect-ratio:450/306", source)
        self.assertIn("aspect-ratio:1350/306;min-height:0", source)
        self.assertNotIn("height:180px", source)
        self.assertNotIn(".industrial-step__image{height:145px}", source)
        self.assertNotIn("background-size:300% 100%", source)
        self.assertNotIn("journey-landscape__mascots", source)
        self.assertNotIn("industrial-mascot--", source)

    def test_three_editable_steps_and_brand_agnostic_copy(self):
        source = COMPONENT.read_text(encoding="utf-8")
        editorial = EDITORIAL.read_text(encoding="utf-8")
        self.assertIn("edit.aboutSteps.map((step,index)", source)
        self.assertIn("edit.aboutDetails[index]", source)
        self.assertIn("edit.aboutHighlights[index].map(tag", source)
        self.assertIn("edit.aboutCta", source)
        self.assertIn("edit.aboutNotice", source)
        self.assertIn('href={\'/\'+lang+\'/contact/\'}', source)
        self.assertIn("industrial-cta__button", source)
        for mascot in ("Nexo", "Geno", "نيكسو", "جينو"):
            self.assertNotIn(mascot, source, "Mascot names must not appear in section text")
        for lang in ("fr:", "ar:", "en:"):
            self.assertIn(lang, source)
        for label in ("Concevoir pour le terrain", "Produire avec méthode", "Distribuer et accompagner"):
            self.assertIn(label, editorial)

    def test_accessibility_mobile_rtl_and_read_only(self):
        source = COMPONENT.read_text(encoding="utf-8")
        for marker in (
            'aria-labelledby="industrial-approach-heading"',
            "industrial-scene__route", "industrial-step__tags",
            "industrial-cta__button:focus-visible", "grid-template-columns:repeat(3",
            "grid-template-columns:1fr", 'dir="rtl"',
            "prefers-reduced-motion:reduce",
        ):
            self.assertIn(marker, source)
        self.assertNotIn("<script", source)
        self.assertNotIn("<form", source)
        self.assertNotIn("fetch(", source)
        self.assertNotIn("fonts.googleapis.com", source)
        self.assertNotIn("position:fixed", source)

if __name__ == "__main__":
    unittest.main()
