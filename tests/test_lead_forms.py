"""Only direct B2B contact channels are exposed; retired lead previews stay absent."""
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class DirectContactOnlyTests(unittest.TestCase):
    def test_unused_lead_preview_removed(self):
        self.assertFalse((ROOT / "src/components/LeadForm.astro").exists())
        self.assertFalse((ROOT / "src/data/lead-forms.ts").exists())

    def test_active_contact_flow_has_only_external_direct_channels(self):
        section = (ROOT / "src/pages/[lang]/[section].astro").read_text(encoding="utf-8")
        self.assertEqual(section.count('<ContactChannels lang={lang} />'), 2)
        self.assertNotIn("<LeadForm", section)
        self.assertNotIn("<form", section)
        contact = (ROOT / "src/components/ContactChannels.astro").read_text(encoding="utf-8")
        for marker in ("mailto:", "https://wa.me/", "tel:"):
            self.assertIn(marker, contact)
        for forbidden in ("<form", "<script", "fetch(", "navigator.sendBeacon"):
            self.assertNotIn(forbidden, contact)

    def test_no_active_page_collects_leads(self):
        for path in (ROOT / 'src/pages').rglob('*.astro'):
            content = path.read_text(encoding='utf-8')
            if path.relative_to(ROOT).as_posix() == 'src/pages/[lang]/espace-distributeur/index.astro':
                self.assertIn("NEXTGEN_DISTRIB_PORTAL_BUILD !== 'true'", content)
                self.assertIn('PortalLogin lang={lang} mode="distributor"', content)
                # The authenticated workspace may contain one private price/stock
                # draft form. Public lead capture forms remain prohibited.
                self.assertEqual(content.count('<form'), 4)
                for form_id in ('distrib-draft-form','distrib-shop-profile-form',
                                'distrib-shop-location-form','distrib-custom-form'):
                    self.assertIn('<form id="'+form_id+'"',content)
                self.assertIn('<form id="distrib-draft-form"', content)
                self.assertIn('id="distrib-private-workspace" hidden', content)
                shared=(ROOT/'src/components/distributors/PortalLogin.astro').read_text(encoding='utf-8')
                self.assertIn('distrib-login-form', shared)
                continue
            if path.relative_to(ROOT).as_posix() == 'src/pages/[lang]/calculateur/index.astro':
                self.assertEqual(content.count('<form'),1)
                self.assertIn('<form id="fenek-calc-form" novalidate>',content)
                self.assertNotIn('action=',content)
                continue
            self.assertNotIn('<form', content, str(path))
