"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Archive,
  ArrowDownUp,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleDot,
  ClipboardCheck,
  FileText,
  FolderKanban,
  HardHat,
  MapPin,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";

type IncidentStatus = "Reported" | "Investigation" | "Actions due" | "Closed";
type IncidentSeverity = "Low" | "Medium" | "High" | "Critical";
type Incident = {
  id: string;
  number: string;
  title: string;
  type: string;
  occurredAt: string;
  company: string;
  project: string;
  location: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  reportedBy: string;
  investigator: string;
  description: string;
  lostTime: boolean;
  archived?: boolean;
};
type IncidentForm = Omit<Incident, "id" | "archived">;
type IncidentFilter = "All incidents" | IncidentStatus;

const initialIncidents: Incident[] = [
  { id: "inc-01", number: "INC-2026-0142", title: "Hand injury during rebar handling", type: "Injury / first aid", occurredAt: "2026-09-18T09:35", company: "Acme Construction", project: "Northstar Medical Centre", location: "Tower B · Level 04", severity: "Medium", status: "Investigation", reportedBy: "Musa Ali", investigator: "Amina Rahman", description: "A worker sustained a cut to the palm while moving rebar bundles. First aid was provided at the site clinic. The work area was secured for review.", lostTime: false },
  { id: "inc-02", number: "INC-2026-0139", title: "Mobile plant contacted temporary barrier", type: "Property damage", occurredAt: "2026-09-16T14:10", company: "Harbour Industrial Co.", project: "Harbour Logistics Phase II", location: "Loading bay · Zone C", severity: "High", status: "Actions due", reportedBy: "Daniel Mensah", investigator: "Leila Haddad", description: "A reversing telehandler contacted a temporary pedestrian barrier. No injuries were reported. The barrier was replaced and the traffic route is under review.", lostTime: false },
  { id: "inc-03", number: "INC-2026-0136", title: "Minor hydraulic oil spill", type: "Environmental", occurredAt: "2026-09-14T11:25", company: "Acme Construction", project: "East District Utilities Upgrade", location: "Utility corridor · Chainage 1+200", severity: "Low", status: "Closed", reportedBy: "Leila Haddad", investigator: "Leila Haddad", description: "A small hydraulic oil leak was contained with spill kit materials. Contaminated absorbents were removed through the approved waste route.", lostTime: false },
  { id: "inc-04", number: "INC-2026-0134", title: "Electrical flash at distribution board", type: "Electrical event", occurredAt: "2026-09-12T07:50", company: "Cedar Development", project: "Cedar Heights Residences", location: "Temporary power room", severity: "Critical", status: "Investigation", reportedBy: "Sara Nasser", investigator: "Omar Khalid", description: "An electrical flash occurred while a temporary distribution board was being inspected. The circuit was isolated and the area restricted pending competent-person investigation.", lostTime: true },
  { id: "inc-05", number: "INC-2026-0131", title: "Dropped material from scaffold platform", type: "Near miss / no injury", occurredAt: "2026-09-10T15:20", company: "Northstar Health Group", project: "Northstar Medical Centre", location: "South elevation · Level 06", severity: "High", status: "Reported", reportedBy: "Amina Rahman", investigator: "Unassigned", description: "A small fitting fell from a scaffold platform into the exclusion zone. No one was in the area. The platform has been stopped for a housekeeping and toe-board check.", lostTime: false },
];

const projectsByCompany: Record<string, string[]> = {
  "Acme Construction": ["Northstar Medical Centre", "East District Utilities Upgrade", "Company-wide"],
  "Northstar Health Group": ["Northstar Medical Centre", "Company-wide"],
  "Harbour Industrial Co.": ["Harbour Logistics Phase II", "Company-wide"],
  "Cedar Development": ["Cedar Heights Residences", "Company-wide"],
  "Al Noor Education": ["Al Noor School Extension", "Company-wide"],
};
const companies = Object.keys(projectsByCompany);
const incidentTypes = ["Injury / first aid", "Property damage", "Environmental", "Electrical event", "Fire / heat", "Vehicle / plant", "Near miss / no injury", "Other"];
const statuses: IncidentStatus[] = ["Reported", "Investigation", "Actions due", "Closed"];
const severities: IncidentSeverity[] = ["Low", "Medium", "High", "Critical"];
const filters: IncidentFilter[] = ["All incidents", ...statuses];
const blankForm: IncidentForm = { number: "", title: "", type: incidentTypes[0], occurredAt: "", company: companies[0], project: "Company-wide", location: "", severity: "Medium", status: "Reported", reportedBy: "", investigator: "Unassigned", description: "", lostTime: false };

function formatDateTime(value: string) {
  if (!value) return "Date not set";
  return new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function initials(value: string) {
  return value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}

function statusClass(status: IncidentStatus) {
  return `hse-incident-status hse-incident-status-${status.toLowerCase().replace(/\s/g, "-")}`;
}

function severityClass(severity: IncidentSeverity) {
  return `hse-incident-severity hse-incident-severity-${severity.toLowerCase()}`;
}

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState(initialIncidents);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<IncidentFilter>("All incidents");
  const [archivedView, setArchivedView] = useState(false);
  const [newestFirst, setNewestFirst] = useState(true);
  const [form, setForm] = useState<IncidentForm>(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<Incident | null>(null);
  const [archiveCandidate, setArchiveCandidate] = useState<Incident | null>(null);
  const [error, setError] = useState("");

  const currentIncidents = incidents.filter((incident) => !incident.archived);
  const archivedIncidents = incidents.filter((incident) => incident.archived);
  const visibleIncidents = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return incidents
      .filter((incident) => Boolean(incident.archived) === archivedView)
      .filter((incident) => filter === "All incidents" || incident.status === filter)
      .filter((incident) => [incident.number, incident.title, incident.type, incident.company, incident.project, incident.location, incident.reportedBy, incident.investigator].join(" ").toLocaleLowerCase().includes(needle))
      .sort((a, b) => newestFirst ? b.occurredAt.localeCompare(a.occurredAt) : a.occurredAt.localeCompare(b.occurredAt));
  }, [incidents, query, filter, archivedView, newestFirst]);

  useEffect(() => {
    if (!formOpen && !selected && !archiveCandidate) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setFormOpen(false); setSelected(null); setArchiveCandidate(null); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [formOpen, selected, archiveCandidate]);

  function openCreate() {
    const next = incidents.reduce((highest, incident) => Math.max(highest, Number(incident.number.slice(-4)) || 0), 0) + 1;
    setEditingId(null);
    setForm({ ...blankForm, number: `INC-2026-${String(next).padStart(4, "0")}` });
    setError(""); setFormOpen(true);
  }

  function openEdit(incident: Incident) {
    setEditingId(incident.id);
    setForm({ number: incident.number, title: incident.title, type: incident.type, occurredAt: incident.occurredAt, company: incident.company, project: incident.project, location: incident.location, severity: incident.severity, status: incident.status, reportedBy: incident.reportedBy, investigator: incident.investigator, description: incident.description, lostTime: incident.lostTime });
    setSelected(null); setError(""); setFormOpen(true);
  }

  function saveIncident(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = { ...form, number: form.number.trim().toUpperCase(), title: form.title.trim(), location: form.location.trim(), reportedBy: form.reportedBy.trim(), investigator: form.investigator.trim(), description: form.description.trim() };
    if (incidents.some((incident) => incident.number.toLowerCase() === clean.number.toLowerCase() && incident.id !== editingId)) { setError("That incident reference is already in use. Enter a unique reference."); return; }
    if (editingId) setIncidents((current) => current.map((incident) => incident.id === editingId ? { ...incident, ...clean } : incident));
    else setIncidents((current) => [{ id: crypto.randomUUID(), ...clean }, ...current]);
    setFormOpen(false); setEditingId(null); setForm(blankForm); setError("");
  }

  function advanceWorkflow(incident: Incident) {
    const next = statuses[Math.min(statuses.indexOf(incident.status) + 1, statuses.length - 1)];
    setIncidents((current) => current.map((item) => item.id === incident.id ? { ...item, status: next } : item));
    setSelected({ ...incident, status: next });
  }

  function archiveIncident() {
    if (!archiveCandidate) return;
    setIncidents((current) => current.map((incident) => incident.id === archiveCandidate.id ? { ...incident, archived: true } : incident));
    setArchiveCandidate(null);
  }

  function restoreIncident(incident: Incident) {
    setIncidents((current) => current.map((item) => item.id === incident.id ? { ...item, archived: false } : item));
  }

  const openCount = currentIncidents.filter((incident) => incident.status !== "Closed").length;
  const highSeverityCount = currentIncidents.filter((incident) => incident.severity === "High" || incident.severity === "Critical").length;
  const closedCount = currentIncidents.filter((incident) => incident.status === "Closed").length;
  const availableProjects = projectsByCompany[form.company] ?? ["Company-wide"];

  return (
    <div className="hse-incidents-page">
      <section className="hse-incidents-heading"><div><div className="hse-companies-eyebrow"><span /> HEALTH & SAFETY <b>/</b> EVENT MANAGEMENT</div><h2>Incidents</h2><p>Report events, assign investigation ownership and follow corrective actions through closure.</p></div><button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={17} /> Report incident</button></section>

      <section className="hse-company-preview-note" aria-label="Preview data notice"><span className="hse-company-preview-icon"><CircleDot size={16} /></span><div><strong>Preview workspace</strong><span>Example incident records are shown for review. Changes are temporary until database access is connected.</span></div><span className="hse-company-preview-tag">DEMO DATA</span></section>

      <section className="hse-company-metrics" aria-label="Incident summary"><article className="hse-company-metric"><div><span>Total incidents</span><i><ShieldAlert size={18} /></i></div><strong>{currentIncidents.length}</strong><small>Across current projects</small></article><article className="hse-company-metric"><div><span>Open reports</span><i className="amber"><CircleDot size={18} /></i></div><strong>{openCount}</strong><small>Need follow-up</small></article><article className="hse-company-metric"><div><span>High severity</span><i className="violet"><ShieldAlert size={18} /></i></div><strong>{highSeverityCount}</strong><small>High or critical rating</small></article><article className="hse-company-metric"><div><span>Closed</span><i className="green"><CheckCircle2 size={18} /></i></div><strong>{closedCount}</strong><small>Workflow completed</small></article></section>

      <section className="hse-company-register"><div className="hse-company-register-head"><div><span className="hse-companies-kicker">INCIDENT REGISTER</span><h3>{archivedView ? "Archived incidents" : "All incidents"}</h3><p>Reported events, current owners and investigation status</p></div><button type="button" className={`hse-company-archive-toggle ${archivedView ? "selected" : ""}`} onClick={() => setArchivedView((value) => !value)}><Archive size={15} /> {archivedView ? "View active" : `Archived (${archivedIncidents.length})`}</button></div>
        <div className="hse-company-filter-row"><div className="hse-company-tabs" role="group" aria-label="Filter incidents by workflow status">{filters.map((item) => <button type="button" key={item} className={filter === item ? "active" : ""} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}{item === "All incidents" && <span>{archivedView ? archivedIncidents.length : currentIncidents.length}</span>}</button>)}</div><div className="hse-company-tools"><label className="hse-company-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search incidents…" aria-label="Search by reference, event, project or reporter" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={14} /></button>}</label><button type="button" className="hse-company-sort" onClick={() => setNewestFirst((value) => !value)} aria-label={`Sort by occurrence date, currently ${newestFirst ? "newest first" : "oldest first"}`}><ArrowDownUp size={15} /><span>{newestFirst ? "Newest" : "Oldest"}</span></button></div></div>

        {visibleIncidents.length ? <div className="hse-incident-list">{visibleIncidents.map((incident) => <article className="hse-incident-card" key={incident.id}><div className="hse-incident-card-side"><span className={`hse-incident-type-icon ${incident.severity.toLowerCase()}`}><ShieldAlert size={19} /></span><span className={severityClass(incident.severity)}>{incident.severity}</span></div><div className="hse-incident-card-main"><div className="hse-incident-card-heading"><div><span className="hse-incident-reference">{incident.number} <i>·</i> {incident.type}</span><button type="button" className="hse-incident-title" onClick={() => setSelected(incident)}>{incident.title}</button></div><span className={statusClass(incident.status)}><i />{incident.status}</span></div><div className="hse-incident-meta"><span><CalendarDays size={14} />{formatDateTime(incident.occurredAt)}</span><span><Building2 size={14} />{incident.company}</span><span><FolderKanban size={14} />{incident.project}</span><span><MapPin size={14} />{incident.location}</span></div><div className="hse-incident-card-footer"><span className="hse-incident-reporter"><i>{initials(incident.reportedBy)}</i>Reported by <strong>{incident.reportedBy}</strong></span>{incident.lostTime && <span className="hse-incident-lost-time">Lost time</span>}<button type="button" onClick={() => setSelected(incident)}>Open record <ArrowUpRight size={14} /></button></div></div></article>)}</div> : <div className="hse-company-empty"><span><ShieldAlert size={22} /></span><h4>{query || filter !== "All incidents" ? "No incidents match these filters" : archivedView ? "No archived incidents" : "Your incident register is ready"}</h4><p>{query || filter !== "All incidents" ? "Try another search or clear the workflow filter." : archivedView ? "Archived records can be restored to the register." : "Report an incident to begin documenting the event and follow-up."}</p>{query || filter !== "All incidents" ? <button type="button" className="hse-company-secondary" onClick={() => { setQuery(""); setFilter("All incidents"); }}>Clear filters</button> : !archivedView && <button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={15} /> Report incident</button>}</div>}
        <footer className="hse-company-register-foot"><span>Showing <strong>{visibleIncidents.length}</strong> {visibleIncidents.length === 1 ? "incident" : "incidents"}</span><span><ShieldCheck size={14} /> Record updates follow project HSE permissions</span></footer>
      </section>

      <footer className="hse-companies-footer"><span>Safeguard <i>·</i> HSE Management System</span><span><i /> Incident records are preview data</span></footer>

      {formOpen && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}><section className="hse-company-modal" role="dialog" aria-modal="true" aria-labelledby="hse-incident-form-title"><header className="hse-company-modal-head"><div><span>INCIDENT REPORT</span><h3 id="hse-incident-form-title">{editingId ? "Edit incident" : "Report an incident"}</h3><p>Capture the event facts and assign initial follow-up.</p></div><button type="button" onClick={() => setFormOpen(false)} aria-label="Close incident form"><X size={18} /></button></header><form onSubmit={saveIncident}><div className="hse-company-form-body"><fieldset><legend>Event details</legend><div className="hse-company-form-grid"><label>Incident reference <span>*</span><input required maxLength={30} value={form.number} onChange={(event) => setForm({ ...form, number: event.target.value.toUpperCase() })} placeholder="INC-2026-0143" /></label><label>Occurrence date & time <span>*</span><input required type="datetime-local" value={form.occurredAt} onChange={(event) => setForm({ ...form, occurredAt: event.target.value })} /></label><label className="wide">Incident title <span>*</span><input required autoFocus maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Briefly describe what happened" /></label><label>Event type <span>*</span><select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>{incidentTypes.map((type) => <option key={type}>{type}</option>)}</select></label><label>Severity <span>*</span><select value={form.severity} onChange={(event) => setForm({ ...form, severity: event.target.value as IncidentSeverity })}>{severities.map((severity) => <option key={severity}>{severity}</option>)}</select></label><label className="wide">Event description <span>*</span><textarea required maxLength={2000} rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Describe the event, immediate response and known facts" /></label><label className="hse-incident-check"><input type="checkbox" checked={form.lostTime} onChange={(event) => setForm({ ...form, lostTime: event.target.checked })} /> Lost-time injury reported</label></div></fieldset>
        <fieldset><legend>Project context & ownership</legend><div className="hse-company-form-grid"><label>Company <span>*</span><select value={form.company} onChange={(event) => { const company = event.target.value; const projects = projectsByCompany[company] ?? ["Company-wide"]; setForm({ ...form, company, project: projects.includes(form.project) ? form.project : projects[0] }); }}>{companies.map((company) => <option key={company}>{company}</option>)}</select></label><label>Project <span>*</span><select value={form.project} onChange={(event) => setForm({ ...form, project: event.target.value })}>{availableProjects.map((project) => <option key={project}>{project}</option>)}</select></label><label className="wide">Specific location <span>*</span><input required maxLength={160} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="Area, level, zone or chainage" /></label><label>Reported by <span>*</span><input required maxLength={120} value={form.reportedBy} onChange={(event) => setForm({ ...form, reportedBy: event.target.value })} placeholder="Reporter name" /></label><label>Investigator<select value={form.investigator} onChange={(event) => setForm({ ...form, investigator: event.target.value })}><option>Unassigned</option><option>Amina Rahman</option><option>Leila Haddad</option><option>Omar Khalid</option><option>Sara Nasser</option><option>Daniel Mensah</option></select></label><label>Workflow status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as IncidentStatus })}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label></div></fieldset>{error && <p className="hse-company-form-error" role="alert">{error}</p>}<p className="hse-company-form-hint"><ShieldCheck size={15} /> Keep the initial report factual; investigation findings and actions can be updated as the review proceeds.</p></div><footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button type="submit" className="hse-company-primary">{editingId ? <><Check size={15} /> Save changes</> : <><Plus size={15} /> Submit report</>}</button></footer></form></section></div>}

      {selected && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="hse-company-modal hse-incident-detail-modal" role="dialog" aria-modal="true" aria-labelledby="hse-incident-detail-title"><header className="hse-company-modal-head"><div><span>{selected.number}</span><h3 id="hse-incident-detail-title">{selected.title}</h3><p><CalendarDays size={14} /> {formatDateTime(selected.occurredAt)} · {selected.type}</p></div><button type="button" onClick={() => setSelected(null)} aria-label="Close incident details"><X size={18} /></button></header><div className="hse-company-detail-body"><div className="hse-incident-detail-badges"><span className={severityClass(selected.severity)}>{selected.severity} severity</span><span className={statusClass(selected.status)}><i />{selected.status}</span>{selected.lostTime && <span className="hse-incident-lost-time">Lost time</span>}</div><div className="hse-company-detail-grid"><div><span>Company</span><strong><Building2 size={15} />{selected.company}</strong></div><div><span>Project</span><strong><FolderKanban size={15} />{selected.project}</strong></div><div><span>Location</span><strong><MapPin size={15} />{selected.location}</strong></div><div><span>Reported by</span><strong><UserRound size={15} />{selected.reportedBy}</strong></div><div><span>Investigator</span><strong><HardHat size={15} />{selected.investigator}</strong></div><div><span>Event type</span><strong><FileText size={15} />{selected.type}</strong></div></div><section className="hse-incident-description"><h4>Initial report</h4><p>{selected.description}</p></section><section className="hse-incident-workflow"><div><span>WORKFLOW</span><strong>{selected.status}</strong></div>{selected.status !== "Closed" && <button type="button" className="hse-company-secondary" onClick={() => advanceWorkflow(selected)}>Advance to {statuses[statuses.indexOf(selected.status) + 1]} <ArrowRight size={14} /></button>}</section></div><footer className="hse-company-modal-actions"><button type="button" className="hse-company-archive-action" onClick={() => { setArchiveCandidate(selected); setSelected(null); }}><Archive size={15} /> Archive record</button><span /><button type="button" className="hse-company-secondary" onClick={() => openEdit(selected)}><Pencil size={14} /> Edit report</button><button type="button" className="hse-company-primary" onClick={() => setSelected(null)}>Done</button></footer></section></div>}

      {archiveCandidate && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setArchiveCandidate(null); }}><section className="hse-company-modal hse-company-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="hse-incident-archive-title"><span><Archive size={19} /></span><h3 id="hse-incident-archive-title">Archive this incident?</h3><p><strong>{archiveCandidate.number} · {archiveCandidate.title}</strong> will be removed from the active register. You can restore it later from Archived incidents.</p><footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setArchiveCandidate(null)}>Keep record</button><button type="button" className="hse-company-primary" onClick={archiveIncident}><Archive size={15} /> Archive incident</button></footer></section></div>}
    </div>
  );
}
