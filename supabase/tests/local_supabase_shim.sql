-- =============================================================================
-- LOCAL TESTING ONLY — DO NOT APPLY TO ANY REMOTE OR PRODUCTION SUPABASE DB
--
-- Minimal Supabase compatibility shim for isolated local PostgreSQL 18 testing
-- of migrations #1-#4 and supabase/tests/phase1_rls_security.sql.
--
-- Contains ONLY the roles, schemas, tables, and auth.uid() helper referenced
-- by the existing migrations and security test script.
-- =============================================================================

begin;

-- 1. Roles matching Supabase's baseline authorization model
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end;
$$;

-- 2. Schemas
create schema if not exists auth;
create schema if not exists storage;

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema storage to anon, authenticated, service_role;

-- 3. Minimal auth.users table (columns referenced by migrations #1-#4 and tests)
create table if not exists auth.users (
  id uuid primary key,
  instance_id uuid,
  aud text,
  role text,
  email text,
  raw_app_meta_data jsonb not null default '{}'::jsonb,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  last_sign_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table auth.users enable row level security;
revoke all on table auth.users from public, anon, authenticated;
grant all on table auth.users to service_role;

-- 4. Minimal auth.uid() helper (reads PostgREST/Supabase JWT claim settings)
create or replace function auth.uid()
returns uuid
language sql
stable
set search_path = ''
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif((nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'), '')
  )::uuid;
$$;

revoke all on function auth.uid() from public;
grant execute on function auth.uid() to anon, authenticated, service_role;

-- 5. Minimal storage.buckets and storage.objects tables (columns used by mig #3/#4)
create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null references storage.buckets (id) on delete restrict,
  name text not null,
  owner_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bucket_id, name)
);

alter table storage.buckets enable row level security;
alter table storage.objects enable row level security;

revoke all on table storage.buckets, storage.objects from public, anon, authenticated;
grant all on table storage.buckets, storage.objects to service_role;
grant select, insert, delete on table storage.objects to authenticated;

commit;
