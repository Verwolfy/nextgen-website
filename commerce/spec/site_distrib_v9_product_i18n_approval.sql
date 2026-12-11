-- NextGen 2026-12-11: all NEW approvals of other-brand products
-- require reviewed FR/AR/EN titles, descriptions and packaging.
-- Already approved legacy products remain untouched and retain their status.
create or replace function public.site_distrib_product_i18n_ready(
  p_i18n jsonb, p_name text, p_description text,p_packaging text
) returns boolean language plpgsql immutable set search_path='' as $$
declare
  lang text;
  key text;
  source text;
  section jsonb;
  main jsonb;
  value text;
  threshold integer;
begin
  if p_i18n is null or jsonb_typeof(p_i18n)<>'object'
     or p_i18n->>'reviewed'<>'true' then return false; end if;
  source:=p_i18n->>'source_lang';
  if source is null or source not in ('fr','ar','en') then return false; end if;
  main:=p_i18n->source;
  if jsonb_typeof(main)<>'object' or
     trim(coalesce(main->>'name','')) is distinct from trim(coalesce(p_name,'')) or
     trim(coalesce(main->>'description','')) is distinct from trim(coalesce(p_description,'')) or
     trim(coalesce(main->>'packaging','')) is distinct from trim(coalesce(p_packaging,''))
    then return false;end if;
  for lang in select unnest(array['fr','ar','en']) loop
    section:=p_i18n->lang;
    if jsonb_typeof(section)<>'object' then return false;end if;
    for key,threshold in select 'name',140 union all select 'description',1200 union all select 'packaging',100 loop
      if jsonb_typeof(section->key)<>'string' then return false;end if;
      value:=trim(section->>key);
      if length(value)>threshold then return false;end if;
      if (key='name' and length(value)<2)
        or (key='description' and trim(coalesce(main->>'description',''))<>'' and value='')
        or (key='packaging' and trim(coalesce(main->>'packaging',''))<>'' and value='')
        then return false;end if;
    end loop;
  end loop;
  return true;
end; $$;
revoke all on function public.site_distrib_product_i18n_ready(jsonb,text,text,text)
  from public,anon;

create or replace function public.site_distrib_guard_product_approval_i18n()
returns trigger language plpgsql set search_path='' as $$
begin
  if new.moderation_status='approved'
     and (tg_op='INSERT' or old.moderation_status is distinct from 'approved')
     and not public.site_distrib_product_i18n_ready(
       new.content_i18n,new.name,new.description,new.packaging_label)
  then
     raise exception 'TRILINGUAL_REVIEW_REQUIRED' using errcode='23514';
  end if;
  return new;
end; $$;
revoke all on function public.site_distrib_guard_product_approval_i18n()
  from public,anon,authenticated;
drop trigger if exists site_distrib_custom_i18n_approval on public.site_distrib_produits_tiers;
create trigger site_distrib_custom_i18n_approval
before insert or update on public.site_distrib_produits_tiers
for each row execute function public.site_distrib_guard_product_approval_i18n();
