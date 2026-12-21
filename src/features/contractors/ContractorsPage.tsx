"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Archive,
  ArrowDownUp,
  ArrowUpRight,
  Building2,
  Check,
  CircleDot,
  ClipboardCheck,
  FolderKanban,
  HardHat,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";

type ContractorStatus = "Active" | "Pending" | "Expired";
type Contractor = {
  id: string;
  number: string;
  name: string;
  trade: string;
  clientCompany: string;
  project: string;
  contactName: string;
  email: string;
  phone: string;
  workers: number;
  location: string;
  contractEnd: string;
  status: ContractorStatus;
  archived?: boolean;
};
type ContractorForm = Omit<Contractor, "id" | "workers" | "archived"> & { workers: string };
type ContractorFilter = "All contractors" | ContractorStatus;

const initialContractors: Contractor[] = [
  { id: "ctr-01", number: "CTR-0201", name: "Falcon Mechanical Services", trade: "Mechanical & HVAC", clientCompany: "Acme Construction", project: "Northstar Medical Centre", contactName: "Rashid Khan", email: "rashid@falcon.example", phone: "+971 50 555 0201", workers: 42, location: "Abu Dhabi, UAE", contractEnd: "2027-08-30", status: "Active" },
  { id: "ctr-02", number: "CTR-0202", name: "BlueStone Civil Works", trade: "Civil & Earthworks", clientCompany: "Acme Construction", project: "East District Utilities Upgrade", contactName: "Nadia Farooq", email: "nadia@bluestone.example", phone: "+971 50 555 0202", workers: 68, location: "Abu Dhabi, UAE", contractEnd: "2027-05-18", status: "Active" },
  { id: "ctr-03", number: "CTR-0203", name: "Gulf Line Electrical LLC", trade: "Electrical & Instrumentation", clientCompany: "Harbour Industrial Co.", project: "Harbour Logistics Phase II", contactName: "Ibrahim Saleh", email: "ibrahim@gulfline.example", phone: "+971 50 555 0203", workers: 31, location: "Dubai, UAE", contractEnd: "2027-01-15", status: "Active" },
  { id: "ctr-04", number: "CTR-0204", name: "Green Horizon Landscaping", trade: "Landscaping", clientCompany: "Cedar Development", project: "Cedar Heights Residences", contactName: "Hana Yusuf", email: "hana@greenhorizon.example", phone: "+971 50 555 0204", workers: 19, location: "Sharjah, UAE", contractEnd: "2026-11-30", status: "Pending" },
  { id: "ctr-05", number: "CTR-0205", name: "Prime Access Scaffolding", trade: "Scaffolding & Access", clientCompany: "Northstar Health Group", project: "Northstar Medical Centre", contactName: "Tariq Mahmoud", email: "tariq@primeaccess.example", phone: "+971 50 555 0205", workers: 27, location: "Abu Dhabi, UAE", contractEnd: "2025-12-15", status: "Expired" },
];

const projectsByCompany: Record<string, string[]> = {
  "Acme Construction": ["Northstar Medical Centre", "East District Utilities Upgrade", "Company-wide"],
  "Northstar Health Group": ["Northstar Medical Centre", "Company-wide"],
  "Harbour Industrial Co.": ["Harbour Logistics Phase II", "Company-wide"],
  "Cedar Development": ["Cedar Heights Residences", "Company-wide"],
  "Al Noor Education": ["Al Noor School Extension", "Company-wide"],
};
const companyOptions = Object.keys(projectsByCompany);
const filters: ContractorFilter[] = ["All contractors", "Active", "Pending", "Expired"];
const blankForm: ContractorForm = { number: "", name: "", trade: "", clientCompany: companyOptions[0], project: "Company-wide", contactName: "", email: "", phone: "", workers: "", location: "", contractEnd: "", status: "Pending" };

function initials(value: string) {
  return value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}

function formatDate(value: string) {
  if (!value) return "Not set";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function statusClass(status: ContractorStatus) {
  return `hse-contractor-status hse-contractor-status-${status.toLowerCase()}`;
}

export default function ContractorsPage() {
  const [contractors, setContractors] = useState(initialContractors);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ContractorFilter>("All contractors");
  const [archivedView, setArchivedView] = useState(false);
  const [sortAscending, setSortAscending] = useState(true);
  const [form, setForm] = useState<ContractorForm>(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<Contractor | null>(null);
  const [archiveCandidate, setArchiveCandidate] = useState<Contractor | null>(null);
  const [error, setError] = useState("");

  const currentContractors = contractors.filter((contractor) => !contractor.archived);
  const archivedContractors = contractors.filter((contractor) => contractor.archived);
  const visibleContractors = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return contractors
      .filter((contractor) => Boolean(contractor.archived) === archivedView)
      .filter((contractor) => filter === "All contractors" || contractor.status === filter)
      .filter((contractor) => [contractor.number, contractor.name, contractor.trade, contractor.clientCompany, contractor.project, contractor.contactName, contractor.location, contractor.email].join(" ").toLocaleLowerCase().includes(needle))
      .sort((a, b) => sortAscending ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name));
  }, [contractors, query, filter, archivedView, sortAscending]);

  useEffect(() => {
    if (!formOpen && !selected && !archiveCandidate) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setFormOpen(false); setSelected(null); setArchiveCandidate(null); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [formOpen, selected, archiveCandidate]);

  function openCreate() {
    setEditingId(null);
    setForm({ ...blankForm, number: `CTR-${String(200 + contractors.length + 1).padStart(4, "0")}` });
    setError(""); setFormOpen(true);
  }

  function openEdit(contractor: Contractor) {
    setEditingId(contractor.id);
    setForm({ ...contractor, workers: String(contractor.workers) });
    setSelected(null); setError(""); setFormOpen(true);
  }

  function saveContractor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = { ...form, number: form.number.trim().toUpperCase(), name: form.name.trim(), trade: form.trade.trim(), contactName: form.contactName.trim(), email: form.email.trim(), phone: form.phone.trim(), location: form.location.trim(), workers: Number(form.workers) };
    if (!Number.isInteger(clean.workers) || clean.workers < 0) { setError("Enter a valid worker count (zero or more)."); return; }
    if (contractors.some((contractor) => contractor.number.toLowerCase() === clean.number.toLowerCase() && contractor.id !== editingId)) { setError("That contractor ID is already in use. Enter a unique ID."); return; }
    if (editingId) setContractors((current) => current.map((contractor) => contractor.id === editingId ? { ...contractor, ...clean } : contractor));
    else setContractors((current) => [{ id: crypto.randomUUID(), ...clean }, ...current]);
    setFormOpen(false); setEditingId(null); setForm(blankForm); setError("");
  }

  function archiveContractor() {
    if (!archiveCandidate) return;
    setContractors((current) => current.map((contractor) => contractor.id === archiveCandidate.id ? { ...contractor, archived: true } : contractor));
    setArchiveCandidate(null);
  }

  function restoreContractor(contractor: Contractor) {
    setContractors((current) => current.map((item) => item.id === contractor.id ? { ...item, archived: false } : item));
  }

  const activeCount = currentContractors.filter((contractor) => contractor.status === "Active").length;
  const pendingCount = currentContractors.filter((contractor) => contractor.status === "Pending").length;
  const workerCount = currentContractors.reduce((sum, contractor) => sum + contractor.workers, 0);
  const availableProjects = projectsByCompany[form.clientCompany] ?? ["Company-wide"];

  return (
    <div className="hse-contractors-page">
      <section className="hse-contractors-heading">
        <div>
          <div className="hse-companies-eyebrow"><span /> COMPANY WORKSPACE <b>/</b> WORKFORCE PARTNERS</div>
          <h2>Contractors</h2>
          <p>Track contractor companies, work scopes, project assignments and workforce numbers.</p>
        </div>
        <button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={17} /> Add contractor</button>
      </section>

      <section className="hse-company-preview-note" aria-label="Preview data notice"><span className="hse-company-preview-icon"><CircleDot size={16} /></span><div><strong>Preview workspace</strong><span>Example contractor records are shown for review. Changes are temporary until database access is connected.</span></div><span className="hse-company-preview-tag">DEMO DATA</span></section>

      <section className="hse-company-metrics" aria-label="Contractor summary">
        <article className="hse-company-metric"><div><span>Contractors</span><i><HardHat size={18} /></i></div><strong>{currentContractors.length}</strong><small>In the current directory</small></article>
        <article className="hse-company-metric"><div><span>Active contracts</span><i className="green"><Check size={18} /></i></div><strong>{activeCount}</strong><small>Approved to work</small></article>
        <article className="hse-company-metric"><div><span>Contract workers</span><i className="violet"><Users size={18} /></i></div><strong>{workerCount}</strong><small>Across current contractors</small></article>
        <article className="hse-company-metric"><div><span>Pending review</span><i className="amber"><ClipboardCheck size={18} /></i></div><strong>{pendingCount}</strong><small>Awaiting activation</small></article>
      </section>

      <section className="hse-company-register">
        <div className="hse-company-register-head"><div><span className="hse-companies-kicker">CONTRACTOR REGISTER</span><h3>{archivedView ? "Archived contractors" : "All contractors"}</h3><p>Contract status, work packages and company assignments</p></div><button type="button" className={`hse-company-archive-toggle ${archivedView ? "selected" : ""}`} onClick={() => setArchivedView((value) => !value)}><Archive size={15} /> {archivedView ? "View active" : `Archived (${archivedContractors.length})`}</button></div>
        <div className="hse-company-filter-row"><div className="hse-company-tabs" role="group" aria-label="Filter contractors by status">{filters.map((item) => <button type="button" key={item} className={filter === item ? "active" : ""} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}{item === "All contractors" && <span>{archivedView ? archivedContractors.length : currentContractors.length}</span>}</button>)}</div><div className="hse-company-tools"><label className="hse-company-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search contractors…" aria-label="Search contractors by name, trade, company or project" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={14} /></button>}</label><button type="button" className="hse-company-sort" onClick={() => setSortAscending((value) => !value)} aria-label={`Sort contractors ${sortAscending ? "A to Z" : "Z to A"}`}><ArrowDownUp size={15} /><span>{sortAscending ? "A to Z" : "Z to A"}</span></button></div></div>

        {visibleContractors.length ? <div className="hse-contractor-grid">{visibleContractors.map((contractor) => <article className="hse-contractor-card" key={contractor.id}>
          <div className="hse-contractor-card-top"><span className="hse-contractor-avatar"><HardHat size={19} /></span><span className={statusClass(contractor.status)}><i />{contractor.status}</span></div>
          <button type="button" className="hse-contractor-card-title" onClick={() => setSelected(contractor)}><strong>{contractor.name}</strong><span>{contractor.number} <b>·</b> {contractor.trade}</span></button>
          <div className="hse-contractor-detail-line"><Building2 size={14} />{contractor.clientCompany}</div><div className="hse-contractor-detail-line"><FolderKanban size={14} />{contractor.project}</div>
          <div className="hse-contractor-card-stats"><span><Users size={14} /><strong>{contractor.workers}</strong> workers</span><span><ClipboardCheck size={14} />Until <strong>{formatDate(contractor.contractEnd)}</strong></span></div>
          <div className="hse-company-card-foot"><span className="hse-contractor-contact"><i>{initials(contractor.contactName)}</i><span><strong>{contractor.contactName}</strong><small>Contract contact</small></span></span><button type="button" onClick={() => setSelected(contractor)}>View <ArrowUpRight size={14} /></button></div>
        </article>)}</div> : <div className="hse-company-empty"><span><HardHat size={22} /></span><h4>{query || filter !== "All contractors" ? "No contractors match these filters" : archivedView ? "No archived contractors" : "Your contractor register is ready"}</h4><p>{query || filter !== "All contractors" ? "Try another search or clear the status filter." : archivedView ? "Archived contractors can be restored to the register." : "Add a contractor to manage work scopes and project participation."}</p>{query || filter !== "All contractors" ? <button type="button" className="hse-company-secondary" onClick={() => { setQuery(""); setFilter("All contractors"); }}>Clear filters</button> : !archivedView && <button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={15} /> Add contractor</button>}</div>}
        <footer className="hse-company-register-foot"><span>Showing <strong>{visibleContractors.length}</strong> {visibleContractors.length === 1 ? "contractor" : "contractors"}</span><span><ShieldCheck size={14} /> Contractor access is limited to assigned company projects</span></footer>
      </section>

      <footer className="hse-companies-footer"><span>Safeguard <i>·</i> HSE Management System</span><span><i /> Contractor records are preview data</span></footer>

      {formOpen && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}><section className="hse-company-modal" role="dialog" aria-modal="true" aria-labelledby="hse-contractor-form-title"><header className="hse-company-modal-head"><div><span>CONTRACTOR SETUP</span><h3 id="hse-contractor-form-title">{editingId ? "Edit contractor" : "Add a contractor"}</h3><p>Enter the contractor, work scope and contract details.</p></div><button type="button" onClick={() => setFormOpen(false)} aria-label="Close contractor form"><X size={18} /></button></header><form onSubmit={saveContractor}><div className="hse-company-form-body">
        <fieldset><legend>Contractor profile</legend><div className="hse-company-form-grid"><label>Contractor ID <span>*</span><input required maxLength={30} value={form.number} onChange={(event) => setForm({ ...form, number: event.target.value.toUpperCase() })} placeholder="CTR-2001" /></label><label>Contract status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as ContractorStatus })}>{(["Pending", "Active", "Expired"] as ContractorStatus[]).map((status) => <option key={status}>{status}</option>)}</select></label><label className="wide">Contractor company name <span>*</span><input required autoFocus maxLength={140} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Registered contractor name" /></label><label>Trade / work scope <span>*</span><input required maxLength={120} value={form.trade} onChange={(event) => setForm({ ...form, trade: event.target.value })} placeholder="e.g. Civil & Earthworks" /></label><label>Workforce size <span>*</span><input required type="number" min="0" step="1" value={form.workers} onChange={(event) => setForm({ ...form, workers: event.target.value })} placeholder="0" /></label><label className="wide">Work location <span>*</span><input required maxLength={150} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="City, country" /></label></div></fieldset>
        <fieldset><legend>Client company & project</legend><div className="hse-company-form-grid"><label>Client company <span>*</span><select required value={form.clientCompany} onChange={(event) => { const clientCompany = event.target.value; const projects = projectsByCompany[clientCompany] ?? ["Company-wide"]; setForm({ ...form, clientCompany, project: projects.includes(form.project) ? form.project : projects[0] }); }}>{companyOptions.map((company) => <option key={company}>{company}</option>)}</select></label><label>Project assignment <span>*</span><select required value={form.project} onChange={(event) => setForm({ ...form, project: event.target.value })}>{availableProjects.map((project) => <option key={project}>{project}</option>)}</select></label><label>Contract end date <span>*</span><input type="date" required value={form.contractEnd} onChange={(event) => setForm({ ...form, contractEnd: event.target.value })} /></label></div></fieldset>
        <fieldset><legend>Primary contact</legend><div className="hse-company-form-grid"><label>Contact name <span>*</span><input required maxLength={120} value={form.contactName} onChange={(event) => setForm({ ...form, contactName: event.target.value })} placeholder="Full name" /></label><label>Work email <span>*</span><input type="email" required maxLength={180} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@contractor.com" /></label><label className="wide">Phone number<input type="tel" maxLength={40} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="+971 …" /></label></div></fieldset>
        {error && <p className="hse-company-form-error" role="alert">{error}</p>}<p className="hse-company-form-hint"><ShieldCheck size={15} /> Site access, inductions and HSE compliance can be tracked against this project assignment.</p></div><footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button type="submit" className="hse-company-primary">{editingId ? <><Check size={15} /> Save changes</> : <><Plus size={15} /> Add contractor</>}</button></footer></form></section></div>}

      {selected && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="hse-company-modal hse-contractor-detail-modal" role="dialog" aria-modal="true" aria-labelledby="hse-contractor-detail-title"><header className="hse-company-modal-head"><div><span>{selected.number}</span><h3 id="hse-contractor-detail-title">{selected.name}</h3><p><HardHat size={14} /> {selected.trade}</p></div><button type="button" onClick={() => setSelected(null)} aria-label="Close contractor details"><X size={18} /></button></header><div className="hse-company-detail-body"><span className={statusClass(selected.status)}><i />{selected.status}</span><div className="hse-company-detail-grid"><div><span>Client company</span><strong><Building2 size={15} />{selected.clientCompany}</strong></div><div><span>Project assignment</span><strong><FolderKanban size={15} />{selected.project}</strong></div><div><span>Trade / work scope</span><strong>{selected.trade}</strong></div><div><span>Contract workforce</span><strong><Users size={15} />{selected.workers} workers</strong></div><div><span>Contract end date</span><strong><ClipboardCheck size={15} />{formatDate(selected.contractEnd)}</strong></div><div><span>Work location</span><strong><MapPin size={15} />{selected.location}</strong></div><div><span>Primary contact</span><strong>{selected.contactName}</strong></div><div><span>Work email</span><strong><Mail size={15} />{selected.email}</strong></div><div><span>Phone</span><strong><Phone size={15} />{selected.phone || "Not provided"}</strong></div></div><div className="hse-company-detail-callout"><ShieldCheck size={17} /><span><strong>Contractor HSE oversight</strong>Contractor personnel, site inductions and HSE activities should be managed against the assigned company project.</span></div></div><footer className="hse-company-modal-actions"><button type="button" className="hse-company-archive-action" onClick={() => { setArchiveCandidate(selected); setSelected(null); }}><Archive size={15} /> Archive contractor</button><span /><button type="button" className="hse-company-secondary" onClick={() => openEdit(selected)}><Pencil size={14} /> Edit</button><button type="button" className="hse-company-primary" onClick={() => setSelected(null)}>Done</button></footer></section></div>}

      {archiveCandidate && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setArchiveCandidate(null); }}><section className="hse-company-modal hse-company-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="hse-contractor-archive-title"><span><Archive size={19} /></span><h3 id="hse-contractor-archive-title">Archive this contractor?</h3><p><strong>{archiveCandidate.name}</strong> will be removed from the active register. You can restore it later from Archived contractors.</p><footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setArchiveCandidate(null)}>Keep contractor</button><button type="button" className="hse-company-primary" onClick={archiveContractor}><Archive size={15} /> Archive contractor</button></footer></section></div>}
    </div>
  );
}
