# HSE Management System Architecture

Status: proposed foundation, pending implementation decisions

This architecture follows `finaHSE (1).docx`: Next.js, React and TypeScript for the web application; Node.js/TypeScript application logic; Supabase Auth, PostgreSQL and Storage; Git/GitHub; and Capacitor as the proposed later mobile packaging option. It supports one company managing multiple projects and can support additional companies as separate tenants.

## 1. Architecture overview

```text
Browser / responsive mobile web
  ├─ Next.js App Router presentation (existing UI preserved)
  ├─ Supabase Auth session
  └─ Interactive client components (forms, filters, dialogs, uploads)
             │
             ▼
Next.js server layer (Node.js runtime)
  ├─ Server Components for authorized reads
  ├─ Server Actions / Route Handlers for writes and workflow operations
  ├─ Validation, business rules, authorization-aware orchestration
  └─ Supabase server client using the caller's session
             │
             ▼
Supabase
  ├─ Auth (identity and sessions)
  ├─ PostgreSQL (records, constraints, RLS, workflow history)
  └─ Private Storage (employee documents and HSE evidence)
```

### Boundaries and responsibilities

- **Presentation:** `src/app`, `src/components`, and `src/features`. Keep the current visual work and move module navigation toward App Router routes as modules become real. Interactive components remain small client components; data access and secrets stay server-side.
- **Application:** feature services and repositories called only from server code. Validate input at the boundary, enforce workflow transitions, and write audit events with the business mutation. PostgreSQL constraints and RLS remain the final data boundary.
- **Data:** versioned SQL migrations under `supabase/migrations`. Use foreign keys, tenant-scoped uniqueness, checks, and indexes. Avoid dashboard-only schema changes.
- **Files:** private Supabase Storage buckets with object metadata in PostgreSQL. Keep the service-role key server-only and out of ordinary user flows.
- **Hosting:** evaluate the proposal's Cloudflare Workers option against the actual Next.js runtime requirements before choosing production hosting. Keep development, staging, and production Supabase projects separate. Review quotas, backup/restore, inactivity, and recovery limits before production data is stored.

## 2. Tenant and project model

`companies` is the tenant root. Every tenant-owned record carries `company_id`. A company has many projects. A user can be a member of one or more companies, and project access is separately represented through project membership. This allows the initial deployment to operate one company while avoiding a redesign if more companies are added.

All tenant and project relationships must be checked on writes. A project ID from another company must never be accepted just because the caller can submit it. Use tenant-scoped unique keys and, where useful, composite foreign keys to make cross-tenant references invalid at the database level.

## 3. Database design

Use UUID primary keys, `timestamptz` UTC audit fields, restrictive foreign keys for important relationships, and explicit status checks. Prefer `archived_at` for ordinary business archival. Do not cascade-delete audit history or sensitive records by default.

### Identity and authorization

| Table | Key fields and purpose |
|---|---|
| `profiles` | `id` references `auth.users.id`; display name and account preferences. Contains no authorization authority. |
| `companies` | Tenant name, status, timezone, and lifecycle fields. |
| `company_memberships` | `company_id`, `user_id`, company role, active state, invited/accepted timestamps. Unique `(company_id, user_id)`. |
| `project_memberships` | `company_id`, `project_id`, `user_id`, project role, active state and assignment dates. Unique active membership per project/user. |

Roles are constrained values, not user-editable profile fields. Membership provisioning is a trusted invite/administration action. A signup alone grants no company or project access.

### Company, project, and workforce records

| Table | Key fields and purpose |
|---|---|
| `projects` | Company, code, name, location, manager, start/end dates, status, archive timestamp. Unique `(company_id, code)`. |
| `contacts` | Company contacts and contact classification. |
| `contractors` | Contractor organizations belonging to a company. |
| `suppliers` | Supplier organizations belonging to a company. |
| `project_organizations` | Project-specific client, contractor, supplier, or other organization assignments. Use explicit typed FKs or a normalized organization parent, not an unchecked polymorphic ID. |
| `employees` | Company employee profile and employment state; only necessary personal data. |
| `employee_project_assignments` | Employee/project many-to-many assignment with effective dates and state. |
| `inductions` | Employee, project, induction type/date, outcome, trainer and evidence reference. |
| `employee_documents` | Employee, document type, expiry, review state and `file_objects` reference. No public URL. |

### HSE operations

| Table | Key fields and purpose |
|---|---|
| `daily_hse_reports` | Project/date, reporter, work and HSE summaries, workforce figures, status and submission timestamps. |
| `toolbox_talks` | Project, topic, presenter, date, content and status. |
| `toolbox_talk_attendees` | Talk and employee/participant, attendance/acknowledgement. |
| `safety_observations` | Project, reporter, category, risk, description, action, status and closure details. |
| `incidents` | Project, reporter, type (including near miss), severity, event time/location, description, status and restricted personal details. |
| `incident_investigations` | Incident, investigator, 5W fields, findings and investigation timestamps. |
| `incident_root_causes` | Investigation, Fishbone category, cause text and evidence. Multiple causes per investigation. |
| `ncrs` | Project-scoped code, description, severity, raised-by, status, due/closed dates and resolution. Unique `(company_id, code)` or `(project_id, code)` according to confirmed numbering rules. |
| `corrective_actions` | Company/project, action text, owner, due date, status, verification and closure; link to a source using explicit nullable source FKs and a constraint that exactly one source is set. |
| `attendance_records` | Employee/project/date, check-in/out, shift and overtime. GPS and selfie evidence are disabled unless purpose, privacy approval, access, retention and device support are agreed. |

### Workflow, files, and history

| Table | Key fields and purpose |
|---|---|
| `approval_requests` | Company/project, record type and ID, submitter, assigned reviewer, state and timestamps. Record types are constrained. |
| `approval_events` | Append-only submitted, returned, approved or rejected event, actor, comment and time. |
| `file_objects` | Company/project, bucket, object path, owner, MIME type, byte size, classification, parent record reference and lifecycle state. Store paths, not permanent/public URLs. |
| `notifications` | Recipient, event type, permitted record reference, created/read timestamps. |
| `audit_events` | Append-only actor, tenant, action, record type/ID, timestamp and minimized before/after context. Never duplicate document contents or unnecessary sensitive data. |

`approval_requests` and `file_objects` need a constrained record-link strategy. Prefer explicit parent FKs for critical modules; if a generic `record_type`/`record_id` is used, validate the referenced parent in trusted server logic and keep RLS checks module-specific.

### Relationship summary

- `companies 1—many projects`, memberships, employees, and operational records.
- `profiles many—many companies` through `company_memberships`.
- `profiles many—many projects` through `project_memberships`.
- `employees many—many projects` through `employee_project_assignments`.
- Reports, observations, incidents, NCRs, and attendance belong to a company and generally a project.
- Incidents can have investigations; investigations can have multiple root causes; HSE records can have corrective actions and file evidence.
- Workflow events and audit events are append-only and are not removed when a parent record is archived.

## 4. Roles and permissions

Authorization is the combination of active company membership, project assignment, role, and record workflow state.

| Role | Company scope | Assigned project scope |
|---|---|---|
| **HSE Manager** | Administers HSE workspace, company records and memberships; sees company-wide HSE data only when granted company-wide scope. | Full HSE operations and approvals where assigned or explicitly granted. |
| **HSE Supervisor** | Coordinates permitted HSE work; cannot grant company membership or change system-level access unless separately authorized. | Manages HSE records and assigned actions; reviews/approves only when assigned by workflow. |
| **Safety Officer** | Minimal company directory visibility needed for work. | Creates and updates operational records and assigned actions; cannot manage users or company settings. |
| **Viewer** | Read-only access to allowed company data. | Read-only access to assigned project records. |

Keep company-wide access explicit. Do not assume every manager sees every project unless that policy is confirmed. Separate role from project assignment so adding someone to a company does not silently grant access to all projects. Users cannot set their own role, membership, company ID, or project assignment from client form data.

## 5. Supabase Auth and private storage

### Auth

- `profiles.id` references the Supabase Auth user UUID.
- Onboarding creates a profile and membership only through an authorized invitation or company provisioning flow.
- Server code derives identity from the validated Supabase session; it never trusts a posted user ID or role.
- Support sign-in, sign-out, recovery, expired sessions, and membership deactivation. Deactivation immediately removes data access through RLS.
- Use the caller-session Supabase client for normal operations. Keep service-role credentials server-only and reserve them for narrowly scoped admin jobs.

### Storage

Create private buckets such as `employee-documents`, `hse-evidence`, and `report-attachments`. Use opaque object IDs under a tenant and record path, for example `company/<company-uuid>/projects/<project-uuid>/incidents/<incident-uuid>/<file-uuid>`. The path is for organization, not the sole authorization check.

Before upload/download, authorize the user against the parent record and tenant. Enforce MIME type/size limits and lifecycle rules. Store object metadata in `file_objects`; do not expose public buckets or persist permanent signed URLs. Issue short-lived signed URLs only after authorization. Keep highly sensitive employee document categories separately restricted if required by the agreed policy.

## 6. RLS strategy

Enable RLS on every tenant-owned table and default to deny. Policies must check `auth.uid()`, active company membership, project access, role, and permitted operation. Apply both `USING` and `WITH CHECK` conditions to updates so rows cannot be moved between companies or projects.

Recommended policy building blocks:

1. `is_active_company_member(company_id)` checks the current user’s active membership.
2. `has_company_role(company_id, allowed_roles)` checks an allowed company role.
3. `can_access_project(company_id, project_id)` checks an active project assignment or an explicitly authorized company-wide role.
4. `can_perform_hse_action(company_id, project_id, action)` applies role and workflow rules for the operation.

If helper functions use `SECURITY DEFINER`, fix `search_path`, fully qualify objects, avoid dynamic SQL, restrict execution grants, and review recursion/privilege implications. Prefer `SECURITY INVOKER` when practical. No application query should disable RLS.

Policy intent by data class:

- Company/project reads require active membership and relevant scope; writes require management roles.
- Operational HSE reads/writes require authorized project access and role capability. Sensitive incident/employee fields can receive narrower policies or dedicated server operations.
- Membership changes require an authorized company administrator; users cannot self-assign.
- Storage object access must resolve and authorize the `file_objects` row and its parent record.
- Approval transitions require an assigned reviewer and a valid current state. Record each transition as an append-only event in the same transaction/function.
- Audit and approval histories allow authorized reads, trusted inserts, and no ordinary updates/deletes.

Test policies through real user sessions for every role and for cross-company and cross-project denial before production. Hiding a button or route is not an authorization control.

## 7. Connecting the existing Projects interface

Preserve `src/features/projects/ProjectsPage.tsx` and its current visual structure. Replace only its temporary state/data source in a later implementation step:

1. Add company, membership, project and RLS migrations plus controlled development seed data.
2. Add typed Supabase server/browser clients and environment validation; do not commit secret `.env` values.
3. Add server-side project schemas and service/repository operations for list, detail, create, update, archive, and membership assignment.
4. Use UUIDs instead of the current in-memory numeric IDs. Enforce company-scoped project code uniqueness in PostgreSQL and map constraint errors to field feedback.
5. Load authorized project data in the server route and pass it to interactive client components, or use server actions for mutations. Revalidate affected routes after successful writes.
6. Preserve search, filters, form, details dialog and responsive styles. Add loading, empty, validation, permission, conflict and network states.
7. Connect dashboard project totals only after authorized project queries are established. Add HSE metrics as their source modules become available.

The browser must never be able to select another company by changing a submitted `company_id`. Determine the tenant from the verified session membership and validate the project assignment server-side; RLS repeats the check.

## 8. Phased implementation sequence

The proposal sets a 30-day target in three tiers. Treat this as a planning target dependent on agreed scope, accounts, workflow decisions, and acceptance criteria.

### Tier 1 — Foundation and user management (proposal days 1–10)

1. Confirm tenant onboarding, company-wide versus project-scoped access, role powers, project codes and environments.
2. Set up Git workflow, environment separation, migration process, and deployment compatibility spike for the chosen hosting runtime.
3. Configure Supabase Auth, profiles, company memberships and project memberships.
4. Implement companies/projects schema, indexes, constraints and tested RLS.
5. Connect the existing Projects interface to authorized persistent reads/writes.
6. Add audit events for access and project administration.

**Exit:** authenticated users can access only authorized company/project records; project CRUD persists across sessions.

### Tier 2 — Core HSE management (proposal days 11–20)

1. Companies, contacts, contractors, suppliers, employees and project assignments.
2. Private employee document uploads, expiry tracking and review.
3. Daily HSE reports, Toolbox Talks and attendance.
4. Safety observations, incidents/near misses, investigation (5W/Fishbone), and corrective/preventive actions.
5. NCR register, statuses, history and submit/review/return/approval workflows.
6. Agreed attendance and initial dashboard KPIs.
7. Search/filter and agreed PDF/Excel exports.

**Exit:** agreed core modules persist data, enforce access, and retain workflow history.

### Tier 3 — Mobile, testing and delivery (proposal days 21–30)

1. Finish responsive mobile workflows; decide and prepare Capacitor Android packaging and iOS build preparation where account access permits.
2. Add camera/GPS only after privacy approval; specify retention and access.
3. Implement limited offline behavior only if agreed, including conflict handling.
4. Perform functional, security, RLS, storage, role-boundary, and cross-tenant checks; fix findings.
5. Validate deployment, monitoring, backups/recovery and provider plan limits.
6. Deploy, document, walk through, and hand over the agreed system.

**Exit:** deployed application passes agreed acceptance checks and has an operational handover.

## 9. Decisions required before production migrations

- Whether multiple companies are enabled at launch or one company is provisioned initially (the schema supports either).
- Whether HSE Managers receive company-wide project access by default.
- Exact status transitions and approver rules for reports, observations, incidents, NCRs and actions.
- Employee/document categories, sensitive-field visibility, retention, deletion and recovery requirements.
- Whether attendance uses GPS/selfies and the approval, retention and access policy.
- Export formats, notification channels and offline scope.
- Expected usage and backup/restore needs under selected free service plans.

## 10. Next implementation order

After review, implement in small migrations and vertical slices: (1) Supabase environment/client foundation and Auth membership model, (2) companies/projects and RLS, (3) Projects interface persistence, then (4) workforce/document and HSE modules. Do not add real production data until role and RLS checks, storage rules, backup assumptions, and hosting compatibility have been verified.
