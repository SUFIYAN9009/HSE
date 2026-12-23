begin;

create table private.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  granted_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now()
);

alter table private.platform_admins enable row level security;
revoke all on private.platform_admins from public, anon, authenticated;

alter table public.profiles
  add column email text;

update public.profiles as profile
set email = lower(auth_user.email)
from auth.users as auth_user
where auth_user.id = profile.id
  and auth_user.email is not null;

create unique index profiles_email_lower_uidx
  on public.profiles (lower(email))
  where email is not null;

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    lower(new.email)
  )
  on conflict (id) do update
    set email = excluded.email,
        display_name = coalesce(public.profiles.display_name, excluded.display_name);

  return new;
end;
$$;

create function private.sync_auth_user_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = lower(new.email)
  where id = new.id;

  return new;
end;
$$;

create trigger sync_auth_user_email
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function private.sync_auth_user_email();

revoke all on function private.sync_auth_user_email() from public, anon, authenticated;

create function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from private.platform_admins as administrator
    where administrator.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_platform_admin() from public, anon;
grant execute on function private.is_platform_admin() to authenticated, service_role;

create function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_platform_admin();
$$;

revoke all on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;

create policy profiles_select_platform_admin
  on public.profiles for select to authenticated
  using ((select private.is_platform_admin()));

create policy companies_select_platform_admin
  on public.companies for select to authenticated
  using ((select private.is_platform_admin()));

create policy company_memberships_select_platform_admin
  on public.company_memberships for select to authenticated
  using ((select private.is_platform_admin()));

create policy projects_select_platform_admin
  on public.projects for select to authenticated
  using ((select private.is_platform_admin()));

create policy project_memberships_select_platform_admin
  on public.project_memberships for select to authenticated
  using ((select private.is_platform_admin()));

create function public.admin_create_company(
  p_name text,
  p_timezone text default 'UTC'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_company_id uuid;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;

  if length(btrim(coalesce(p_name, ''))) not between 2 and 180 then
    raise exception 'Company name must be between 2 and 180 characters' using errcode = '22023';
  end if;

  if length(btrim(coalesce(p_timezone, ''))) not between 1 and 80 then
    raise exception 'Timezone must be between 1 and 80 characters' using errcode = '22023';
  end if;

  insert into public.companies (name, timezone, created_by)
  values (btrim(p_name), btrim(p_timezone), (select auth.uid()))
  returning id into new_company_id;

  return new_company_id;
end;
$$;

create function public.admin_create_project(
  p_company_id uuid,
  p_code text,
  p_name text,
  p_location text default null,
  p_start_date date default null,
  p_end_date date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_project_id uuid;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;

  if length(btrim(coalesce(p_code, ''))) not between 1 and 40 then
    raise exception 'Project code must be between 1 and 40 characters' using errcode = '22023';
  end if;

  if length(btrim(coalesce(p_name, ''))) not between 2 and 180 then
    raise exception 'Project name must be between 2 and 180 characters' using errcode = '22023';
  end if;

  insert into public.projects (
    company_id, code, name, location, start_date, end_date, created_by
  ) values (
    p_company_id,
    upper(btrim(p_code)),
    btrim(p_name),
    nullif(btrim(coalesce(p_location, '')), ''),
    p_start_date,
    p_end_date,
    (select auth.uid())
  ) returning id into new_project_id;

  return new_project_id;
end;
$$;

create function public.admin_set_company_membership(
  p_company_id uuid,
  p_user_email text,
  p_role public.company_role,
  p_can_access_all_projects boolean default false,
  p_is_active boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user_id uuid;
  target_last_sign_in_at timestamptz;
  membership_id uuid;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;

  if nullif(btrim(coalesce(p_user_email, '')), '') is null then
    raise exception 'A user email is required' using errcode = '22023';
  end if;

  if p_can_access_all_projects and p_role <> 'hse_manager' then
    raise exception 'Only an HSE manager can receive company-wide project access' using errcode = '22023';
  end if;

  select profile.id, auth_user.last_sign_in_at
  into target_user_id, target_last_sign_in_at
  from public.profiles as profile
  join auth.users as auth_user on auth_user.id = profile.id
  where lower(profile.email) = lower(btrim(p_user_email));

  if target_user_id is null then
    raise exception 'Invite this user to the HSE system before assigning a company role' using errcode = 'P0002';
  end if;

  insert into public.company_memberships (
    company_id, user_id, role, can_access_all_projects, is_active,
    invited_at, accepted_at
  ) values (
    p_company_id, target_user_id, p_role, p_can_access_all_projects, p_is_active,
    now(), case when target_last_sign_in_at is null then null else now() end
  )
  on conflict (company_id, user_id) do update
    set role = excluded.role,
        can_access_all_projects = excluded.can_access_all_projects,
        is_active = excluded.is_active,
        invited_at = coalesce(public.company_memberships.invited_at, excluded.invited_at),
        accepted_at = coalesce(
          public.company_memberships.accepted_at,
          case when target_last_sign_in_at is null then null else now() end
        )
  returning id into membership_id;

  return membership_id;
end;
$$;

create function public.admin_set_project_membership(
  p_company_id uuid,
  p_project_id uuid,
  p_user_email text,
  p_role public.company_role,
  p_is_active boolean default true,
  p_ends_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user_id uuid;
  membership_id uuid;
begin
  if not private.is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;

  select profile.id
  into target_user_id
  from public.profiles as profile
  where lower(profile.email) = lower(btrim(coalesce(p_user_email, '')));

  if target_user_id is null then
    raise exception 'Invite this user to the HSE system before assigning a project role' using errcode = 'P0002';
  end if;

  if not exists (
    select 1
    from public.projects as project
    where project.id = p_project_id and project.company_id = p_company_id
  ) then
    raise exception 'The selected project does not belong to the selected company' using errcode = '22023';
  end if;

  if p_is_active and not exists (
    select 1
    from public.company_memberships as membership
    where membership.company_id = p_company_id
      and membership.user_id = target_user_id
      and membership.is_active
  ) then
    raise exception 'An active company role is required before a project assignment' using errcode = '22023';
  end if;

  if p_ends_at is not null and p_ends_at <= now() then
    raise exception 'Project assignment end time must be in the future' using errcode = '22023';
  end if;

  insert into public.project_memberships (
    company_id, project_id, user_id, role, is_active, assigned_by, assigned_at, ends_at
  ) values (
    p_company_id, p_project_id, target_user_id, p_role, p_is_active,
    (select auth.uid()), now(), p_ends_at
  )
  on conflict (company_id, project_id, user_id) do update
    set role = excluded.role,
        is_active = excluded.is_active,
        assigned_by = excluded.assigned_by,
        assigned_at = excluded.assigned_at,
        ends_at = excluded.ends_at
  returning id into membership_id;

  return membership_id;
end;
$$;

revoke all on function public.admin_create_company(text, text) from public, anon;
revoke all on function public.admin_create_project(uuid, text, text, text, date, date) from public, anon;
revoke all on function public.admin_set_company_membership(uuid, text, public.company_role, boolean, boolean) from public, anon;
revoke all on function public.admin_set_project_membership(uuid, uuid, text, public.company_role, boolean, timestamptz) from public, anon;

grant execute on function public.admin_create_company(text, text) to authenticated;
grant execute on function public.admin_create_project(uuid, text, text, text, date, date) to authenticated;
grant execute on function public.admin_set_company_membership(uuid, text, public.company_role, boolean, boolean) to authenticated;
grant execute on function public.admin_set_project_membership(uuid, uuid, text, public.company_role, boolean, timestamptz) to authenticated;

comment on table private.platform_admins is
  'Platform administrators are granted only by a trusted Supabase operator. No client write path exists.';
comment on function public.admin_set_company_membership(uuid, text, public.company_role, boolean, boolean) is
  'Trusted company role provisioning. Requires an authenticated platform administrator.';
comment on function public.admin_set_project_membership(uuid, uuid, text, public.company_role, boolean, timestamptz) is
  'Trusted project assignment provisioning. Requires an authenticated platform administrator and active company membership.';

commit;
