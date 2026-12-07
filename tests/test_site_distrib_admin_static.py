"""NextGen distributor network administration: static security contracts."""
import re
from pathlib import Path
import unittest

BASE = Path(__file__).resolve().parents[1]
SQL = BASE / 'commerce/spec/site_distrib_v2_admin.sql'
PAGE = BASE / 'src/pages/[lang]/admin/reseau/index.astro'
SCRIPT = BASE / 'public/scripts/site-distrib-admin.js'

class DistributorAdminContract(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sql = SQL.read_text(encoding='utf-8')

    def test_three_named_rls_tables_and_privileged_rpc_only(self):
        new_tables = set(re.findall(r'create table public\.(site_distrib_[a-z_]+)\s*\(',self.sql))
        self.assertEqual(new_tables,{
            'site_distrib_admins','site_distrib_invitations','site_distrib_journal_admin'
        })
        self.assertEqual(self.sql.count('enable row level security;'),3)
        self.assertIn('grant select on public.site_distrib_admins to authenticated;',self.sql)
        self.assertIn('site_distrib_admin_self_read',self.sql)
        self.assertNotIn('security definer',self.sql.lower())
        funcs=set(re.findall(r'create function public\.(site_distrib_admin_[a-z_]+)',self.sql))
        self.assertEqual(funcs,{
            'site_distrib_admin_creer_distributeur',
            'site_distrib_admin_statut_distributeur',
            'site_distrib_admin_lier_invitation',
            'site_distrib_admin_revoquer_membre',
        })
        for name in funcs:
            self.assertIn('revoke all on function public.'+name,self.sql)
            self.assertIn('grant execute on function public.'+name,self.sql)

    def test_seller_identity_and_audit_are_mandatory(self):
        for token in (
            "role = 'network_admin' and active",
            "where id = p_user_id",
            "INVITED_EMAIL_MISMATCH",
            "LAST_OWNER_CANNOT_BE_REVOKED",
            "'distributor_created'",
            "'member_invited'",
            "'member_revoked'",
            "LEGAL_VERIFICATION_REQUIRED",
            "jsonb_build_object('previous_status'",
        ):
            self.assertIn(token,self.sql)

    def test_no_erp_schema_or_account_modifications(self):
        for forbidden in (
            'create table public.produits',
            'alter table public.site_produits',
            'insert into auth.users',
            'insert into public.site_distrib_admins',
        ):
            self.assertNotIn(forbidden,self.sql.lower())

    def test_admin_routes_hidden_by_default(self):
        source=PAGE.read_text(encoding='utf-8')
        self.assertIn("NEXTGEN_DISTRIB_ADMIN_PORTAL_BUILD !== 'true'",source)
        self.assertIn('return []',source)
        self.assertIn('languages.map(',source)
        self.assertNotIn('<form',source)
        self.assertNotIn('admin/reseau', (BASE/'src/layouts/Layout.astro').read_text(encoding='utf-8'))

    def test_client_without_persistent_auth_or_elevated_key(self):
        js=SCRIPT.read_text(encoding='utf-8')
        for marker in ('localStorage','sessionStorage','service_role','NEXTGEN_DISTRIB_SUPABASE_SECRET_KEY','innerHTML'):
            self.assertNotIn(marker,js)
        self.assertIn('pagehide',js)
        self.assertIn('textContent',js)

    def test_pages_call_rate_limit_worker_via_service_binding(self):
        helper=(BASE/'src/server/site-distrib-shared.js').read_text(encoding='utf-8')
        login=(BASE/'functions/api/site-distrib/login.js').read_text(encoding='utf-8')
        admin=(BASE/'src/server/site-distrib-admin.js').read_text(encoding='utf-8')
        self.assertIn('NEXTGEN_DISTRIB_LIMIT_SERVICE',helper)
        self.assertIn('NEXTGEN_DISTRIB_LIMIT_SHARED_SECRET',helper)
        self.assertIn("limitDistributorAction(env, 'login'",login)
        self.assertIn("limitDistributorAction(env,'admin'",admin)
        self.assertNotIn('NEXTGEN_DISTRIB_RATE_LIMITER',login)
        self.assertNotIn('NEXTGEN_DISTRIB_ADMIN_RATE_LIMITER',admin)
        worker=(BASE/'commerce/workers/site-distrib-limit-worker.js').read_text(encoding='utf-8')
        self.assertIn('NEXTGEN_DISTRIB_RATE_BINDING',worker)

    def test_verified_owner_bootstrap_is_separate_from_granting_role(self):
        page = (BASE / 'src/pages/[lang]/admin/reseau/activation/index.astro').read_text(encoding='utf-8')
        api = (BASE / 'functions/api/site-distrib/admin/activate.js').read_text(encoding='utf-8')
        browser = (BASE / 'public/scripts/site-distrib-activation.js').read_text(encoding='utf-8')
        self.assertIn("NEXTGEN_DISTRIB_ADMIN_PORTAL_BUILD !== 'true'", page)
        self.assertIn("NEXTGEN_DISTRIB_ADMIN_BOOTSTRAP_BUILD !== 'true'", page)
        self.assertIn('return []', page)
        self.assertIn('data-mode="admin"', page)
        self.assertIn("NEXTGEN_DISTRIB_ADMIN_BOOTSTRAP_ENABLED !== 'true'", api)
        helper = (BASE / 'src/server/site-distrib-shared.js').read_text(encoding='utf-8')
        self.assertIn('adminBootstrapOnly', helper)
        self.assertIn('NEXTGEN_DISTRIB_ADMIN_BOOTSTRAP_ENABLED', helper)
        self.assertIn('requireConfig(request, env, true)', api)
        self.assertIn('email_confirmed_at', api)
        self.assertIn('sameOriginPost(request)', api)
        self.assertIn("limitDistributorAction(env, 'login'", api)
        self.assertIn("'/auth/v1/user'", api)
        self.assertNotIn('site_distrib_admins', api)
        self.assertNotIn('role =', api)
        self.assertIn("root.dataset.mode==='admin'", browser)
        self.assertIn("'/api/site-distrib/admin/activate'", browser)
        for bad in ('localStorage','sessionStorage','innerHTML'):
            self.assertNotIn(bad,browser)

    def test_no_admin_pages_generated_in_default_build(self):
        dist=BASE/'dist'
        if dist.is_dir():
            for lang in ('fr','ar','en'):
                self.assertFalse((dist/lang/'admin'/'reseau'/'index.html').exists())
                self.assertFalse((dist/lang/'admin'/'reseau'/'activation'/'index.html').exists())

if __name__=='__main__':
    unittest.main()
