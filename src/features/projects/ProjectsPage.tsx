"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Archive,
  ArrowDownUp,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Clock3,
  FolderKanban,
  LayoutGrid,
  List,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type ProjectStatus = "Active" | "Planning" | "Completed" | "On Hold" | "Archived";
type StatusFilter = "All projects" | ProjectStatus;
type Project = {
  id: string;
  companyId: string;
  company: string;
  name: string;
  code: string;
  location: string;
  manager: string;
  client: string;
  startDate: string;
  endDate: string;
  status: ProjectStatus;
  archivedAt?: string;
};
type ProjectForm = Omit<Project, "id" | "companyId" | "company" | "archivedAt">;

const statusFilters: StatusFilter[] = [
  "All projects",
  "Active",
  "Planning",
  "Completed",
  "On Hold",
];

const blankForm: ProjectForm = {
  name: "",
  code: "",
  location: "",
  manager: "",
  client: "",
  startDate: "",
  endDate: "",
  status: "Planning",
};

function formatDate(value: string) {
  if (!value) return "Date not set";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function initials(value: string) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function statusClass(status: ProjectStatus) {
  return `hse-project-status hse-project-status-${status.toLowerCase().replace(" ", "-")}`;
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [companies, setCompanies] = useState<{ id: string; name: string }[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [canManageProjects, setCanManageProjects] = useState(false);
  const [platformAdmin, setPlatformAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All projects");
  const [showArchived, setShowArchived] = useState(false);
  const [view, setView] = useState<"table" | "grid">("table");
  const [sortNewest, setSortNewest] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [archiveCandidate, setArchiveCandidate] = useState<Project | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProjectForm>(blankForm);
  const [formError, setFormError] = useState("");

  const loadProjects = useCallback(async (companyId?: string) => {
    setLoadError("");
    try {
      const supabase = createClient();
      const [{ data: admin, error: adminError }, { data: userResult, error: userError }] = await Promise.all([
        supabase.rpc("is_platform_admin"),
        supabase.auth.getUser(),
      ]);
      if (adminError || userError || !userResult.user) throw new Error("Sign in again to load the project directory.");

      const [companyResult, membershipResult, projectResult] = await Promise.all([
        supabase.from("companies").select("id,name").eq("is_active", true).order("name"),
        supabase.from("company_memberships").select("company_id,role,can_access_all_projects").eq("user_id", userResult.user.id).eq("is_active", true),
        supabase.from("projects").select("id,company_id,code,name,location,client_name,manager_name,status,start_date,end_date,archived_at,companies(name)").order("start_date", { ascending: false, nullsFirst: false }),
      ]);
      const failure = companyResult.error ?? membershipResult.error ?? projectResult.error;
      if (failure) throw new Error("Project records could not be loaded. Check your company and project access.");

      const nextCompanies = (companyResult.data ?? []) as { id: string; name: string }[];
      const memberships = (membershipResult.data ?? []) as { company_id: string; role: string; can_access_all_projects: boolean }[];
      const adminAccess = admin === true;
      const nextCompanyId = companyId && nextCompanies.some((item) => item.id === companyId)
        ? companyId
        : (selectedCompanyId && nextCompanies.some((item) => item.id === selectedCompanyId) ? selectedCompanyId : nextCompanies[0]?.id ?? "");

      setCompanies(nextCompanies);
      setSelectedCompanyId(nextCompanyId);
      setPlatformAdmin(adminAccess);
      setCanManageProjects(adminAccess || memberships.some((item) => item.company_id === nextCompanyId && item.role === "hse_manager" && item.can_access_all_projects));
      setProjects((projectResult.data ?? []).map((row: unknown) => {
        const project = row as unknown as {
          id: string; company_id: string; code: string; name: string; location: string | null;
          client_name: string | null; manager_name: string | null; status: string;
          start_date: string | null; end_date: string | null; archived_at: string | null;
          companies: { name: string } | { name: string }[] | null;
        };
        const companyName = Array.isArray(project.companies) ? project.companies[0]?.name : project.companies?.name;
        const status: ProjectStatus = project.status === "planning" ? "Planning"
          : project.status === "completed" ? "Completed"
            : project.status === "on_hold" ? "On Hold"
              : project.status === "archived" ? "Archived" : "Active";
        return {
          id: project.id, companyId: project.company_id, company: companyName ?? "Company",
          code: project.code, name: project.name, location: project.location ?? "",
          manager: project.manager_name ?? "Not assigned", client: project.client_name ?? "Not set",
          startDate: project.start_date ?? "", endDate: project.end_date ?? "", status,
          archivedAt: project.archived_at ?? undefined,
        };
      }));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "The project directory could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [selectedCompanyId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadProjects(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadProjects]);

  useEffect(() => {
    const mobileLayout = window.matchMedia("(max-width: 850px)");
    const syncLayout = () => setView(mobileLayout.matches ? "grid" : "table");
    syncLayout();
    mobileLayout.addEventListener("change", syncLayout);
    return () => mobileLayout.removeEventListener("change", syncLayout);
  }, []);

  const companyProjects = projects.filter((project) => project.companyId === selectedCompanyId);
  const activeProjects = companyProjects.filter((project) => !project.archivedAt);
  const archivedProjects = companyProjects.filter((project) => project.archivedAt);

  const needle = search.trim().toLocaleLowerCase();
  const visibleProjects = companyProjects
    .filter((project) => Boolean(project.archivedAt) === showArchived)
    .filter((project) => statusFilter === "All projects" || project.status === statusFilter)
    .filter((project) =>
      [project.name, project.code, project.location, project.manager, project.client]
        .join(" ")
        .toLocaleLowerCase()
        .includes(needle),
    )
    .sort((a, b) => {
      const byDate = a.startDate.localeCompare(b.startDate);
      return sortNewest ? -byDate : byDate;
    });

  const counts = {
    total: activeProjects.length,
    active: activeProjects.filter((project) => project.status === "Active").length,
    planning: activeProjects.filter((project) => project.status === "Planning").length,
    completed: activeProjects.filter((project) => project.status === "Completed").length,
  };

  useEffect(() => {
    if (!showForm && !selectedProject && !archiveCandidate) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowForm(false);
        setSelectedProject(null);
        setArchiveCandidate(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showForm, selectedProject, archiveCandidate]);

  function openCreate() {
    setEditingId(null);
    setForm(blankForm);
    setFormError("");
    setShowForm(true);
  }

  function openEdit(project: Project) {
    setEditingId(project.id);
    setForm({
      name: project.name,
      code: project.code,
      location: project.location,
      manager: project.manager,
      client: project.client,
      startDate: project.startDate,
      endDate: project.endDate,
      status: project.status === "Archived" ? "Planning" : project.status,
    });
    setSelectedProject(null);
    setFormError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(blankForm);
    setFormError("");
  }

  async function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const clean = {
      ...form,
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      location: form.location.trim(),
      manager: form.manager.trim(),
      client: form.client.trim(),
    };

    if (!clean.name || !clean.code || !clean.location || !clean.manager || !clean.client) {
      setFormError("Complete all required project details to continue.");
      return;
    }
    if (clean.endDate && clean.startDate && clean.endDate < clean.startDate) {
      setFormError("The expected completion date must be after the start date.");
      return;
    }
    if (companyProjects.some((project) => project.code.toLowerCase() === clean.code.toLowerCase() && project.id !== editingId)) {
      setFormError("That project code is already in use. Choose a unique code.");
      return;
    }

    if (!selectedCompanyId) {
      setFormError("Select a company before saving this project.");
      return;
    }
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase.rpc("save_project", {
      p_company_id: selectedCompanyId,
      p_project_id: editingId,
      p_code: clean.code,
      p_name: clean.name,
      p_location: clean.location,
      p_client_name: clean.client,
      p_manager_name: clean.manager,
      p_status: clean.status === "On Hold" ? "on_hold" : clean.status.toLowerCase(),
      p_start_date: clean.startDate || null,
      p_end_date: clean.endDate || null,
    });
    setSaving(false);
    if (error) {
      setFormError(error.code === "23505" ? "That project code is already in use for this company." : error.message);
      return;
    }
    await loadProjects(selectedCompanyId);
    closeForm();
  }

  async function archiveProject() {
    if (!archiveCandidate) return;
    setSaving(true);
    const { error } = await createClient().rpc("set_project_archived", { p_project_id: archiveCandidate.id, p_archived: true });
    setSaving(false);
    if (error) { setLoadError(error.message); return; }
    await loadProjects(selectedCompanyId);
    setArchiveCandidate(null);
    setSelectedProject(null);
  }

  async function restoreProject(project: Project) {
    setSaving(true);
    const { error } = await createClient().rpc("set_project_archived", { p_project_id: project.id, p_archived: false });
    setSaving(false);
    if (error) { setLoadError(error.message); return; }
    await loadProjects(selectedCompanyId);
  }

  return (
    <div className="hse-projects-page">
      <section className="hse-projects-heading">
        <div className="hse-projects-heading-copy">
          <div className="hse-projects-eyebrow"><span /> COMPANY WORKSPACE <b>/</b> PROJECTS</div>
          <div className="hse-projects-title-row">
            <div>
              <h2>Project portfolio</h2>
              <p>Keep every construction project, team and timeline in one place.</p>
            </div>
            <label className="hse-project-company"><Building2 size={15} /><select aria-label="Project company" value={selectedCompanyId} disabled={loading || companies.length === 0} onChange={(event) => { setSelectedProject(null); setSelectedCompanyId(event.target.value); }}>{companies.length === 0 ? <option value="">No company access</option> : companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select><ChevronDown size={14} /></label>
          </div>
        </div>
        <button type="button" className="hse-project-primary" onClick={openCreate} disabled={loading || !canManageProjects || !selectedCompanyId}>
          <Plus size={17} /> New project
        </button>
      </section>

      {(loadError || (!loading && !canManageProjects && Boolean(selectedCompanyId))) && <section className="hse-project-preview-note" role={loadError ? "alert" : "status"}>
        <span className="hse-project-preview-icon"><CircleDot size={16} /></span>
        <div><strong>{loadError ? "Project data unavailable" : "Read-only project access"}</strong><span>{loadError || "A company HSE manager with all-project access can create, edit, archive and restore projects."}</span></div>
      </section>}
      {!loading && companies.length === 0 && <section className="hse-project-preview-note" role="status"><span className="hse-project-preview-icon"><CircleDot size={16} /></span><div><strong>No company workspace is available</strong><span>{platformAdmin ? "Create a company from Company & Access, then return here to add projects." : "Ask your company administrator to grant you company or project access."}</span></div></section>}

      <section className="hse-project-metrics" aria-label="Project summary">
        <article className="hse-project-metric hse-project-metric-total">
          <div className="hse-project-metric-top"><span>Total projects</span><span className="hse-project-metric-icon"><FolderKanban size={18} /></span></div>
          <strong>{counts.total}</strong><small>Across this company</small>
        </article>
        <article className="hse-project-metric">
          <div className="hse-project-metric-top"><span>Active</span><span className="hse-project-metric-icon green"><CheckCircle2 size={18} /></span></div>
          <strong>{counts.active}</strong><small>Currently underway</small>
        </article>
        <article className="hse-project-metric">
          <div className="hse-project-metric-top"><span>Planning</span><span className="hse-project-metric-icon amber"><Clock3 size={18} /></span></div>
          <strong>{counts.planning}</strong><small>Preparing to mobilize</small>
        </article>
        <article className="hse-project-metric">
          <div className="hse-project-metric-top"><span>Completed</span><span className="hse-project-metric-icon violet"><Check size={18} /></span></div>
          <strong>{counts.completed}</strong><small>Delivered projects</small>
        </article>
      </section>

      <section className="hse-project-register">
        <div className="hse-project-register-head">
          <div><div className="hse-project-section-kicker">PROJECT DIRECTORY</div><h3>{showArchived ? "Archived projects" : "All projects"}</h3><p>Company-wide project records and assignments</p></div>
          <div className="hse-project-head-actions">
            <button type="button" className={`hse-project-archive-toggle ${showArchived ? "selected" : ""}`} onClick={() => setShowArchived((value) => !value)}>
              <Archive size={15} /> {showArchived ? "View active" : `Archived (${archivedProjects.length})`}
            </button>
          </div>
        </div>

        <div className="hse-project-filter-row">
          <div className="hse-project-tabs" role="group" aria-label="Filter projects by status">
            {statusFilters.map((status) => (
              <button key={status} type="button" className={statusFilter === status ? "active" : ""} onClick={() => setStatusFilter(status)} aria-pressed={statusFilter === status}>
                {status}{status === "All projects" && <span>{showArchived ? archivedProjects.length : counts.total}</span>}
              </button>
            ))}
          </div>
          <div className="hse-project-tools">
            <label className="hse-project-search"><Search size={16} /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search projects…" aria-label="Search projects by name, code, client or manager" />{search && <button type="button" onClick={() => setSearch("")} aria-label="Clear search"><X size={14} /></button>}</label>
            <button type="button" className="hse-project-sort" onClick={() => setSortNewest((value) => !value)} aria-label={`Sort by start date, currently ${sortNewest ? "newest first" : "oldest first"}`}><ArrowDownUp size={15} /><span>{sortNewest ? "Newest" : "Oldest"}</span></button>
            <div className="hse-project-view-toggle" role="group" aria-label="Project display">
              <button type="button" className={view === "table" ? "active" : ""} aria-label="Table view" aria-pressed={view === "table"} onClick={() => setView("table")}><List size={16} /></button>
              <button type="button" className={view === "grid" ? "active" : ""} aria-label="Card view" aria-pressed={view === "grid"} onClick={() => setView("grid")}><LayoutGrid size={16} /></button>
            </div>
          </div>
        </div>

        {loading ? <div className="hse-project-empty"><div><FolderKanban size={23} /></div><h4>Loading projects</h4><p>Checking your company and project access…</p></div> : visibleProjects.length === 0 ? (
          <div className="hse-project-empty">
            <div><FolderKanban size={23} /></div>
            <h4>{search || statusFilter !== "All projects" ? "No projects match these filters" : showArchived ? "No archived projects" : "Your project register is ready"}</h4>
            <p>{search || statusFilter !== "All projects" ? "Try another search or clear the status filter." : showArchived ? "Archived projects will appear here and can be restored." : "Create the first project to start organizing its HSE activity."}</p>
            {search || statusFilter !== "All projects" ? <button type="button" className="hse-project-secondary" onClick={() => { setSearch(""); setStatusFilter("All projects"); }}>Clear filters</button> : !showArchived && <button type="button" className="hse-project-primary" onClick={openCreate}><Plus size={16} /> Create project</button>}
          </div>
        ) : view === "table" ? (
          <div className="hse-project-table-wrap">
            <table className="hse-project-table">
              <thead><tr><th>PROJECT</th><th>CLIENT</th><th>PROJECT MANAGER</th><th>PROJECT DATES</th><th>STATUS</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>{visibleProjects.map((project) => (
                <tr key={project.id}>
                  <td><button type="button" className="hse-project-name-cell" onClick={() => setSelectedProject(project)}><span className="hse-project-mark">{project.code.slice(-2)}</span><span><strong>{project.name}</strong><small>{project.code} <i>·</i> <MapPin size={12} /> {project.location}</small></span></button></td>
                  <td><span className="hse-project-client"><Building2 size={14} />{project.client}</span></td>
                  <td><span className="hse-project-manager"><span>{initials(project.manager)}</span>{project.manager}</span></td>
                  <td><span className="hse-project-dates"><CalendarDays size={14} /><span>{formatDate(project.startDate)}<small>to {formatDate(project.endDate)}</small></span></span></td>
                  <td><span className={statusClass(project.status)}><i />{project.status}</span></td>
                  <td><div className="hse-project-row-actions"><button type="button" aria-label={`View ${project.name}`} onClick={() => setSelectedProject(project)}><ArrowUpRight size={16} /></button>{showArchived ? canManageProjects && <button type="button" aria-label={`Restore ${project.name}`} disabled={saving} onClick={() => void restoreProject(project)}><Check size={16} /></button> : <button type="button" aria-label={`More actions for ${project.name}`} onClick={() => setSelectedProject(project)}><MoreHorizontal size={17} /></button>}</div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : (
          <div className="hse-project-card-grid">{visibleProjects.map((project) => (
            <article className="hse-project-card" key={project.id}>
              <div className="hse-project-card-top"><span className="hse-project-mark">{project.code.slice(-2)}</span><span className={statusClass(project.status)}><i />{project.status}</span></div>
              <button type="button" className="hse-project-card-title" onClick={() => setSelectedProject(project)}><strong>{project.name}</strong><span>{project.code}</span></button>
              <div className="hse-project-card-detail"><MapPin size={14} />{project.location}</div>
              <div className="hse-project-card-detail"><Building2 size={14} />{project.client}</div>
              <div className="hse-project-card-foot"><span className="hse-project-manager"><span>{initials(project.manager)}</span>{project.manager}</span><button type="button" onClick={() => setSelectedProject(project)}>View project <ArrowUpRight size={15} /></button></div>
            </article>
          ))}</div>
        )}

        {visibleProjects.length > 0 && <div className="hse-project-register-foot"><span>Showing <strong>{visibleProjects.length}</strong> of <strong>{showArchived ? archivedProjects.length : counts.total}</strong> projects</span><span><ShieldCheck size={14} /> Project access follows company membership</span></div>}
      </section>

      <footer className="hse-projects-footer"><span>Safeguard <i>·</i> HSE Management System</span><span><span /> Project data is protected by company access rules</span></footer>

      {showForm && (
        <div className="hse-project-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm(); }}>
          <section className="hse-project-modal" role="dialog" aria-modal="true" aria-labelledby="hse-project-form-title">
            <header className="hse-project-modal-head"><div><span>PROJECT SETUP</span><h3 id="hse-project-form-title">{editingId ? "Edit project" : "Create a project"}</h3><p>Enter the core details for this company project.</p></div><button type="button" className="hse-project-modal-close" onClick={closeForm} aria-label="Close project form"><X size={19} /></button></header>
            <form onSubmit={saveProject}>
              <div className="hse-project-form-body">
                <fieldset className="hse-project-fieldset"><legend>Project information</legend><div className="hse-project-form-grid">
                  <label className="wide">Project name <span>*</span><input autoFocus required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Northstar Medical Centre" /></label>
                  <label>Project code <span>*</span><input required maxLength={30} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} placeholder="PRJ-0001" /></label>
                  <label>Project status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as ProjectStatus })}>{(["Planning", "Active", "On Hold", "Completed"] as ProjectStatus[]).map((status) => <option key={status}>{status}</option>)}</select></label>
                  <label className="wide">Location <span>*</span><input required maxLength={150} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="City, country" /></label>
                  <label>Client <span>*</span><input required maxLength={120} value={form.client} onChange={(event) => setForm({ ...form, client: event.target.value })} placeholder="Client organization" /></label>
                  <label>Project manager <span>*</span><input required maxLength={120} value={form.manager} onChange={(event) => setForm({ ...form, manager: event.target.value })} placeholder="Full name" /></label>
                </div></fieldset>
                <fieldset className="hse-project-fieldset"><legend>Project schedule</legend><div className="hse-project-form-grid">
                  <label>Start date <span>*</span><input type="date" required value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} /></label>
                  <label>Expected completion <span>*</span><input type="date" required min={form.startDate || undefined} value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} /></label>
                </div></fieldset>
                {formError && <div className="hse-project-form-error" role="alert">{formError}</div>}
                <p className="hse-project-form-hint"><ShieldCheck size={15} /> Project access and team assignments can be configured after creation.</p>
              </div>
              <footer className="hse-project-modal-actions"><button type="button" className="hse-project-secondary" onClick={closeForm}>Cancel</button><button type="submit" className="hse-project-primary" disabled={saving}>{editingId ? <><Check size={16} /> Save changes</> : <><Plus size={16} /> Create project</>}</button></footer>
            </form>
          </section>
        </div>
      )}

      {selectedProject && (
        <div className="hse-project-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedProject(null); }}>
          <section className="hse-project-modal hse-project-detail-modal" role="dialog" aria-modal="true" aria-labelledby="hse-project-detail-title">
            <header className="hse-project-modal-head"><div><span>{selectedProject.code}</span><h3 id="hse-project-detail-title">{selectedProject.name}</h3><p><MapPin size={14} /> {selectedProject.location}</p></div><button type="button" className="hse-project-modal-close" onClick={() => setSelectedProject(null)} aria-label="Close project details"><X size={19} /></button></header>
            <div className="hse-project-detail-body"><span className={statusClass(selectedProject.status)}><i />{selectedProject.status}</span><div className="hse-project-detail-grid"><div><span>Client</span><strong>{selectedProject.client}</strong></div><div><span>Project manager</span><strong><span className="hse-project-manager"><i>{initials(selectedProject.manager)}</i>{selectedProject.manager}</span></strong></div><div><span>Start date</span><strong>{formatDate(selectedProject.startDate)}</strong></div><div><span>Expected completion</span><strong>{formatDate(selectedProject.endDate)}</strong></div><div><span>Company</span><strong>{selectedProject.company}</strong></div><div><span>Project team</span><strong><Users size={15} /> Assignments managed separately</strong></div></div><div className="hse-project-detail-callout"><ShieldCheck size={17} /><span><strong>Project access</strong>Team members and HSE roles are managed through company project permissions.</span></div></div>
            <footer className="hse-project-modal-actions">{canManageProjects && <button type="button" className="hse-project-archive-action" onClick={() => { setArchiveCandidate(selectedProject); setSelectedProject(null); }}><Archive size={16} /> Archive project</button>}<span />{canManageProjects && <button type="button" className="hse-project-secondary" onClick={() => openEdit(selectedProject)}><Pencil size={15} /> Edit</button>}<button type="button" className="hse-project-primary" onClick={() => setSelectedProject(null)}>Done</button></footer>
          </section>
        </div>
      )}

      {archiveCandidate && (
        <div className="hse-project-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setArchiveCandidate(null); }}>
          <section className="hse-project-modal hse-project-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="hse-project-archive-title" aria-describedby="hse-project-archive-description">
            <div className="hse-project-confirm-icon"><Archive size={20} /></div><h3 id="hse-project-archive-title">Archive this project?</h3><p id="hse-project-archive-description"><strong>{archiveCandidate.name}</strong> will be removed from the active register. You can restore it later from Archived projects.</p><footer className="hse-project-modal-actions"><button type="button" className="hse-project-secondary" onClick={() => setArchiveCandidate(null)}>Keep project</button><button type="button" className="hse-project-primary" disabled={saving} onClick={() => void archiveProject()}><Archive size={15} /> Archive project</button></footer>
          </section>
        </div>
      )}
    </div>
  );
}
