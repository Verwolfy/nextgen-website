"""FENEK SDS working documents: provenance, completeness and no invented release."""
import json
import re
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
CATALOG=ROOT/'src/data/catalogue-projets.json'
MATRIX=ROOT/'supports/fds/matrice-hse-50.json'
DOSSIERS=ROOT/'supports/fds/dossiers-travail'

class FdsWorkingDossierTests(unittest.TestCase):
    def test_50_distinct_working_sheets_and_evidence_questions(self):
        catalog=json.loads(CATALOG.read_text(encoding='utf-8'))
        matrix=json.loads(MATRIX.read_text(encoding='utf-8'))['products']
        self.assertEqual(len(catalog),50)
        self.assertEqual(len(matrix),50)
        codes={p['code'] for p in catalog}
        self.assertEqual({p['code'] for p in matrix},codes)
        self.assertEqual(len(list(DOSSIERS.glob('*.md'))),50)
        for row in matrix:
            code=row['code']
            doc=(DOSSIERS/(code.lower()+'.md')).read_text(encoding='utf-8')
            sections=[int(x) for x in re.findall(r'^## ([0-9]{1,2})\\.',doc,re.M)]
            self.assertEqual(sections,list(range(1,17)),code)
            self.assertIn('NON VALIDÉ',doc,code)
            self.assertFalse(row['formulation_confirmee'],code)
            self.assertFalse(row['classification_confirmee'],code)
            self.assertEqual(row['statut'],'brouillon_hse_non_valide',code)
            for key in ('verification_rubrique_3','verification_rubrique_8','verification_rubrique_9'):
                self.assertGreater(len(row[key]),60,(code,key))
            self.assertTrue(row['source_comparative_url'].startswith('https://'),code)

    def test_pdf_generator_uses_matrix_without_release(self):
        script=(ROOT/'scripts/render_fenek_fds_drafts.py').read_text(encoding='utf-8')
        for term in ('HSE_MATRIX','verification_rubrique_3','verification_rubrique_8',
                     'verification_rubrique_9','NON VALIDÉ'):
            self.assertIn(term,script)
        self.assertNotIn('fds_validee=true',script)
        self.assertNotIn('site_produits?',script)
        self.assertNotIn('SUPABASE_SERVICE_ROLE_KEY',script)
        self.assertNotIn('public/docs/fds/',script)

if __name__=='__main__':
    unittest.main()
