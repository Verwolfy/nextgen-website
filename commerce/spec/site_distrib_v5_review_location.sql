-- Applied to Supabase project wenydirqtmkywbxbxfal on 2026-12-10.
-- This file preserves the already-applied migration for future project handoff.
-- Changes to material profile or shop-location fields revoke review approval.
-- An unchanged profile save must not remove the store from the public directory.

create or replace function public.site_distrib_shop_rereview_on_edit()
returns trigger language plpgsql set search_path='' as $$
begin
  if old.review_status='approved'
     and row(new.logo_path,new.cover_path,new.description_fr,new.description_ar,
       new.description_en,new.facebook_url,new.website_url,new.whatsapp_number,
       new.contact_phone,new.publication_requested)
       is distinct from
       row(old.logo_path,old.cover_path,old.description_fr,old.description_ar,
         old.description_en,old.facebook_url,old.website_url,old.whatsapp_number,
         old.contact_phone,old.publication_requested)
  then new.review_status='draft';
  end if;
  return new;
end;
$$;

-- Review-status update remains forbidden to authenticated app users by the
-- column-level GRANTs; only triggers/admin service can change it.
drop policy if exists shop_profile_editor_update on public.site_distrib_profils_boutique;
create policy shop_profile_editor_update
  on public.site_distrib_profils_boutique for update to authenticated
using(exists(
  select 1 from public.site_distrib_membres m
  join public.site_distrib_distributeurs d on d.id=m.distributor_id
  where m.distributor_id=site_distrib_profils_boutique.distributor_id
    and m.user_id=(select auth.uid()) and m.active=true
    and m.role in ('owner','manager') and d.status='approved' and d.visible=true
))
with check(
  review_status in ('draft','rejected','approved')
  and exists(
    select 1 from public.site_distrib_membres m
    join public.site_distrib_distributeurs d on d.id=m.distributor_id
    where m.distributor_id=site_distrib_profils_boutique.distributor_id
      and m.user_id=(select auth.uid()) and m.active=true
      and m.role in ('owner','manager') and d.status='approved' and d.visible=true
  )
);

create or replace function public.site_distrib_shop_rereview_location()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT'
     or row(new.address,new.commune,new.wilaya,new.latitude,new.longitude,new.opening_hours)
       is distinct from
       row(old.address,old.commune,old.wilaya,old.latitude,old.longitude,old.opening_hours)
  then
    update public.site_distrib_profils_boutique
      set review_status='draft',updated_at=now()
      where distributor_id=new.distributor_id and review_status='approved';
  end if;
  return new;
end;
$$;
revoke all on function public.site_distrib_shop_rereview_location() from public,anon,authenticated;
drop trigger if exists site_distrib_location_review_trigger on public.site_distrib_points_vente;
create trigger site_distrib_location_review_trigger
  after insert or update on public.site_distrib_points_vente
  for each row execute function public.site_distrib_shop_rereview_location();
