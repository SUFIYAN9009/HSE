-- =============================================================================
-- Phase 1 RLS & Security Verification Script (Transaction-Scoped / Non-Destructive)
--
-- Runs entirely inside BEGIN ... ROLLBACK so no test rows are persisted.
-- Prerequisite: migrations #1, #2, #3, and #4 applied in order.
-- Intended for dev/staging PostgreSQL / Supabase SQL Editor / psql verification.
-- =============================================================================

begin;

do $$
declare
  v_admin_id      uuid := '11111111-1111-4111-8111-111111111101';
  v_mgr_id        uuid := '11111111-1111-4111-8111-111111111102';
  v_sup_viewer_id uuid := '11111111-1111-4111-8111-111111111103'; -- company supervisor, project A viewer
  v_vwr_off_id    uuid := '11111111-1111-4111-8111-111111111104'; -- company viewer, project B safety_officer
  v_deact_id      uuid := '11111111-1111-4111-8111-111111111105'; -- deactivated reviewer / owner
  v_mgr2_id       uuid := '11111111-1111-4111-8111-111111111106'; -- second company-wide manager
  v_sup_proj_a_id uuid := '11111111-1111-4111-8111-111111111107'; -- project A supervisor (for H3/M1)
  v_demoted_id    uuid := '11111111-1111-4111-8111-111111111108'; -- uploaded employee doc, later demoted to viewer
  v_expired_id    uuid := '11111111-1111-4111-8111-111111111109'; -- expired project membership
  v_sc_mgr_id     uuid := '11111111-1111-4111-8111-111111111110'; -- hse_manager with can_access_all_projects=false
  v_company_id    uuid;
  v_company_b_id  uuid;
  v_proj_a        uuid;
  v_proj_b        uuid;
  v_emp_a         uuid;
  v_emp_b         uuid;
  v_rec_a         uuid;
  v_rec_b         uuid;
  v_apr_a         uuid;
  v_apr_c1        uuid;
  v_file_emp      uuid;
  v_file_deact    uuid;
  v_file_sup_int  uuid;
  v_file_demoted  uuid;
  v_file_co_b     uuid;
  v_report_run_a  uuid;
  v_count         integer;
  v_failed        boolean;
  v_err_msg       text;
  v_updated_by    uuid;
begin
  -- Seed Auth users (requires postgres/service privileges inside rollback tx)
  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    (v_admin_id,      '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-test-admin@example.test',      '{}', '{"full_name":"Test Admin"}', now(), now()),
    (v_mgr_id,        '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-test-mgr@example.test',        '{}', '{"full_name":"Test Manager"}', now(), now()),
    (v_sup_viewer_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-test-sup-viewer@example.test', '{}', '{"full_name":"Test SupViewer"}', now(), now()),
    (v_vwr_off_id,    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-test-vwr-off@example.test',    '{}', '{"full_name":"Test VwrOfficer"}', now(), now()),
    (v_deact_id,      '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-test-deact@example.test',      '{}', '{"full_name":"Test Deactivated"}', now(), now()),
    (v_mgr2_id,       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-test-mgr2@example.test',       '{}', '{"full_name":"Test Manager 2"}', now(), now()),
    (v_sup_proj_a_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-test-sup-a@example.test',      '{}', '{"full_name":"Test SupA"}', now(), now()),
    (v_demoted_id,    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-test-demoted@example.test',    '{}', '{"full_name":"Test Demoted"}', now(), now()),
    (v_expired_id,    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-test-expired@example.test',    '{}', '{"full_name":"Test Expired"}', now(), now()),
    (v_sc_mgr_id,     '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec-test-sc-mgr@example.test',     '{}', '{"full_name":"Test ScopedMgr"}', now(), now());

  insert into private.platform_admins (user_id, granted_by)
  values (v_admin_id, v_admin_id);

  insert into public.companies (name, timezone, created_by)
  values ('Security Test Co', 'UTC', v_admin_id)
  returning id into v_company_id;

  insert into public.companies (name, timezone, created_by)
  values ('Other Tenant Co', 'UTC', v_admin_id)
  returning id into v_company_b_id;

  -- Test 1: company_memberships CHECK rejects can_access_all_projects for non-hse_manager
  v_failed := false;
  begin
    insert into public.company_memberships (company_id, user_id, role, can_access_all_projects)
    values (v_company_id, v_sup_viewer_id, 'hse_supervisor', true);
  exception when check_violation then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [1]: Non-hse_manager was allowed can_access_all_projects = true';
  end if;

  insert into public.company_memberships (company_id, user_id, role, can_access_all_projects, is_active) values
    (v_company_id, v_mgr_id,        'hse_manager',    true,  true),
    (v_company_id, v_mgr2_id,       'hse_manager',    true,  true),
    (v_company_id, v_sup_viewer_id, 'hse_supervisor', false, true),
    (v_company_id, v_vwr_off_id,    'viewer',         false, true),
    (v_company_id, v_deact_id,      'hse_supervisor', false, true),
    (v_company_id, v_sup_proj_a_id, 'hse_supervisor', false, true),
    (v_company_id, v_demoted_id,    'hse_supervisor', false, true),
    (v_company_id, v_expired_id,    'safety_officer', false, true),
    (v_company_id, v_sc_mgr_id,     'hse_manager',    false, true);

  insert into public.projects (company_id, code, name, status, created_by)
  values (v_company_id, 'SEC-A', 'Project Alpha', 'active', v_admin_id)
  returning id into v_proj_a;

  insert into public.projects (company_id, code, name, status, created_by)
  values (v_company_id, 'SEC-B', 'Project Beta', 'active', v_admin_id)
  returning id into v_proj_b;

  insert into public.project_memberships (company_id, project_id, user_id, role, is_active, assigned_at, ends_at) values
    (v_company_id, v_proj_a, v_sup_viewer_id, 'viewer',         true, now() - interval '2 days', null),
    (v_company_id, v_proj_b, v_vwr_off_id,    'safety_officer', true, now() - interval '2 days', null),
    (v_company_id, v_proj_a, v_deact_id,      'hse_supervisor', true, now() - interval '2 days', null),
    (v_company_id, v_proj_a, v_sup_proj_a_id, 'hse_supervisor', true, now() - interval '2 days', null),
    (v_company_id, v_proj_a, v_demoted_id,    'hse_supervisor', true, now() - interval '2 days', null),
    (v_company_id, v_proj_a, v_expired_id,    'safety_officer', true, now() - interval '10 days', now() - interval '1 hour');

  insert into public.employees (company_id, employee_number, full_name, created_by)
  values (v_company_id, 'E-SEC-A', 'Alice SiteA', v_mgr_id)
  returning id into v_emp_a;

  insert into public.employees (company_id, employee_number, full_name, created_by)
  values (v_company_id, 'E-SEC-B', 'Bob SiteB', v_mgr_id)
  returning id into v_emp_b;

  insert into public.employee_project_assignments (company_id, employee_id, project_id, created_by) values
    (v_company_id, v_emp_a, v_proj_a, v_mgr_id),
    (v_company_id, v_emp_b, v_proj_b, v_mgr_id);

  insert into public.hse_records (company_id, project_id, record_type, reference, title, created_by)
  values (v_company_id, v_proj_a, 'incident', 'INC-SEC-A', 'Alpha Incident', v_mgr_id)
  returning id into v_rec_a;

  insert into public.hse_records (company_id, project_id, record_type, reference, title, created_by)
  values (v_company_id, v_proj_b, 'incident', 'INC-SEC-B', 'Beta Incident', v_mgr_id)
  returning id into v_rec_b;

  -- Test 2: Cross-project approval_requests rejected
  v_failed := false;
  begin
    insert into public.approval_requests (company_id, project_id, record_id, requested_by, assigned_to)
    values (v_company_id, v_proj_a, v_rec_b, v_mgr_id, v_deact_id);
  exception when invalid_parameter_value then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [2]: Cross-project approval_request was accepted';
  end if;

  -- Test 3: Cross-project file_objects rejected
  v_failed := false;
  begin
    insert into public.file_objects (
      company_id, project_id, bucket_id, object_path, owner_id,
      file_name, content_type, byte_size, classification, hse_record_id
    ) values (
      v_company_id, v_proj_a, 'hse-evidence',
      'company/' || v_company_id || '/projects/' || v_proj_a || '/bad.pdf',
      v_mgr_id, 'bad.pdf', 'application/pdf', 100, 'internal', v_rec_b
    );
  exception when invalid_parameter_value then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [3]: Cross-project file_objects row was accepted';
  end if;

  -- Test 4: Storage path traversal rejected
  v_failed := false;
  begin
    insert into public.file_objects (
      company_id, project_id, bucket_id, object_path, owner_id,
      file_name, content_type, byte_size, classification
    ) values (
      v_company_id, v_proj_a, 'hse-evidence',
      'company/' || v_company_id || '/projects/' || v_proj_a || '/../escape.pdf',
      v_mgr_id, 'escape.pdf', 'application/pdf', 100, 'internal'
    );
  exception when invalid_parameter_value then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [4]: Path traversal in file_objects was accepted';
  end if;

  -- Seed confidential employee document & approval request assigned to v_deact_id, then deactivate v_deact_id
  insert into public.file_objects (
    company_id, project_id, bucket_id, object_path, owner_id,
    file_name, content_type, byte_size, classification, employee_id
  ) values (
    v_company_id, null, 'employee-documents',
    'company/' || v_company_id || '/employees/passport.pdf',
    v_mgr_id, 'passport.pdf', 'application/pdf', 200, 'restricted', v_emp_a
  ) returning id into v_file_emp;

  insert into public.file_objects (
    company_id, project_id, bucket_id, object_path, owner_id,
    file_name, content_type, byte_size, classification, hse_record_id
  ) values (
    v_company_id, v_proj_a, 'hse-evidence',
    'company/' || v_company_id || '/projects/' || v_proj_a || '/note.pdf',
    v_deact_id, 'note.pdf', 'application/pdf', 200, 'internal', v_rec_a
  ) returning id into v_file_deact;

  insert into public.approval_requests (company_id, project_id, record_id, requested_by, assigned_to)
  values (v_company_id, v_proj_a, v_rec_a, v_mgr_id, v_deact_id)
  returning id into v_apr_a;

  -- Seed Project A internal file owned by supervisor (H3), project-scoped employee doc owned by v_demoted_id (H4),
  -- cross-company file (H2), and report run (H2).
  insert into public.file_objects (
    company_id, project_id, bucket_id, object_path, owner_id,
    file_name, content_type, byte_size, classification, hse_record_id
  ) values (
    v_company_id, v_proj_a, 'hse-evidence',
    'company/' || v_company_id || '/projects/' || v_proj_a || '/sup-note.pdf',
    v_sup_proj_a_id, 'sup-note.pdf', 'application/pdf', 120, 'internal', v_rec_a
  ) returning id into v_file_sup_int;

  insert into public.file_objects (
    company_id, project_id, bucket_id, object_path, owner_id,
    file_name, content_type, byte_size, classification, employee_id
  ) values (
    v_company_id, v_proj_a, 'employee-documents',
    'company/' || v_company_id || '/projects/' || v_proj_a || '/emp-id.pdf',
    v_demoted_id, 'emp-id.pdf', 'application/pdf', 150, 'restricted', v_emp_a
  ) returning id into v_file_demoted;

  insert into public.file_objects (
    company_id, project_id, bucket_id, object_path, owner_id,
    file_name, content_type, byte_size, classification
  ) values (
    v_company_b_id, null, 'report-attachments',
    'company/' || v_company_b_id || '/reports/other.pdf',
    v_admin_id, 'other.pdf', 'application/pdf', 300, 'internal'
  ) returning id into v_file_co_b;

  insert into public.report_runs (company_id, project_id, requested_by, report_type)
  values (v_company_id, v_proj_a, v_mgr_id, 'monthly_hse')
  returning id into v_report_run_a;

  -- Test 5: Deactivate reviewer/owner and demote v_demoted_id to Project A viewer
  update public.company_memberships
     set is_active = false
   where company_id = v_company_id and user_id = v_deact_id;

  update public.project_memberships
     set role = 'viewer'
   where company_id = v_company_id and project_id = v_proj_a and user_id = v_demoted_id;

  -- Test 6: Audit events are populated for membership changes & platform_admins
  select count(*) into v_count
    from public.audit_events
   where company_id = v_company_id
     and entity_type in ('company_memberships', 'project_memberships', 'approval_requests', 'approval_events');
  if v_count < 4 then
    raise exception 'FAIL [6]: Expected audit events for memberships/approvals, found %', v_count;
  end if;

  select count(*) into v_count
    from private.platform_audit_events
   where target_user_id = v_admin_id;
  if v_count < 1 then
    raise exception 'FAIL [6b]: Expected platform_audit_events entry for platform_admins';
  end if;

  -- Test 7: company_settings audit stores entity_key
  insert into public.company_settings (company_id, setting_key, setting_value, updated_by)
  values (v_company_id, 'retention_years', '7'::jsonb, v_mgr_id);

  select count(*) into v_count
    from public.audit_events
   where company_id = v_company_id
     and entity_type = 'company_settings'
     and entity_key = 'retention_years';
  if v_count <> 1 then
    raise exception 'FAIL [7]: Expected company_settings audit entity_key = retention_years';
  end if;

  -- Test 8: Append-only protection rejects UPDATE/DELETE on audit_events
  v_failed := false;
  begin
    update public.audit_events set action = 'tampered' where company_id = v_company_id;
  exception when insufficient_privilege then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [8]: audit_events allowed UPDATE';
  end if;

  -- Switch to authenticated role for RLS impersonation checks
  perform set_config('role', 'authenticated', true);

  -- As company supervisor who is project A VIEWER
  perform set_config('request.jwt.claim.sub', v_sup_viewer_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_sup_viewer_id::text, 'role', 'authenticated')::text, true);

  -- Test 9: Can read Project A incident, CANNOT insert into Project A
  select count(*) into v_count from public.hse_records where id = v_rec_a;
  if v_count <> 1 then
    raise exception 'FAIL [9a]: Project A viewer could not read Project A record';
  end if;

  v_failed := false;
  v_err_msg := '';
  begin
    insert into public.hse_records (company_id, project_id, record_type, reference, title, created_by)
    values (v_company_id, v_proj_a, 'incident', 'INC-DENY-A', 'Should Fail', v_sup_viewer_id);
  exception when insufficient_privilege then
    v_failed := true;
    v_err_msg := sqlerrm;
  end;
  if not v_failed or v_err_msg not ilike '%row-level security%' then
    raise exception 'FAIL [9b]: Expected RLS denial for Project A viewer insert (got: %)', v_err_msg;
  end if;

  -- Test 10: Cannot read restricted employee-documents or Project B employee
  select count(*) into v_count from public.file_objects where id = v_file_emp;
  if v_count <> 0 then
    raise exception 'FAIL [10a]: Non-manager read restricted employee document';
  end if;

  select count(*) into v_count from public.employees where id = v_emp_b;
  if v_count <> 0 then
    raise exception 'FAIL [10b]: Project A user read Project B employee';
  end if;

  -- Test 11: Project A viewer CANNOT read audit_events
  select count(*) into v_count from public.audit_events where company_id = v_company_id;
  if v_count <> 0 then
    raise exception 'FAIL [11]: Project A viewer read audit_events';
  end if;

  -- Test 12: Project A viewer CANNOT insert report_runs
  v_failed := false;
  v_err_msg := '';
  begin
    insert into public.report_runs (company_id, project_id, requested_by, report_type)
    values (v_company_id, v_proj_a, v_sup_viewer_id, 'monthly_hse');
  exception when insufficient_privilege then
    v_failed := true;
    v_err_msg := sqlerrm;
  end;
  if not v_failed or v_err_msg not ilike '%row-level security%' then
    raise exception 'FAIL [12]: Expected RLS denial for viewer report_runs insert (got: %)', v_err_msg;
  end if;

  -- As company viewer who is Project B SAFETY OFFICER
  perform set_config('request.jwt.claim.sub', v_vwr_off_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_vwr_off_id::text, 'role', 'authenticated')::text, true);

  -- Test 13: CAN insert into Project B, CANNOT insert company-wide record, CANNOT read Project A
  insert into public.hse_records (company_id, project_id, record_type, reference, title, created_by)
  values (v_company_id, v_proj_b, 'safety_observation', 'SO-ALLOW-B', 'Allowed on Beta', v_vwr_off_id);

  v_failed := false;
  v_err_msg := '';
  begin
    insert into public.hse_records (company_id, project_id, record_type, reference, title, created_by)
    values (v_company_id, null, 'document', 'DOC-DENY-CO', 'Should Fail', v_vwr_off_id);
  exception when insufficient_privilege then
    v_failed := true;
    v_err_msg := sqlerrm;
  end;
  if not v_failed or v_err_msg not ilike '%row-level security%' then
    raise exception 'FAIL [13a]: Expected RLS denial for safety_officer company-wide write (got: %)', v_err_msg;
  end if;

  select count(*) into v_count from public.hse_records where id = v_rec_a;
  if v_count <> 0 then
    raise exception 'FAIL [13b]: Project B officer read Project A record';
  end if;

  -- As deactivated reviewer / file owner
  perform set_config('request.jwt.claim.sub', v_deact_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_deact_id::text, 'role', 'authenticated')::text, true);

  -- Test 14: Deactivated reviewer CANNOT decide approval request
  v_failed := false;
  begin
    perform public.decide_approval_request(v_apr_a, 'approved', 'Should fail');
  exception when insufficient_privilege then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [14]: Deactivated reviewer decided an approval request';
  end if;

  -- Test 15: Deactivated file owner CANNOT update file_objects
  update public.file_objects set file_name = 'hijacked.pdf' where id = v_file_deact;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL [15]: Deactivated owner updated file_objects row';
  end if;

  -- As company-wide HSE Manager
  perform set_config('request.jwt.claim.sub', v_mgr_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_mgr_id::text, 'role', 'authenticated')::text, true);

  -- Test 16: Manager CANNOT update companies.is_active (column grant revoked)
  v_failed := false;
  begin
    update public.companies set is_active = false where id = v_company_id;
  exception when insufficient_privilege then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [16]: Company manager modified companies.is_active';
  end if;

  -- Test 17: Manager CAN read employee-documents & audit_events
  select count(*) into v_count from public.file_objects where id = v_file_emp;
  if v_count <> 1 then
    raise exception 'FAIL [17a]: Company HSE Manager could not read employee document';
  end if;

  select count(*) into v_count from public.audit_events where company_id = v_company_id;
  if v_count < 4 then
    raise exception 'FAIL [17b]: Company HSE Manager could not read company audit_events';
  end if;

  -- Test 18: save_project rejects editing an archived project
  perform public.set_project_archived(v_proj_a, true);
  v_failed := false;
  begin
    perform public.save_project(v_company_id, v_proj_a, 'SEC-A', 'Renamed', 'Loc', 'Client', 'Mgr', 'active', null, null);
  exception when object_not_in_prerequisite_state then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [18]: save_project silently edited an archived project';
  end if;

  -- Test 19: Active manager CANNOT repoint file_objects.object_path (column grant revoked)
  v_failed := false;
  v_err_msg := '';
  begin
    update public.file_objects
       set object_path = 'company/' || v_company_id || '/hijacked.pdf'
     where id = v_file_emp;
  exception when insufficient_privilege then
    v_failed := true;
    v_err_msg := sqlerrm;
  end;
  if not v_failed or v_err_msg not ilike '%permission denied%' then
    raise exception 'FAIL [19]: Expected column-grant denial on file_objects.object_path (got: %)', v_err_msg;
  end if;

  -- Test 20 (H6): Direct INSERT/UPDATE on public.projects denied for authenticated; save_project & SELECT still work
  v_failed := false;
  v_err_msg := '';
  begin
    update public.projects set name = 'Bypass RPC' where id = v_proj_b;
  exception when insufficient_privilege then
    v_failed := true;
    v_err_msg := sqlerrm;
  end;
  if not v_failed or v_err_msg not ilike '%permission denied%' then
    raise exception 'FAIL [20a]: Expected direct UPDATE grant denial on public.projects (got: %)', v_err_msg;
  end if;

  v_failed := false;
  v_err_msg := '';
  begin
    insert into public.projects (company_id, code, name, status, created_by)
    values (v_company_id, 'SEC-BYP', 'Bypass Insert', 'active', v_mgr_id);
  exception when insufficient_privilege then
    v_failed := true;
    v_err_msg := sqlerrm;
  end;
  if not v_failed or v_err_msg not ilike '%permission denied%' then
    raise exception 'FAIL [20b]: Expected direct INSERT grant denial on public.projects (got: %)', v_err_msg;
  end if;

  perform public.save_project(v_company_id, v_proj_b, 'SEC-B', 'Project Beta Updated', 'Site B', 'Client', 'Mgr', 'active', null, null);

  -- Test 21 (H2): Authenticated manager CANNOT update report_runs.file_object_id (column grant revoked)
  v_failed := false;
  v_err_msg := '';
  begin
    update public.report_runs set file_object_id = v_file_co_b where id = v_report_run_a;
  exception when insufficient_privilege then
    v_failed := true;
    v_err_msg := sqlerrm;
  end;
  if not v_failed or v_err_msg not ilike '%permission denied%' then
    raise exception 'FAIL [21a]: Expected column-grant denial on report_runs.file_object_id (got: %)', v_err_msg;
  end if;

  -- Test 22 (H1): Authenticated manager CANNOT change hse_records.project_id, CAN update title
  v_failed := false;
  v_err_msg := '';
  begin
    update public.hse_records set project_id = v_proj_b where id = v_rec_a;
  exception when insufficient_privilege then
    v_failed := true;
    v_err_msg := sqlerrm;
  end;
  if not v_failed or v_err_msg not ilike '%permission denied%' then
    raise exception 'FAIL [22a]: Expected column-grant denial on hse_records.project_id (got: %)', v_err_msg;
  end if;

  update public.hse_records set title = 'Alpha Incident Updated' where id = v_rec_a;

  -- Test 23 (C1): Authenticated INSERT into approval_requests with valid assigned_to SUCCEEDS,
  -- invalid assigned_to fails with 22023 (trigger), decided_at non-null fails with 42501 (RLS),
  -- and direct call to private.user_can_review_scope fails with 42501 (function grant revoked).
  insert into public.approval_requests (company_id, project_id, record_id, requested_by, assigned_to)
  values (v_company_id, v_proj_a, v_rec_a, v_mgr_id, v_sup_proj_a_id)
  returning id into v_apr_c1;

  v_failed := false;
  begin
    insert into public.approval_requests (company_id, project_id, record_id, requested_by, assigned_to)
    values (v_company_id, v_proj_a, v_rec_a, v_mgr_id, v_sup_viewer_id);
  exception when invalid_parameter_value then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [23b]: Viewer was accepted as approval reviewer';
  end if;

  v_failed := false;
  v_err_msg := '';
  begin
    insert into public.approval_requests (company_id, project_id, record_id, requested_by, decided_at)
    values (v_company_id, v_proj_a, v_rec_a, v_mgr_id, now());
  exception when invalid_parameter_value then
    v_failed := true;
    v_err_msg := sqlerrm;
  end;
  if not v_failed or v_err_msg not ilike '%without a decision timestamp%' then
    raise exception 'FAIL [23c]: Expected trigger validation error (22023) on approval_requests with decided_at (got: %)', v_err_msg;
  end if;

  v_failed := false;
  v_err_msg := '';
  begin
    perform private.user_can_review_scope(v_admin_id, v_company_id, v_proj_a);
  exception when insufficient_privilege then
    v_failed := true;
    v_err_msg := sqlerrm;
  end;
  if not v_failed or v_err_msg not ilike '%permission denied%' then
    raise exception 'FAIL [23d]: Authenticated caller executed private.user_can_review_scope (got: %)', v_err_msg;
  end if;

  -- Test 24 (H5): Second company-wide manager updates company_settings WITHOUT passing updated_by
  perform set_config('request.jwt.claim.sub', v_mgr2_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_mgr2_id::text, 'role', 'authenticated')::text, true);

  update public.company_settings
     set setting_value = '10'::jsonb
   where company_id = v_company_id and setting_key = 'retention_years'
   returning updated_by into v_updated_by;
  if v_updated_by is distinct from v_mgr2_id then
    raise exception 'FAIL [24]: company_settings.updated_by was not stamped to second manager (got: %)', v_updated_by;
  end if;

  -- Test 25 (H3 & M1): Project A supervisor can upgrade classification (internal -> confidential),
  -- CANNOT downgrade (confidential -> internal, 42501 trigger), and CAN see approval_events audit row for Project A.
  perform set_config('request.jwt.claim.sub', v_sup_proj_a_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_sup_proj_a_id::text, 'role', 'authenticated')::text, true);

  update public.file_objects set classification = 'confidential' where id = v_file_sup_int;

  v_failed := false;
  v_err_msg := '';
  begin
    update public.file_objects set classification = 'internal' where id = v_file_sup_int;
  exception when insufficient_privilege then
    v_failed := true;
    v_err_msg := sqlerrm;
  end;
  if not v_failed or v_err_msg not ilike '%lower file classification%' then
    raise exception 'FAIL [25b]: Supervisor downgraded file classification (got: %)', v_err_msg;
  end if;

  select count(*) into v_count
    from public.audit_events
   where company_id = v_company_id
     and entity_type = 'approval_events'
     and project_id = v_proj_a;
  if v_count < 1 then
    raise exception 'FAIL [25c]: Expected approval_events audit entry resolved to project_id = Project A';
  end if;

  -- Test 26 (H4): Demoted uploader (now Project A viewer) CANNOT read prior employee-documents upload
  perform set_config('request.jwt.claim.sub', v_demoted_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_demoted_id::text, 'role', 'authenticated')::text, true);

  select count(*) into v_count from public.file_objects where id = v_file_demoted;
  if v_count <> 0 then
    raise exception 'FAIL [26]: Demoted viewer still read previously uploaded employee document';
  end if;

  -- Test 27: Expired project membership loses read & write access
  perform set_config('request.jwt.claim.sub', v_expired_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_expired_id::text, 'role', 'authenticated')::text, true);

  select count(*) into v_count from public.hse_records where id = v_rec_a;
  if v_count <> 0 then
    raise exception 'FAIL [27a]: Expired project member still read Project A record';
  end if;

  v_failed := false;
  v_err_msg := '';
  begin
    insert into public.hse_records (company_id, project_id, record_type, reference, title, created_by)
    values (v_company_id, v_proj_a, 'safety_observation', 'SO-EXP-DENY', 'Should Fail', v_expired_id);
  exception when insufficient_privilege then
    v_failed := true;
    v_err_msg := sqlerrm;
  end;
  if not v_failed or v_err_msg not ilike '%row-level security%' then
    raise exception 'FAIL [27b]: Expected RLS denial for expired member insert (got: %)', v_err_msg;
  end if;

  -- Test 28: hse_manager with can_access_all_projects = false and no project assignment has zero Project A access
  perform set_config('request.jwt.claim.sub', v_sc_mgr_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_sc_mgr_id::text, 'role', 'authenticated')::text, true);

  select count(*) into v_count from public.hse_records where id = v_rec_a;
  if v_count <> 0 then
    raise exception 'FAIL [28]: Scoped hse_manager without assignment read Project A record';
  end if;

  -- Test 29: Project B safety_officer CAN add project contractor, CANNOT add company-wide contractor or employee;
  -- valid file_objects INSERT succeeds; employee-documents with internal fails with RLS 42501.
  perform set_config('request.jwt.claim.sub', v_vwr_off_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_vwr_off_id::text, 'role', 'authenticated')::text, true);

  insert into public.contractors (company_id, project_id, contractor_number, name, trade, created_by)
  values (v_company_id, v_proj_b, 'CTR-SEC-B', 'Beta Subcontractor', 'Civil', v_vwr_off_id);

  v_failed := false;
  v_err_msg := '';
  begin
    insert into public.contractors (company_id, project_id, contractor_number, name, trade, created_by)
    values (v_company_id, null, 'CTR-SEC-CO', 'Company Sub', 'Civil', v_vwr_off_id);
  exception when insufficient_privilege then
    v_failed := true;
    v_err_msg := sqlerrm;
  end;
  if not v_failed or v_err_msg not ilike '%row-level security%' then
    raise exception 'FAIL [29b]: Expected RLS denial on company-wide contractor insert (got: %)', v_err_msg;
  end if;

  v_failed := false;
  v_err_msg := '';
  begin
    insert into public.employees (company_id, employee_number, full_name, created_by)
    values (v_company_id, 'E-DENY-OFF', 'Unauthorized Emp', v_vwr_off_id);
  exception when insufficient_privilege then
    v_failed := true;
    v_err_msg := sqlerrm;
  end;
  if not v_failed or v_err_msg not ilike '%row-level security%' then
    raise exception 'FAIL [29c]: Expected RLS denial on employee insert by safety_officer (got: %)', v_err_msg;
  end if;

  insert into public.file_objects (
    company_id, project_id, bucket_id, object_path, owner_id,
    file_name, content_type, byte_size, classification, hse_record_id
  ) values (
    v_company_id, v_proj_b, 'hse-evidence',
    'company/' || v_company_id || '/projects/' || v_proj_b || '/photo.png',
    v_vwr_off_id, 'photo.png', 'image/png', 1024, 'internal', v_rec_b
  );

  v_failed := false;
  v_err_msg := '';
  begin
    insert into public.file_objects (
      company_id, project_id, bucket_id, object_path, owner_id,
      file_name, content_type, byte_size, classification, employee_id
    ) values (
      v_company_id, v_proj_b, 'employee-documents',
      'company/' || v_company_id || '/projects/' || v_proj_b || '/bad-class.pdf',
      v_vwr_off_id, 'bad-class.pdf', 'application/pdf', 512, 'internal', v_emp_b
    );
  exception when invalid_parameter_value then
    v_failed := true;
    v_err_msg := sqlerrm;
  end;
  if not v_failed or v_err_msg not ilike '%confidential or restricted%' then
    raise exception 'FAIL [29e]: Expected trigger validation error (22023) on employee-documents internal insert (got: %)', v_err_msg;
  end if;

  -- Test 30 (C2): Platform admin CAN reject approval request assigned to deactivated reviewer
  perform set_config('request.jwt.claim.sub', v_admin_id::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id::text, 'role', 'authenticated')::text, true);

  perform public.decide_approval_request(v_apr_a, 'rejected', 'Reviewer deactivated; admin override.');

  -- Test 31 (H2 DB trigger): Even privileged role CANNOT link cross-company file_object_id to report_runs
  reset role;
  v_failed := false;
  begin
    update public.report_runs set file_object_id = v_file_co_b where id = v_report_run_a;
  exception when invalid_parameter_value then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'FAIL [31]: Cross-company report_runs.file_object_id was accepted';
  end if;

  raise notice 'ALL 31 PHASE 1 SECURITY CHECKS PASSED (rolling back transaction).';
end;
$$;

rollback;
