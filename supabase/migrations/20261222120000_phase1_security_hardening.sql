begin;

-- =============================================================================
-- Migration #4: Phase 1 Critical Security Hardening (Forward-Only)
--
-- Prerequisites: migrations #1, #2, and #3 must be applied before this file.
-- Preserves all existing tables and data; does not drop tables or rows.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Schema invariants & audit column additions (non-destructive)
-- -----------------------------------------------------------------------------

alter table public.company_memberships
  drop constraint if exists company_memberships_all_projects_manager_check;
alter table public.company_memberships
  add constraint company_memberships_all_projects_manager_check
  check (not can_access_all_projects or role = 'hse_manager');

alter table public.audit_events
  add column if not exists entity_key text
    check (entity_key is null or length(entity_key) <= 200);

create index if not exists audit_events_entity_idx
  on public.audit_events (company_id, entity_type, entity_id, created_at desc);

create index if not exists employee_project_assignments_lookup_idx
  on public.employee_project_assignments (company_id, employee_id, project_id)
  where is_active;

create index if not exists file_objects_company_project_idx
  on public.file_objects (company_id, project_id, bucket_id, classification)
  where lifecycle_state = 'active';

-- Dedicated non-exposed audit table for platform-level security changes that
-- do not belong to a single company_id (e.g. private.platform_admins).
create table if not exists private.platform_audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity_type text not null,
  target_user_id uuid references auth.users (id) on delete set null,
  changed_fields text[] not null default '{}',
  created_at timestamptz not null default now()
);

alter table private.platform_audit_events enable row level security;
revoke all on private.platform_audit_events from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Hardened authorization helpers (private schema, pinned search_path)
-- -----------------------------------------------------------------------------

create or replace function private.is_active_company_member(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.company_memberships as m
    join public.companies as c on c.id = m.company_id
    where m.company_id = p_company_id
      and m.user_id = (select auth.uid())
      and m.is_active
      and c.is_active
      and c.archived_at is null
  );
$$;

create or replace function private.is_company_hse_manager(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.company_memberships as m
    join public.companies as c on c.id = m.company_id
    where m.company_id = p_company_id
      and m.user_id = (select auth.uid())
      and m.role = 'hse_manager'
      and m.is_active
      and c.is_active
      and c.archived_at is null
  );
$$;

create or replace function private.can_manage_projects(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.company_memberships as m
    join public.companies as c on c.id = m.company_id
    where m.company_id = p_company_id
      and m.user_id = (select auth.uid())
      and m.role = 'hse_manager'
      and m.is_active
      and m.can_access_all_projects
      and c.is_active
      and c.archived_at is null
  );
$$;

create or replace function private.can_manage_company_data(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_platform_admin()
    or private.can_manage_projects(p_company_id);
$$;

create or replace function private.can_access_project(p_company_id uuid, p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_project_id is not null and (
    exists (
      select 1
      from public.company_memberships as cm
      join public.companies as c on c.id = cm.company_id
      where cm.company_id = p_company_id
        and cm.user_id = (select auth.uid())
        and cm.role = 'hse_manager'
        and cm.is_active
        and cm.can_access_all_projects
        and c.is_active
        and c.archived_at is null
    )
    or exists (
      select 1
      from public.project_memberships as pm
      join public.company_memberships as cm
        on cm.company_id = pm.company_id
        and cm.user_id = pm.user_id
      join public.companies as c on c.id = pm.company_id
      where pm.company_id = p_company_id
        and pm.project_id = p_project_id
        and pm.user_id = (select auth.uid())
        and pm.is_active
        and cm.is_active
        and c.is_active
        and c.archived_at is null
        and (pm.ends_at is null or pm.ends_at > now())
    )
  );
$$;

-- Company-wide (project_id IS NULL) writes are limited to platform admins and
-- active company-wide HSE Managers. Single-project supervisors and safety
-- officers cannot mutate company-wide master data.
create or replace function private.can_write_company_data(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_manage_company_data(p_company_id);
$$;

-- Enforces effective PROJECT-LEVEL role: a company-level supervisor/officer
-- assigned as 'viewer' on a project CANNOT write to that project.
create or replace function private.can_write_project_data(p_company_id uuid, p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_project_id is not null and (
    private.is_platform_admin()
    or private.can_manage_projects(p_company_id)
    or exists (
      select 1
      from public.project_memberships as pm
      join public.company_memberships as cm
        on cm.company_id = pm.company_id
        and cm.user_id = pm.user_id
      join public.companies as c on c.id = pm.company_id
      where pm.company_id = p_company_id
        and pm.project_id = p_project_id
        and pm.user_id = (select auth.uid())
        and pm.is_active
        and cm.is_active
        and c.is_active
        and c.archived_at is null
        and (pm.ends_at is null or pm.ends_at > now())
        and pm.role in ('hse_manager', 'hse_supervisor', 'safety_officer')
    )
  );
$$;

create or replace function private.can_supervise_project(p_company_id uuid, p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_project_id is not null and (
    private.is_platform_admin()
    or private.can_manage_projects(p_company_id)
    or exists (
      select 1
      from public.project_memberships as pm
      join public.company_memberships as cm
        on cm.company_id = pm.company_id
        and cm.user_id = pm.user_id
      join public.companies as c on c.id = pm.company_id
      where pm.company_id = p_company_id
        and pm.project_id = p_project_id
        and pm.user_id = (select auth.uid())
        and pm.is_active
        and cm.is_active
        and c.is_active
        and c.archived_at is null
        and (pm.ends_at is null or pm.ends_at > now())
        and pm.role in ('hse_manager', 'hse_supervisor')
    )
  );
$$;

-- Checks whether an arbitrary user UUID is an active member authorized to be
-- assigned as an approval reviewer for the specified company/project scope.
create or replace function private.user_can_review_scope(
  p_user_id uuid,
  p_company_id uuid,
  p_project_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id is not null and (
    exists (
      select 1
      from private.platform_admins as pa
      where pa.user_id = p_user_id
    )
    or exists (
      select 1
      from public.company_memberships as cm
      join public.companies as c on c.id = cm.company_id
      where cm.company_id = p_company_id
        and cm.user_id = p_user_id
        and cm.is_active
        and cm.role = 'hse_manager'
        and cm.can_access_all_projects
        and c.is_active
        and c.archived_at is null
    )
    or (
      p_project_id is not null and exists (
        select 1
        from public.project_memberships as pm
        join public.company_memberships as cm
          on cm.company_id = pm.company_id
          and cm.user_id = pm.user_id
        join public.companies as c on c.id = pm.company_id
        where pm.company_id = p_company_id
          and pm.project_id = p_project_id
          and pm.user_id = p_user_id
          and pm.is_active
          and cm.is_active
          and c.is_active
          and c.archived_at is null
          and (pm.ends_at is null or pm.ends_at > now())
          and pm.role in ('hse_manager', 'hse_supervisor', 'safety_officer')
      )
    )
  );
$$;

-- Unified confidentiality + active membership + project access check for files.
create or replace function private.can_read_file_metadata(
  p_company_id uuid,
  p_project_id uuid,
  p_bucket_id text,
  p_classification text,
  p_owner_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_platform_admin()
    or (
      private.is_active_company_member(p_company_id)
      and (
        private.can_manage_projects(p_company_id)
        or (
          (
            p_bucket_id = 'employee-documents'
            or p_classification = 'restricted'
          ) and (
            p_owner_id = (select auth.uid())
            and (
              case
                when p_project_id is null then private.can_manage_projects(p_company_id)
                else private.can_supervise_project(p_company_id, p_project_id)
              end
            )
          )
        )
        or (
          p_bucket_id <> 'employee-documents'
          and p_classification = 'confidential'
          and (
            (p_project_id is not null and private.can_supervise_project(p_company_id, p_project_id))
            or (
              p_owner_id = (select auth.uid())
              and (p_project_id is null or private.can_access_project(p_company_id, p_project_id))
            )
          )
        )
        or (
          p_bucket_id <> 'employee-documents'
          and p_classification = 'internal'
          and (
            p_project_id is null
            or private.can_access_project(p_company_id, p_project_id)
          )
        )
      )
    );
$$;

create or replace function private.can_write_file_metadata(
  p_company_id uuid,
  p_project_id uuid,
  p_bucket_id text,
  p_classification text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_platform_admin()
    or case
      when p_bucket_id = 'employee-documents' or p_classification = 'restricted' then
        case
          when p_project_id is null then private.can_manage_projects(p_company_id)
          else private.can_supervise_project(p_company_id, p_project_id)
        end
      else
        case
          when p_project_id is null then private.can_manage_projects(p_company_id)
          else private.can_write_project_data(p_company_id, p_project_id)
        end
    end;
$$;

create or replace function private.is_valid_storage_path(
  p_company_id uuid,
  p_project_id uuid,
  p_object_path text
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_object_path is not null
    and length(p_object_path) between 1 and 1024
    and left(p_object_path, 1) <> '/'
    and position('..' in p_object_path) = 0
    and position(chr(92) in p_object_path) = 0
    and case
      when p_project_id is null then
        p_object_path like ('company/' || p_company_id::text || '/%')
        and p_object_path not like ('company/' || p_company_id::text || '/projects/%')
        and length(p_object_path) > length('company/' || p_company_id::text || '/')
      else
        p_object_path like ('company/' || p_company_id::text || '/projects/' || p_project_id::text || '/%')
        and length(p_object_path) > length('company/' || p_company_id::text || '/projects/' || p_project_id::text || '/')
    end;
$$;

revoke all on function private.can_manage_company_data(uuid) from public, anon;
revoke all on function private.can_supervise_project(uuid, uuid) from public, anon;
revoke all on function private.user_can_review_scope(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function private.can_read_file_metadata(uuid, uuid, text, text, uuid) from public, anon;
revoke all on function private.can_write_file_metadata(uuid, uuid, text, text) from public, anon;
revoke all on function private.is_valid_storage_path(uuid, uuid, text) from public, anon;

grant execute on function private.can_manage_company_data(uuid) to authenticated;
grant execute on function private.can_supervise_project(uuid, uuid) to authenticated;
grant execute on function private.can_read_file_metadata(uuid, uuid, text, text, uuid) to authenticated;
grant execute on function private.can_write_file_metadata(uuid, uuid, text, text) to authenticated;
grant execute on function private.is_valid_storage_path(uuid, uuid, text) to authenticated;
-- user_can_review_scope stays restricted to owner/security-definer callers only.

-- -----------------------------------------------------------------------------
-- 3. Integrity & immutability triggers
-- -----------------------------------------------------------------------------

create or replace function private.validate_approval_request_scope()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  record_project_id uuid;
begin
  if tg_op = 'UPDATE' then
    if new.company_id is distinct from old.company_id
      or new.project_id is distinct from old.project_id
      or new.record_id is distinct from old.record_id
      or new.requested_by is distinct from old.requested_by
      or new.submitted_at is distinct from old.submitted_at then
      raise exception 'Approval scope and requester fields cannot be modified' using errcode = '22023';
    end if;
  end if;

  select r.project_id
    into record_project_id
    from public.hse_records as r
   where r.company_id = new.company_id
     and r.id = new.record_id;

  if not found then
    raise exception 'Referenced HSE record was not found in this company' using errcode = '22023';
  end if;

  if record_project_id is distinct from new.project_id then
    raise exception 'Approval request project must match the linked HSE record project' using errcode = '22023';
  end if;

  if tg_op = 'INSERT' then
    if new.status <> 'pending' or new.decided_at is not null then
      raise exception 'New approval requests must start pending without a decision timestamp' using errcode = '22023';
    end if;
  end if;

  if new.assigned_to is not null
    and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to)
    and not private.user_can_review_scope(new.assigned_to, new.company_id, new.project_id) then
    raise exception 'Assigned reviewer must be an active member authorized for this scope' using errcode = '22023';
  end if;

  return new;
end;
$$;

create or replace function private.validate_file_object_scope()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  record_project_id uuid;
  old_rank integer;
  new_rank integer;
begin
  if tg_op = 'UPDATE' then
    if new.company_id is distinct from old.company_id
      or new.project_id is distinct from old.project_id
      or new.bucket_id is distinct from old.bucket_id
      or new.object_path is distinct from old.object_path
      or new.owner_id is distinct from old.owner_id
      or new.employee_id is distinct from old.employee_id
      or new.hse_record_id is distinct from old.hse_record_id
      or new.byte_size is distinct from old.byte_size
      or new.content_type is distinct from old.content_type
      or new.created_at is distinct from old.created_at then
      raise exception 'File identity, storage path, and parent links cannot be changed after creation' using errcode = '22023';
    end if;

    old_rank := case old.classification when 'internal' then 1 when 'confidential' then 2 else 3 end;
    new_rank := case new.classification when 'internal' then 1 when 'confidential' then 2 else 3 end;
    if new_rank < old_rank
      and not (private.is_platform_admin() or private.can_manage_projects(new.company_id)) then
      raise exception 'Only a platform administrator or company-wide HSE manager may lower file classification' using errcode = '42501';
    end if;
  end if;

  if not private.is_valid_storage_path(new.company_id, new.project_id, new.object_path) then
    raise exception 'Storage object path must follow the company/project prefix without traversal segments' using errcode = '22023';
  end if;

  if new.bucket_id = 'employee-documents' and new.classification not in ('confidential', 'restricted') then
    raise exception 'Employee documents must be classified as confidential or restricted' using errcode = '22023';
  end if;

  if new.hse_record_id is not null then
    select r.project_id
      into record_project_id
      from public.hse_records as r
     where r.company_id = new.company_id
       and r.id = new.hse_record_id;

    if not found then
      raise exception 'Linked HSE record was not found in this company' using errcode = '22023';
    end if;

    if record_project_id is distinct from new.project_id then
      raise exception 'File project must match the linked HSE record project' using errcode = '22023';
    end if;
  end if;

  return new;
end;
$$;

create or replace function private.validate_report_run_file_scope()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  file_company_id uuid;
  file_project_id uuid;
begin
  if new.file_object_id is not null then
    select f.company_id, f.project_id
      into file_company_id, file_project_id
      from public.file_objects as f
     where f.id = new.file_object_id;

    if not found then
      raise exception 'Referenced report file was not found' using errcode = '22023';
    end if;

    if file_company_id is distinct from new.company_id
      or file_project_id is distinct from new.project_id then
      raise exception 'Report file must belong to the same company and project as the report run' using errcode = '22023';
    end if;
  end if;

  return new;
end;
$$;

create or replace function private.set_company_settings_updated_by()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    new.updated_by := (select auth.uid());
  end if;
  return new;
end;
$$;

create or replace function private.set_hse_record_updated_by()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    new.updated_by := (select auth.uid());
  end if;
  return new;
end;
$$;

create or replace function private.prevent_append_only_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Append-only records in %.% cannot be updated or deleted', tg_table_schema, tg_table_name
    using errcode = '42501';
end;
$$;

revoke all on function private.validate_approval_request_scope() from public, anon, authenticated;
revoke all on function private.validate_file_object_scope() from public, anon, authenticated;
revoke all on function private.validate_report_run_file_scope() from public, anon, authenticated;
revoke all on function private.set_company_settings_updated_by() from public, anon, authenticated;
revoke all on function private.set_hse_record_updated_by() from public, anon, authenticated;
revoke all on function private.prevent_append_only_mutation() from public, anon, authenticated;

drop trigger if exists approval_requests_validate_scope on public.approval_requests;
create trigger approval_requests_validate_scope
  before insert or update on public.approval_requests
  for each row execute function private.validate_approval_request_scope();

drop trigger if exists file_objects_validate_scope on public.file_objects;
create trigger file_objects_validate_scope
  before insert or update on public.file_objects
  for each row execute function private.validate_file_object_scope();

drop trigger if exists report_runs_validate_file_scope on public.report_runs;
create trigger report_runs_validate_file_scope
  before insert or update on public.report_runs
  for each row execute function private.validate_report_run_file_scope();

drop trigger if exists company_settings_set_updated_by on public.company_settings;
create trigger company_settings_set_updated_by
  before insert or update on public.company_settings
  for each row execute function private.set_company_settings_updated_by();

drop trigger if exists hse_records_set_updated_by on public.hse_records;
create trigger hse_records_set_updated_by
  before insert or update on public.hse_records
  for each row execute function private.set_hse_record_updated_by();

drop trigger if exists audit_events_append_only on public.audit_events;
create trigger audit_events_append_only
  before update or delete on public.audit_events
  for each row execute function private.prevent_append_only_mutation();

drop trigger if exists approval_events_append_only on public.approval_events;
create trigger approval_events_append_only
  before update or delete on public.approval_events
  for each row execute function private.prevent_append_only_mutation();

drop trigger if exists platform_audit_events_append_only on private.platform_audit_events;
create trigger platform_audit_events_append_only
  before update or delete on private.platform_audit_events
  for each row execute function private.prevent_append_only_mutation();

-- -----------------------------------------------------------------------------
-- 4. Hardened audit triggers (adds entity_key + missing security tables)
-- -----------------------------------------------------------------------------

create or replace function private.audit_scoped_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_json jsonb;
  new_json jsonb;
  company_value uuid;
  project_value uuid;
  record_value uuid;
  entity_key_value text;
  id_text text;
  changed text[];
begin
  if tg_op = 'DELETE' then
    old_json := to_jsonb(old);
    new_json := '{}'::jsonb;
  elsif tg_op = 'INSERT' then
    old_json := '{}'::jsonb;
    new_json := to_jsonb(new);
  else
    old_json := to_jsonb(old);
    new_json := to_jsonb(new);
  end if;

  company_value := coalesce((new_json ->> 'company_id')::uuid, (old_json ->> 'company_id')::uuid);
  if company_value is null and tg_table_name = 'companies' then
    company_value := coalesce((new_json ->> 'id')::uuid, (old_json ->> 'id')::uuid);
  end if;
  if company_value is null then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  project_value := coalesce((new_json ->> 'project_id')::uuid, (old_json ->> 'project_id')::uuid);

  if project_value is null and tg_table_name = 'approval_events' then
    id_text := coalesce(new_json ->> 'approval_id', old_json ->> 'approval_id');
    if id_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select ar.project_id
        into project_value
        from public.approval_requests as ar
       where ar.company_id = company_value
         and ar.id = id_text::uuid;
    end if;
    id_text := null;
  end if;

  id_text := coalesce(new_json ->> 'id', old_json ->> 'id');
  if id_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    record_value := id_text::uuid;
  end if;

  if tg_table_name = 'company_settings' then
    entity_key_value := coalesce(new_json ->> 'setting_key', old_json ->> 'setting_key');
  elsif tg_table_name = 'approval_events' then
    entity_key_value := coalesce(new_json ->> 'event_type', old_json ->> 'event_type');
  elsif tg_table_name in ('company_memberships', 'project_memberships') then
    entity_key_value := coalesce(new_json ->> 'user_id', old_json ->> 'user_id');
  end if;

  select coalesce(array_agg(k order by k), '{}')
    into changed
    from (
      select key as k from jsonb_each(old_json)
      union
      select key as k from jsonb_each(new_json)
    ) as keys
   where old_json -> k is distinct from new_json -> k
     and k <> 'updated_at';

  insert into public.audit_events (
    company_id, project_id, actor_id, action, entity_type, entity_id, entity_key, changed_fields
  ) values (
    company_value, project_value, (select auth.uid()), lower(tg_op),
    tg_table_name, record_value, entity_key_value, changed
  );

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

create or replace function private.audit_platform_admin_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.platform_audit_events (
    actor_id, action, entity_type, target_user_id, changed_fields
  ) values (
    (select auth.uid()),
    lower(tg_op),
    tg_table_name,
    coalesce(case when tg_op = 'DELETE' then old.user_id else new.user_id end, null),
    array['user_id', 'granted_by']
  );

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

revoke all on function private.audit_scoped_mutation() from public, anon, authenticated;
revoke all on function private.audit_platform_admin_change() from public, anon, authenticated;

drop trigger if exists company_memberships_audit_mutation on public.company_memberships;
create trigger company_memberships_audit_mutation
  after insert or update or delete on public.company_memberships
  for each row execute function private.audit_scoped_mutation();

drop trigger if exists project_memberships_audit_mutation on public.project_memberships;
create trigger project_memberships_audit_mutation
  after insert or update or delete on public.project_memberships
  for each row execute function private.audit_scoped_mutation();

drop trigger if exists employee_project_assignments_audit_mutation on public.employee_project_assignments;
create trigger employee_project_assignments_audit_mutation
  after insert or update or delete on public.employee_project_assignments
  for each row execute function private.audit_scoped_mutation();

drop trigger if exists approval_requests_audit_mutation on public.approval_requests;
create trigger approval_requests_audit_mutation
  after insert or update or delete on public.approval_requests
  for each row execute function private.audit_scoped_mutation();

drop trigger if exists approval_events_audit_mutation on public.approval_events;
create trigger approval_events_audit_mutation
  after insert on public.approval_events
  for each row execute function private.audit_scoped_mutation();

drop trigger if exists report_definitions_audit_mutation on public.report_definitions;
create trigger report_definitions_audit_mutation
  after insert or update or delete on public.report_definitions
  for each row execute function private.audit_scoped_mutation();

drop trigger if exists platform_admins_audit_mutation on private.platform_admins;
create trigger platform_admins_audit_mutation
  after insert or update or delete on private.platform_admins
  for each row execute function private.audit_platform_admin_change();

-- -----------------------------------------------------------------------------
-- 5. Hardened RPCs (preserving existing signatures for app compatibility)
-- -----------------------------------------------------------------------------

create or replace function public.save_project(
  p_company_id uuid,
  p_project_id uuid,
  p_code text,
  p_name text,
  p_location text,
  p_client_name text,
  p_manager_name text,
  p_status text,
  p_start_date date,
  p_end_date date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  result_id uuid;
  existing_archived_at timestamptz;
begin
  if not (private.is_platform_admin() or private.can_manage_projects(p_company_id)) then
    raise exception 'Project management access required' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.companies as c
     where c.id = p_company_id and c.is_active and c.archived_at is null
  ) then
    raise exception 'An active company is required' using errcode = '22023';
  end if;

  if length(btrim(coalesce(p_code, ''))) not between 1 and 40
    or length(btrim(coalesce(p_name, ''))) not between 2 and 180
    or length(btrim(coalesce(p_location, ''))) > 240
    or length(btrim(coalesce(p_client_name, ''))) > 180
    or length(btrim(coalesce(p_manager_name, ''))) > 120
    or coalesce(p_status, '') not in ('planning', 'active', 'on_hold', 'completed') then
    raise exception 'Project details are invalid or outside permitted limits' using errcode = '22023';
  end if;

  if p_start_date is not null and p_end_date is not null and p_end_date < p_start_date then
    raise exception 'Project end date must be on or after its start date' using errcode = '22023';
  end if;

  if p_project_id is null then
    insert into public.projects (
      company_id, code, name, location, client_name, manager_name,
      status, start_date, end_date, created_by
    ) values (
      p_company_id,
      upper(btrim(p_code)),
      btrim(p_name),
      nullif(btrim(coalesce(p_location, '')), ''),
      nullif(btrim(coalesce(p_client_name, '')), ''),
      nullif(btrim(coalesce(p_manager_name, '')), ''),
      p_status,
      p_start_date,
      p_end_date,
      (select auth.uid())
    )
    returning id into result_id;
  else
    select p.archived_at
      into existing_archived_at
      from public.projects as p
     where p.id = p_project_id and p.company_id = p_company_id
       for update;

    if not found then
      raise exception 'Project not found in this company' using errcode = 'P0002';
    end if;

    if existing_archived_at is not null then
      raise exception 'Restore this archived project before editing it' using errcode = '55000';
    end if;

    update public.projects
       set code = upper(btrim(p_code)),
           name = btrim(p_name),
           location = nullif(btrim(coalesce(p_location, '')), ''),
           client_name = nullif(btrim(coalesce(p_client_name, '')), ''),
           manager_name = nullif(btrim(coalesce(p_manager_name, '')), ''),
           status = p_status,
           start_date = p_start_date,
           end_date = p_end_date,
           updated_at = now()
     where id = p_project_id and company_id = p_company_id
     returning id into result_id;
  end if;

  return result_id;
end;
$$;

create or replace function public.decide_approval_request(
  p_approval_id uuid,
  p_decision text,
  p_comment text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_row public.approval_requests%rowtype;
  caller_id uuid := (select auth.uid());
begin
  if p_decision not in ('approved', 'rejected', 'returned') then
    raise exception 'Approval decision is invalid' using errcode = '22023';
  end if;

  select * into request_row
    from public.approval_requests
   where id = p_approval_id
     for update;

  if not found then
    raise exception 'Approval request not found' using errcode = 'P0002';
  end if;

  if request_row.status <> 'pending' then
    raise exception 'Approval request is not pending' using errcode = '55000';
  end if;

  if not private.is_platform_admin() then
    if request_row.assigned_to is distinct from caller_id then
      raise exception 'Only the assigned reviewer can decide this request' using errcode = '42501';
    end if;

    if not private.user_can_review_scope(caller_id, request_row.company_id, request_row.project_id) then
      raise exception 'Reviewer no longer has active authorization for this scope' using errcode = '42501';
    end if;
  end if;

  update public.approval_requests
     set status = p_decision,
         decided_at = case when p_decision = 'returned' then null else now() end,
         updated_at = now()
   where id = p_approval_id;

  insert into public.approval_events (company_id, approval_id, actor_id, event_type, comment)
  values (
    request_row.company_id,
    request_row.id,
    caller_id,
    p_decision,
    nullif(btrim(coalesce(p_comment, '')), '')
  );
end;
$$;

revoke all on function public.save_project(uuid, uuid, text, text, text, text, text, text, date, date) from public, anon;
revoke all on function public.decide_approval_request(uuid, text, text) from public, anon;
grant execute on function public.save_project(uuid, uuid, text, text, text, text, text, text, date, date) to authenticated;
grant execute on function public.decide_approval_request(uuid, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Explicit column-level UPDATE grants (prevents mutating ownership/tenant IDs)
-- -----------------------------------------------------------------------------

-- All project writes must flow through SECURITY DEFINER RPCs (save_project,
-- set_project_archived, admin_create_project) so archived/status invariants
-- cannot be bypassed via direct PostgREST table INSERT/UPDATE.
revoke insert, update on public.projects from authenticated;

revoke update on public.companies, public.employees, public.contractors, public.suppliers,
  public.employee_project_assignments, public.hse_records, public.report_definitions,
  public.report_runs, public.company_settings, public.file_objects
  from authenticated;

grant update (name, timezone, code, industry, location, contact_name, contact_email, contact_phone)
  on public.companies to authenticated;

grant update (employee_number, full_name, job_title, department, email, phone, employment_status, hire_date, archived_at)
  on public.employees to authenticated;

grant update (project_id, contractor_number, name, trade, contact_name, email, phone, location, worker_count, contract_end, status, archived_at)
  on public.contractors to authenticated;

grant update (supplier_number, name, category, contact_name, email, phone, location, valid_until, status, archived_at)
  on public.suppliers to authenticated;

grant update (starts_on, ends_on, is_active)
  on public.employee_project_assignments to authenticated;

grant update (reference, title, category, status, priority, location, occurred_at, due_at, owner_name, description, action_text, details, archived_at, updated_by)
  on public.hse_records to authenticated;

grant update (name, report_type, configuration, is_active)
  on public.report_definitions to authenticated;

grant update (status, result_summary, completed_at)
  on public.report_runs to authenticated;

grant update (setting_value, updated_by)
  on public.company_settings to authenticated;

grant update (file_name, classification, lifecycle_state)
  on public.file_objects to authenticated;

-- -----------------------------------------------------------------------------
-- 7. Tightened RLS policies (public tables)
-- -----------------------------------------------------------------------------

drop policy if exists companies_update_company_managers on public.companies;
create policy companies_update_company_managers
  on public.companies for update to authenticated
  using ((select private.can_manage_company_data(id)))
  with check ((select private.can_manage_company_data(id)));

drop policy if exists employees_select_scope on public.employees;
create policy employees_select_scope
  on public.employees for select to authenticated
  using (
    (select private.can_manage_company_data(company_id))
    or exists (
      select 1
      from public.employee_project_assignments as a
      where a.company_id = employees.company_id
        and a.employee_id = employees.id
        and a.is_active
        and (a.ends_on is null or a.ends_on >= current_date)
        and (select private.can_access_project(a.company_id, a.project_id))
    )
  );

drop policy if exists contractors_insert_scope on public.contractors;
create policy contractors_insert_scope
  on public.contractors for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and case
      when project_id is null then (select private.can_write_company_data(company_id))
      else (select private.can_write_project_data(company_id, project_id))
    end
  );

drop policy if exists contractors_update_scope on public.contractors;
create policy contractors_update_scope
  on public.contractors for update to authenticated
  using (
    case
      when project_id is null then (select private.can_write_company_data(company_id))
      else (select private.can_write_project_data(company_id, project_id))
    end
  )
  with check (
    case
      when project_id is null then (select private.can_write_company_data(company_id))
      else (select private.can_write_project_data(company_id, project_id))
    end
  );

drop policy if exists approval_requests_select_scope on public.approval_requests;
create policy approval_requests_select_scope
  on public.approval_requests for select to authenticated
  using (
    (select private.is_platform_admin())
    or (
      (select private.is_active_company_member(company_id))
      and (
        (select private.can_manage_projects(company_id))
        or (project_id is null and (requested_by = (select auth.uid()) or assigned_to = (select auth.uid())))
        or (project_id is not null and (select private.can_access_project(company_id, project_id)))
      )
    )
  );

drop policy if exists approval_requests_insert_scope on public.approval_requests;
create policy approval_requests_insert_scope
  on public.approval_requests for insert to authenticated
  with check (
    requested_by = (select auth.uid())
    and status = 'pending'
    and decided_at is null
    and case
      when project_id is null then (select private.can_write_company_data(company_id))
      else (select private.can_write_project_data(company_id, project_id))
    end
  );
  -- assigned_to authorization is enforced by SECURITY DEFINER trigger
  -- private.validate_approval_request_scope() so user_can_review_scope()
  -- is never exposed directly to authenticated callers.

drop policy if exists report_runs_insert_scope on public.report_runs;
create policy report_runs_insert_scope
  on public.report_runs for insert to authenticated
  with check (
    requested_by = (select auth.uid())
    and status = 'queued'
    and completed_at is null
    and file_object_id is null
    and case
      when project_id is null then (select private.can_write_company_data(company_id))
      else (select private.can_write_project_data(company_id, project_id))
    end
  );

drop policy if exists company_settings_insert_manager on public.company_settings;
create policy company_settings_insert_manager
  on public.company_settings for insert to authenticated
  with check (
    (select private.can_manage_company_data(company_id))
    and updated_by = (select auth.uid())
  );

drop policy if exists company_settings_update_manager on public.company_settings;
create policy company_settings_update_manager
  on public.company_settings for update to authenticated
  using ((select private.can_manage_company_data(company_id)))
  with check (
    (select private.can_manage_company_data(company_id))
    and updated_by = (select auth.uid())
  );

drop policy if exists report_definitions_insert_scope on public.report_definitions;
create policy report_definitions_insert_scope
  on public.report_definitions for insert to authenticated
  with check (
    (select private.can_manage_company_data(company_id))
    and created_by = (select auth.uid())
  );

drop policy if exists report_definitions_update_scope on public.report_definitions;
create policy report_definitions_update_scope
  on public.report_definitions for update to authenticated
  using ((select private.can_manage_company_data(company_id)))
  with check ((select private.can_manage_company_data(company_id)));

drop policy if exists report_runs_update_scope on public.report_runs;
create policy report_runs_update_scope
  on public.report_runs for update to authenticated
  using ((select private.can_manage_company_data(company_id)))
  with check ((select private.can_manage_company_data(company_id)));

drop policy if exists file_objects_select_scope on public.file_objects;
create policy file_objects_select_scope
  on public.file_objects for select to authenticated
  using (
    (select private.can_read_file_metadata(company_id, project_id, bucket_id, classification, owner_id))
  );

drop policy if exists file_objects_insert_scope on public.file_objects;
create policy file_objects_insert_scope
  on public.file_objects for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and lifecycle_state = 'active'
    and (select private.can_write_file_metadata(company_id, project_id, bucket_id, classification))
    and (select private.is_valid_storage_path(company_id, project_id, object_path))
    and (bucket_id <> 'employee-documents' or classification in ('confidential', 'restricted'))
  );

drop policy if exists file_objects_update_scope on public.file_objects;
create policy file_objects_update_scope
  on public.file_objects for update to authenticated
  using (
    (select private.is_platform_admin())
    or (
      (select private.can_write_file_metadata(company_id, project_id, bucket_id, classification))
      and (
        owner_id = (select auth.uid())
        or (select private.can_manage_projects(company_id))
        or (project_id is not null and (select private.can_supervise_project(company_id, project_id)))
      )
    )
  )
  with check (
    (select private.is_platform_admin())
    or (
      (select private.can_write_file_metadata(company_id, project_id, bucket_id, classification))
      and (
        owner_id = (select auth.uid())
        or (select private.can_manage_projects(company_id))
        or (project_id is not null and (select private.can_supervise_project(company_id, project_id)))
      )
    )
  );

drop policy if exists audit_events_select_scope on public.audit_events;
create policy audit_events_select_scope
  on public.audit_events for select to authenticated
  using (
    (select private.can_manage_company_data(company_id))
    or (project_id is not null and (select private.can_supervise_project(company_id, project_id)))
  );

-- -----------------------------------------------------------------------------
-- 8. Hardened private Storage policies (aligned with file_objects rules)
-- -----------------------------------------------------------------------------

drop policy if exists hse_private_files_select on storage.objects;
create policy hse_private_files_select
  on storage.objects for select to authenticated
  using (
    bucket_id in ('employee-documents', 'hse-evidence', 'report-attachments')
    and exists (
      select 1
      from public.file_objects as f
      where f.bucket_id = storage.objects.bucket_id
        and f.object_path = storage.objects.name
        and f.lifecycle_state = 'active'
        and (select private.can_read_file_metadata(f.company_id, f.project_id, f.bucket_id, f.classification, f.owner_id))
    )
  );

drop policy if exists hse_private_files_insert on storage.objects;
create policy hse_private_files_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('employee-documents', 'hse-evidence', 'report-attachments')
    and exists (
      select 1
      from public.file_objects as f
      where f.bucket_id = storage.objects.bucket_id
        and f.object_path = storage.objects.name
        and f.owner_id = (select auth.uid())
        and f.lifecycle_state = 'active'
        and (select private.is_valid_storage_path(f.company_id, f.project_id, storage.objects.name))
        and (select private.can_write_file_metadata(f.company_id, f.project_id, f.bucket_id, f.classification))
    )
  );

drop policy if exists hse_private_files_delete on storage.objects;
create policy hse_private_files_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('employee-documents', 'hse-evidence', 'report-attachments')
    and exists (
      select 1
      from public.file_objects as f
      where f.bucket_id = storage.objects.bucket_id
        and f.object_path = storage.objects.name
        and (
          (select private.can_manage_company_data(f.company_id))
          or (f.project_id is not null and (select private.can_supervise_project(f.company_id, f.project_id)))
          or (
            f.owner_id = (select auth.uid())
            and f.lifecycle_state <> 'active'
            and (select private.can_write_file_metadata(f.company_id, f.project_id, f.bucket_id, f.classification))
          )
        )
    )
  );

comment on function private.can_write_project_data(uuid, uuid) is
  'Enforces effective project-level write roles: platform admin, active company-wide hse_manager, or active non-expired project member with role in (hse_manager, hse_supervisor, safety_officer).';
comment on function private.can_read_file_metadata(uuid, uuid, text, text, uuid) is
  'Enforces active membership, project boundary, and classification rules for file_objects and private Storage downloads.';
comment on table private.platform_audit_events is
  'Append-only audit trail for platform-level security changes outside a single company tenant.';

commit;
