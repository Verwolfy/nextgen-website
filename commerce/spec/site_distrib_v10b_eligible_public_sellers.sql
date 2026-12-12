-- NextGen 2026-12-12 — Single authorized public-seller projection.
-- Reuse the current approval, visibility, opt-in, and last approved snapshot
-- gates across the public catalogue and public media endpoints.
-- A stable read-only SQL function replaces an unfiltered distributors read,
-- preserving the original number of Supabase queries on active catalogues.
create or replace function public.site_distrib_eligible_public_sellers_v1()
returns table (
  id uuid,
  slug text,
  business_name text,
  wilaya text,
  status text,
  visible boolean
)
language sql stable security invoker set search_path=''
as $$
  select d.id,d.slug,d.business_name,d.wilaya,d.status,d.visible
  from public.site_distrib_distributeurs d
  join public.site_distrib_profils_boutique p
    on p.distributor_id=d.id and p.publication_requested=true
  join public.site_distrib_boutiques_versions_publiques v
    on v.distributor_id=d.id
  where d.status='approved' and d.visible=true
$$;
revoke all on function public.site_distrib_eligible_public_sellers_v1()
  from public,anon,authenticated;
grant execute on function public.site_distrib_eligible_public_sellers_v1()
  to service_role;
notify pgrst, 'reload schema';
