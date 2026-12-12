import json
import unittest
from pathlib import Path

BASE=Path(__file__).resolve().parents[1]

class TestAstroScaffold(unittest.TestCase):
    def test_public_catalogue_empty_until_real_products(self):
        self.assertEqual(json.loads((BASE/'public/data/products.json').read_text()),[])
    def test_astro_pinned(self):
        p=json.loads((BASE/'package.json').read_text())
        self.assertEqual(p['dependencies']['astro'],'7.5.1')
        build = p['scripts']['build']
        self.assertIn('npm run test:calculator &&',build)
        self.assertIn('npm run test:artwork-cleanup && npm run test:distributors && npm run check:illustrations &&',build)
        self.assertIn('node scripts/generate_sitemap.mjs',build)
        self.assertIn('node scripts/copy_public_assets.mjs', build)
        self.assertLess(build.index('npm run check:illustrations'), build.index('node scripts/copy_public_assets.mjs'))
    def test_i18n_paths_exist(self):
        for item in ['src/pages/[lang]/index.astro','src/pages/[lang]/[section].astro', 'src/pages/[lang]/gammes/[slug].astro','src/pages/[lang]/produits/[slug].astro']:
            self.assertTrue((BASE/item).is_file(),item)
        t=(BASE/'src/data/site.ts').read_text()
        self.assertIn("['fr', 'ar', 'en']",t)
        self.assertIn("'#12295C'",t)
    def test_no_supabase_in_browser_source(self):
        for p in (BASE/'src').rglob('*'):
            if p.is_file():
                s=p.read_text()
                self.assertNotIn('createClient(',s)
                self.assertNotIn('SUPABASE_SERVICE_ROLE_KEY',s)
    def test_no_automated_forms(self):
        for p in (BASE/'src/pages').rglob('*.astro'):
            content = p.read_text()
            if p.relative_to(BASE).as_posix() == 'src/pages/[lang]/espace-distributeur/index.astro':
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
                portal_component=(BASE/'src/components/distributors/PortalLogin.astro').read_text()
                self.assertIn("distrib-login-form", portal_component)
                continue
            if p.relative_to(BASE).as_posix() == 'src/pages/[lang]/calculateur/index.astro':
                self.assertEqual(content.count('<form'),1)
                self.assertIn('<form id="fenek-calc-form" novalidate>',content)
                self.assertNotIn('action=',content)
                continue
            self.assertNotIn('<form', content, str(p))
    def test_non_indexing_until_public_go(self):
        robots=(BASE/'public/robots.txt').read_text()
        self.assertIn('Allow: /',robots)
        self.assertIn('Disallow: /fr/admin/',robots)
        layout=(BASE/'src/layouts/Layout.astro').read_text()
        self.assertIn("privateShell?",layout)
        self.assertIn('index,follow',layout)
    def test_sync_guard_requires_explicit_configuration(self):
        self.assertIn("vars.NEXTGEN_SYNC_ENABLED == 'true'",(BASE/'.github/workflows/sync-site.yml').read_text())
    def test_logo_file_unchanged(self):
        self.assertEqual((BASE/'supports/assets/Logo1.jpg').read_bytes(), (BASE/'public/images/Logo1.jpg').read_bytes())
    def test_assets_for_mascots(self):
        for f in ['Nexo.webp','Nexo-Geno.webp']:
            self.assertTrue((BASE/'supports/assets'/f).is_file())

if __name__=='__main__': unittest.main()
