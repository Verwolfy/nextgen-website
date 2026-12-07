-- NextGen Building Solutions | One-time network administrator bootstrap
-- Run only in the authenticated Supabase SQL Editor by a database owner.
-- Prerequisite: invite/create the Auth user using the official Supabase Auth UI,
-- verify ownership of the e-mail address, and set the password through Auth.
-- NEVER place the password, service-role key or a hash in this file.
-- This operation does not change auth.users credentials or expose distributor data.
begin;
do $bootstrap$
declare
  v_user_id uuid;
  v_count integer;
begin
  select count(*), (array_agg(id))[1]
    into v_count, v_user_id
    from auth.users
   where lower(email) = 'nextgen.build.solutions@gmail.com'
     and email_confirmed_at is not null
     and is_anonymous is not true;

  if v_count <> 1 or v_user_id is null then
    raise exception 'ADMIN_BOOTSTRAP_BLOCKED: exactly one verified, non-anonymous Auth user is required';
  end if;

  insert into public.site_distrib_admins (user_id, role, active)
  values (v_user_id, 'network_admin', true)
  on conflict (user_id) do update
    set role = excluded.role, active = excluded.active;

  raise notice 'Network administrator identity verified and authorized';
end
$bootstrap$;
commit;

-- After execution, verify without disclosing a password:
-- select u.email, a.role, a.active
-- from public.site_distrib_admins a
-- join auth.users u on u.id = a.user_id
-- where lower(u.email) = 'nextgen.build.solutions@gmail.com';
