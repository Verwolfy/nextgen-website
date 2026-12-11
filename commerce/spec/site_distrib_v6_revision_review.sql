-- NextGen 2026-12-11: atomic revision-guarded approval for distributor
-- storefronts (including store address/GPS/hours) and third-party products.
-- Read-side API returns the exact updated_at timestamps; client must send
-- them back unchanged. This prevents approving a modified, unseen revision.
-- Keep legacy RPC for compatibility, but the UI uses this guarded function.

create or replace function public.site_distrib_admin_review_asset_revision(
  p_actor uuid,
  p_distributor uuid,
  p_kind text,
  p_object uuid,
  p_decision text,
  p_expected_updated_at timestamptz,
  p_expected_location_updated_at timestamptz
) returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare changed integer := 0;
begin
  if p_expected_updated_at is null then
    raise exception 'Review revision required';
  end if;
  if not exists (
    select 1 from public.site_distrib_admins a
    where a.user_id=p_actor and a.active=true and a.role='network_admin'
  ) then
    raise exception 'Not authorized';
  end if;
  if p_decision not in ('approved','rejected') or
     p_kind not in ('shop_profile','third_party_product') then
    raise exception 'Invalid review request';
  end if;
  if not exists (
    select 1 from public.site_distrib_distributeurs d
    where d.id=p_distributor and d.status='approved' and d.visible=true
  ) then
    raise exception 'Distributor unavailable';
  end if;

  if p_kind='shop_profile' then
    if p_object<>p_distributor then raise exception 'Object mismatch'; end if;
    update public.site_distrib_profils_boutique p
       set review_status=p_decision,updated_at=clock_timestamp()
     where p.distributor_id=p_distributor
       and p.review_status in ('draft','rejected')
       and p.updated_at=p_expected_updated_at
       and (p_decision='rejected' or p.publication_requested=true)
       and (
         (p_expected_location_updated_at is null
          and not exists(
            select 1 from public.site_distrib_points_vente v
            where v.distributor_id=p_distributor))
         or exists(
           select 1 from public.site_distrib_points_vente v
           where v.distributor_id=p_distributor
           and v.updated_at=p_expected_location_updated_at)
       );
    get diagnostics changed=row_count;
  else
    if p_expected_location_updated_at is not null then
      raise exception 'Unexpected location revision';
    end if;
    update public.site_distrib_produits_tiers t
       set moderation_status=p_decision,updated_at=clock_timestamp()
     where t.id=p_object and t.distributor_id=p_distributor
       and t.moderation_status in ('draft','rejected')
       and t.updated_at=p_expected_updated_at;
    get diagnostics changed=row_count;
  end if;

  if changed<>1 then
    raise exception 'Review revision stale or ineligible';
  end if;
  insert into public.site_distrib_moderation_journal
    (distributor_id,object_type,object_id,decision,actor_id)
  values(p_distributor,p_kind,p_object,p_decision,p_actor);
  return true;
end;
$$;
revoke all on function public.site_distrib_admin_review_asset_revision(
  uuid,uuid,text,uuid,text,timestamptz,timestamptz)
from public,anon,authenticated;
grant execute on function public.site_distrib_admin_review_asset_revision(
  uuid,uuid,text,uuid,text,timestamptz,timestamptz)
to service_role;
