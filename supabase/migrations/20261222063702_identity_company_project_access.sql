begin;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create type public.company_role as enum (
  'hse_manager',
  'hse_supervisor',
  'safety_officer',
  'viewer'
);

create type public.project_status as enum (
  'active',
  'on_hold',
  'completed',
  'archived'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or length(display_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 180),
  timezone text not null default 'UTC' check (length(timezone) between 1 and 80),
  is_active boolean not null default true,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.company_memberships (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.company_role not null,
  can_access_all_projects boolean not null default false,
  is_active boolean not null default true,
  invited_at timestamptz,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, user_id),
  unique (company_id, id)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  code text not null check (length(btrim(code)) between 1 and 40),
  name text not null check (length(btrim(name)) between 2 and 180),
  location text check (location is null or length(location) <= 240),
  status public.project_status not null default 'active',
  start_date date,
  end_date date,
  created_by uuid not null references public.profiles (id) on delete restrict,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, code),
  unique (company_id, id),
  check (end_date is null or start_date is null or end_date >= start_date),
  check ((status = 'archived') = (archived_at is not null))
);

create table public.project_memberships (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  project_id uuid not null,
  user_id uuid not null,
  role public.company_role not null,
  is_active boolean not null default true,
  assigned_by uuid references public.profiles (id) on delete set null,
  assigned_at timestamptz not null default now(),
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (company_id, project_id)
    references public.projects (company_id, id) on delete restrict,
  foreign key (company_id, user_id)
    references public.company_memberships (company_id, user_id) on delete cascade,
  unique (company_id, project_id, user_id),
  check (ends_at is null or ends_at > assigned_at)
);

create index company_memberships_user_active_idx
  on public.company_memberships (user_id, company_id)
  where is_active;

create index project_memberships_user_active_idx
  on public.project_memberships (user_id, company_id, project_id)
  where is_active;

create index projects_company_status_idx
  on public.projects (company_id, status);

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

create trigger companies_set_updated_at
  before update on public.companies
  for each row execute function private.set_updated_at();

create trigger company_memberships_set_updated_at
  before update on public.company_memberships
  for each row execute function private.set_updated_at();

create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function private.set_updated_at();

create trigger project_memberships_set_updated_at
  before update on public.project_memberships
  for each row execute function private.set_updated_at();

create function private.is_active_company_member(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.company_memberships as membership
    join public.companies as company on company.id = membership.company_id
    where membership.company_id = p_company_id
      and membership.user_id = (select auth.uid())
      and membership.is_active
      and company.is_active
  );
$$;

create function private.is_company_hse_manager(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.company_memberships as membership
    join public.companies as company on company.id = membership.company_id
    where membership.company_id = p_company_id
      and membership.user_id = (select auth.uid())
      and membership.role = 'hse_manager'
      and membership.is_active
      and company.is_active
  );
$$;

create function private.can_manage_projects(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.company_memberships as membership
    join public.companies as company on company.id = membership.company_id
    where membership.company_id = p_company_id
      and membership.user_id = (select auth.uid())
      and membership.role = 'hse_manager'
      and membership.is_active
      and membership.can_access_all_projects
      and company.is_active
  );
$$;

create function private.can_access_project(p_company_id uuid, p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.company_memberships as company_membership
    join public.companies as company on company.id = company_membership.company_id
    where company_membership.company_id = p_company_id
      and company_membership.user_id = (select auth.uid())
      and company_membership.is_active
      and company_membership.can_access_all_projects
      and company.is_active
  )
  or exists (
    select 1
    from public.project_memberships as project_membership
    join public.company_memberships as company_membership
      on company_membership.company_id = project_membership.company_id
      and company_membership.user_id = project_membership.user_id
    join public.companies as company on company.id = project_membership.company_id
    where project_membership.company_id = p_company_id
      and project_membership.project_id = p_project_id
      and project_membership.user_id = (select auth.uid())
      and project_membership.is_active
      and company_membership.is_active
      and company.is_active
      and (project_membership.ends_at is null or project_membership.ends_at > now())
  );
$$;

revoke all on function private.set_updated_at() from public, anon, authenticated;
revoke all on function private.handle_new_auth_user() from public, anon, authenticated;
revoke all on function private.is_active_company_member(uuid) from public, anon;
revoke all on function private.is_company_hse_manager(uuid) from public, anon;
revoke all on function private.can_manage_projects(uuid) from public, anon;
revoke all on function private.can_access_project(uuid, uuid) from public, anon;
grant execute on function private.is_active_company_member(uuid) to authenticated;
grant execute on function private.is_company_hse_manager(uuid) to authenticated;
grant execute on function private.can_manage_projects(uuid) to authenticated;
grant execute on function private.can_access_project(uuid, uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.company_memberships enable row level security;
alter table public.projects enable row level security;
alter table public.project_memberships enable row level security;

create policy profiles_select_self
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy profiles_update_self
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy companies_select_active_members
  on public.companies for select to authenticated
  using ((select private.is_active_company_member(id)));

create policy company_memberships_select_self_or_company_manager
  on public.company_memberships for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.is_company_hse_manager(company_id))
  );

create policy projects_select_assigned_scope
  on public.projects for select to authenticated
  using ((select private.can_access_project(company_id, id)));

create policy projects_insert_company_manager
  on public.projects for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (select private.can_manage_projects(company_id))
  );

create policy projects_update_company_manager
  on public.projects for update to authenticated
  using ((select private.can_manage_projects(company_id)))
  with check ((select private.can_manage_projects(company_id)));

create policy project_memberships_select_self_or_company_manager
  on public.project_memberships for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.is_company_hse_manager(company_id))
  );

revoke all on public.profiles, public.companies, public.company_memberships,
  public.projects, public.project_memberships from anon, authenticated;
grant all on public.profiles, public.companies, public.company_memberships,
  public.projects, public.project_memberships to service_role;

grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant select on public.companies to authenticated;
grant select on public.company_memberships to authenticated;
grant select, insert on public.projects to authenticated;
grant update (code, name, location, status, start_date, end_date, archived_at)
  on public.projects to authenticated;
grant select on public.project_memberships to authenticated;

comment on table public.company_memberships is
  'Company roles are provisioned by a trusted administrator; clients cannot self-assign or edit memberships.';
comment on table public.project_memberships is
  'Project access is explicit unless an active company manager membership grants company-wide project access.';

commit;
