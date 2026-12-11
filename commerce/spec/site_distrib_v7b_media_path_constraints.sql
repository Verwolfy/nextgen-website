-- NextGen 2026-12-11
-- Fix pre-existing CHECK constraints that only accepted category/uuid.ext and
-- would have rejected all new category/seller_uuid/object_uuid.ext uploads.
-- The v7 BEFORE triggers still enforce that the seller_uuid matches the
-- actual distributor_id, and only grandfather an unchanged legacy object.
-- No existing Storage objects or product/profile rows are migrated.

alter table public.site_distrib_profils_boutique
  drop constraint if exists shop_logo_path;
alter table public.site_distrib_profils_boutique
  add constraint shop_logo_path check (
    logo_path is null or logo_path ~
      '^logos/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/)?[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.](png|jpg|webp)$'
  );

alter table public.site_distrib_profils_boutique
  drop constraint if exists shop_cover_path;
alter table public.site_distrib_profils_boutique
  add constraint shop_cover_path check (
    cover_path is null or cover_path ~
      '^covers/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/)?[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.](png|jpg|webp)$'
  );

alter table public.site_distrib_produits_tiers
  drop constraint if exists custom_draft_image_path;
alter table public.site_distrib_produits_tiers
  add constraint custom_draft_image_path check (
    image_path is null or image_path ~
      '^products/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/)?[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.](png|jpg|webp)$'
  );
