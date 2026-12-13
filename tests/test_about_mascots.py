"""Nexo & Geno: three-stage professional industrial storytelling, trilingual, safe."""
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
COMPONENT = ROOT / "src/components/AboutStory.astro"
EDITORIAL = ROOT / "src/data/editorial.ts"
SOURCE = ROOT / "public/images/Nexo-Geno.webp"

class NexoGenoIndustrialIntegration(unittest.TestCase):
    def test_official_assets_reused_without_replacement(self):
        source = COMPONENT.read_text(encoding="utf-8")
        self.assertTrue(SOURCE.is_file())
        self.assertGreater(SOURCE.stat().st_size, 1000)
        self.assertLess(SOURCE.stat().st_size, 125000, "Keep mascot images lightweight")
        self.assertIn("src=\"/images/Nexo-Geno.webp\"", source)
        self.assertIn('class="journey-landscape__mascots"', source)
        self.assertIn('class="journey-landscape__route"', source)
        self.assertIn('journey-landscape__scene--', source)
        self.assertIn("mix-blend-mode:multiply", source)
        self.assertIn("mask-image:", source)
        self.assertIn("journey-steps::before", source)
        self.assertIn("grid-template-columns:repeat(3", source)
        self.assertIn("grid-template-columns:1fr", source)
        self.assertNotIn("industrial-mascot--", source)
        self.assertNotIn("industrial-ambassadors-picture", source)
        for stage in ("01-concevoir.svg", "02-produire.svg", "03-distribuer.svg"):
            self.assertIn(stage, source)
        self.assertIn('loading="lazy"', source)
        self.assertIn('decoding="async"', source)

    def test_ambassadors_localized_and_role_specific(self):
        source = COMPONENT.read_text(encoding="utf-8")
        for role in (
            "Nexo · Expertise technique", "Nexo & Geno · Maîtrise industrielle",
            "Geno · Proximité chantier",
            "نيكسو · الخبرة التقنية", "جينو · مرافقة الورشات",
            "Nexo · Technical expertise", "Geno · Jobsite support",
        ):
            self.assertIn(role, source)
        self.assertIn("voice.roles[index]", source)
        self.assertIn("journey-landscape__route", source)
        self.assertIn("journey-landscape__mark--start", source)
        self.assertIn("journey-landscape__mark--middle", source)
        self.assertIn("journey-landscape__mark--end", source)
        self.assertIn("edit.aboutSteps.map((step,index)", source)
        self.assertIn("edit.aboutHighlights[index].slice(0,2)", source)
        self.assertIn("edit.aboutNotice", source)
        self.assertIn("<details", source)
        self.assertIn("prefers-reduced-motion:reduce", source)
        self.assertIn('dir="rtl"', source)
        self.assertNotIn("https://fonts.googleapis.com", source)
        self.assertNotIn("<script", source)

    def test_usable_ctas_and_original_editorial_controls(self):
        source = COMPONENT.read_text(encoding="utf-8")
        editorial = EDITORIAL.read_text(encoding="utf-8")
        for link in ("catalogue/", "distributeurs/", "contact/"):
            self.assertIn(link, source)
        for phrase in ("validations requises", "الموافقات اللازمة", "required approvals"):
            self.assertIn(phrase, editorial)
        for locale in ("fr:", "ar:", "en:"):
            self.assertIn(locale, source)
        self.assertIn('aria-labelledby="industrial-approach-heading"', source)
        self.assertIn('aria-hidden="true"', source)
        self.assertIn(":focus-visible", source)

if __name__ == "__main__":
    unittest.main()
