-- NextGen site distributors: administration & audit on the EXISTING Supabase ERP.
-- Migration V2: tables only with site_distrib_ prefix; no mutation to ERP tables.
-- This migration creates NO admin, user, distributor, invitation, order or offer.
begin;

create table public.site_distrib_admins (
  user_id uuid primary key references auth.users(id) on delete restrict,
  role text not null default 'network_viewer'
    check (role in ('network_admin','network_viewer')),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);
comment on table public.site_distrib_admins is
  'Explicit NextGen network administrators, never inferred from JWT/user_metadata. Bootstrap manually after identity check.';

create table public.site_distrib_invitations (
  id uuid primary key default gen_random_uuid(),
  distributor_id uuid not null references public.site_distrib_distributeurs(id) on delete restrict,
  invited_email text not null check (length(invited_email) between 5 and 254),
  invited_user_id uuid not null references auth.users(id) on delete restrict,
  role text not null check (role in ('owner','manager','catalog_editor','sales','viewer')),
  status text not null default 'sent' check (status in ('sent','accepted','revoked')),
  invited_by uuid not null references public.site_distrib_admins(user_id),
  created_at timestamptz not null default now()
);
create index site_distrib_invitations_distributeur_idx on
  public.site_distrib_invitations(distributor_id, created_at desc);

create table public.site_distrib_journal_admin (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references public.site_distrib_admins(user_id),
  distributor_id uuid references public.site_distrib_distributeurs(id),
  action text not null check (action in
    ('distributor_created','distributor_approved','distributor_suspended',
     'distributor_rejected','distributor_pending','member_invited','member_revoked')),
  target_user_id uuid references auth.users(id),
  detail jsonb not null default '{}'::jsonb check (jsonb_typeof(detail) = 'object'),
  created_at timestamptz not null default now()
);
create index site_distrib_journal_admin_date_idx
  on public.site_distrib_journal_admin(created_at desc);

-- No client can insert admins, invitations, admin audit events, or invoke
-- privileged procedures through Data API (service_role only). RLS in public.
alter table public.site_distrib_admins enable row level security;
alter table public.site_distrib_invitations enable row level security;
alter table public.site_distrib_journal_admin enable row level security;

revoke all on public.site_distrib_admins from public, anon, authenticated;
revoke all on public.site_distrib_invitations from public, anon, authenticated;
revoke all on public.site_distrib_journal_admin from public, anon, authenticated;
grant all on public.site_distrib_admins to service_role;
grant all on public.site_distrib_invitations to service_role;
grant all on public.site_distrib_journal_admin to service_role;
grant select on public.site_distrib_admins to authenticated;

create policy site_distrib_admin_self_read
on public.site_distrib_admins for select to authenticated
using (user_id = (select auth.uid()));

-- All business writes use SECURITY INVOKER, server-side service_role only.
-- A PostgREST RPC call is one atomic PostgreSQL transaction; audit must succeed.
create function public.site_distrib_admin_creer_distributeur (
  p_actor uuid,
  p_slug text,
  p_business_name text,
  p_legal_name text,
  p_wilaya text,
  p_rc text default null,
  p_nif text default null
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare v_id uuid;
begin
  if not exists (select 1 from public.site_distrib_admins
    where user_id = p_actor and role = 'network_admin' and active) then
    raise exception 'ADMIN_NOT_AUTHORIZED';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    or length(p_slug) > 90
    or length(trim(coalesce(p_business_name, ''))) not between 2 and 160
    or length(trim(coalesce(p_legal_name, ''))) not between 2 and 200
    or length(trim(coalesce(p_wilaya, ''))) not between 2 and 120 then
    raise exception 'INVALID_DISTRIBUTOR';
  end if;
  insert into public.site_distrib_distributeurs
    (slug, business_name, legal_name, wilaya, rc, nif, status, visible)
  values (p_slug, trim(p_business_name), trim(p_legal_name),
    trim(p_wilaya), nullif(trim(coalesce(p_rc,'')),''),
    nullif(trim(coalesce(p_nif,'')),''), 'pending', false)
  returning id into v_id;
  insert into public.site_distrib_journal_admin
    (actor_user_id,distributor_id,action,detail)
  values (p_actor,v_id,'distributor_created',
    jsonb_build_object('slug',p_slug,'initial_status','pending'));
  return v_id;
end $$;

create function public.site_distrib_admin_statut_distributeur (
  p_actor uuid,
  p_distributor uuid,
  p_status text,
  p_legal_check boolean default false
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare v_row public.site_distrib_distributeurs%rowtype;
begin
  if not exists (select 1 from public.site_distrib_admins
    where user_id = p_actor and role = 'network_admin' and active) then
    raise exception 'ADMIN_NOT_AUTHORIZED';
  end if;
  if p_status not in ('pending','approved','suspended','rejected') then
    raise exception 'INVALID_DISTRIBUTOR_STATUS';
  end if;
  select * into v_row from public.site_distrib_distributeurs
    where id = p_distributor for update;
  if not found then raise exception 'DISTRIBUTOR_NOT_FOUND'; end if;
  if p_status = 'approved' and (
    p_legal_check is not true or
    length(trim(coalesce(v_row.rc,''))) < 3 or
    length(trim(coalesce(v_row.nif,''))) < 3
  ) then raise exception 'LEGAL_VERIFICATION_REQUIRED'; end if;
  update public.site_distrib_distributeurs
    set status = p_status, visible = (p_status = 'approved'), updated_at = now()
    where id = p_distributor;
  insert into public.site_distrib_journal_admin
    (actor_user_id,distributor_id,action,detail)
  values (p_actor,p_distributor,
    case p_status when 'approved' then 'distributor_approved'
      when 'suspended' then 'distributor_suspended'
      when 'rejected' then 'distributor_rejected' else 'distributor_pending' end,
    jsonb_build_object('previous_status',v_row.status,'new_status',p_status,
      'legal_check_confirmed',(p_status = 'approved' and p_legal_check)));
  return true;
end $$;

-- Called AFTER Supabase Auth has sent an invitation and supplied user_id.
-- Abort on mismatched email: no role can be assigned to an unrelated account.
create function public.site_distrib_admin_lier_invitation (
  p_actor uuid,
  p_distributor uuid,
  p_email text,
  p_user_id uuid,
  p_role text
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare v_invitation uuid; v_email text;
begin
  if not exists (select 1 from public.site_distrib_admins
    where user_id = p_actor and role = 'network_admin' and active) then
    raise exception 'ADMIN_NOT_AUTHORIZED';
  end if;
  if p_role not in ('owner','manager','catalog_editor','sales','viewer')
    or length(trim(coalesce(p_email,''))) not between 5 and 254 then
    raise exception 'INVALID_INVITATION';
  end if;
  if not exists (select 1 from public.site_distrib_distributeurs
    where id = p_distributor and status = 'approved' and visible) then
    raise exception 'DISTRIBUTOR_NOT_APPROVED';
  end if;
  select lower(email) into v_email from auth.users where id = p_user_id;
  if v_email is null or v_email != lower(trim(p_email)) then
    raise exception 'INVITED_EMAIL_MISMATCH';
  end if;
  insert into public.site_distrib_membres
    (distributor_id,user_id,role,active)
  values (p_distributor,p_user_id,p_role,true)
  on conflict (distributor_id,user_id) do update
  set role = excluded.role, active = true;
  insert into public.site_distrib_invitations
    (distributor_id,invited_email,invited_user_id,role,invited_by)
  values (p_distributor,lower(trim(p_email)),p_user_id,p_role,p_actor)
  returning id into v_invitation;
  insert into public.site_distrib_journal_admin
    (actor_user_id,distributor_id,action,target_user_id,detail)
  values (p_actor,p_distributor,'member_invited',p_user_id,
    jsonb_build_object('role',p_role,'invitation_id',v_invitation));
  return v_invitation;
end $$;

create function public.site_distrib_admin_revoquer_membre (
  p_actor uuid,
  p_distributor uuid,
  p_user_id uuid
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare v_role text; v_owner_count int;
begin
  if not exists (select 1 from public.site_distrib_admins
    where user_id = p_actor and role = 'network_admin' and active) then
    raise exception 'ADMIN_NOT_AUTHORIZED';
  end if;
  select role into v_role from public.site_distrib_membres
  where distributor_id = p_distributor and user_id = p_user_id and active
  for update;
  if not found then raise exception 'MEMBER_NOT_FOUND'; end if;
  if v_role = 'owner' then
    select count(*) into v_owner_count from public.site_distrib_membres
    where distributor_id = p_distributor and role = 'owner' and active;
    if v_owner_count <= 1 then raise exception 'LAST_OWNER_CANNOT_BE_REVOKED'; end if;
  end if;
  update public.site_distrib_membres set active = false
  where distributor_id = p_distributor and user_id = p_user_id;
  update public.site_distrib_invitations set status = 'revoked'
  where distributor_id = p_distributor and invited_user_id = p_user_id
    and status in ('sent','accepted');
  insert into public.site_distrib_journal_admin
    (actor_user_id,distributor_id,action,target_user_id,detail)
  values (p_actor,p_distributor,'member_revoked',p_user_id,
    jsonb_build_object('previous_role',v_role));
  return true;
end $$;

-- Explicit EXECUTE ACL: function arguments never authorize anon/authenticated.
revoke all on function public.site_distrib_admin_creer_distributeur(uuid,text,text,text,text,text,text)
  from public,anon,authenticated;
revoke all on function public.site_distrib_admin_statut_distributeur(uuid,uuid,text,boolean)
  from public,anon,authenticated;
revoke all on function public.site_distrib_admin_lier_invitation(uuid,uuid,text,uuid,text)
  from public,anon,authenticated;
revoke all on function public.site_distrib_admin_revoquer_membre(uuid,uuid,uuid)
  from public,anon,authenticated;

grant execute on function public.site_distrib_admin_creer_distributeur(uuid,text,text,text,text,text,text)
  to service_role;
grant execute on function public.site_distrib_admin_statut_distributeur(uuid,uuid,text,boolean)
  to service_role;
grant execute on function public.site_distrib_admin_lier_invitation(uuid,uuid,text,uuid,text)
  to service_role;
grant execute on function public.site_distrib_admin_revoquer_membre(uuid,uuid,uuid)
  to service_role;

commit;
