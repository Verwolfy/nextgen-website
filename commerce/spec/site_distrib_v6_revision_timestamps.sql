-- NextGen 2026-12-11: revision stamp is controlled by the database.
-- The company profile, point-of-sale and external-product updated_at values are
-- used for atomic approval. Ignore caller-supplied stamps on UPDATE so clients
-- cannot alter content while retaining a previously approved version token.

create or replace function public.site_distrib_stamp_revision()
returns trigger language plpgsql set search_path='' as $$
begin
  if (to_jsonb(new) - 'updated_at')
       is distinct from (to_jsonb(old) - 'updated_at') then
    new.updated_at=clock_timestamp();
  else
    new.updated_at=old.updated_at;
  end if;
  return new;
end;
$$;
revoke all on function public.site_distrib_stamp_revision() from public,anon,authenticated;

drop trigger if exists site_distrib_stamp_shop_profile on public.site_distrib_profils_boutique;
create trigger site_distrib_stamp_shop_profile
before update on public.site_distrib_profils_boutique
for each row execute function public.site_distrib_stamp_revision();

drop trigger if exists site_distrib_stamp_shop_location on public.site_distrib_points_vente;
create trigger site_distrib_stamp_shop_location
before update on public.site_distrib_points_vente
for each row execute function public.site_distrib_stamp_revision();

drop trigger if exists site_distrib_stamp_third_product on public.site_distrib_produits_tiers;
create trigger site_distrib_stamp_third_product
before update on public.site_distrib_produits_tiers
for each row execute function public.site_distrib_stamp_revision();
