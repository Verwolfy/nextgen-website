-- NextGen 2026-12-12 — Immutable public storefront version for moderated edits.
-- Never expose pending seller changes, private drafts, or tenant uploads.
-- Keep the existing review workflow and its exact profile/location revisions.

create table if not exists public.site_distrib_boutiques_versions_publiques (
  distributor_id uuid primary key
    references public.site_distrib_distributeurs(id) on delete cascade,
  profile jsonb not null check (jsonb_typeof(profile)='object'),
  point jsonb not null check (jsonb_typeof(point)='object'),
  approved_at timestamptz not null default clock_timestamp()
);
alter table public.site_distrib_boutiques_versions_publiques enable row level security;
revoke all on public.site_distrib_boutiques_versions_publiques from public,anon,authenticated;
grant select on public.site_distrib_boutiques_versions_publiques to service_role;

-- Direct Supabase REST table writes must never grant 'approved'. Current
-- profile RLS lets owner/manager UPDATE the row, so enforce at the DB layer
-- for INSERT as well as UPDATE. The privileged network-admin RPC is invoked
-- with the server's service_role key after verifying the admin identity.
create or replace function public.site_distrib_shop_block_self_approval_v1()
returns trigger language plpgsql security invoker set search_path=''
as $$
begin
  if new.review_status='approved'
    and (tg_op='INSERT'
      or (tg_op='UPDATE' and old.review_status is distinct from 'approved'))
    and current_user not in ('service_role','postgres') then
    raise exception 'SHOP_APPROVAL_REQUIRES_NETWORK_ADMIN'
      using errcode='42501';
  end if;
  return new;
end;
$$;
revoke all on function public.site_distrib_shop_block_self_approval_v1()
  from public,anon,authenticated;

drop trigger if exists site_distrib_shop_block_self_approval_v1
  on public.site_distrib_profils_boutique;
create trigger site_distrib_shop_block_self_approval_v1
before insert or update on public.site_distrib_profils_boutique
for each row execute function public.site_distrib_shop_block_self_approval_v1();

-- Whitelist fields: do not copy review status, member identities, raw
-- warehouse info, other columns added in future, or unapproved locations.
create or replace function public.site_distrib_save_approved_storefront_v1()
returns trigger language plpgsql security definer set search_path=''
as $$
declare
  v_point public.site_distrib_points_vente%rowtype;
begin
  if new.review_status is distinct from 'approved'
     or new.publication_requested is distinct from true then
    return new;
  end if;
  select * into v_point from public.site_distrib_points_vente
    where distributor_id=new.distributor_id;

  insert into public.site_distrib_boutiques_versions_publiques
    (distributor_id,profile,point,approved_at)
  values(
    new.distributor_id,
    jsonb_build_object(
      'logo_path',new.logo_path,'cover_path',new.cover_path,
      'description_fr',new.description_fr,
      'description_ar',new.description_ar,'description_en',new.description_en,
      'contact_phone',new.contact_phone,'facebook_url',new.facebook_url,
      'website_url',new.website_url,'whatsapp_number',new.whatsapp_number),
    jsonb_build_object(
      'address',v_point.address,'commune',v_point.commune,
      'wilaya',v_point.wilaya,'latitude',v_point.latitude,
      'longitude',v_point.longitude,'opening_hours',v_point.opening_hours),
    clock_timestamp())
  on conflict(distributor_id) do update
    set profile=excluded.profile,point=excluded.point,
        approved_at=excluded.approved_at;
  return new;
end;
$$;
revoke all on function public.site_distrib_save_approved_storefront_v1()
  from public,anon,authenticated;

drop trigger if exists site_distrib_publish_approved_profile_v1
  on public.site_distrib_profils_boutique;
create trigger site_distrib_publish_approved_profile_v1
after insert or update of review_status on public.site_distrib_profils_boutique
for each row
when (new.review_status='approved')
execute function public.site_distrib_save_approved_storefront_v1();

-- Backfill currently approved stores WITHOUT modifying source profiles
-- or their review revision. Never restore pending or rejected profiles.
insert into public.site_distrib_boutiques_versions_publiques
  (distributor_id,profile,point,approved_at)
select p.distributor_id,
  jsonb_build_object(
    'logo_path',p.logo_path,'cover_path',p.cover_path,
    'description_fr',p.description_fr,
    'description_ar',p.description_ar,'description_en',p.description_en,
    'contact_phone',p.contact_phone,'facebook_url',p.facebook_url,
    'website_url',p.website_url,'whatsapp_number',p.whatsapp_number),
  jsonb_build_object(
    'address',v.address,'commune',v.commune,
    'wilaya',v.wilaya,'latitude',v.latitude,
    'longitude',v.longitude,'opening_hours',v.opening_hours),
  clock_timestamp()
from public.site_distrib_profils_boutique p
left join public.site_distrib_points_vente v on v.distributor_id=p.distributor_id
where p.review_status='approved' and p.publication_requested=true
on conflict(distributor_id) do nothing;

notify pgrst, 'reload schema';
