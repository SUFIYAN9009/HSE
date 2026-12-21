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

type PotentialSeverity = "Low" | "Medium" | "High" | "Critical";
type NearMissStatus = "New" | "Reviewing" | "Action assigned" | "Closed";
type NearMiss = {
  id: string;
  number: string;
  title: string;
  hazard: string;
  occurredAt: string;
  company: string;
  project: string;
  location: string;
  potentialSeverity: PotentialSeverity;
  status: NearMissStatus;
  reportedBy: string;
  owner: string;
  description: string;
  immediateAction: string;
  archived?: boolean;
};
type NearMissForm = Omit<NearMiss, "id" | "archived">;
type NearMissFilter = "All near misses" | NearMissStatus;

const initialNearMisses: NearMiss[] = [
  { id: "nm-01", number: "NM-2026-0088", title: "Unsecured material near open edge", hazard: "Dropped objects", occurredAt: "2026-09-19T10:15", company: "Acme Construction", project: "Northstar Medical Centre", location: "Tower B · Level 08", potentialSeverity: "High", status: "Reviewing", reportedBy: "Musa Ali", owner: "Amina Rahman", description: "A bundle of light fittings was staged close to an unprotected floor edge. No material fell and no one was exposed at the time of discovery.", immediateAction: "Moved the materials back from the edge and asked the supervisor to review the storage area." },
  { id: "nm-02", number: "NM-2026-0085", title: "Pedestrian route blocked by delivery", hazard: "Vehicle / pedestrian interface", occurredAt: "2026-09-17T08:40", company: "Harbour Industrial Co.", project: "Harbour Logistics Phase II", location: "Gate 3 · access road", potentialSeverity: "Medium", status: "Action assigned", reportedBy: "Daniel Mensah", owner: "Leila Haddad", description: "A delivery truck temporarily obstructed the marked pedestrian route while unloading. Pedestrians were redirected to the signed alternate path.", immediateAction: "Paused pedestrian movement and placed a banksman at the crossing until the vehicle moved." },
  { id: "nm-03", number: "NM-2026-0081", title: "Damaged extension lead found before use", hazard: "Electrical safety", occurredAt: "2026-09-15T13:05", company: "Cedar Development", project: "Cedar Heights Residences", location: "Building C · work area 2", potentialSeverity: "Critical", status: "New", reportedBy: "Sara Nasser", owner: "Unassigned", description: "A damaged extension lead was identified during a pre-use check. The cable had exposed insulation but had not been connected to a power source.", immediateAction: "Tagged the lead out of service and notified the electrical supervisor." },
  { id: "nm-04", number: "NM-2026-0079", title: "Spill kit cabinet partially obstructed", hazard: "Emergency readiness", occurredAt: "2026-09-13T11:30", company: "Acme Construction", project: "East District Utilities Upgrade", location: "Fuel storage area", potentialSeverity: "Medium", status: "Closed", reportedBy: "Leila Haddad", owner: "Leila Haddad", description: "Stored packaging reduced access to the spill response cabinet. No spill occurred and the cabinet contents remained available.", immediateAction: "Cleared the access path and reminded the crew to keep emergency equipment unobstructed." },
  { id: "nm-05", number: "NM-2026-0076", title: "Loose handrail bracket on access stair", hazard: "Work at height", occurredAt: "2026-09-11T07:55", company: "Northstar Health Group", project: "Northstar Medical Centre", location: "Temporary stair tower · west", potentialSeverity: "High", status: "Action assigned", reportedBy: "Amina Rahman", owner: "Omar Khalid", description: "A handrail bracket moved under light pressure during a routine walk-through. The stair tower was not in use at the time.", immediateAction: "Closed access to the stair tower and requested a competent-person inspection and repair." },
];

const projectsByCompany: Record<string, string[]> = {
  "Acme Construction": ["Northstar Medical Centre", "East District Utilities Upgrade", "Company-wide"],
  "Northstar Health Group": ["Northstar Medical Centre", "Company-wide"],
  "Harbour Industrial Co.": ["Harbour Logistics Phase II", "Company-wide"],
  "Cedar Development": ["Cedar Heights Residences", "Company-wide"],
  "Al Noor Education": ["Al Noor School Extension", "Company-wide"],
};
const companies = Object.keys(projectsByCompany);
const hazards = ["Dropped objects", "Vehicle / pedestrian interface", "Electrical safety", "Work at height", "Slips, trips & falls", "Manual handling", "Emergency readiness", "Environmental", "Other"];
const severities: PotentialSeverity[] = ["Low", "Medium", "High", "Critical"];
const statuses: NearMissStatus[] = ["New", "Reviewing", "Action assigned", "Closed"];
const filters: NearMissFilter[] = ["All near misses", ...statuses];
const blankForm: NearMissForm = { number: "", title: "", hazard: hazards[0], occurredAt: "", company: companies[0], project: "Company-wide", location: "", potentialSeverity: "Medium", status: "New", reportedBy: "", owner: "Unassigned", description: "", immediateAction: "" };

function formatDateTime(value: string) {
  if (!value) return "Date not set";
  return new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function initials(value: string) {
  return value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}

function statusClass(status: NearMissStatus) {
  return `hse-nearmiss-status hse-nearmiss-status-${status.toLowerCase().replace(/\s/g, "-")}`;
}

function severityClass(severity: PotentialSeverity) {
  return `hse-incident-severity hse-incident-severity-${severity.toLowerCase()}`;
}

export default function NearMissesPage() {
  const [nearMisses, setNearMisses] = useState(initialNearMisses);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<NearMissFilter>("All near misses");
  const [archivedView, setArchivedView] = useState(false);
  const [newestFirst, setNewestFirst] = useState(true);
  const [form, setForm] = useState<NearMissForm>(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<NearMiss | null>(null);
  const [archiveCandidate, setArchiveCandidate] = useState<NearMiss | null>(null);
  const [error, setError] = useState("");

  const currentRecords = nearMisses.filter((record) => !record.archived);
  const archivedRecords = nearMisses.filter((record) => record.archived);
  const visibleRecords = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return nearMisses
      .filter((record) => Boolean(record.archived) === archivedView)
      .filter((record) => filter === "All near misses" || record.status === filter)
      .filter((record) => [record.number, record.title, record.hazard, record.company, record.project, record.location, record.reportedBy, record.owner].join(" ").toLocaleLowerCase().includes(needle))
      .sort((a, b) => newestFirst ? b.occurredAt.localeCompare(a.occurredAt) : a.occurredAt.localeCompare(b.occurredAt));
  }, [nearMisses, query, filter, archivedView, newestFirst]);

  useEffect(() => {
    if (!formOpen && !selected && !archiveCandidate) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setFormOpen(false); setSelected(null); setArchiveCandidate(null); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [formOpen, selected, archiveCandidate]);

  function openCreate() {
    const next = nearMisses.reduce((highest, record) => Math.max(highest, Number(record.number.slice(-4)) || 0), 0) + 1;
    setEditingId(null); setForm({ ...blankForm, number: `NM-2026-${String(next).padStart(4, "0")}` }); setError(""); setFormOpen(true);
  }

  function openEdit(record: NearMiss) {
    setEditingId(record.id);
    setForm({ number: record.number, title: record.title, hazard: record.hazard, occurredAt: record.occurredAt, company: record.company, project: record.project, location: record.location, potentialSeverity: record.potentialSeverity, status: record.status, reportedBy: record.reportedBy, owner: record.owner, description: record.description, immediateAction: record.immediateAction });
    setSelected(null); setError(""); setFormOpen(true);
  }

  function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = { ...form, number: form.number.trim().toUpperCase(), title: form.title.trim(), location: form.location.trim(), reportedBy: form.reportedBy.trim(), owner: form.owner.trim(), description: form.description.trim(), immediateAction: form.immediateAction.trim() };
    if (nearMisses.some((record) => record.number.toLowerCase() === clean.number.toLowerCase() && record.id !== editingId)) { setError("That near-miss reference is already in use. Enter a unique reference."); return; }
    if (editingId) setNearMisses((current) => current.map((record) => record.id === editingId ? { ...record, ...clean } : record));
    else setNearMisses((current) => [{ id: crypto.randomUUID(), ...clean }, ...current]);
    setFormOpen(false); setEditingId(null); setForm(blankForm); setError("");
  }

  function advanceWorkflow(record: NearMiss) {
    const next = statuses[Math.min(statuses.indexOf(record.status) + 1, statuses.length - 1)];
    setNearMisses((current) => current.map((item) => item.id === record.id ? { ...item, status: next } : item));
    setSelected({ ...record, status: next });
  }

  function archiveRecord() {
    if (!archiveCandidate) return;
    setNearMisses((current) => current.map((record) => record.id === archiveCandidate.id ? { ...record, archived: true } : record));
    setArchiveCandidate(null);
  }

  function restoreRecord(record: NearMiss) {
    setNearMisses((current) => current.map((item) => item.id === record.id ? { ...item, archived: false } : item));
  }

  const openCount = currentRecords.filter((record) => record.status !== "Closed").length;
  const highPotentialCount = currentRecords.filter((record) => record.potentialSeverity === "High" || record.potentialSeverity === "Critical").length;
  const closedCount = currentRecords.filter((record) => record.status === "Closed").length;
  const availableProjects = projectsByCompany[form.company] ?? ["Company-wide"];

  return (
    <div className="hse-nearmisses-page">
      <section className="hse-nearmisses-heading"><div><div className="hse-companies-eyebrow"><span /> HEALTH & SAFETY <b>/</b> PROACTIVE REPORTING</div><h2>Near Misses</h2><p>Capture hazardous situations early and assign actions before someone is harmed.</p></div><button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={17} /> Report near miss</button></section>

      <section className="hse-company-preview-note" aria-label="Preview data notice"><span className="hse-company-preview-icon"><CircleDot size={16} /></span><div><strong>Preview workspace</strong><span>Example near-miss records are shown for review. Changes are temporary until database access is connected.</span></div><span className="hse-company-preview-tag">DEMO DATA</span></section>

      <section className="hse-company-metrics" aria-label="Near-miss summary"><article className="hse-company-metric"><div><span>Near misses</span><i><ShieldAlert size={18} /></i></div><strong>{currentRecords.length}</strong><small>Across current projects</small></article><article className="hse-company-metric"><div><span>Open follow-ups</span><i className="amber"><CircleDot size={18} /></i></div><strong>{openCount}</strong><small>Not yet closed</small></article><article className="hse-company-metric"><div><span>High potential</span><i className="violet"><ShieldAlert size={18} /></i></div><strong>{highPotentialCount}</strong><small>High or critical rating</small></article><article className="hse-company-metric"><div><span>Closed</span><i className="green"><CheckCircle2 size={18} /></i></div><strong>{closedCount}</strong><small>Preventive actions complete</small></article></section>

      <section className="hse-company-register"><div className="hse-company-register-head"><div><span className="hse-companies-kicker">PROACTIVE SAFETY REGISTER</span><h3>{archivedView ? "Archived near misses" : "All near misses"}</h3><p>Hazard exposures, potential severity and preventive follow-up</p></div><button type="button" className={`hse-company-archive-toggle ${archivedView ? "selected" : ""}`} onClick={() => setArchivedView((value) => !value)}><Archive size={15} /> {archivedView ? "View active" : `Archived (${archivedRecords.length})`}</button></div>
        <div className="hse-company-filter-row"><div className="hse-company-tabs" role="group" aria-label="Filter near misses by workflow status">{filters.map((item) => <button type="button" key={item} className={filter === item ? "active" : ""} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}{item === "All near misses" && <span>{archivedView ? archivedRecords.length : currentRecords.length}</span>}</button>)}</div><div className="hse-company-tools"><label className="hse-company-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search near misses…" aria-label="Search by reference, hazard, project or reporter" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={14} /></button>}</label><button type="button" className="hse-company-sort" onClick={() => setNewestFirst((value) => !value)} aria-label={`Sort by date, currently ${newestFirst ? "newest first" : "oldest first"}`}><ArrowDownUp size={15} /><span>{newestFirst ? "Newest" : "Oldest"}</span></button></div></div>

        {visibleRecords.length ? <div className="hse-incident-list">{visibleRecords.map((record) => <article className="hse-incident-card" key={record.id}><div className="hse-incident-card-side"><span className={`hse-incident-type-icon ${record.potentialSeverity.toLowerCase()}`}><ShieldAlert size={19} /></span><span className={severityClass(record.potentialSeverity)}>Potential {record.potentialSeverity}</span></div><div className="hse-incident-card-main"><div className="hse-incident-card-heading"><div><span className="hse-incident-reference">{record.number} <i>·</i> {record.hazard}</span><button type="button" className="hse-incident-title" onClick={() => setSelected(record)}>{record.title}</button></div><span className={statusClass(record.status)}><i />{record.status}</span></div><div className="hse-incident-meta"><span><CalendarDays size={14} />{formatDateTime(record.occurredAt)}</span><span><Building2 size={14} />{record.company}</span><span><FolderKanban size={14} />{record.project}</span><span><MapPin size={14} />{record.location}</span></div><div className="hse-incident-card-footer"><span className="hse-incident-reporter"><i>{initials(record.reportedBy)}</i>Reported by <strong>{record.reportedBy}</strong></span><span className="hse-nearmiss-owner">Owner <strong>{record.owner}</strong></span><button type="button" onClick={() => setSelected(record)}>Open record <ArrowUpRight size={14} /></button></div></div></article>)}</div> : <div className="hse-company-empty"><span><ShieldAlert size={22} /></span><h4>{query || filter !== "All near misses" ? "No near misses match these filters" : archivedView ? "No archived near misses" : "Your near-miss register is ready"}</h4><p>{query || filter !== "All near misses" ? "Try another search or clear the workflow filter." : archivedView ? "Archived reports can be restored to the register." : "Report a hazardous situation so teams can learn and prevent an incident."}</p>{query || filter !== "All near misses" ? <button type="button" className="hse-company-secondary" onClick={() => { setQuery(""); setFilter("All near misses"); }}>Clear filters</button> : !archivedView && <button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={15} /> Report near miss</button>}</div>}
        <footer className="hse-company-register-foot"><span>Showing <strong>{visibleRecords.length}</strong> {visibleRecords.length === 1 ? "near miss" : "near misses"}</span><span><ShieldCheck size={14} /> Early reporting supports prevention across projects</span></footer>
      </section>

      <footer className="hse-companies-footer"><span>Safeguard <i>·</i> HSE Management System</span><span><i /> Near-miss records are preview data</span></footer>

      {formOpen && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}><section className="hse-company-modal" role="dialog" aria-modal="true" aria-labelledby="hse-nearmiss-form-title"><header className="hse-company-modal-head"><div><span>PROACTIVE SAFETY REPORT</span><h3 id="hse-nearmiss-form-title">{editingId ? "Edit near miss" : "Report a near miss"}</h3><p>Record what could have caused harm and the immediate controls applied.</p></div><button type="button" onClick={() => setFormOpen(false)} aria-label="Close near-miss form"><X size={18} /></button></header><form onSubmit={saveRecord}><div className="hse-company-form-body"><fieldset><legend>Hazard details</legend><div className="hse-company-form-grid"><label>Report reference <span>*</span><input required maxLength={30} value={form.number} onChange={(event) => setForm({ ...form, number: event.target.value.toUpperCase() })} placeholder="NM-2026-0089" /></label><label>Date & time observed <span>*</span><input required type="datetime-local" value={form.occurredAt} onChange={(event) => setForm({ ...form, occurredAt: event.target.value })} /></label><label className="wide">Near-miss title <span>*</span><input required autoFocus maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Briefly describe the hazard" /></label><label>Hazard category <span>*</span><select value={form.hazard} onChange={(event) => setForm({ ...form, hazard: event.target.value })}>{hazards.map((hazard) => <option key={hazard}>{hazard}</option>)}</select></label><label>Potential severity <span>*</span><select value={form.potentialSeverity} onChange={(event) => setForm({ ...form, potentialSeverity: event.target.value as PotentialSeverity })}>{severities.map((severity) => <option key={severity}>{severity}</option>)}</select></label><label className="wide">What was observed? <span>*</span><textarea required maxLength={2000} rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Describe the unsafe condition or exposure and who could have been affected" /></label><label className="wide">Immediate action taken <span>*</span><textarea required maxLength={1200} rows={3} value={form.immediateAction} onChange={(event) => setForm({ ...form, immediateAction: event.target.value })} placeholder="Describe the controls put in place at the time" /></label></div></fieldset>
        <fieldset><legend>Project context & follow-up</legend><div className="hse-company-form-grid"><label>Company <span>*</span><select value={form.company} onChange={(event) => { const company = event.target.value; const projects = projectsByCompany[company] ?? ["Company-wide"]; setForm({ ...form, company, project: projects.includes(form.project) ? form.project : projects[0] }); }}>{companies.map((company) => <option key={company}>{company}</option>)}</select></label><label>Project <span>*</span><select value={form.project} onChange={(event) => setForm({ ...form, project: event.target.value })}>{availableProjects.map((project) => <option key={project}>{project}</option>)}</select></label><label className="wide">Specific location <span>*</span><input required maxLength={160} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="Area, level, zone or chainage" /></label><label>Reported by <span>*</span><input required maxLength={120} value={form.reportedBy} onChange={(event) => setForm({ ...form, reportedBy: event.target.value })} placeholder="Reporter name" /></label><label>Follow-up owner<select value={form.owner} onChange={(event) => setForm({ ...form, owner: event.target.value })}><option>Unassigned</option><option>Amina Rahman</option><option>Leila Haddad</option><option>Omar Khalid</option><option>Sara Nasser</option><option>Daniel Mensah</option></select></label><label>Workflow status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as NearMissStatus })}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label></div></fieldset>{error && <p className="hse-company-form-error" role="alert">{error}</p>}<p className="hse-company-form-hint"><ShieldCheck size={15} /> Near-miss reports help identify controls before an injury or loss occurs.</p></div><footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button type="submit" className="hse-company-primary">{editingId ? <><Check size={15} /> Save changes</> : <><Plus size={15} /> Submit report</>}</button></footer></form></section></div>}

      {selected && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="hse-company-modal hse-nearmiss-detail-modal" role="dialog" aria-modal="true" aria-labelledby="hse-nearmiss-detail-title"><header className="hse-company-modal-head"><div><span>{selected.number}</span><h3 id="hse-nearmiss-detail-title">{selected.title}</h3><p><CircleDot size={14} /> {formatDateTime(selected.occurredAt)} · {selected.hazard}</p></div><button type="button" onClick={() => setSelected(null)} aria-label="Close near-miss details"><X size={18} /></button></header><div className="hse-company-detail-body"><div className="hse-incident-detail-badges"><span className={severityClass(selected.potentialSeverity)}>Potential {selected.potentialSeverity}</span><span className={statusClass(selected.status)}><i />{selected.status}</span></div><div className="hse-company-detail-grid"><div><span>Company</span><strong><Building2 size={15} />{selected.company}</strong></div><div><span>Project</span><strong><FolderKanban size={15} />{selected.project}</strong></div><div><span>Location</span><strong><MapPin size={15} />{selected.location}</strong></div><div><span>Reported by</span><strong><UserRound size={15} />{selected.reportedBy}</strong></div><div><span>Follow-up owner</span><strong><HardHat size={15} />{selected.owner}</strong></div><div><span>Hazard category</span><strong><ShieldAlert size={15} />{selected.hazard}</strong></div></div><section className="hse-incident-description"><h4>What was observed</h4><p>{selected.description}</p></section><section className="hse-incident-description hse-nearmiss-immediate"><h4>Immediate action taken</h4><p>{selected.immediateAction}</p></section><section className="hse-incident-workflow"><div><span>PREVENTIVE FOLLOW-UP</span><strong>{selected.status}</strong></div>{selected.status !== "Closed" && <button type="button" className="hse-company-secondary" onClick={() => advanceWorkflow(selected)}>Advance to {statuses[statuses.indexOf(selected.status) + 1]} <ArrowRight size={14} /></button>}</section></div><footer className="hse-company-modal-actions"><button type="button" className="hse-company-archive-action" onClick={() => { setArchiveCandidate(selected); setSelected(null); }}><Archive size={15} /> Archive report</button><span /><button type="button" className="hse-company-secondary" onClick={() => openEdit(selected)}><Pencil size={14} /> Edit report</button><button type="button" className="hse-company-primary" onClick={() => setSelected(null)}>Done</button></footer></section></div>}

      {archiveCandidate && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setArchiveCandidate(null); }}><section className="hse-company-modal hse-company-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="hse-nearmiss-archive-title"><span><Archive size={19} /></span><h3 id="hse-nearmiss-archive-title">Archive this near miss?</h3><p><strong>{archiveCandidate.number} · {archiveCandidate.title}</strong> will be removed from the active register. You can restore it from Archived near misses.</p><footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setArchiveCandidate(null)}>Keep report</button><button type="button" className="hse-company-primary" onClick={archiveRecord}><Archive size={15} /> Archive report</button></footer></section></div>}
    </div>
  );
}
