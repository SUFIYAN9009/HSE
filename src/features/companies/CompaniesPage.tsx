"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Archive,
  ArrowDownUp,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  CircleDot,
  FolderKanban,
  Globe2,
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

type CompanyStatus = "Active" | "Pending" | "Inactive";
type Company = {
  id: string;
  name: string;
  code: string;
  industry: string;
  location: string;
  contactName: string;
  email: string;
  phone: string;
  projects: number;
  employees: number;
  status: CompanyStatus;
  archived?: boolean;
};
type CompanyForm = Omit<Company, "id" | "projects" | "employees" | "archived">;

const initialCompanies: Company[] = [
  { id: "co-01", name: "Acme Construction", code: "COM-0001", industry: "Construction & Engineering", location: "Dubai, UAE", contactName: "Mariam Al Hashimi", email: "mariam@acme.example", phone: "+971 4 555 0180", projects: 8, employees: 284, status: "Active" },
  { id: "co-02", name: "Northstar Health Group", code: "COM-0002", industry: "Healthcare & Facilities", location: "Abu Dhabi, UAE", contactName: "Amina Rahman", email: "amina@northstar.example", phone: "+971 2 555 0137", projects: 3, employees: 146, status: "Active" },
  { id: "co-03", name: "Harbour Industrial Co.", code: "COM-0003", industry: "Logistics & Industrial", location: "Dubai, UAE", contactName: "Daniel Mensah", email: "daniel@harbour.example", phone: "+971 4 555 0162", projects: 2, employees: 92, status: "Active" },
  { id: "co-04", name: "Cedar Development", code: "COM-0004", industry: "Property Development", location: "Sharjah, UAE", contactName: "Sara Nasser", email: "sara@cedar.example", phone: "+971 6 555 0124", projects: 1, employees: 58, status: "Pending" },
  { id: "co-05", name: "Al Noor Education", code: "COM-0005", industry: "Education & Public Sector", location: "Al Ain, UAE", contactName: "Omar Khalid", email: "omar@alnoor.example", phone: "+971 3 555 0191", projects: 4, employees: 173, status: "Inactive" },
];

const blankForm: CompanyForm = { name: "", code: "", industry: "", location: "", contactName: "", email: "", phone: "", status: "Active" };
const filters = ["All companies", "Active", "Pending", "Inactive"] as const;
type Filter = (typeof filters)[number];

function initials(value: string) {
  return value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}

function statusClass(status: CompanyStatus) {
  return `hse-company-status hse-company-status-${status.toLowerCase()}`;
}

export default function CompaniesPage() {
  const [companies, setCompanies] = useState(initialCompanies);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All companies");
  const [archivedView, setArchivedView] = useState(false);
  const [sortAscending, setSortAscending] = useState(true);
  const [form, setForm] = useState<CompanyForm>(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<Company | null>(null);
  const [archiveCandidate, setArchiveCandidate] = useState<Company | null>(null);
  const [error, setError] = useState("");

  const activeCompanies = companies.filter((company) => !company.archived);
  const archivedCompanies = companies.filter((company) => company.archived);
  const visibleCompanies = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return companies
      .filter((company) => Boolean(company.archived) === archivedView)
      .filter((company) => filter === "All companies" || company.status === filter)
      .filter((company) => [company.name, company.code, company.industry, company.location, company.contactName, company.email].join(" ").toLocaleLowerCase().includes(needle))
      .sort((a, b) => sortAscending ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name));
  }, [companies, query, filter, archivedView, sortAscending]);

  useEffect(() => {
    if (!formOpen && !selected && !archiveCandidate) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setFormOpen(false); setSelected(null); setArchiveCandidate(null); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [formOpen, selected, archiveCandidate]);

  function openCreate() {
    setEditingId(null); setForm(blankForm); setError(""); setFormOpen(true);
  }

  function openEdit(company: Company) {
    setEditingId(company.id);
    setForm({ name: company.name, code: company.code, industry: company.industry, location: company.location, contactName: company.contactName, email: company.email, phone: company.phone, status: company.status });
    setSelected(null); setError(""); setFormOpen(true);
  }

  function saveCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = { ...form, name: form.name.trim(), code: form.code.trim().toUpperCase(), industry: form.industry.trim(), location: form.location.trim(), contactName: form.contactName.trim(), email: form.email.trim(), phone: form.phone.trim() };
    if (companies.some((company) => company.code.toLocaleLowerCase() === clean.code.toLocaleLowerCase() && company.id !== editingId)) {
      setError("That company ID is already in use. Enter a unique ID."); return;
    }
    if (editingId) setCompanies((current) => current.map((company) => company.id === editingId ? { ...company, ...clean } : company));
    else setCompanies((current) => [{ id: crypto.randomUUID(), ...clean, projects: 0, employees: 0 }, ...current]);
    setFormOpen(false); setEditingId(null); setForm(blankForm); setError("");
  }

  function archiveCompany() {
    if (!archiveCandidate) return;
    setCompanies((current) => current.map((company) => company.id === archiveCandidate.id ? { ...company, archived: true } : company));
    setArchiveCandidate(null);
  }

  function restoreCompany(company: Company) {
    setCompanies((current) => current.map((item) => item.id === company.id ? { ...item, archived: false } : item));
  }

  const totalProjects = activeCompanies.reduce((sum, company) => sum + company.projects, 0);
  const totalEmployees = activeCompanies.reduce((sum, company) => sum + company.employees, 0);

  return (
    <div className="hse-companies-page">
      <section className="hse-companies-heading">
        <div className="hse-companies-heading-copy">
          <div className="hse-companies-eyebrow"><span /> COMPANY WORKSPACE <b>/</b> DIRECTORY</div>
          <h2>Companies</h2>
          <p>Manage organizations and the projects, people and HSE activity they own.</p>
        </div>
        <button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={17} /> Add company</button>
      </section>

      <section className="hse-company-preview-note" aria-label="Preview data notice">
        <span className="hse-company-preview-icon"><CircleDot size={16} /></span>
        <div><strong>Preview workspace</strong><span>Example company records are shown for review. Changes are temporary until database access is connected.</span></div>
        <span className="hse-company-preview-tag">DEMO DATA</span>
      </section>

      <section className="hse-company-metrics" aria-label="Company summary">
        <article className="hse-company-metric"><div><span>Active companies</span><i><Building2 size={18} /></i></div><strong>{activeCompanies.filter((item) => item.status === "Active").length}</strong><small>Organizations in the workspace</small></article>
        <article className="hse-company-metric"><div><span>Managed projects</span><i className="green"><FolderKanban size={18} /></i></div><strong>{totalProjects}</strong><small>Across current directory</small></article>
        <article className="hse-company-metric"><div><span>Employees</span><i className="violet"><Users size={18} /></i></div><strong>{totalEmployees.toLocaleString()}</strong><small>Across current directory</small></article>
        <article className="hse-company-metric"><div><span>Pending setup</span><i className="amber"><CircleDot size={18} /></i></div><strong>{activeCompanies.filter((item) => item.status === "Pending").length}</strong><small>Awaiting activation</small></article>
      </section>

      <section className="hse-company-register">
        <div className="hse-company-register-head">
          <div><span className="hse-companies-kicker">ORGANIZATION DIRECTORY</span><h3>{archivedView ? "Archived companies" : "All companies"}</h3><p>Company records and workspace access overview</p></div>
          <button type="button" className={`hse-company-archive-toggle ${archivedView ? "selected" : ""}`} onClick={() => setArchivedView((value) => !value)}><Archive size={15} /> {archivedView ? "View active" : `Archived (${archivedCompanies.length})`}</button>
        </div>
        <div className="hse-company-filter-row">
          <div className="hse-company-tabs" role="group" aria-label="Filter companies by status">{filters.map((item) => <button type="button" key={item} className={filter === item ? "active" : ""} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}{item === "All companies" && <span>{archivedView ? archivedCompanies.length : activeCompanies.length}</span>}</button>)}</div>
          <div className="hse-company-tools">
            <label className="hse-company-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search companies…" aria-label="Search companies by name, industry, location or contact" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={14} /></button>}</label>
            <button type="button" className="hse-company-sort" onClick={() => setSortAscending((value) => !value)} aria-label={`Sort by company name ${sortAscending ? "ascending" : "descending"}`}><ArrowDownUp size={15} /><span>{sortAscending ? "A to Z" : "Z to A"}</span></button>
          </div>
        </div>

        {visibleCompanies.length ? <div className="hse-company-grid">{visibleCompanies.map((company) => (
          <article className="hse-company-card" key={company.id}>
            <div className="hse-company-card-top"><span className="hse-company-logo"><Building2 size={20} /></span><span className={statusClass(company.status)}><i />{company.status}</span></div>
            <button type="button" className="hse-company-card-title" onClick={() => setSelected(company)}><strong>{company.name}</strong><span>{company.code} <b>·</b> {company.industry}</span></button>
            <div className="hse-company-card-location"><MapPin size={14} />{company.location}</div>
            <div className="hse-company-card-stats"><span><FolderKanban size={15} /><strong>{company.projects}</strong> projects</span><span><Users size={15} /><strong>{company.employees}</strong> employees</span></div>
            <div className="hse-company-card-foot"><span className="hse-company-contact"><i>{initials(company.contactName)}</i><span><strong>{company.contactName}</strong><small>Company contact</small></span></span><button type="button" onClick={() => setSelected(company)}>View <ArrowUpRight size={14} /></button></div>
          </article>
        ))}</div> : <div className="hse-company-empty"><span><Building2 size={22} /></span><h4>{query || filter !== "All companies" ? "No companies match these filters" : archivedView ? "No archived companies" : "Your company directory is ready"}</h4><p>{query || filter !== "All companies" ? "Try another search or clear the status filter." : archivedView ? "Archived companies can be restored to the directory." : "Add a company to start organizing its projects and HSE records."}</p>{query || filter !== "All companies" ? <button type="button" className="hse-company-secondary" onClick={() => { setQuery(""); setFilter("All companies"); }}>Clear filters</button> : !archivedView && <button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={15} /> Add company</button>}</div>}
        <footer className="hse-company-register-foot"><span>Showing <strong>{visibleCompanies.length}</strong> {visibleCompanies.length === 1 ? "company" : "companies"}</span><span><ShieldCheck size={14} /> Company access scopes projects and HSE records</span></footer>
      </section>

      <footer className="hse-companies-footer"><span>Safeguard <i>·</i> HSE Management System</span><span><i /> Company records are preview data</span></footer>

      {formOpen && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}><section className="hse-company-modal" role="dialog" aria-modal="true" aria-labelledby="hse-company-form-title"><header className="hse-company-modal-head"><div><span>ORGANIZATION SETUP</span><h3 id="hse-company-form-title">{editingId ? "Edit company" : "Add a company"}</h3><p>Enter the organization and primary contact details.</p></div><button type="button" onClick={() => setFormOpen(false)} aria-label="Close company form"><X size={18} /></button></header>
        <form onSubmit={saveCompany}><div className="hse-company-form-body"><fieldset><legend>Company information</legend><div className="hse-company-form-grid">
          <label className="wide">Company name <span>*</span><input required autoFocus maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Acme Construction" /></label>
          <label>Company ID <span>*</span><input required maxLength={30} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} placeholder="COM-0006" /></label>
          <label>Status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as CompanyStatus })}>{(["Active", "Pending", "Inactive"] as CompanyStatus[]).map((status) => <option key={status}>{status}</option>)}</select></label>
          <label className="wide">Industry <span>*</span><input required maxLength={100} value={form.industry} onChange={(event) => setForm({ ...form, industry: event.target.value })} placeholder="Construction & Engineering" /></label>
          <label className="wide">Head office location <span>*</span><input required maxLength={150} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="City, country" /></label>
        </div></fieldset>
        <fieldset><legend>Primary contact</legend><div className="hse-company-form-grid">
          <label>Contact name <span>*</span><input required maxLength={120} value={form.contactName} onChange={(event) => setForm({ ...form, contactName: event.target.value })} placeholder="Full name" /></label>
          <label>Work email <span>*</span><input type="email" required maxLength={180} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@company.com" /></label>
          <label className="wide">Phone number<input type="tel" maxLength={40} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="+971 …" /></label>
        </div></fieldset>{error && <p className="hse-company-form-error" role="alert">{error}</p>}<p className="hse-company-form-hint"><ShieldCheck size={15} /> Projects and team members can be assigned after company setup.</p></div>
        <footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button type="submit" className="hse-company-primary">{editingId ? <><Check size={15} /> Save changes</> : <><Plus size={15} /> Add company</>}</button></footer></form></section></div>}

      {selected && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="hse-company-modal hse-company-detail-modal" role="dialog" aria-modal="true" aria-labelledby="hse-company-detail-title"><header className="hse-company-modal-head"><div><span>{selected.code}</span><h3 id="hse-company-detail-title">{selected.name}</h3><p><MapPin size={14} /> {selected.location}</p></div><button type="button" onClick={() => setSelected(null)} aria-label="Close company details"><X size={18} /></button></header><div className="hse-company-detail-body"><span className={statusClass(selected.status)}><i />{selected.status}</span><div className="hse-company-detail-grid"><div><span>Industry</span><strong><Globe2 size={15} />{selected.industry}</strong></div><div><span>Projects</span><strong><FolderKanban size={15} />{selected.projects} managed projects</strong></div><div><span>Employees</span><strong><Users size={15} />{selected.employees} employees</strong></div><div><span>Primary contact</span><strong>{selected.contactName}</strong></div><div><span>Work email</span><strong><Mail size={15} />{selected.email}</strong></div><div><span>Phone</span><strong><Phone size={15} />{selected.phone || "Not provided"}</strong></div></div><div className="hse-company-detail-callout"><ShieldCheck size={17} /><span><strong>Company workspace</strong>Project access, HSE activity and company membership are managed within this organization.</span></div></div><footer className="hse-company-modal-actions"><button type="button" className="hse-company-archive-action" onClick={() => { setArchiveCandidate(selected); setSelected(null); }}><Archive size={15} /> Archive company</button><span /><button type="button" className="hse-company-secondary" onClick={() => openEdit(selected)}><Pencil size={14} /> Edit</button><button type="button" className="hse-company-primary" onClick={() => setSelected(null)}>Done</button></footer></section></div>}

      {archiveCandidate && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setArchiveCandidate(null); }}><section className="hse-company-modal hse-company-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="hse-company-archive-title"><span><Archive size={19} /></span><h3 id="hse-company-archive-title">Archive this company?</h3><p><strong>{archiveCandidate.name}</strong> will be removed from the active directory. You can restore it later from Archived companies.</p><footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setArchiveCandidate(null)}>Keep company</button><button type="button" className="hse-company-primary" onClick={archiveCompany}><Archive size={15} /> Archive company</button></footer></section></div>}
    </div>
  );
}
