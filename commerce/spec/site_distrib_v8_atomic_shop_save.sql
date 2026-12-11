-- NextGen 2026-12-11 — Save the distributor storefront AND primary location
-- in a single PostgreSQL transaction. Invoker RLS and explicit membership
-- check apply to both tables. This avoids partially saved approved shops.
-- The function exposes only existing editable fields (no review_status,
-- moderation, publication, user membership or sales status).
create or replace function public.site_distrib_save_storefront_v1(
  p_distributor uuid,p_profile jsonb,p_point jsonb
)
returns jsonb
language plpgsql security invoker set search_path=''
as $$
declare
  profile_row public.site_distrib_profils_boutique%rowtype;
  point_row public.site_distrib_points_vente%rowtype;
  latitude_value numeric;
  longitude_value numeric;
begin
  if p_distributor is null
     or jsonb_typeof(p_profile) is distinct from 'object'
     or jsonb_typeof(p_point) is distinct from 'object' then
    raise exception 'INVALID_STOREFRONT' using errcode='22023';
  end if;
  if exists(select 1 from jsonb_object_keys(p_profile) as f(key)
            where f.key not in ('logo_path','cover_path','description_fr',
              'description_ar','description_en','contact_phone',
              'facebook_url','website_url','whatsapp_number',
              'publication_requested'))
     or exists(select 1 from jsonb_object_keys(p_point) as f(key)
               where f.key not in ('address','commune','wilaya','latitude',
                                   'longitude','opening_hours'))
     or jsonb_typeof(p_profile->'publication_requested') is distinct from 'boolean'
     or length(coalesce(p_profile->>'description_fr',''))>800
     or length(coalesce(p_profile->>'description_ar',''))>800
     or length(coalesce(p_profile->>'description_en',''))>800
     or length(coalesce(p_profile->>'contact_phone',''))>40
     or length(coalesce(p_profile->>'whatsapp_number',''))>40
     or length(coalesce(p_profile->>'facebook_url',''))>400
     or length(coalesce(p_profile->>'website_url',''))>400
     or length(coalesce(p_point->>'address',''))>200
     or length(coalesce(p_point->>'commune',''))>120
     or length(coalesce(p_point->>'wilaya',''))>120
     or length(coalesce(p_point->>'opening_hours',''))>250 then
    raise exception 'INVALID_STOREFRONT_FIELDS' using errcode='22023';
  end if;

  if not exists(
    select 1 from public.site_distrib_membres m
      join public.site_distrib_distributeurs d on d.id=m.distributor_id
    where m.distributor_id=p_distributor and m.user_id=(select auth.uid())
      and m.active=true and m.role in ('owner','manager')
      and d.status='approved' and d.visible=true
  ) then
    raise exception 'STOREFRONT_ROLE_DENIED' using errcode='42501';
  end if;

  latitude_value=nullif(p_point->>'latitude','')::numeric;
  longitude_value=nullif(p_point->>'longitude','')::numeric;

  update public.site_distrib_profils_boutique
     set logo_path=p_profile->>'logo_path',
         cover_path=p_profile->>'cover_path',
         description_fr=coalesce(p_profile->>'description_fr',''),
         description_ar=coalesce(p_profile->>'description_ar',''),
         description_en=coalesce(p_profile->>'description_en',''),
         contact_phone=nullif(trim(p_profile->>'contact_phone'),''),
         facebook_url=nullif(trim(p_profile->>'facebook_url'),''),
         website_url=nullif(trim(p_profile->>'website_url'),''),
         whatsapp_number=nullif(trim(p_profile->>'whatsapp_number'),''),
         publication_requested=(p_profile->>'publication_requested')::boolean
   where distributor_id=p_distributor
   returning * into profile_row;

  if not found then
    insert into public.site_distrib_profils_boutique(
      distributor_id,logo_path,cover_path,
      description_fr,description_ar,description_en,contact_phone,
      facebook_url,website_url,whatsapp_number,publication_requested
    ) values(
      p_distributor,p_profile->>'logo_path',p_profile->>'cover_path',
      coalesce(p_profile->>'description_fr',''),
      coalesce(p_profile->>'description_ar',''),
      coalesce(p_profile->>'description_en',''),
      nullif(trim(p_profile->>'contact_phone'),''),
      nullif(trim(p_profile->>'facebook_url'),''),
      nullif(trim(p_profile->>'website_url'),''),
      nullif(trim(p_profile->>'whatsapp_number'),''),
      (p_profile->>'publication_requested')::boolean
    ) returning * into profile_row;
  end if;

  update public.site_distrib_points_vente
     set address=coalesce(p_point->>'address',''),
         commune=coalesce(p_point->>'commune',''),
         wilaya=coalesce(p_point->>'wilaya',''),
         latitude=latitude_value,longitude=longitude_value,
         opening_hours=coalesce(p_point->>'opening_hours','')
   where distributor_id=p_distributor
   returning * into point_row;

  if not found then
    insert into public.site_distrib_points_vente(
      distributor_id,address,commune,wilaya,latitude,longitude,opening_hours
    ) values(
      p_distributor,coalesce(p_point->>'address',''),
      coalesce(p_point->>'commune',''),coalesce(p_point->>'wilaya',''),
      latitude_value,longitude_value,coalesce(p_point->>'opening_hours','')
    ) returning * into point_row;
  end if;

  -- The point-of-sale trigger may revoke a previously approved profile.
  -- Always return the current review state AFTER the location write.
  select * into strict profile_row
    from public.site_distrib_profils_boutique
    where distributor_id=p_distributor;

  return jsonb_build_object(
    'profile',to_jsonb(profile_row),
    'point',to_jsonb(point_row));
end;
$$;
revoke all on function public.site_distrib_save_storefront_v1(uuid,jsonb,jsonb)
  from public,anon;
grant execute on function public.site_distrib_save_storefront_v1(uuid,jsonb,jsonb)
  to authenticated;
