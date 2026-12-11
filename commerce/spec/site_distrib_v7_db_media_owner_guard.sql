-- NextGen 2026-12-11 — Enforce image tenant isolation inside PostgreSQL.
-- This applies to direct authenticated PostgREST writes as well as Pages API.
-- Existing flat object paths remain valid ONLY if unchanged on their original
-- already-existing record. Never allow legacy flat paths on new rows.
--
-- Storage remains private; approved public images are served through
-- /api/site-distrib/media and are never exposed through public Storage links.

create or replace function public.site_distrib_valid_owned_media(
  p_path text,p_category text,p_owner uuid,p_previous text default null
) returns boolean
language plpgsql immutable set search_path=''
as $$
declare
  id_pattern constant text :=
    '[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
  ext_pattern constant text := '[.](png|jpg|webp)$';
begin
  if p_path is null then return true; end if;
  if p_category not in ('logos','covers','products') or p_owner is null then
    return false;
  end if;
  if p_path ~ ('^'||p_category||'/'||p_owner::text||'/'||id_pattern||ext_pattern) then
    return true;
  end if;
  -- A pre-existing image is grandfathered only on the SAME record.
  return coalesce(p_previous = p_path,false)
     and p_path ~ ('^'||p_category||'/'||id_pattern||ext_pattern);
end;
$$;

create or replace function public.site_distrib_enforce_media_owner()
returns trigger language plpgsql set search_path=''
as $$
declare
  previous_logo text := null;
  previous_cover text := null;
  previous_product text := null;
begin
  if TG_OP='UPDATE' then
    if TG_TABLE_NAME='site_distrib_profils_boutique' then
      previous_logo:=OLD.logo_path;
      previous_cover:=OLD.cover_path;
    elsif TG_TABLE_NAME='site_distrib_produits_tiers' then
      previous_product:=OLD.image_path;
    end if;
  end if;

  if TG_TABLE_NAME='site_distrib_profils_boutique' then
    if not public.site_distrib_valid_owned_media(
      NEW.logo_path,'logos',NEW.distributor_id,previous_logo
    ) or not public.site_distrib_valid_owned_media(
      NEW.cover_path,'covers',NEW.distributor_id,previous_cover
    ) then
      raise exception 'MEDIA_NOT_OWNED_BY_DISTRIBUTOR' using errcode='23514';
    end if;
  elsif TG_TABLE_NAME='site_distrib_produits_tiers' then
    if not public.site_distrib_valid_owned_media(
      NEW.image_path,'products',NEW.distributor_id,previous_product
    ) then
      raise exception 'MEDIA_NOT_OWNED_BY_DISTRIBUTOR' using errcode='23514';
    end if;
  else
    raise exception 'Unsupported media owner trigger' using errcode='23514';
  end if;
  return NEW;
end;
$$;

-- The helper performs only pure validation, but the trigger is not a browser
-- callable API action. Keep existing table-level RLS and column grants.
revoke all on function public.site_distrib_valid_owned_media(text,text,uuid,text)
  from public,anon;
grant execute on function public.site_distrib_valid_owned_media(text,text,uuid,text)
  to authenticated,service_role;
revoke all on function public.site_distrib_enforce_media_owner() from public,anon,authenticated;

drop trigger if exists site_distrib_media_owner_profile on public.site_distrib_profils_boutique;
create trigger site_distrib_media_owner_profile
  before insert or update on public.site_distrib_profils_boutique
  for each row execute function public.site_distrib_enforce_media_owner();

drop trigger if exists site_distrib_media_owner_product on public.site_distrib_produits_tiers;
create trigger site_distrib_media_owner_product
  before insert or update on public.site_distrib_produits_tiers
  for each row execute function public.site_distrib_enforce_media_owner();
