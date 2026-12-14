#!/usr/bin/env python3
"""Non-destructive regression checks on the 50 FENEK 3x2 visual guides."""
import json
import unittest
from pathlib import Path
try:
    from PIL import Image
except ImportError:
    Image = None  # The full site CI does not install Pillow; artwork CI does.

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "public/images/illustrations/application-upgraded"
MAN = ROOT / "src/data/fenek-v3-manuals.json"

class FenekPhotoContinuity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = json.loads(MAN.read_text(encoding="utf-8"))

    @unittest.skipIf(Image is None, "Pillow required; checked in FENEK artwork workflow")
    def test_exactly_fifty_sprites_and_six_panels(self):
        self.assertEqual(len(self.rows), 50)
        sprites = sorted(ART.glob("fenek-*-steps.webp"))
        self.assertEqual(len(sprites), 50)
        for row in self.rows:
            with self.subTest(code=row["code"]):
                with Image.open(ROOT / "public" / row["sprite"].lstrip("/")) as image:
                    self.assertEqual(image.size, (1620, 720))
                    self.assertEqual(len(row["steps"]), 6)

    @unittest.skipIf(Image is None, "Pillow required; checked in FENEK artwork workflow")
    def test_flow_lab_panels_remain_photographic(self):
        for code in ("FLOW-RT", "FLOW-AC", "FLOW-SP-PF"):
            row = next(item for item in self.rows if item["code"] == code)
            with self.subTest(code=code):
                with Image.open(ROOT / "public" / row["sprite"].lstrip("/")) as image:
                    crop = image.convert("RGB").crop((1080,360,1620,720))
                    # A flat diagram has large constant-fill areas. Real photos
                    # retain thousands of unique RGB samples at thumbnail size.
                    sample = crop.resize((96,64))
                    self.assertGreater(len(set(sample.getdata())), 2500)

    @unittest.skipIf(Image is None, "Pillow required; checked in FENEK artwork workflow")
    def test_r4_no_baked_in_step_badges(self):
        row = next(item for item in self.rows if item["code"] == "BOND-R4")
        with Image.open(ROOT / "public" / row["sprite"].lstrip("/")) as image:
            for i in range(6):
                x=(i%3)*540; y=(i//3)*360
                corner=image.convert("RGB").crop((x,y,x+76,y+78))
                greens=sum(1 for r,g,b in corner.getdata() if g>80 and g>r*1.38 and g>b*1.06)
                with self.subTest(stage=i+1):
                    self.assertLess(greens,1200)

    def test_tile_trowel_instructions_distinguish_flat_from_notched_edge(self):
        reviewed=(ROOT/"src/data/fenek-v3-reviewed.ts").read_text(encoding="utf-8")
        critical=json.loads((ROOT/"src/data/fenek-critical-editorial.json").read_text(encoding="utf-8"))
        remaining=json.loads((ROOT/"src/data/fenek-remaining-editorial.json").read_text(encoding="utf-8"))
        self.assertIn("sillons droits et parallèles",reviewed)
        self.assertIn("sillons droits et parallèles",remaining["actions"]["comb"]["description"]["fr"])
        self.assertIn("bord cranté",critical["BOND-C2TE-S1"]["steps"][3]["description"]["fr"])
        for lang in ("fr","ar","en"):
            self.assertTrue(remaining["actions"]["comb"]["description"][lang])
        for code in ("FLOW-RT","FLOW-AC","FLOW-SP-PF"):
            self.assertNotIn("schéma",critical[code]["steps"][5]["description"]["fr"].lower())

if __name__=="__main__":
    unittest.main()
