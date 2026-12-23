begin;

-- Extend the existing project model without replacing its tenant or membership keys.
alter table public.projects
  alter column status drop default,
  alter column status type text using status::text,
  alter column status set default 'active',
  add column client_name text check (client_name is null or length(client_name) <= 180),
  add column manager_name text check (manager_name is null or length(manager_name) <= 120);
alter table public.projects add constraint projects_status_check
  check (status in ('planning','active','on_hold','completed','archived'));

alter table public.companies
  add column code text check (code is null or length(code) between 1 and 40),
  add column industry text check (industry is null or length(industry) <= 120),
  add column location text check (location is null or length(location) <= 240),
  add column contact_name text check (contact_name is null or length(contact_name) <= 120),
  add column contact_email text check (contact_email is null or length(contact_email) <= 254),
  add column contact_phone text check (contact_phone is null or length(contact_phone) <= 40),
  add column archived_at timestamptz;
create unique index companies_code_lower_uidx on public.companies(lower(code)) where code is not null;

create function private.can_write_company_data(p_company_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.is_platform_admin() or exists (
    select 1 from public.company_memberships m join public.companies c on c.id=m.company_id
    where m.company_id=p_company_id and m.user_id=(select auth.uid()) and m.is_active
      and c.is_active and c.archived_at is null and m.role in ('hse_manager','hse_supervisor','safety_officer')
  );
$$;

create function private.can_write_project_data(p_company_id uuid,p_project_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.is_platform_admin() or (
    private.can_access_project(p_company_id,p_project_id) and exists (
      select 1 from public.company_memberships m where m.company_id=p_company_id
        and m.user_id=(select auth.uid()) and m.is_active
        and m.role in ('hse_manager','hse_supervisor','safety_officer')
    )
  );
$$;
revoke all on function private.can_write_company_data(uuid) from public,anon;
revoke all on function private.can_write_project_data(uuid,uuid) from public,anon;
grant execute on function private.can_write_company_data(uuid) to authenticated;
grant execute on function private.can_write_project_data(uuid,uuid) to authenticated;

create function public.save_project(
  p_company_id uuid,p_project_id uuid,p_code text,p_name text,p_location text,
  p_client_name text,p_manager_name text,p_status text,p_start_date date,p_end_date date
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare result_id uuid;
begin
  if not (private.is_platform_admin() or private.can_manage_projects(p_company_id)) then
    raise exception 'Project management access required' using errcode='42501';
  end if;
  if not exists(select 1 from public.companies c where c.id=p_company_id and c.is_active and c.archived_at is null) then
    raise exception 'An active company is required' using errcode='22023';
  end if;
  if length(btrim(coalesce(p_code,''))) not between 1 and 40
    or length(btrim(coalesce(p_name,''))) not between 2 and 180
    or length(btrim(coalesce(p_location,''))) > 240
    or length(btrim(coalesce(p_client_name,''))) > 180
    or length(btrim(coalesce(p_manager_name,''))) > 120
    or coalesce(p_status,'') not in ('planning','active','on_hold','completed') then
    raise exception 'Project details are invalid or outside permitted limits' using errcode='22023';
  end if;
  if p_start_date is not null and p_end_date is not null and p_end_date < p_start_date then
    raise exception 'Project end date must be on or after its start date' using errcode='22023';
  end if;
  if p_project_id is null then
    insert into public.projects(company_id,code,name,location,client_name,manager_name,status,start_date,end_date,created_by)
    values(p_company_id,upper(btrim(p_code)),btrim(p_name),nullif(btrim(coalesce(p_location,'')),''),
      nullif(btrim(coalesce(p_client_name,'')),''),nullif(btrim(coalesce(p_manager_name,'')),''),
      p_status,p_start_date,p_end_date,(select auth.uid()))
    returning id into result_id;
  else
    update public.projects set code=upper(btrim(p_code)),name=btrim(p_name),
      location=nullif(btrim(coalesce(p_location,'')),''),client_name=nullif(btrim(coalesce(p_client_name,'')),''),
      manager_name=nullif(btrim(coalesce(p_manager_name,'')),''),status=p_status,
      start_date=p_start_date,end_date=p_end_date,archived_at=null,updated_at=now()
    where id=p_project_id and company_id=p_company_id returning id into result_id;
    if result_id is null then raise exception 'Project not found in this company' using errcode='P0002'; end if;
  end if;
  return result_id;
end;
$$;

create function public.set_project_archived(p_project_id uuid,p_archived boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare company_value uuid;
begin
  select company_id into company_value from public.projects where id=p_project_id;
  if company_value is null then raise exception 'Project not found' using errcode='P0002'; end if;
  if not (private.is_platform_admin() or private.can_manage_projects(company_value)) then
    raise exception 'Project management access required' using errcode='42501';
  end if;
  update public.projects set
    status=case when p_archived then 'archived' when status='archived' then 'active' else status end,
    archived_at=case when p_archived then now() else null end,updated_at=now()
  where id=p_project_id and company_id=company_value;
end;
$$;
revoke all on function public.save_project(uuid,uuid,text,text,text,text,text,text,date,date) from public,anon;
revoke all on function public.set_project_archived(uuid,boolean) from public,anon;
grant execute on function public.save_project(uuid,uuid,text,text,text,text,text,text,date,date) to authenticated;
grant execute on function public.set_project_archived(uuid,boolean) to authenticated;

create policy companies_update_company_managers on public.companies for update to authenticated
using ((select private.is_company_hse_manager(id)) or (select private.is_platform_admin()))
with check ((select private.is_company_hse_manager(id)) or (select private.is_platform_admin()));

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  employee_number text not null check(length(btrim(employee_number)) between 1 and 40),
  full_name text not null check(length(btrim(full_name)) between 2 and 160),
  job_title text, department text, email text, phone text,
  employment_status text not null default 'active' check(employment_status in ('active','on_leave','inactive','archived')),
  hire_date date, archived_at timestamptz,
  created_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(company_id,employee_number), unique(company_id,id),
  check((employment_status='archived')=(archived_at is not null))
);
create table public.contractors (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  project_id uuid, contractor_number text not null check(length(btrim(contractor_number)) between 1 and 40),
  name text not null check(length(btrim(name)) between 2 and 180), trade text not null,
  contact_name text, email text, phone text, location text, worker_count integer not null default 0 check(worker_count>=0),
  contract_end date, status text not null default 'pending' check(status in ('active','pending','expired','suspended')),
  archived_at timestamptz, created_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(company_id,project_id) references public.projects(company_id,id) on delete restrict,
  unique(company_id,contractor_number), unique(company_id,id)
);
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  supplier_number text not null check(length(btrim(supplier_number)) between 1 and 40),
  name text not null check(length(btrim(name)) between 2 and 180), category text not null,
  contact_name text, email text, phone text, location text, valid_until date,
  status text not null default 'pending_review' check(status in ('approved','pending_review','suspended')),
  archived_at timestamptz, created_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(company_id,supplier_number), unique(company_id,id)
);
create table public.employee_project_assignments (
  id uuid primary key default gen_random_uuid(), company_id uuid not null,
  employee_id uuid not null, project_id uuid not null, starts_on date not null default current_date,
  ends_on date, is_active boolean not null default true,
  created_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key(company_id,employee_id) references public.employees(company_id,id) on delete restrict,
  foreign key(company_id,project_id) references public.projects(company_id,id) on delete restrict,
  check(ends_on is null or ends_on>=starts_on), unique(company_id,employee_id,project_id,starts_on)
);
create index employees_company_name_idx on public.employees(company_id,full_name);
create index contractors_company_status_idx on public.contractors(company_id,status);
create index suppliers_company_status_idx on public.suppliers(company_id,status);

create table public.hse_records (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  project_id uuid,
  record_type text not null check(record_type in (
    'daily_hse_report','incident','near_miss','safety_observation','inspection','toolbox_talk','ojt','training',
    'investigation','corrective_action','non_conformance','document','induction','attendance','shift','overtime','approval'
  )),
  reference text not null check(length(btrim(reference)) between 1 and 60),
  title text not null check(length(btrim(title)) between 2 and 180),
  category text not null default '', status text not null default 'open' check(length(status) between 1 and 60),
  priority text not null default 'medium' check(priority in ('low','medium','high','critical')),
  location text, occurred_at timestamptz, due_at timestamptz, owner_name text,
  description text not null default '', action_text text not null default '',
  details jsonb not null default '{}'::jsonb check(jsonb_typeof(details)='object'),
  archived_at timestamptz, created_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(company_id,project_id) references public.projects(company_id,id) on delete restrict,
  unique(company_id,record_type,reference), unique(company_id,id)
);
create index hse_records_scope_type_date_idx on public.hse_records(company_id,project_id,record_type,occurred_at desc);
create index hse_records_due_idx on public.hse_records(company_id,due_at) where archived_at is null;
create index hse_records_details_gin_idx on public.hse_records using gin(details jsonb_path_ops);

create table public.approval_requests (
  id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete restrict,
  project_id uuid, record_id uuid not null, requested_by uuid not null references public.profiles(id) on delete restrict,
  assigned_to uuid references public.profiles(id) on delete restrict,
  status text not null default 'pending' check(status in ('pending','returned','approved','rejected','cancelled')),
  submitted_at timestamptz not null default now(), decided_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(company_id,project_id) references public.projects(company_id,id) on delete restrict,
  foreign key(company_id,record_id) references public.hse_records(company_id,id) on delete restrict,
  unique(company_id,id)
);
create table public.approval_events (
  id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete restrict,
  approval_id uuid not null,
  actor_id uuid not null references public.profiles(id) on delete restrict,
  event_type text not null check(event_type in ('submitted','returned','approved','rejected','cancelled','reassigned')),
  comment text, created_at timestamptz not null default now(),
  foreign key(company_id,approval_id) references public.approval_requests(company_id,id) on delete restrict
);
create index approval_requests_assignee_status_idx on public.approval_requests(assigned_to,status,created_at desc);

create function private.record_approval_submission()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.approval_events(company_id,approval_id,actor_id,event_type)
  values(new.company_id,new.id,new.requested_by,'submitted');
  return new;
end;
$$;
revoke all on function private.record_approval_submission() from public,anon,authenticated;
create trigger approval_submission_event after insert on public.approval_requests
for each row execute function private.record_approval_submission();

create function public.decide_approval_request(p_approval_id uuid,p_decision text,p_comment text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare request_row public.approval_requests%rowtype;
begin
  if p_decision not in ('approved','rejected','returned') then
    raise exception 'Approval decision is invalid' using errcode='22023';
  end if;
  select * into request_row from public.approval_requests where id=p_approval_id for update;
  if not found then raise exception 'Approval request not found' using errcode='P0002'; end if;
  if request_row.status<>'pending' then raise exception 'Approval request is not pending' using errcode='55000'; end if;
  if not (private.is_platform_admin() or request_row.assigned_to=(select auth.uid())) then
    raise exception 'Only the assigned reviewer can decide this request' using errcode='42501';
  end if;
  update public.approval_requests set status=p_decision,
    decided_at=case when p_decision='returned' then null else now() end,updated_at=now()
  where id=p_approval_id;
  insert into public.approval_events(company_id,approval_id,actor_id,event_type,comment)
  values(request_row.company_id,request_row.id,(select auth.uid()),p_decision,nullif(btrim(coalesce(p_comment,'')),''));
end;
$$;
revoke all on function public.decide_approval_request(uuid,text,text) from public,anon;
grant execute on function public.decide_approval_request(uuid,text,text) to authenticated;

create table public.report_definitions (
  id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete restrict,
  name text not null check(length(btrim(name)) between 2 and 160), report_type text not null,
  configuration jsonb not null default '{}'::jsonb check(jsonb_typeof(configuration)='object'),
  is_active boolean not null default true, created_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(company_id,name), unique(company_id,id)
);
create table public.report_runs (
  id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete restrict,
  project_id uuid, definition_id uuid,
  requested_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  report_type text not null, date_from date, date_to date,
  status text not null default 'queued' check(status in ('queued','running','completed','failed','expired')),
  parameters jsonb not null default '{}'::jsonb check(jsonb_typeof(parameters)='object'),
  result_summary jsonb not null default '{}'::jsonb check(jsonb_typeof(result_summary)='object'),
  created_at timestamptz not null default now(), completed_at timestamptz,
  foreign key(company_id,project_id) references public.projects(company_id,id) on delete restrict,
  foreign key(company_id,definition_id) references public.report_definitions(company_id,id) on delete restrict,
  check(date_to is null or date_from is null or date_to>=date_from)
);
create table public.company_settings (
  company_id uuid not null references public.companies(id) on delete restrict,
  setting_key text not null check(length(setting_key) between 1 and 100), setting_value jsonb not null,
  updated_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  updated_at timestamptz not null default now(), primary key(company_id,setting_key)
);
create table public.file_objects (
  id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete restrict,
  project_id uuid, bucket_id text not null check(bucket_id in ('employee-documents','hse-evidence','report-attachments')),
  object_path text not null check(length(object_path) between 1 and 1024),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  file_name text not null check(length(file_name) between 1 and 255), content_type text not null,
  byte_size bigint not null check(byte_size between 1 and 104857600),
  classification text not null default 'internal' check(classification in ('internal','confidential','restricted')),
  employee_id uuid, hse_record_id uuid,
  lifecycle_state text not null default 'active' check(lifecycle_state in ('active','quarantined','archived','deleted')),
  created_at timestamptz not null default now(), unique(bucket_id,object_path),
  foreign key(company_id,project_id) references public.projects(company_id,id) on delete restrict,
  foreign key(company_id,employee_id) references public.employees(company_id,id) on delete restrict,
  foreign key(company_id,hse_record_id) references public.hse_records(company_id,id) on delete restrict
);
alter table public.report_runs add column file_object_id uuid references public.file_objects(id) on delete set null;
create table public.audit_events (
  id bigint generated always as identity primary key,
  company_id uuid not null references public.companies(id) on delete restrict,
  project_id uuid, actor_id uuid references public.profiles(id) on delete set null,
  action text not null, entity_type text not null, entity_id uuid, changed_fields text[] not null default '{}',
  created_at timestamptz not null default now(),
  foreign key(company_id,project_id) references public.projects(company_id,id) on delete restrict
);
create index audit_events_company_time_idx on public.audit_events(company_id,created_at desc);

create function private.audit_scoped_mutation()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare old_json jsonb; new_json jsonb; company_value uuid; project_value uuid; record_value uuid; changed text[];
begin
  if tg_op='DELETE' then old_json:=to_jsonb(old); new_json:='{}'::jsonb;
  elsif tg_op='INSERT' then old_json:='{}'::jsonb; new_json:=to_jsonb(new);
  else old_json:=to_jsonb(old); new_json:=to_jsonb(new); end if;
  company_value:=coalesce((new_json->>'company_id')::uuid,(old_json->>'company_id')::uuid);
  if company_value is null and tg_table_name='companies' then
    company_value:=coalesce((new_json->>'id')::uuid,(old_json->>'id')::uuid);
  end if;
  if company_value is null then
    if tg_op='DELETE' then return old; else return new; end if;
  end if;
  project_value:=coalesce((new_json->>'project_id')::uuid,(old_json->>'project_id')::uuid);
  record_value:=coalesce((new_json->>'id')::uuid,(old_json->>'id')::uuid);
  select coalesce(array_agg(k order by k),'{}') into changed from (
    select key k from jsonb_each(old_json) union select key k from jsonb_each(new_json)
  ) keys where old_json->k is distinct from new_json->k and k<>'updated_at';
  insert into public.audit_events(company_id,project_id,actor_id,action,entity_type,entity_id,changed_fields)
  values(company_value,project_value,(select auth.uid()),lower(tg_op),tg_table_name,record_value,changed);
  if tg_op='DELETE' then return old; else return new; end if;
end;
$$;
revoke all on function private.audit_scoped_mutation() from public,anon,authenticated;
create trigger projects_audit_mutation after insert or update or delete on public.projects for each row execute function private.audit_scoped_mutation();
create trigger companies_audit_mutation after insert or update or delete on public.companies for each row execute function private.audit_scoped_mutation();
create trigger employees_audit_mutation after insert or update or delete on public.employees for each row execute function private.audit_scoped_mutation();
create trigger contractors_audit_mutation after insert or update or delete on public.contractors for each row execute function private.audit_scoped_mutation();
create trigger suppliers_audit_mutation after insert or update or delete on public.suppliers for each row execute function private.audit_scoped_mutation();
create trigger hse_records_audit_mutation after insert or update or delete on public.hse_records for each row execute function private.audit_scoped_mutation();
create trigger file_objects_audit_mutation after insert or update or delete on public.file_objects for each row execute function private.audit_scoped_mutation();
create trigger company_settings_audit_mutation after insert or update or delete on public.company_settings for each row execute function private.audit_scoped_mutation();
create trigger report_runs_audit_mutation after insert or update or delete on public.report_runs for each row execute function private.audit_scoped_mutation();

do $$ declare t text; begin
  foreach t in array array['employees','contractors','suppliers','employee_project_assignments','hse_records','approval_requests','approval_events','report_definitions','report_runs','company_settings','file_objects','audit_events'] loop
    execute format('alter table public.%I enable row level security',t);
  end loop;
end $$;

revoke all on public.employees,public.contractors,public.suppliers,public.employee_project_assignments,
  public.hse_records,public.approval_requests,public.approval_events,public.report_definitions,
  public.report_runs,public.company_settings,public.file_objects,public.audit_events from anon,authenticated;
grant update(name,timezone,code,industry,location,contact_name,contact_email,contact_phone,is_active,archived_at) on public.companies to authenticated;
grant select,insert,update on public.employees,public.contractors,public.suppliers,public.employee_project_assignments,
  public.hse_records,public.report_definitions,public.report_runs,public.company_settings,public.file_objects to authenticated;
grant select,insert on public.approval_requests to authenticated;
grant select on public.approval_events to authenticated;
grant select on public.audit_events to authenticated;

create policy employees_select_scope on public.employees for select to authenticated using ((select private.is_platform_admin()) or (select private.is_active_company_member(company_id)));
create policy employees_insert_scope on public.employees for insert to authenticated with check ((select private.can_write_company_data(company_id)) and created_by=(select auth.uid()));
create policy employees_update_scope on public.employees for update to authenticated using ((select private.can_write_company_data(company_id))) with check ((select private.can_write_company_data(company_id)));
create policy contractors_select_scope on public.contractors for select to authenticated using ((select private.is_platform_admin()) or case when project_id is null then (select private.is_active_company_member(company_id)) else (select private.can_access_project(company_id,project_id)) end);
create policy contractors_insert_scope on public.contractors for insert to authenticated with check ((select private.can_write_company_data(company_id)) and (project_id is null or (select private.can_access_project(company_id,project_id))) and created_by=(select auth.uid()));
create policy contractors_update_scope on public.contractors for update to authenticated using ((select private.can_write_company_data(company_id))) with check ((select private.can_write_company_data(company_id)) and (project_id is null or (select private.can_access_project(company_id,project_id))));
create policy suppliers_select_scope on public.suppliers for select to authenticated using ((select private.is_platform_admin()) or (select private.is_active_company_member(company_id)));
create policy suppliers_insert_scope on public.suppliers for insert to authenticated with check ((select private.can_write_company_data(company_id)) and created_by=(select auth.uid()));
create policy suppliers_update_scope on public.suppliers for update to authenticated using ((select private.can_write_company_data(company_id))) with check ((select private.can_write_company_data(company_id)));
create policy employee_project_assignments_select_scope on public.employee_project_assignments for select to authenticated using ((select private.is_platform_admin()) or (select private.can_access_project(company_id,project_id)));
create policy employee_project_assignments_insert_scope on public.employee_project_assignments for insert to authenticated with check ((select private.can_write_project_data(company_id,project_id)) and created_by=(select auth.uid()));
create policy employee_project_assignments_update_scope on public.employee_project_assignments for update to authenticated using ((select private.can_write_project_data(company_id,project_id))) with check ((select private.can_write_project_data(company_id,project_id)));
create policy hse_records_select_scope on public.hse_records for select to authenticated using ((select private.is_platform_admin()) or case when project_id is null then (select private.is_active_company_member(company_id)) else (select private.can_access_project(company_id,project_id)) end);
create policy hse_records_insert_scope on public.hse_records for insert to authenticated with check ((case when project_id is null then (select private.can_write_company_data(company_id)) else (select private.can_write_project_data(company_id,project_id)) end) and created_by=(select auth.uid()));
create policy hse_records_update_scope on public.hse_records for update to authenticated using (case when project_id is null then (select private.can_write_company_data(company_id)) else (select private.can_write_project_data(company_id,project_id)) end) with check (case when project_id is null then (select private.can_write_company_data(company_id)) else (select private.can_write_project_data(company_id,project_id)) end);
create policy approval_requests_select_scope on public.approval_requests for select to authenticated using ((select private.is_platform_admin()) or requested_by=(select auth.uid()) or assigned_to=(select auth.uid()) or case when project_id is null then (select private.is_active_company_member(company_id)) else (select private.can_access_project(company_id,project_id)) end);
create policy approval_requests_insert_scope on public.approval_requests for insert to authenticated with check (requested_by=(select auth.uid()) and status='pending' and (case when project_id is null then (select private.can_write_company_data(company_id)) else (select private.can_write_project_data(company_id,project_id)) end) and (assigned_to is null or exists(select 1 from public.company_memberships m where m.company_id=approval_requests.company_id and m.user_id=approval_requests.assigned_to and m.is_active and (approval_requests.project_id is null or m.can_access_all_projects or exists(select 1 from public.project_memberships pm where pm.company_id=approval_requests.company_id and pm.project_id=approval_requests.project_id and pm.user_id=approval_requests.assigned_to and pm.is_active and (pm.ends_at is null or pm.ends_at>now()))))));
create policy approval_events_select_scope on public.approval_events for select to authenticated using ((select private.is_platform_admin()) or exists(select 1 from public.approval_requests r where r.id=approval_id));
create policy report_definitions_select_scope on public.report_definitions for select to authenticated using ((select private.is_platform_admin()) or (select private.is_active_company_member(company_id)));
create policy report_definitions_insert_scope on public.report_definitions for insert to authenticated with check ((select private.is_company_hse_manager(company_id)) or (select private.is_platform_admin()));
create policy report_definitions_update_scope on public.report_definitions for update to authenticated using ((select private.is_company_hse_manager(company_id)) or (select private.is_platform_admin())) with check ((select private.is_company_hse_manager(company_id)) or (select private.is_platform_admin()));
create policy report_runs_select_scope on public.report_runs for select to authenticated using ((select private.is_platform_admin()) or case when project_id is null then (select private.is_active_company_member(company_id)) else (select private.can_access_project(company_id,project_id)) end);
create policy report_runs_insert_scope on public.report_runs for insert to authenticated with check (requested_by=(select auth.uid()) and (case when project_id is null then (select private.is_active_company_member(company_id)) else (select private.can_access_project(company_id,project_id)) end));
create policy report_runs_update_scope on public.report_runs for update to authenticated using ((select private.is_platform_admin()) or (select private.is_company_hse_manager(company_id))) with check ((select private.is_platform_admin()) or (select private.is_company_hse_manager(company_id)));
create policy company_settings_select_scope on public.company_settings for select to authenticated using ((select private.is_platform_admin()) or (select private.is_active_company_member(company_id)));
create policy company_settings_insert_manager on public.company_settings for insert to authenticated with check (((select private.is_company_hse_manager(company_id)) or (select private.is_platform_admin())) and updated_by=(select auth.uid()));
create policy company_settings_update_manager on public.company_settings for update to authenticated using ((select private.is_company_hse_manager(company_id)) or (select private.is_platform_admin())) with check (((select private.is_company_hse_manager(company_id)) or (select private.is_platform_admin())) and updated_by=(select auth.uid()));
create policy file_objects_select_scope on public.file_objects for select to authenticated using ((select private.is_platform_admin()) or case when project_id is null then (select private.is_active_company_member(company_id)) else (select private.can_access_project(company_id,project_id)) end);
create policy file_objects_insert_scope on public.file_objects for insert to authenticated with check (owner_id=(select auth.uid()) and (case when project_id is null then (select private.can_write_company_data(company_id)) else (select private.can_write_project_data(company_id,project_id)) end));
create policy file_objects_update_scope on public.file_objects for update to authenticated using ((select private.is_platform_admin()) or owner_id=(select auth.uid()) or (select private.is_company_hse_manager(company_id))) with check ((select private.is_platform_admin()) or owner_id=(select auth.uid()) or (select private.is_company_hse_manager(company_id)));
create policy audit_events_select_scope on public.audit_events for select to authenticated using ((select private.is_platform_admin()) or case when project_id is null then (select private.is_company_hse_manager(company_id)) else (select private.can_access_project(company_id,project_id)) end);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
  ('employee-documents','employee-documents',false,104857600,array['application/pdf','image/jpeg','image/png']),
  ('hse-evidence','hse-evidence',false,104857600,array['application/pdf','image/jpeg','image/png','video/mp4']),
  ('report-attachments','report-attachments',false,104857600,array['application/pdf','text/csv','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

create policy hse_private_files_select on storage.objects for select to authenticated
  using (bucket_id in ('employee-documents','hse-evidence','report-attachments') and exists(
    select 1 from public.file_objects f where f.bucket_id=storage.objects.bucket_id and f.object_path=storage.objects.name
      and f.lifecycle_state='active' and ((select private.is_platform_admin()) or case when f.project_id is null
        then (select private.is_active_company_member(f.company_id)) else (select private.can_access_project(f.company_id,f.project_id)) end)
  ));
create policy hse_private_files_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('employee-documents','hse-evidence','report-attachments') and exists(
    select 1 from public.file_objects f where f.bucket_id=storage.objects.bucket_id and f.object_path=storage.objects.name
      and f.owner_id=(select auth.uid()) and f.lifecycle_state='active'
      and (case when f.project_id is null then (select private.can_write_company_data(f.company_id)) else (select private.can_write_project_data(f.company_id,f.project_id)) end)
  ));

create view public.project_hse_summary with (security_invoker=true) as
select p.company_id,p.id as project_id,
 count(r.id) filter(where r.record_type='incident' and r.archived_at is null) as incidents,
 count(r.id) filter(where r.record_type='near_miss' and r.archived_at is null) as near_misses,
 count(r.id) filter(where r.record_type='safety_observation' and r.archived_at is null) as observations,
 count(r.id) filter(where r.record_type='inspection' and r.archived_at is null) as inspections,
 count(r.id) filter(where r.record_type='corrective_action' and r.archived_at is null and r.status<>'closed') as open_corrective_actions,
 count(r.id) filter(where r.record_type='non_conformance' and r.archived_at is null and r.status<>'closed') as open_non_conformances
from public.projects p left join public.hse_records r on r.company_id=p.company_id and r.project_id=p.id
group by p.company_id,p.id;
grant select on public.project_hse_summary to authenticated;

comment on table public.hse_records is 'Typed tenant/project scoped operational records; details holds module-specific fields.';
comment on table public.audit_events is 'Append-only metadata audit trail. Trigger stores changed field names rather than full record contents.';

commit;

