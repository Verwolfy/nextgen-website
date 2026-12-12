"""Static safety gates for the staged distributor portal and read-only API."""
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / 'src/pages/[lang]/espace-distributeur/index.astro'
SCRIPT = ROOT / 'public/scripts/site-distrib-portal.js'
SHARED = ROOT / 'src/server/site-distrib-shared.js'
API = ROOT / 'functions/api/site-distrib'

class DistributorPortalStaticContract(unittest.TestCase):
    def test_pilot_hidden_by_default(self):
        text = PAGE.read_text(encoding='utf-8')
        self.assertIn("NEXTGEN_DISTRIB_PORTAL_BUILD !== 'true'", text)
        self.assertIn('getStaticPaths()', text)
        self.assertIn('return []', text)
        self.assertIn('languages.map(', text)
        self.assertIn('NextGen', text)
        header = (ROOT / 'src/layouts/Layout.astro').read_text(encoding='utf-8')
        self.assertNotIn('href="/fr/espace-distributeur/"', header)
        self.assertIn('privateShell?', header)

    def test_no_keys_or_persistent_session_in_browser(self):
        text = SCRIPT.read_text(encoding='utf-8')
        self.assertNotIn('localStorage.', text)
        self.assertNotIn('sessionStorage.', text)
        self.assertNotIn('NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY', text)
        self.assertIn("document.createElement('td')", text)
        self.assertIn('textContent', text)
        self.assertIn('pagehide', text)
        self.assertNotIn('innerHTML', text)

    def test_server_gate_and_read_only_data_contract(self):
        source = SHARED.read_text(encoding='utf-8')
        self.assertIn("env?.NEXTGEN_DISTRIB_ENABLED !== 'true'", source)
        self.assertIn('wenydirqtmkywbxbxfal', source)
        self.assertIn('site_distrib_membres', source)
        self.assertIn("'/auth/v1/user'", source)
        self.assertIn("'Bearer ' + token", source)
        self.assertNotIn('service_role', source.lower().replace('never use service_role', ''))
        for name in ('me', 'offers', 'orders'):
            text = (API / (name+'.js')).read_text(encoding='utf-8')
            self.assertIn('memberContext(', text)
            self.assertIn('requireConfig(', text)
            self.assertNotIn('onRequestPost(', text)
        login = (API/'login.js').read_text(encoding='utf-8')
        for name in ('limitDistributorAction(', 'NEXTGEN_DISTRIB_TURNSTILE_SECRET_KEY',
                     'sameOriginPost(', '/auth/v1/token?grant_type=password',
                     'PARTNER_MEMBERSHIP_REQUIRED'):
            self.assertIn(name, login)
        self.assertNotIn('signUp', login)
        self.assertFalse((API/'_shared.js').exists())

    def test_activation_is_double_gated_and_does_not_persist_tokens(self):
        page = (ROOT / 'src/pages/[lang]/espace-distributeur/activation/index.astro').read_text(encoding='utf-8')
        script = (ROOT / 'public/scripts/site-distrib-activation.js').read_text(encoding='utf-8')
        api = (API / 'activate.js').read_text(encoding='utf-8')
        self.assertIn("NEXTGEN_DISTRIB_PORTAL_BUILD !== 'true'", page)
        self.assertIn("NEXTGEN_DISTRIB_INVITE_BUILD !== 'true'", page)
        self.assertIn('return []', page)
        self.assertIn('window.history.replaceState', script)
        self.assertIn('window.location.hash', script)
        for marker in ('localStorage','sessionStorage','innerHTML','sb_secret_'):
            self.assertNotIn(marker, script)
        self.assertIn("NEXTGEN_DISTRIB_INVITE_ACTIVATION_ENABLED !== 'true'",api)
        self.assertIn('sameOriginPost(request)',api)
        self.assertIn('limitDistributorAction(',api)

    def test_default_build_has_no_portal_routes(self):
        dist = ROOT / 'dist'
        if dist.exists():
            for lang in ('fr', 'ar', 'en'):
                self.assertFalse((dist/lang/'espace-distributeur'/'index.html').exists())
                self.assertFalse((dist/lang/'espace-distributeur'/'activation'/'index.html').exists())

if __name__ == '__main__':
    unittest.main()
