-- NEXTGEN / FENEK — Confidential distributor catalogue preparation, 2026-12-09.
-- This table is intentionally separate from site_distrib_offres: saving a draft
-- never creates an authorization, a published offer, a sale, or an order.
CREATE TABLE IF NOT EXISTS public.site_distrib_brouillons_offres (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  distributor_id uuid NOT NULL REFERENCES public.site_distrib_distributeurs(id) ON DELETE CASCADE,
  fenek_sku_id text NOT NULL REFERENCES public.sku_conditionnement(sku_id),
  unit_price_dzd numeric(14,2),
  price_on_request boolean NOT NULL DEFAULT true,
  stock_quantity numeric(14,3),
  stock_status text NOT NULL DEFAULT 'on_request',
  minimum_quantity numeric(14,3) NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT site_distrib_draft_unique_sku UNIQUE(distributor_id,fenek_sku_id),
  CONSTRAINT site_distrib_draft_price CHECK(unit_price_dzd IS NULL OR (unit_price_dzd > 0 AND unit_price_dzd <= 1000000000)),
  CONSTRAINT site_distrib_draft_price_required CHECK(price_on_request OR unit_price_dzd IS NOT NULL),
  CONSTRAINT site_distrib_draft_stock CHECK(stock_quantity IS NULL OR (stock_quantity >= 0 AND stock_quantity <= 1000000000)),
  CONSTRAINT site_distrib_draft_min CHECK(minimum_quantity > 0 AND minimum_quantity <= 1000000),
  CONSTRAINT site_distrib_draft_stock_status CHECK(stock_status IN ('in_stock','on_request','out_of_stock')),
  CONSTRAINT site_distrib_draft_stock_consistency CHECK(
    (stock_status <> 'in_stock' OR (stock_quantity IS NOT NULL AND stock_quantity > 0))
    AND (stock_status <> 'out_of_stock' OR (stock_quantity IS NOT NULL AND stock_quantity = 0))
  )
);
CREATE INDEX IF NOT EXISTS site_distrib_draft_company_idx
  ON public.site_distrib_brouillons_offres(distributor_id,updated_at DESC);
ALTER TABLE public.site_distrib_brouillons_offres ENABLE ROW LEVEL SECURITY;

-- No anonymous access. Reading private pricing requires an active membership
-- AND an approved distributor, even when the table is queried directly.
DROP POLICY IF EXISTS "distributor_drafts_member_read" ON public.site_distrib_brouillons_offres;
CREATE POLICY "distributor_drafts_member_read"
ON public.site_distrib_brouillons_offres FOR SELECT TO authenticated
USING (EXISTS (
 SELECT 1 FROM public.site_distrib_membres m
 JOIN public.site_distrib_distributeurs d ON d.id=m.distributor_id
 WHERE m.distributor_id=site_distrib_brouillons_offres.distributor_id
   AND m.user_id=(SELECT auth.uid())
   AND m.active=true
   AND d.status='approved' AND d.visible=true
));

DROP POLICY IF EXISTS "distributor_drafts_editor_insert" ON public.site_distrib_brouillons_offres;
CREATE POLICY "distributor_drafts_editor_insert"
ON public.site_distrib_brouillons_offres FOR INSERT TO authenticated
WITH CHECK (EXISTS (
 SELECT 1 FROM public.site_distrib_membres m
 JOIN public.site_distrib_distributeurs d ON d.id=m.distributor_id
 WHERE m.distributor_id=site_distrib_brouillons_offres.distributor_id
   AND m.user_id=(SELECT auth.uid()) AND m.active=true
   AND m.role IN ('owner','manager','catalog_editor')
   AND d.status='approved' AND d.visible=true
));

DROP POLICY IF EXISTS "distributor_drafts_editor_update" ON public.site_distrib_brouillons_offres;
CREATE POLICY "distributor_drafts_editor_update"
ON public.site_distrib_brouillons_offres FOR UPDATE TO authenticated
USING (EXISTS (
 SELECT 1 FROM public.site_distrib_membres m
 JOIN public.site_distrib_distributeurs d ON d.id=m.distributor_id
 WHERE m.distributor_id=site_distrib_brouillons_offres.distributor_id
   AND m.user_id=(SELECT auth.uid()) AND m.active=true
   AND m.role IN ('owner','manager','catalog_editor')
   AND d.status='approved' AND d.visible=true
))
WITH CHECK (EXISTS (
 SELECT 1 FROM public.site_distrib_membres m
 JOIN public.site_distrib_distributeurs d ON d.id=m.distributor_id
 WHERE m.distributor_id=site_distrib_brouillons_offres.distributor_id
   AND m.user_id=(SELECT auth.uid()) AND m.active=true
   AND m.role IN ('owner','manager','catalog_editor')
   AND d.status='approved' AND d.visible=true
));

REVOKE ALL ON public.site_distrib_brouillons_offres FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.site_distrib_brouillons_offres TO authenticated;
GRANT INSERT(distributor_id,fenek_sku_id,unit_price_dzd,price_on_request,stock_quantity,stock_status,minimum_quantity)
  ON public.site_distrib_brouillons_offres TO authenticated;
GRANT UPDATE(unit_price_dzd,price_on_request,stock_quantity,stock_status,minimum_quantity,updated_at)
  ON public.site_distrib_brouillons_offres TO authenticated;
GRANT ALL ON public.site_distrib_brouillons_offres TO service_role;

COMMENT ON TABLE public.site_distrib_brouillons_offres IS
  'Private distributor price and stock drafts. Does not authorize or publish sale offers. Buyer-facing API never reads this table.';
