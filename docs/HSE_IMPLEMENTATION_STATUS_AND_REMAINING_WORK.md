# HSE Management System: Completed Work and Remaining Plan

## Purpose

This document records the current project state against the approved HSE Management Software Proposal and sets out a dependency-ordered plan for the remaining implementation. The proposal's 30-day, three-tier plan remains the delivery frame; dates and acceptance criteria should be confirmed with the client before production work is scheduled.

## Current status

The project has a responsive Next.js/React/TypeScript frontend with navigation and preview screens for the main workspace, HSE, Operations, and Management areas. The implemented module screens use local sample data. They demonstrate forms, lists, filters, details, and selected workflow actions, but are not connected to authentication, a database, or file storage. Changes are temporary and may reset on reload.

**Current delivery state: frontend preview substantially implemented; backend integration, complete proposal workflows, verification, and deployment remain.**

## Work completed

### Workspace and directory screens

- Dashboard overview and responsive application shell/navigation.
- Projects, Companies, Employees, Contractors, and Suppliers screens.
- Company and project context in module forms and sample records.

### Health and Safety screens

- Incidents and Near Misses.
- Safety Observations.
- Inspections and Toolbox Talks.
- OJT & Training.
- Investigations.
- Corrective Actions and Non-Conformance.

### Operations screens

- Documents and Inductions.
- Attendance, Shifts, and Overtime.
- Approvals.

### Management screens

- Reports with a searchable template library and preview actions.
- Analytics with preview KPIs, project/time filters, and charts.
- Audit Logs with searchable/filterable sample events, event details, and CSV export of visible preview events.
- Settings with company preferences, role guidance, notification switches, and security/retention controls.

### Frontend behavior already represented

- Responsive layouts for desktop and smaller screens.
- Sample summaries, searchable registers, status/category filters, and project context across relevant screens.
- Local create/edit/detail/archive and workflow interactions in the shared HSE and Operations register screens.
- Audit event detail viewing and preview CSV export.
- Settings controls that update the current preview page.

These are frontend capabilities only. Sample figures, records, and settings are not verified operational data and are not persistent.

## Remaining work

### 1. Backend foundation and identity

- Provision and configure Supabase environments and secure environment variables.
- Add Supabase Auth flows: sign-in, sign-out, recovery, session handling, and membership deactivation.
- Add the proposal-aligned PostgreSQL schema, SQL migrations, constraints, indexes, and controlled development seed data.
- Implement company membership and project assignment, with the agreed HSE Manager, HSE Supervisor, Safety Officer, and Viewer role rules.
- Enable and verify row-level security for company and project records. Enforce authorization in database/server operations, not only in navigation or UI.
- Add typed, server-side data access and validation; use Node.js/Next.js server operations for business rules and approval transitions where required.

### 2. Persist the existing modules

- Replace local sample state with authorized Supabase reads and writes while preserving the existing UI.
- Add loading, empty, validation, permission-denied, conflict, and network-error states.
- Persist company/project directories, employees, contractors, suppliers, and their project assignments.
- Persist HSE and Operations records, status changes, ownership, dates, and linked source records.
- Add the missing dedicated Daily HSE Report submission workflow.

### 3. Complete document and evidence handling

- Add real document and HSE evidence uploads to private Supabase Storage.
- Store metadata and ownership references in PostgreSQL; authorize each upload/download against its company, project, and parent record.
- Add document review/approval, revision history, expiry tracking, and renewal notifications.
- Define allowed file types/sizes and retention/deletion/backup rules for sensitive employee and incident files.

### 4. Complete HSE investigation and close-out workflows

- Add the proposal's structured 5W questions to incident investigations.
- Add Fishbone root-cause categories and support multiple causes with evidence.
- Link incidents, investigations, observations/inspection findings, NCRs, corrective/preventive actions, files, and approvals where applicable.
- Add persistent per-record activity history and audit events for status, assignment, approval, and content changes.
- Confirm status transitions, required fields, due-date rules, and closure/verification criteria with the client.

### 5. Implement approvals and operational records

- Implement submit, review, return, approve, and reject transitions with assigned reviewers, comments, timestamps, and append-only approval events.
- Connect approvals to reports, documents, overtime, NCRs, and other agreed record types.
- Persist attendance check-in/check-out, correction requests, shifts, and overtime records.
- Add rules for hours, shift handover, approval limits, and fatigue checks as agreed.
- Keep selfie/GPS evidence out of scope until the client approves purpose, privacy, access, retention, and device support.

### 6. Connect reporting, notifications, and audit

- Replace illustrative Analytics metrics with authorized, calculated data from operational records.
- Define KPI formulas, reporting periods, and project/company aggregation rules.
- Generate the proposal's agreed PDF/Excel reports; the current template actions are previews, and current CSV export is only for sample audit events.
- Add notification delivery for assigned actions, approvals, expiring documents/qualifications, and agreed summaries.
- Record production audit events server-side with actor, scope, action, target, and timestamp; restrict ordinary update/delete access to audit history.

### 7. Settings, hosting, mobile, and delivery

- Connect Settings to authorized persisted company configuration. Confirm which settings are company-wide and which may be project-specific.
- Verify the proposed Cloudflare Workers/Next.js compatibility before selecting production hosting; establish separate development, staging, and production environments.
- Review provider quotas, inactivity behavior, backups, recovery, monitoring, and real expected usage before placing production data in a free plan.
- Complete responsive functional and security verification, including role and cross-project denial checks, private file access, and workflow transitions.
- Prepare the proposal's Android package and iOS build preparation where account access permits.
- Implement limited offline behavior only if agreed, with conflict handling.
- Deploy, document, walk through, and hand over the agreed system. Any paid service must be discussed and approved before activation, as stated in the proposal.

## Ordered implementation structure

This order follows the proposal's three tiers and the dependencies in `HSE_SYSTEM_ARCHITECTURE.md`.

### Phase 0 — Confirm scope and decisions

1. Confirm company/project access rules and the four proposal roles.
2. Confirm approval routes and valid status transitions for each record type.
3. Confirm sensitive document categories, file limits, retention, backup, and deletion requirements.
4. Confirm whether selfie/GPS, offline behavior, notifications, export formats, and mobile packaging are in the agreed scope.
5. Agree acceptance criteria and development/staging/production environments.

**Exit condition:** roles, workflows, data handling, and deployment assumptions are agreed before production schema and policy decisions are locked.

### Tier 1 — Foundation and user management

1. Set up Supabase projects, environment configuration, migration workflow, and the hosting compatibility spike.
2. Implement Auth, profiles, company memberships, project memberships, and role assignment.
3. Create company, project, and directory schema with tenant-scoped constraints.
4. Implement and verify RLS policies for each role and company/project boundary.
5. Connect Projects and the core company/directory screens to persistent reads and writes.
6. Add server-side validation and foundational audit events.

**Exit condition:** authenticated users can persist and access only authorized company/project data; changes survive reload and a new session.

### Tier 2 — Core HSE management

1. Connect employee, contractor, supplier, induction, and document metadata records.
2. Implement private document/evidence storage and expiry tracking.
3. Build Daily HSE Reports, Toolbox Talks, Safety Observations, Incidents, and Near Misses.
4. Complete investigations with 5W/Fishbone and implement linked corrective/preventive actions and NCR history.
5. Implement approval routing and append-only approval events.
6. Connect attendance, shifts, and overtime records.
7. Connect agreed dashboards/KPIs, search/filter, notifications, and PDF/Excel exports.

**Exit condition:** agreed core records and workflows persist, obey project permissions, and keep required activity history.

### Tier 3 — Mobile, testing, and delivery

1. Finish mobile responsive flows and prepare Android packaging; prepare iOS build where account access permits.
2. Add only client-approved camera/GPS or offline features.
3. Verify functional flows, role permissions, RLS boundaries, file privacy, audit history, and recovery assumptions; fix findings.
4. Validate production hosting and provider plan limits against expected usage.
5. Deploy, document configuration and operations, and complete walkthrough/handover.

**Exit condition:** the agreed deployed application passes acceptance checks and the client receives the agreed handover.

## Suggested first implementation slice

Begin with Supabase environment and Auth/membership foundations, followed by company/project tables and RLS. Then connect the existing Projects screen end to end. This establishes the authorization and tenant boundary needed before connecting workforce, files, HSE, approvals, or analytics.

## Proposal alignment summary

| Proposal area | Current project state | Remaining to meet the proposal |
|---|---|---|
| Responsive Next.js/React/TypeScript frontend | Preview screens substantially built | Connect screens to real services and finish agreed workflows |
| Node.js business rules and APIs | Not implemented as connected production operations | Server-side validation, authorization-aware writes, workflow rules |
| Supabase Auth, PostgreSQL, Storage | Not connected; Supabase is not in current package dependencies | Provision services, migrations, RLS, Auth, and private buckets |
| Core company/project/workforce/HSE modules | Frontend screens and sample interactions exist | Persistent records, approved rules, file handling, linked history |
| Dashboards and reporting | Illustrative UI and templates exist | Verified calculations and PDF/Excel exports |
| Approvals, notifications, audit | Preview controls and sample audit entries exist | Real assigned workflow, delivery, append-only audit persistence |
| Security, testing, deployment, mobile | Not production-complete | Verify permissions and privacy; test, deploy, package, and hand over |
