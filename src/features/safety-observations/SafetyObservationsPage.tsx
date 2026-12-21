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
  FolderKanban,
  HardHat,
  MapPin,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";

type ObservationKind = "Positive" | "At-risk";
type ObservationStatus = "New" | "Action assigned" | "Reviewing" | "Closed";
type ObservationRisk = "Low" | "Medium" | "High" | "Critical";
type SafetyObservation = {
  id: string;
  number: string;
  title: string;
  kind: ObservationKind;
  category: string;
  observedAt: string;
  company: string;
  project: string;
  location: string;
  risk: ObservationRisk;
  status: ObservationStatus;
  observedBy: string;
  owner: string;
  description: string;
  action: string;
  archived?: boolean;
};
type ObservationForm = Omit<SafetyObservation, "id" | "archived">;
type ObservationFilter = "All observations" | ObservationStatus;

const initialObservations: SafetyObservation[] = [
  { id: "obs-01", number: "SO-2026-0114", title: "Team used a banksman for reversing delivery", kind: "Positive", category: "Safe work practice", observedAt: "2026-09-19T08:20", company: "Harbour Industrial Co.", project: "Harbour Logistics Phase II", location: "Gate 3 · delivery area", risk: "Low", status: "Closed", observedBy: "Daniel Mensah", owner: "Unassigned", description: "The crew set a clear exclusion zone and used a trained banksman while a delivery vehicle reversed into the unloading area.", action: "Recognized the team at the morning briefing and shared the setup as a good-practice example." },
  { id: "obs-02", number: "SO-2026-0111", title: "Open floor penetration without cover", kind: "At-risk", category: "Work at height", observedAt: "2026-09-18T13:40", company: "Acme Construction", project: "Northstar Medical Centre", location: "Tower A · Level 05", risk: "Critical", status: "Action assigned", observedBy: "Musa Ali", owner: "Amina Rahman", description: "A floor penetration was found without a secured cover or barrier. Workers were passing near the opening during material movement.", action: "Area was isolated. Install a secured load-rated cover and verify the floor opening register before work resumes." },
  { id: "obs-03", number: "SO-2026-0108", title: "Correct PPE worn during cutting task", kind: "Positive", category: "PPE", observedAt: "2026-09-16T10:05", company: "Cedar Development", project: "Cedar Heights Residences", location: "Workshop · west bay", risk: "Low", status: "Closed", observedBy: "Sara Nasser", owner: "Unassigned", description: "The operator and nearby workers wore eye protection, gloves and hearing protection appropriate for the cutting task.", action: "Thanked the crew and included the task setup in the toolbox talk." },
  { id: "obs-04", number: "SO-2026-0104", title: "Materials narrowing emergency access route", kind: "At-risk", category: "Housekeeping & access", observedAt: "2026-09-15T15:10", company: "Acme Construction", project: "East District Utilities Upgrade", location: "Welfare block · east exit", risk: "High", status: "Reviewing", observedBy: "Leila Haddad", owner: "Omar Khalid", description: "Pallets reduced the clear width of the marked emergency access route near the welfare block exit.", action: "Relocate the pallets and confirm the escape route is clear during the next shift inspection." },
  { id: "obs-05", number: "SO-2026-0100", title: "Pre-use inspection completed before lift", kind: "Positive", category: "Plant & equipment", observedAt: "2026-09-13T07:30", company: "Northstar Health Group", project: "Northstar Medical Centre", location: "South access road", risk: "Low", status: "Closed", observedBy: "Amina Rahman", owner: "Unassigned", description: "The operator completed and recorded the mobile elevating work platform pre-use inspection before starting the shift.", action: "Shared the completed checklist during the supervisor handover." },
  { id: "obs-06", number: "SO-2026-0097", title: "Hand tool missing secondary retention", kind: "At-risk", category: "Dropped objects", observedAt: "2026-09-11T11:50", company: "Harbour Industrial Co.", project: "Harbour Logistics Phase II", location: "Rack installation · Level 2", risk: "Medium", status: "New", observedBy: "Ibrahim Saleh", owner: "Unassigned", description: "A hand tool was being used at height without a tool tether above an active work area.", action: "Pause overhead work and fit the approved tool retention before restarting." },
];

const projectsByCompany: Record<string, string[]> = {
  "Acme Construction": ["Northstar Medical Centre", "East District Utilities Upgrade", "Company-wide"],
  "Northstar Health Group": ["Northstar Medical Centre", "Company-wide"],
  "Harbour Industrial Co.": ["Harbour Logistics Phase II", "Company-wide"],
  "Cedar Development": ["Cedar Heights Residences", "Company-wide"],
  "Al Noor Education": ["Al Noor School Extension", "Company-wide"],
};
const companies = Object.keys(projectsByCompany);
const categories = ["PPE", "Work at height", "Housekeeping & access", "Plant & equipment", "Dropped objects", "Electrical safety", "Manual handling", "Environment", "Safe work practice", "Other"];
const risks: ObservationRisk[] = ["Low", "Medium", "High", "Critical"];
const statuses: ObservationStatus[] = ["New", "Action assigned", "Reviewing", "Closed"];
const filters: ObservationFilter[] = ["All observations", ...statuses];
const blankForm: ObservationForm = { number: "", title: "", kind: "At-risk", category: categories[0], observedAt: "", company: companies[0], project: "Company-wide", location: "", risk: "Medium", status: "New", observedBy: "", owner: "Unassigned", description: "", action: "" };

function formatDateTime(value: string) {
  if (!value) return "Date not set";
  return new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function initials(value: string) {
  return value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}

function statusClass(status: ObservationStatus) {
  return `hse-observation-status hse-observation-status-${status.toLowerCase().replace(/\s/g, "-")}`;
}

function riskClass(risk: ObservationRisk) {
  return `hse-incident-severity hse-incident-severity-${risk.toLowerCase()}`;
}

export default function SafetyObservationsPage() {
  const [observations, setObservations] = useState(initialObservations);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ObservationFilter>("All observations");
  const [archivedView, setArchivedView] = useState(false);
  const [newestFirst, setNewestFirst] = useState(true);
  const [form, setForm] = useState<ObservationForm>(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<SafetyObservation | null>(null);
  const [archiveCandidate, setArchiveCandidate] = useState<SafetyObservation | null>(null);
  const [error, setError] = useState("");

  const currentObservations = observations.filter((observation) => !observation.archived);
  const archivedObservations = observations.filter((observation) => observation.archived);
  const visibleObservations = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return observations
      .filter((observation) => Boolean(observation.archived) === archivedView)
      .filter((observation) => filter === "All observations" || observation.status === filter)
      .filter((observation) => [observation.number, observation.title, observation.kind, observation.category, observation.company, observation.project, observation.location, observation.observedBy, observation.owner].join(" ").toLocaleLowerCase().includes(needle))
      .sort((a, b) => newestFirst ? b.observedAt.localeCompare(a.observedAt) : a.observedAt.localeCompare(b.observedAt));
  }, [observations, query, filter, archivedView, newestFirst]);

  useEffect(() => {
    if (!formOpen && !selected && !archiveCandidate) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setFormOpen(false); setSelected(null); setArchiveCandidate(null); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [formOpen, selected, archiveCandidate]);

  function openCreate() {
    const next = observations.reduce((highest, item) => Math.max(highest, Number(item.number.slice(-4)) || 0), 0) + 1;
    setEditingId(null); setForm({ ...blankForm, number: `SO-2026-${String(next).padStart(4, "0")}` }); setError(""); setFormOpen(true);
  }

  function openEdit(observation: SafetyObservation) {
    setEditingId(observation.id);
    setForm({ number: observation.number, title: observation.title, kind: observation.kind, category: observation.category, observedAt: observation.observedAt, company: observation.company, project: observation.project, location: observation.location, risk: observation.risk, status: observation.status, observedBy: observation.observedBy, owner: observation.owner, description: observation.description, action: observation.action });
    setSelected(null); setError(""); setFormOpen(true);
  }

  function saveObservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = { ...form, number: form.number.trim().toUpperCase(), title: form.title.trim(), location: form.location.trim(), observedBy: form.observedBy.trim(), owner: form.owner.trim(), description: form.description.trim(), action: form.action.trim() };
    if (observations.some((observation) => observation.number.toLowerCase() === clean.number.toLowerCase() && observation.id !== editingId)) { setError("That observation reference is already in use. Enter a unique reference."); return; }
    if (editingId) setObservations((current) => current.map((observation) => observation.id === editingId ? { ...observation, ...clean } : observation));
    else setObservations((current) => [{ id: crypto.randomUUID(), ...clean }, ...current]);
    setFormOpen(false); setEditingId(null); setForm(blankForm); setError("");
  }

  function advanceWorkflow(observation: SafetyObservation) {
    const next = statuses[Math.min(statuses.indexOf(observation.status) + 1, statuses.length - 1)];
    setObservations((current) => current.map((item) => item.id === observation.id ? { ...item, status: next } : item));
    setSelected({ ...observation, status: next });
  }

  function archiveObservation() {
    if (!archiveCandidate) return;
    setObservations((current) => current.map((observation) => observation.id === archiveCandidate.id ? { ...observation, archived: true } : observation));
    setArchiveCandidate(null);
  }

  function restoreObservation(observation: SafetyObservation) {
    setObservations((current) => current.map((item) => item.id === observation.id ? { ...item, archived: false } : item));
  }

  const positiveCount = currentObservations.filter((observation) => observation.kind === "Positive").length;
  const atRiskCount = currentObservations.filter((observation) => observation.kind === "At-risk").length;
  const openActions = currentObservations.filter((observation) => observation.kind === "At-risk" && observation.status !== "Closed").length;
  const highRiskCount = currentObservations.filter((observation) => observation.kind === "At-risk" && (observation.risk === "High" || observation.risk === "Critical")).length;
  const availableProjects = projectsByCompany[form.company] ?? ["Company-wide"];

  function updateKind(kind: ObservationKind) {
    setForm({ ...form, kind, risk: kind === "Positive" ? "Low" : form.risk, status: kind === "Positive" ? "Closed" : "New" });
  }

  return (
    <div className="hse-observations-page">
      <section className="hse-observations-heading"><div><div className="hse-companies-eyebrow"><span /> HEALTH & SAFETY <b>/</b> PROACTIVE REPORTING</div><h2>Safety Observations</h2><p>Recognize safe work and correct at-risk conditions through practical field follow-up.</p></div><button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={17} /> Add observation</button></section>

      <section className="hse-company-preview-note" aria-label="Preview data notice"><span className="hse-company-preview-icon"><CircleDot size={16} /></span><div><strong>Preview workspace</strong><span>Example safety observations are shown for review. Changes are temporary until database access is connected.</span></div><span className="hse-company-preview-tag">DEMO DATA</span></section>

      <section className="hse-company-metrics" aria-label="Safety observation summary"><article className="hse-company-metric"><div><span>Total observations</span><i><ClipboardCheckIcon /></i></div><strong>{currentObservations.length}</strong><small>Positive and at-risk reports</small></article><article className="hse-company-metric"><div><span>Positive practices</span><i className="green"><Sparkles size={18} /></i></div><strong>{positiveCount}</strong><small>Good work recognized</small></article><article className="hse-company-metric"><div><span>At-risk conditions</span><i className="violet"><ShieldAlert size={18} /></i></div><strong>{atRiskCount}</strong><small>Need risk-based review</small></article><article className="hse-company-metric"><div><span>Open actions</span><i className="amber"><CircleDot size={18} /></i></div><strong>{openActions}</strong><small>{highRiskCount} high or critical risk</small></article></section>

      <section className="hse-company-register"><div className="hse-company-register-head"><div><span className="hse-companies-kicker">FIELD OBSERVATION REGISTER</span><h3>{archivedView ? "Archived observations" : "All observations"}</h3><p>Safe practices, at-risk conditions and corrective follow-up</p></div><button type="button" className={`hse-company-archive-toggle ${archivedView ? "selected" : ""}`} onClick={() => setArchivedView((value) => !value)}><Archive size={15} /> {archivedView ? "View active" : `Archived (${archivedObservations.length})`}</button></div>
        <div className="hse-company-filter-row"><div className="hse-company-tabs" role="group" aria-label="Filter observations by workflow status">{filters.map((item) => <button type="button" key={item} className={filter === item ? "active" : ""} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}{item === "All observations" && <span>{archivedView ? archivedObservations.length : currentObservations.length}</span>}</button>)}</div><div className="hse-company-tools"><label className="hse-company-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search observations…" aria-label="Search by reference, observation, category, project or reporter" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={14} /></button>}</label><button type="button" className="hse-company-sort" onClick={() => setNewestFirst((value) => !value)} aria-label={`Sort by observed date, currently ${newestFirst ? "newest first" : "oldest first"}`}><ArrowDownUp size={15} /><span>{newestFirst ? "Newest" : "Oldest"}</span></button></div></div>

        {visibleObservations.length ? <div className="hse-incident-list">{visibleObservations.map((observation) => <article className="hse-incident-card" key={observation.id}><div className="hse-incident-card-side"><span className={`hse-observation-kind-icon ${observation.kind === "Positive" ? "positive" : "at-risk"}`}>{observation.kind === "Positive" ? <Sparkles size={18} /> : <ShieldAlert size={18} />}</span><span className={riskClass(observation.risk)}>{observation.kind === "Positive" ? "Positive" : `Risk ${observation.risk}`}</span></div><div className="hse-incident-card-main"><div className="hse-incident-card-heading"><div><span className="hse-incident-reference">{observation.number} <i>·</i> {observation.category}</span><button type="button" className="hse-incident-title" onClick={() => setSelected(observation)}>{observation.title}</button></div><div className="hse-observation-heading-badges"><span className={`hse-observation-kind-badge ${observation.kind === "Positive" ? "positive" : "at-risk"}`}>{observation.kind}</span><span className={statusClass(observation.status)}><i />{observation.status}</span></div></div><div className="hse-incident-meta"><span><CalendarDays size={14} />{formatDateTime(observation.observedAt)}</span><span><Building2 size={14} />{observation.company}</span><span><FolderKanban size={14} />{observation.project}</span><span><MapPin size={14} />{observation.location}</span></div><div className="hse-incident-card-footer"><span className="hse-incident-reporter"><i>{initials(observation.observedBy)}</i>Observed by <strong>{observation.observedBy}</strong></span><span className="hse-observation-owner">Owner <strong>{observation.owner}</strong></span><button type="button" onClick={() => setSelected(observation)}>Open record <ArrowUpRight size={14} /></button></div></div></article>)}</div> : <div className="hse-company-empty"><span><ClipboardCheckIcon /></span><h4>{query || filter !== "All observations" ? "No observations match these filters" : archivedView ? "No archived observations" : "Your observation register is ready"}</h4><p>{query || filter !== "All observations" ? "Try another search or clear the workflow filter." : archivedView ? "Archived observations can be restored to the register." : "Record safe work or an at-risk condition to support learning across projects."}</p>{query || filter !== "All observations" ? <button type="button" className="hse-company-secondary" onClick={() => { setQuery(""); setFilter("All observations"); }}>Clear filters</button> : !archivedView && <button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={15} /> Add observation</button>}</div>}
        <footer className="hse-company-register-foot"><span>Showing <strong>{visibleObservations.length}</strong> {visibleObservations.length === 1 ? "observation" : "observations"}</span><span><ShieldCheck size={14} /> Observation follow-up is assigned within the project</span></footer>
      </section>

      <footer className="hse-companies-footer"><span>Safeguard <i>·</i> HSE Management System</span><span><i /> Observation records are preview data</span></footer>

      {formOpen && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}><section className="hse-company-modal" role="dialog" aria-modal="true" aria-labelledby="hse-observation-form-title"><header className="hse-company-modal-head"><div><span>FIELD SAFETY OBSERVATION</span><h3 id="hse-observation-form-title">{editingId ? "Edit observation" : "Add an observation"}</h3><p>Describe what was seen and agree on any practical follow-up.</p></div><button type="button" onClick={() => setFormOpen(false)} aria-label="Close observation form"><X size={18} /></button></header><form onSubmit={saveObservation}><div className="hse-company-form-body"><fieldset><legend>Observation details</legend><div className="hse-company-form-grid"><label>Observation reference <span>*</span><input required maxLength={30} value={form.number} onChange={(event) => setForm({ ...form, number: event.target.value.toUpperCase() })} placeholder="SO-2026-0115" /></label><label>Date & time observed <span>*</span><input required type="datetime-local" value={form.observedAt} onChange={(event) => setForm({ ...form, observedAt: event.target.value })} /></label><label>Observation type <span>*</span><select value={form.kind} onChange={(event) => updateKind(event.target.value as ObservationKind)}><option>At-risk</option><option>Positive</option></select></label><label>Category <span>*</span><select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label className="wide">Observation title <span>*</span><input required autoFocus maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Briefly describe the safe practice or risk" /></label><label>Risk rating<select disabled={form.kind === "Positive"} value={form.risk} onChange={(event) => setForm({ ...form, risk: event.target.value as ObservationRisk })}>{risks.map((risk) => <option key={risk}>{risk}</option>)}</select></label><label>Workflow status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as ObservationStatus })}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label><label className="wide">What was observed? <span>*</span><textarea required maxLength={2000} rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Describe the behavior or condition and its context" /></label><label className="wide">Action taken / recognition <span>*</span><textarea required maxLength={1500} rows={3} value={form.action} onChange={(event) => setForm({ ...form, action: event.target.value })} placeholder="Record immediate control, follow-up action or positive feedback" /></label></div></fieldset>
        <fieldset><legend>Project context & ownership</legend><div className="hse-company-form-grid"><label>Company <span>*</span><select value={form.company} onChange={(event) => { const company = event.target.value; const projects = projectsByCompany[company] ?? ["Company-wide"]; setForm({ ...form, company, project: projects.includes(form.project) ? form.project : projects[0] }); }}>{companies.map((company) => <option key={company}>{company}</option>)}</select></label><label>Project <span>*</span><select value={form.project} onChange={(event) => setForm({ ...form, project: event.target.value })}>{availableProjects.map((project) => <option key={project}>{project}</option>)}</select></label><label className="wide">Specific location <span>*</span><input required maxLength={160} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="Area, level, zone or chainage" /></label><label>Observed by <span>*</span><input required maxLength={120} value={form.observedBy} onChange={(event) => setForm({ ...form, observedBy: event.target.value })} placeholder="Observer name" /></label><label>Action owner<select value={form.owner} onChange={(event) => setForm({ ...form, owner: event.target.value })}><option>Unassigned</option><option>Amina Rahman</option><option>Leila Haddad</option><option>Omar Khalid</option><option>Sara Nasser</option><option>Daniel Mensah</option></select></label></div></fieldset>{error && <p className="hse-company-form-error" role="alert">{error}</p>}<p className="hse-company-form-hint"><ShieldCheck size={15} /> Record positive behaviors as well as risks so teams can reinforce effective controls.</p></div><footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button type="submit" className="hse-company-primary">{editingId ? <><Check size={15} /> Save changes</> : <><Plus size={15} /> Save observation</>}</button></footer></form></section></div>}

      {selected && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="hse-company-modal hse-observation-detail-modal" role="dialog" aria-modal="true" aria-labelledby="hse-observation-detail-title"><header className="hse-company-modal-head"><div><span>{selected.number}</span><h3 id="hse-observation-detail-title">{selected.title}</h3><p><CalendarDays size={14} /> {formatDateTime(selected.observedAt)} · {selected.category}</p></div><button type="button" onClick={() => setSelected(null)} aria-label="Close observation details"><X size={18} /></button></header><div className="hse-company-detail-body"><div className="hse-incident-detail-badges"><span className={`hse-observation-kind-badge ${selected.kind === "Positive" ? "positive" : "at-risk"}`}>{selected.kind} observation</span>{selected.kind === "At-risk" && <span className={riskClass(selected.risk)}>{selected.risk} risk</span>}<span className={statusClass(selected.status)}><i />{selected.status}</span></div><div className="hse-company-detail-grid"><div><span>Company</span><strong><Building2 size={15} />{selected.company}</strong></div><div><span>Project</span><strong><FolderKanban size={15} />{selected.project}</strong></div><div><span>Location</span><strong><MapPin size={15} />{selected.location}</strong></div><div><span>Observed by</span><strong><UserRound size={15} />{selected.observedBy}</strong></div><div><span>Action owner</span><strong><HardHat size={15} />{selected.owner}</strong></div><div><span>Category</span><strong><ClipboardCheckIcon />{selected.category}</strong></div></div><section className="hse-incident-description"><h4>Observation</h4><p>{selected.description}</p></section><section className={`hse-incident-description ${selected.kind === "Positive" ? "hse-observation-positive-note" : "hse-nearmiss-immediate"}`}><h4>{selected.kind === "Positive" ? "Recognition / action taken" : "Action taken / required"}</h4><p>{selected.action}</p></section><section className="hse-incident-workflow"><div><span>FOLLOW-UP STATUS</span><strong>{selected.status}</strong></div>{selected.status !== "Closed" && <button type="button" className="hse-company-secondary" onClick={() => advanceWorkflow(selected)}>Advance to {statuses[statuses.indexOf(selected.status) + 1]} <ArrowRight size={14} /></button>}</section></div><footer className="hse-company-modal-actions"><button type="button" className="hse-company-archive-action" onClick={() => { setArchiveCandidate(selected); setSelected(null); }}><Archive size={15} /> Archive observation</button><span /><button type="button" className="hse-company-secondary" onClick={() => openEdit(selected)}><Pencil size={14} /> Edit</button><button type="button" className="hse-company-primary" onClick={() => setSelected(null)}>Done</button></footer></section></div>}

      {archiveCandidate && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setArchiveCandidate(null); }}><section className="hse-company-modal hse-company-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="hse-observation-archive-title"><span><Archive size={19} /></span><h3 id="hse-observation-archive-title">Archive this observation?</h3><p><strong>{archiveCandidate.number} · {archiveCandidate.title}</strong> will be removed from the active register. You can restore it from Archived observations.</p><footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setArchiveCandidate(null)}>Keep record</button><button type="button" className="hse-company-primary" onClick={archiveObservation}><Archive size={15} /> Archive observation</button></footer></section></div>}
    </div>
  );
}

function ClipboardCheckIcon() {
  return <ClipboardCheck size={18} />;
}
