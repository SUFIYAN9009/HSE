# Supabase identity and project access setup

This slice adds Supabase email/password authentication and the first tenant boundary: one company can own multiple projects, and each user receives an explicit company membership plus optional project assignments. It does not yet move the existing demo modules or their sample data into Supabase.

## Configure local development

1. The configured project is `hse-management-system`.
2. The local `.env.local` has the project URL and publishable key. It is ignored by git.
3. `20261222063702_identity_company_project_access.sql` is applied. Apply newer migrations in filename order before using the matching app code.
4. Keep `.env.local` out of version control. `SUPABASE_SERVICE_ROLE_KEY` is server-only and must never be exposed to browser code or added to a `NEXT_PUBLIC_` variable.

## Provisioning and access model

Public sign-up is not exposed. A trusted platform administrator can create companies and projects, invite Auth users, and assign company and project roles. The database trigger creates only the user's profile; it does not grant a company or project membership.

The first platform administrator is bootstrapped through the Supabase SQL Editor by inserting a confirmed Auth user's ID into `private.platform_admins`. There is no client-side bootstrap or self-promotion path. Every database provisioning RPC checks this table using the authenticated caller's `auth.uid()`. Auth invitations use a Next.js server route, which first verifies the session and platform-admin membership, then uses `SUPABASE_SERVICE_ROLE_KEY` only on the server. Never accept membership role, company ID, or project scope from an untrusted client as proof of authorization.

The initial roles are `hse_manager`, `hse_supervisor`, `safety_officer`, and `viewer`. RLS allows active members to read their company and assigned projects. Membership tables have no client write grants; only admin-only security-definer RPCs can provision them. Company-wide access is granted only when a trusted administrator sets `can_access_all_projects` on an HSE manager; otherwise an active project membership is required.

## Private file storage

No Storage bucket is created by this identity migration. When proposal modules add attachments, use a private bucket. Store tenant IDs in structured object paths and persist bucket/path metadata against the owning business record. Storage policies must verify authenticated company/project membership against the same record scope before select/insert/update/delete. Deliver downloads using short-lived signed URLs created after authorization. Do not make HSE attachments public.

## RLS and verification boundary

RLS is enabled on every table created by the migrations. Authorization helpers are in the non-exposed `private` schema, use a pinned empty `search_path`, and resolve tenant membership explicitly. The provisioning migration adds policies that let platform administrators view the company/user directory. Both the identity and trusted-provisioning migrations are live, and the confirmed owner account has been bootstrapped as the first platform administrator. The invitation endpoint still needs the server-only `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` before it can send invitations. Verify with separate manager, assigned-user, unassigned-user, and cross-company accounts before loading real HSE records.

## Next implementation sequence

1. Provision a development Supabase project and verify this migration and role matrix.
2. Add a protected company/project context selector backed by RLS-visible records.
3. Connect the Projects interface to database reads and manager-only writes, preserving its existing visual design.
4. Add trusted company and project membership administration (implemented by the trusted provisioning migration and Company & Access page).
5. Migrate the remaining proposal modules in dependency order, adding tenant/project foreign keys and RLS policies per table.
6. Add private attachment storage and signed download flows where each module needs them.
