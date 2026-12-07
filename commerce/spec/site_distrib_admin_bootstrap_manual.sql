-- NEXTGEN: MANUAL BOOTSTRAP of the first network administrator.
-- DO NOT RUN automatically. Use only AFTER the owner verifies the administrator
-- and confirms the email has been invited and verified in Supabase Auth.
-- Changes ONLY public.site_distrib_admins, never other ERP tables.
-- Replace the placeholder email manually before running in Supabase SQL Editor.
begin;
do $$
declare
  v_admin_email text := 'REPLACE_WITH_VERIFIED_ADMIN_EMAIL';
  v_user_id uuid;
begin
  if v_admin_email = 'REPLACE_WITH_VERIFIED_ADMIN_EMAIL'
     or v_admin_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'SET_VERIFIED_ADMIN_EMAIL_BEFORE_BOOTSTRAP';
  end if;

  -- Bootstrapping must not become a backdoor to create more network admins.
  if exists (
    select 1 from public.site_distrib_admins
     where role = 'network_admin' and active = true
  ) then
    raise exception 'NETWORK_ADMIN_ALREADY_EXISTS_USE_APPROVED_PROCESS';
  end if;

  select u.id into v_user_id
    from auth.users u
   where lower(u.email) = lower(v_admin_email)
     and u.email_confirmed_at is not null
   limit 1;

  if v_user_id is null then
    raise exception 'VERIFIED_AUTH_USER_NOT_FOUND';
  end if;

  insert into public.site_distrib_admins
    (user_id, role, active)
  values
    (v_user_id, 'network_admin', true)
  on conflict (user_id) do update
    set role = 'network_admin', active = true;
  raise notice 'First NextGen network admin set for verified Auth identity';
end $$;
commit;
