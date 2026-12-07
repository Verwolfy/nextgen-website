"""Bootstrap/Cloudflare pilot contracts: source only, do NOT create user accounts."""
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]

class DistributorPilotBootstrap(unittest.TestCase):
    def test_manual_bootstrap_requires_verified_email_and_zero_existing_admins(self):
        code=(ROOT/'commerce/spec/site_distrib_admin_bootstrap_manual.sql').read_text(encoding='utf-8')
        for part in (
            "REPLACE_WITH_VERIFIED_ADMIN_EMAIL",
            'email_confirmed_at is not null',
            'NETWORK_ADMIN_ALREADY_EXISTS_USE_APPROVED_PROCESS',
            'SET_VERIFIED_ADMIN_EMAIL_BEFORE_BOOTSTRAP',
            "where role = 'network_admin' and active = true",
            'public.site_distrib_admins',
        ):
            self.assertIn(part,code)
        self.assertNotIn('insert into auth.users',code.lower())
        self.assertNotIn('update auth.users',code.lower())
        self.assertNotIn('create user',code.lower())
        self.assertNotIn('alter table',code.lower())

    def test_infrastructure_runbook_explicitly_keeps_public_login_off(self):
        text=(ROOT/'docs/commerce/ACTIVATION_PILOTE_V3.md').read_text(encoding='utf-8')
        for part in (
            'nextgen-distrib-login-limit',
            'NEXTGEN_DISTRIB_LIMIT_SERVICE',
            'NEXTGEN_DISTRIB_RATE_BINDING',
            'NEXTGEN_DISTRIB_TURNSTILE_SECRET_KEY',
            'NEXTGEN_DISTRIB_SUPABASE_PUBLISHABLE_KEY',
            'NEXTGEN_DISTRIB_ENABLED',
            'NEXTGEN_DISTRIB_ADMIN_ENABLED',
            'ABSENT',
            'auth.users',
            '0',
        ):
            self.assertIn(part,text)
        self.assertNotIn('sb_secret_',text)
        self.assertNotIn('SUPABASE_SERVICE_ROLE_KEY=',text)

if __name__=="__main__":
    unittest.main()
