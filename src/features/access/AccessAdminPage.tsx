"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Building2, Check, LoaderCircle, MailPlus, Plus, ShieldCheck, UserRoundPlus, Users, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Company = { id: string; name: string; timezone: string; is_active: boolean };
type Profile = { id: string; email: string | null; display_name: string | null };
type Project = { id: string; company_id: string; code: string; name: string; status: string };
type CompanyMembership = { id: string; company_id: string; user_id: string; role: Role; can_access_all_projects: boolean; is_active: boolean };
type ProjectMembership = { id: string; company_id: string; project_id: string; user_id: string; role: Role; is_active: boolean; ends_at: string | null };
type Role = "hse_manager" | "hse_supervisor" | "safety_officer" | "viewer";
type AdminView = "companies" | "users" | "projects";

const roles: { value: Role; label: string }[] = [
  { value: "hse_manager", label: "HSE Manager" },
  { value: "hse_supervisor", label: "HSE Supervisor" },
  { value: "safety_officer", label: "Safety Officer" },
  { value: "viewer", label: "Viewer" },
];

const roleLabel = (role: Role) => roles.find((item) => item.value === role)?.label ?? role;

export default function AccessAdminPage() {
  const [view, setView] = useState<AdminView>("companies");
  const [companies, setCompanies] = useState<Company[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [companyMemberships, setCompanyMemberships] = useState<CompanyMembership[]>([]);
  const [projectMemberships, setProjectMemberships] = useState<ProjectMembership[]>([]);
  const [activeCompanyId, setActiveCompanyId] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [companyName, setCompanyName] = useState("");
  const [companyTimezone, setCompanyTimezone] = useState("UTC");
  const [projectCode, setProjectCode] = useState("");
  const [projectName, setProjectName] = useState("");
  const [projectLocation, setProjectLocation] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<Role>("viewer");
  const [memberAllProjects, setMemberAllProjects] = useState(false);
  const [projectEmail, setProjectEmail] = useState("");
  const [projectRole, setProjectRole] = useState<Role>("viewer");
  const [assignmentEnd, setAssignmentEnd] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");

  const loadData = useCallback(async () => {
    const supabase = createClient();
    const { data: adminResult, error: adminError } = await supabase.rpc("is_platform_admin");
    if (adminError || !adminResult) {
      setIsAdmin(false);
      setLoading(false);
      setError("Platform administrator access is required. Ask a Supabase operator to grant it to your account.");
      return;
    }

    setIsAdmin(true);
    const [companiesResult, profilesResult, projectsResult, companyMembershipsResult, projectMembershipsResult] = await Promise.all([
      supabase.from("companies").select("id,name,timezone,is_active").order("name"),
      supabase.from("profiles").select("id,email,display_name").not("email", "is", null).order("email"),
      supabase.from("projects").select("id,company_id,code,name,status").order("name"),
      supabase.from("company_memberships").select("id,company_id,user_id,role,can_access_all_projects,is_active"),
      supabase.from("project_memberships").select("id,company_id,project_id,user_id,role,is_active,ends_at"),
    ]);

    const failed = [companiesResult, profilesResult, projectsResult, companyMembershipsResult, projectMembershipsResult].find((result) => result.error);
    if (failed?.error) {
      setError("Provisioning records could not be loaded. Refresh the page or ask the project operator to check the access migration.");
      setLoading(false);
      return;
    }

    const nextCompanies = (companiesResult.data ?? []) as Company[];
    setCompanies(nextCompanies);
    setProfiles((profilesResult.data ?? []) as Profile[]);
    setProjects((projectsResult.data ?? []) as Project[]);
    setCompanyMemberships((companyMembershipsResult.data ?? []) as CompanyMembership[]);
    setProjectMemberships((projectMembershipsResult.data ?? []) as ProjectMembership[]);
    setActiveCompanyId((current) => current || nextCompanies[0]?.id || "");
    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadData(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const projectById = useMemo(() => new Map(projects.map((project) => [project.id, project])), [projects]);
  const profileById = useMemo(() => new Map(profiles.map((profile) => [profile.id, profile])), [profiles]);
  const activeCompanyMemberships = companyMemberships.filter((membership) => membership.company_id === activeCompanyId);
  const activeCompanyProjects = projects.filter((project) => project.company_id === activeCompanyId);
  const eligibleProjectUsers = profiles.filter((profile) => companyMemberships.some((membership) => membership.company_id === activeCompanyId && membership.user_id === profile.id && membership.is_active));

  async function runRpc(name: string, args: Record<string, unknown>, successMessage: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const supabase = createClient();
      const { error: rpcError } = await supabase.rpc(name, args);
      if (rpcError) {
        setError(rpcError.message);
        return false;
      }
      setNotice(successMessage);
      await loadData();
      return true;
    } catch {
      setError("The provisioning request could not be completed. Try again or contact the project operator.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function createCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await runRpc("admin_create_company", { p_name: companyName, p_timezone: companyTimezone || "UTC" }, "Company created.");
    if (ok) setCompanyName("");
  }

  async function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await runRpc("admin_create_project", {
      p_company_id: activeCompanyId,
      p_code: projectCode,
      p_name: projectName,
      p_location: projectLocation || null,
      p_start_date: null,
      p_end_date: null,
    }, "Project created.");
    if (ok) { setProjectCode(""); setProjectName(""); setProjectLocation(""); }
  }

  async function inviteUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/invitations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, displayName: inviteName }),
      });
      const result = await response.json() as { error?: string; email?: string };
      if (!response.ok) { setError(result.error ?? "Supabase could not send the invitation."); return; }
      setNotice(`Invitation sent to ${result.email ?? inviteEmail}. You can assign a company role now.`);
      setInviteEmail(""); setInviteName("");
      await loadData();
    } catch {
      setError("The invitation service could not be reached.");
    } finally {
      setBusy(false);
    }
  }

  async function saveCompanyRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await runRpc("admin_set_company_membership", {
      p_company_id: activeCompanyId,
      p_user_email: memberEmail,
      p_role: memberRole,
      p_can_access_all_projects: memberRole === "hse_manager" && memberAllProjects,
      p_is_active: true,
    }, "Company role saved.");
    if (ok) { setMemberEmail(""); setMemberAllProjects(false); }
  }

  async function saveProjectRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await runRpc("admin_set_project_membership", {
      p_company_id: activeCompanyId,
      p_project_id: selectedProjectId,
      p_user_email: projectEmail,
      p_role: projectRole,
      p_is_active: true,
      p_ends_at: assignmentEnd ? new Date(`${assignmentEnd}T23:59:59`).toISOString() : null,
    }, "Project assignment saved.");
    if (ok) { setProjectEmail(""); setAssignmentEnd(""); }
  }

  async function deactivateCompanyRole(membership: CompanyMembership) {
    const email = profileById.get(membership.user_id)?.email;
    if (!email) return;
    await runRpc("admin_set_company_membership", {
      p_company_id: membership.company_id,
      p_user_email: email,
      p_role: membership.role,
      p_can_access_all_projects: false,
      p_is_active: false,
    }, "Company access deactivated.");
  }

  async function deactivateProjectRole(membership: ProjectMembership) {
    const email = profileById.get(membership.user_id)?.email;
    if (!email) return;
    await runRpc("admin_set_project_membership", {
      p_company_id: membership.company_id,
      p_project_id: membership.project_id,
      p_user_email: email,
      p_role: membership.role,
      p_is_active: false,
      p_ends_at: null,
    }, "Project assignment deactivated.");
  }

  if (loading) return <div className="access-admin-loading"><LoaderCircle size={18} className="auth-spinner" /> Loading company access…</div>;
  if (!isAdmin) return <div className="access-admin-page"><h2>Company &amp; Access</h2><p className="access-admin-error">{error || "Platform administrator access required."}</p></div>;

  return (
    <div className="access-admin-page">
      <header className="access-admin-header">
        <div>
          <span className="access-admin-kicker"><ShieldCheck size={14} /> TRUSTED ADMINISTRATION</span>
          <h2>Company &amp; Access</h2>
          <p>Create company workspaces, invite users, and manage role scope.</p>
        </div>
        <div className="access-admin-count"><Building2 size={17} /><strong>{companies.length}</strong><span>companies</span></div>
      </header>

      {(error || notice) && <div className={`access-admin-feedback ${error ? "is-error" : "is-success"}`} role={error ? "alert" : "status"}>{error || notice}</div>}

      <div className="access-admin-tabs" role="tablist" aria-label="Provisioning areas">
        <button type="button" role="tab" aria-selected={view === "companies"} className={view === "companies" ? "active" : ""} onClick={() => setView("companies")}><Building2 size={15} /> Companies &amp; projects</button>
        <button type="button" role="tab" aria-selected={view === "users"} className={view === "users" ? "active" : ""} onClick={() => setView("users")}><Users size={15} /> Users &amp; company roles</button>
        <button type="button" role="tab" aria-selected={view === "projects"} className={view === "projects" ? "active" : ""} onClick={() => setView("projects")}><ShieldCheck size={15} /> Project assignments</button>
      </div>

      {view === "companies" && <div className="access-admin-grid">
        <section className="access-admin-card">
          <div className="access-card-heading"><span><Plus size={16} /></span><div><h3>Create company</h3><p>Set up a company tenant for HSE records.</p></div></div>
          <form className="access-admin-form" onSubmit={createCompany}>
            <label>Company name<input value={companyName} onChange={(event) => setCompanyName(event.target.value)} maxLength={180} required /></label>
            <label>Timezone<input value={companyTimezone} onChange={(event) => setCompanyTimezone(event.target.value)} maxLength={80} placeholder="UTC" required /></label>
            <button className="access-admin-primary" disabled={busy}><Plus size={15} /> Create company</button>
          </form>
        </section>

        <section className="access-admin-card">
          <div className="access-card-heading"><span><Building2 size={16} /></span><div><h3>Create project</h3><p>Projects are always owned by one company.</p></div></div>
          <form className="access-admin-form" onSubmit={createProject}>
            <label>Company<select value={activeCompanyId} onChange={(event) => setActiveCompanyId(event.target.value)} required><option value="">Select a company</option>{companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label>
            <div className="access-admin-form-row"><label>Project code<input value={projectCode} onChange={(event) => setProjectCode(event.target.value)} maxLength={40} required /></label><label>Project name<input value={projectName} onChange={(event) => setProjectName(event.target.value)} maxLength={180} required /></label></div>
            <label>Location<input value={projectLocation} onChange={(event) => setProjectLocation(event.target.value)} maxLength={240} /></label>
            <button className="access-admin-primary" disabled={busy || !activeCompanyId}><Plus size={15} /> Create project</button>
          </form>
        </section>

        <section className="access-admin-card access-admin-card-wide">
          <div className="access-card-heading"><span><Building2 size={16} /></span><div><h3>Company directory</h3><p>Project count and tenant status.</p></div></div>
          <div className="access-admin-table-wrap"><table className="access-admin-table"><thead><tr><th>Company</th><th>Timezone</th><th>Projects</th><th>Status</th></tr></thead><tbody>{companies.map((company) => <tr key={company.id}><td><strong>{company.name}</strong></td><td>{company.timezone}</td><td>{projects.filter((project) => project.company_id === company.id).length}</td><td><span className={`access-status ${company.is_active ? "active" : "inactive"}`}>{company.is_active ? "Active" : "Inactive"}</span></td></tr>)}{companies.length === 0 && <tr><td colSpan={4} className="access-admin-empty">Create your first company to begin.</td></tr>}</tbody></table></div>
        </section>
      </div>}

      {view === "users" && <div className="access-admin-grid">
        <section className="access-admin-card">
          <div className="access-card-heading"><span><MailPlus size={16} /></span><div><h3>Invite user</h3><p>Creates a Supabase Auth invitation. Public sign-up stays disabled.</p></div></div>
          <form className="access-admin-form" onSubmit={inviteUser}>
            <label>Work email<input type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} autoComplete="email" required /></label>
            <label>Display name<input value={inviteName} onChange={(event) => setInviteName(event.target.value)} maxLength={120} /></label>
            <button className="access-admin-primary" disabled={busy}><UserRoundPlus size={15} /> Send invitation</button>
            <p className="access-admin-help">Inviting users requires the server-only Supabase service role key. The browser never receives this key.</p>
          </form>
        </section>

        <section className="access-admin-card">
          <div className="access-card-heading"><span><ShieldCheck size={16} /></span><div><h3>Assign company role</h3><p>Only invited or existing Auth users can be assigned.</p></div></div>
          <form className="access-admin-form" onSubmit={saveCompanyRole}>
            <label>Company<select value={activeCompanyId} onChange={(event) => setActiveCompanyId(event.target.value)} required><option value="">Select a company</option>{companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label>
            <label>User email<select value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} required><option value="">Select an Auth user</option>{profiles.map((profile) => profile.email && <option key={profile.id} value={profile.email}>{profile.display_name ? `${profile.display_name} · ` : ""}{profile.email}</option>)}</select></label>
            <label>Company role<select value={memberRole} onChange={(event) => { setMemberRole(event.target.value as Role); if (event.target.value !== "hse_manager") setMemberAllProjects(false); }}>{roles.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}</select></label>
            {memberRole === "hse_manager" && <label className="access-admin-checkbox"><input type="checkbox" checked={memberAllProjects} onChange={(event) => setMemberAllProjects(event.target.checked)} /> Allow this manager to access every active project in the company</label>}
            <button className="access-admin-primary" disabled={busy || !activeCompanyId}><Check size={15} /> Save company role</button>
          </form>
        </section>

        <section className="access-admin-card access-admin-card-wide">
          <div className="access-card-heading"><span><Users size={16} /></span><div><h3>Company memberships</h3><p>Deactivate access to remove a user from the tenant without deleting their Auth account.</p></div></div>
          <label className="access-admin-inline-select">Company<select value={activeCompanyId} onChange={(event) => setActiveCompanyId(event.target.value)}><option value="">Select a company</option>{companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label>
          <div className="access-admin-table-wrap"><table className="access-admin-table"><thead><tr><th>User</th><th>Role</th><th>Project scope</th><th>Status</th><th /></tr></thead><tbody>{activeCompanyMemberships.map((membership) => <tr key={membership.id}><td>{profileById.get(membership.user_id)?.email ?? "Unknown user"}</td><td>{roleLabel(membership.role)}</td><td>{membership.can_access_all_projects ? "All company projects" : "Assigned projects"}</td><td><span className={`access-status ${membership.is_active ? "active" : "inactive"}`}>{membership.is_active ? "Active" : "Inactive"}</span></td><td>{membership.is_active && <button type="button" className="access-admin-revoke" disabled={busy} onClick={() => void deactivateCompanyRole(membership)}><X size={14} /> Deactivate</button>}</td></tr>)}{activeCompanyMemberships.length === 0 && <tr><td colSpan={5} className="access-admin-empty">No company memberships yet.</td></tr>}</tbody></table></div>
        </section>
      </div>}

      {view === "projects" && <div className="access-admin-grid">
        <section className="access-admin-card">
          <div className="access-card-heading"><span><ShieldCheck size={16} /></span><div><h3>Assign project role</h3><p>Project access requires an active company membership.</p></div></div>
          <form className="access-admin-form" onSubmit={saveProjectRole}>
            <label>Company<select value={activeCompanyId} onChange={(event) => { setActiveCompanyId(event.target.value); setSelectedProjectId(""); setProjectEmail(""); }} required><option value="">Select a company</option>{companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label>
            <label>Project<select value={selectedProjectId} onChange={(event) => setSelectedProjectId(event.target.value)} required><option value="">Select a project</option>{activeCompanyProjects.map((project) => <option key={project.id} value={project.id}>{project.code} · {project.name}</option>)}</select></label>
            <label>Active company user<select value={projectEmail} onChange={(event) => setProjectEmail(event.target.value)} required><option value="">Select a user</option>{eligibleProjectUsers.map((profile) => profile.email && <option key={profile.id} value={profile.email}>{profile.display_name ? `${profile.display_name} · ` : ""}{profile.email}</option>)}</select></label>
            <label>Project role<select value={projectRole} onChange={(event) => setProjectRole(event.target.value as Role)}>{roles.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}</select></label>
            <label>Optional end date<input type="date" value={assignmentEnd} onChange={(event) => setAssignmentEnd(event.target.value)} /></label>
            <button className="access-admin-primary" disabled={busy || !activeCompanyId || !activeCompanyProjects.length || !eligibleProjectUsers.length}><Check size={15} /> Save project assignment</button>
          </form>
        </section>

        <section className="access-admin-card access-admin-card-wide">
          <div className="access-card-heading"><span><Users size={16} /></span><div><h3>Project assignments</h3><p>Explicit assignments are checked by project RLS on every request.</p></div></div>
          <label className="access-admin-inline-select">Company<select value={activeCompanyId} onChange={(event) => setActiveCompanyId(event.target.value)}><option value="">Select a company</option>{companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label>
          <div className="access-admin-table-wrap"><table className="access-admin-table"><thead><tr><th>User</th><th>Project</th><th>Role</th><th>Ends</th><th>Status</th><th /></tr></thead><tbody>{projectMemberships.filter((membership) => membership.company_id === activeCompanyId).map((membership) => <tr key={membership.id}><td>{profileById.get(membership.user_id)?.email ?? "Unknown user"}</td><td>{projectById.get(membership.project_id)?.name ?? "Unknown project"}</td><td>{roleLabel(membership.role)}</td><td>{membership.ends_at ? new Date(membership.ends_at).toLocaleDateString() : "No end date"}</td><td><span className={`access-status ${membership.is_active ? "active" : "inactive"}`}>{membership.is_active ? "Active" : "Inactive"}</span></td><td>{membership.is_active && <button type="button" className="access-admin-revoke" disabled={busy} onClick={() => void deactivateProjectRole(membership)}><X size={14} /> Deactivate</button>}</td></tr>)}{projectMemberships.filter((membership) => membership.company_id === activeCompanyId).length === 0 && <tr><td colSpan={6} className="access-admin-empty">No project assignments yet.</td></tr>}</tbody></table></div>
        </section>
      </div>}
    </div>
  );
}
