"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Archive,
  ArrowDownUp,
  ArrowUpRight,
  Building2,
  Check,
  CircleDot,
  FolderKanban,
  HardHat,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from "lucide-react";

type EmployeeStatus = "Active" | "On leave" | "Inactive";
type Employee = {
  id: string;
  number: string;
  name: string;
  title: string;
  department: string;
  company: string;
  project: string;
  location: string;
  email: string;
  phone: string;
  employmentType: "Full-time" | "Contractor" | "Part-time";
  status: EmployeeStatus;
  archived?: boolean;
};
type EmployeeForm = Omit<Employee, "id" | "archived">;
type EmployeeFilter = "All employees" | EmployeeStatus;

const initialEmployees: Employee[] = [
  { id: "emp-01", number: "EMP-1042", name: "Amina Rahman", title: "HSE Manager", department: "Health & Safety", company: "Northstar Health Group", project: "Northstar Medical Centre", location: "Abu Dhabi, UAE", email: "amina.rahman@example.com", phone: "+971 50 555 0112", employmentType: "Full-time", status: "Active" },
  { id: "emp-02", number: "EMP-1038", name: "Daniel Mensah", title: "Project Manager", department: "Project Delivery", company: "Harbour Industrial Co.", project: "Harbour Logistics Phase II", location: "Dubai, UAE", email: "daniel.mensah@example.com", phone: "+971 50 555 0127", employmentType: "Full-time", status: "Active" },
  { id: "emp-03", number: "EMP-1032", name: "Sara Nasser", title: "Safety Officer", department: "Health & Safety", company: "Cedar Development", project: "Cedar Heights Residences", location: "Sharjah, UAE", email: "sara.nasser@example.com", phone: "+971 50 555 0165", employmentType: "Full-time", status: "Active" },
  { id: "emp-04", number: "EMP-1027", name: "Omar Khalid", title: "Site Supervisor", department: "Site Operations", company: "Al Noor Education", project: "Al Noor School Extension", location: "Al Ain, UAE", email: "omar.khalid@example.com", phone: "+971 50 555 0192", employmentType: "Contractor", status: "On leave" },
  { id: "emp-05", number: "EMP-1019", name: "Leila Haddad", title: "Environmental Specialist", department: "Environment", company: "Acme Construction", project: "East District Utilities Upgrade", location: "Abu Dhabi, UAE", email: "leila.haddad@example.com", phone: "+971 50 555 0144", employmentType: "Full-time", status: "Active" },
  { id: "emp-06", number: "EMP-1008", name: "Mariam Al Hashimi", title: "Operations Director", department: "Operations", company: "Acme Construction", project: "Company-wide", location: "Dubai, UAE", email: "mariam.hashimi@example.com", phone: "+971 50 555 0180", employmentType: "Full-time", status: "Inactive" },
];

const companyOptions = ["Acme Construction", "Northstar Health Group", "Harbour Industrial Co.", "Cedar Development", "Al Noor Education"];
const projectOptionsByCompany: Record<string, string[]> = {
  "Acme Construction": ["Company-wide", "East District Utilities Upgrade"],
  "Northstar Health Group": ["Company-wide", "Northstar Medical Centre"],
  "Harbour Industrial Co.": ["Company-wide", "Harbour Logistics Phase II"],
  "Cedar Development": ["Company-wide", "Cedar Heights Residences"],
  "Al Noor Education": ["Company-wide", "Al Noor School Extension"],
};
const filters: EmployeeFilter[] = ["All employees", "Active", "On leave", "Inactive"];
const blankForm: EmployeeForm = { number: "", name: "", title: "", department: "", company: companyOptions[0], project: "Company-wide", location: "", email: "", phone: "", employmentType: "Full-time", status: "Active" };

function initials(value: string) {
  return value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}

function employeeStatusClass(status: EmployeeStatus) {
  return `hse-employee-status hse-employee-status-${status.toLowerCase().replace(/\s/g, "-")}`;
}

export default function EmployeesPage() {
  const [employees, setEmployees] = useState(initialEmployees);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<EmployeeFilter>("All employees");
  const [archivedView, setArchivedView] = useState(false);
  const [sortAscending, setSortAscending] = useState(true);
  const [form, setForm] = useState<EmployeeForm>(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<Employee | null>(null);
  const [archiveCandidate, setArchiveCandidate] = useState<Employee | null>(null);
  const [error, setError] = useState("");

  const currentEmployees = employees.filter((employee) => !employee.archived);
  const archivedEmployees = employees.filter((employee) => employee.archived);
  const visibleEmployees = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return employees
      .filter((employee) => Boolean(employee.archived) === archivedView)
      .filter((employee) => filter === "All employees" || employee.status === filter)
      .filter((employee) => [employee.number, employee.name, employee.title, employee.department, employee.company, employee.project, employee.location, employee.email].join(" ").toLocaleLowerCase().includes(needle))
      .sort((a, b) => sortAscending ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name));
  }, [employees, query, filter, archivedView, sortAscending]);

  useEffect(() => {
    if (!formOpen && !selected && !archiveCandidate) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setFormOpen(false); setSelected(null); setArchiveCandidate(null); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [formOpen, selected, archiveCandidate]);

  function openCreate() {
    setEditingId(null); setForm({ ...blankForm, number: `EMP-${String(1000 + employees.length + 1).padStart(4, "0")}` }); setError(""); setFormOpen(true);
  }

  function openEdit(employee: Employee) {
    const { archived: _archived, id: _id, ...values } = employee;
    setEditingId(employee.id); setForm(values); setSelected(null); setError(""); setFormOpen(true);
  }

  function saveEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = { ...form, number: form.number.trim().toUpperCase(), name: form.name.trim(), title: form.title.trim(), department: form.department.trim(), location: form.location.trim(), email: form.email.trim(), phone: form.phone.trim() };
    if (employees.some((employee) => employee.number.toLowerCase() === clean.number.toLowerCase() && employee.id !== editingId)) {
      setError("That employee ID is already in use. Enter a unique ID."); return;
    }
    if (editingId) setEmployees((current) => current.map((employee) => employee.id === editingId ? { ...employee, ...clean } : employee));
    else setEmployees((current) => [{ id: crypto.randomUUID(), ...clean }, ...current]);
    setFormOpen(false); setEditingId(null); setForm(blankForm); setError("");
  }

  function archiveEmployee() {
    if (!archiveCandidate) return;
    setEmployees((current) => current.map((employee) => employee.id === archiveCandidate.id ? { ...employee, archived: true } : employee));
    setArchiveCandidate(null);
  }

  function restoreEmployee(employee: Employee) {
    setEmployees((current) => current.map((item) => item.id === employee.id ? { ...item, archived: false } : item));
  }

  const activeCount = currentEmployees.filter((employee) => employee.status === "Active").length;
  const onLeaveCount = currentEmployees.filter((employee) => employee.status === "On leave").length;
  const contractorCount = currentEmployees.filter((employee) => employee.employmentType === "Contractor").length;
  const availableProjects = projectOptionsByCompany[form.company] ?? ["Company-wide"];

  return (
    <div className="hse-employees-page">
      <section className="hse-employees-heading">
        <div>
          <div className="hse-companies-eyebrow"><span /> COMPANY WORKSPACE <b>/</b> PEOPLE</div>
          <h2>Employees</h2>
          <p>Manage people, employment details and project assignments across your companies.</p>
        </div>
        <button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={17} /> Add employee</button>
      </section>

      <section className="hse-company-preview-note" aria-label="Preview data notice">
        <span className="hse-company-preview-icon"><CircleDot size={16} /></span>
        <div><strong>Preview workspace</strong><span>Example employee records are shown for review. Changes are temporary until database access is connected.</span></div>
        <span className="hse-company-preview-tag">DEMO DATA</span>
      </section>

      <section className="hse-company-metrics" aria-label="Employee summary">
        <article className="hse-company-metric"><div><span>Total employees</span><i><Users size={18} /></i></div><strong>{currentEmployees.length}</strong><small>Across all companies</small></article>
        <article className="hse-company-metric"><div><span>Active</span><i className="green"><Check size={18} /></i></div><strong>{activeCount}</strong><small>Currently working</small></article>
        <article className="hse-company-metric"><div><span>On leave</span><i className="amber"><CircleDot size={18} /></i></div><strong>{onLeaveCount}</strong><small>Temporarily away</small></article>
        <article className="hse-company-metric"><div><span>Contractors</span><i className="violet"><HardHat size={18} /></i></div><strong>{contractorCount}</strong><small>External workforce</small></article>
      </section>

      <section className="hse-company-register">
        <div className="hse-company-register-head">
          <div><span className="hse-companies-kicker">WORKFORCE DIRECTORY</span><h3>{archivedView ? "Archived employees" : "All employees"}</h3><p>Employee profiles, company membership and project assignment</p></div>
          <button type="button" className={`hse-company-archive-toggle ${archivedView ? "selected" : ""}`} onClick={() => setArchivedView((value) => !value)}><Archive size={15} /> {archivedView ? "View active" : `Archived (${archivedEmployees.length})`}</button>
        </div>
        <div className="hse-company-filter-row">
          <div className="hse-company-tabs" role="group" aria-label="Filter employees by status">{filters.map((item) => <button type="button" key={item} className={filter === item ? "active" : ""} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}{item === "All employees" && <span>{archivedView ? archivedEmployees.length : currentEmployees.length}</span>}</button>)}</div>
          <div className="hse-company-tools">
            <label className="hse-company-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search employees…" aria-label="Search employees by name, ID, company or project" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={14} /></button>}</label>
            <button type="button" className="hse-company-sort" onClick={() => setSortAscending((value) => !value)} aria-label={`Sort employees ${sortAscending ? "A to Z" : "Z to A"}`}><ArrowDownUp size={15} /><span>{sortAscending ? "A to Z" : "Z to A"}</span></button>
          </div>
        </div>

        {visibleEmployees.length ? <div className="hse-employee-grid">{visibleEmployees.map((employee) => (
          <article className="hse-employee-card" key={employee.id}>
            <div className="hse-employee-card-top"><span className="hse-employee-avatar">{initials(employee.name)}</span><span className={employeeStatusClass(employee.status)}><i />{employee.status}</span></div>
            <button type="button" className="hse-employee-card-title" onClick={() => setSelected(employee)}><strong>{employee.name}</strong><span>{employee.number} <b>·</b> {employee.title}</span></button>
            <div className="hse-employee-detail-line"><Building2 size={14} />{employee.company}</div>
            <div className="hse-employee-detail-line"><FolderKanban size={14} />{employee.project}</div>
            <div className="hse-employee-card-meta"><span>{employee.department}</span><span>{employee.employmentType}</span></div>
            <div className="hse-company-card-foot"><span className="hse-employee-email"><Mail size={13} />{employee.email}</span><button type="button" onClick={() => setSelected(employee)}>View <ArrowUpRight size={14} /></button></div>
          </article>
        ))}</div> : <div className="hse-company-empty"><span><Users size={22} /></span><h4>{query || filter !== "All employees" ? "No employees match these filters" : archivedView ? "No archived employees" : "Your employee directory is ready"}</h4><p>{query || filter !== "All employees" ? "Try another search or clear the status filter." : archivedView ? "Archived employees can be restored to the directory." : "Add an employee to start managing company membership and project assignments."}</p>{query || filter !== "All employees" ? <button type="button" className="hse-company-secondary" onClick={() => { setQuery(""); setFilter("All employees"); }}>Clear filters</button> : !archivedView && <button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={15} /> Add employee</button>}</div>}
        <footer className="hse-company-register-foot"><span>Showing <strong>{visibleEmployees.length}</strong> {visibleEmployees.length === 1 ? "employee" : "employees"}</span><span><ShieldCheck size={14} /> Employee access follows company and project membership</span></footer>
      </section>

      <footer className="hse-companies-footer"><span>Safeguard <i>·</i> HSE Management System</span><span><i /> Employee records are preview data</span></footer>

      {formOpen && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}><section className="hse-company-modal" role="dialog" aria-modal="true" aria-labelledby="hse-employee-form-title"><header className="hse-company-modal-head"><div><span>WORKFORCE SETUP</span><h3 id="hse-employee-form-title">{editingId ? "Edit employee" : "Add an employee"}</h3><p>Set up the employee profile and primary assignment.</p></div><button type="button" onClick={() => setFormOpen(false)} aria-label="Close employee form"><X size={18} /></button></header>
        <form onSubmit={saveEmployee}><div className="hse-company-form-body"><fieldset><legend>Employee profile</legend><div className="hse-company-form-grid">
          <label>Employee ID <span>*</span><input required maxLength={30} value={form.number} onChange={(event) => setForm({ ...form, number: event.target.value.toUpperCase() })} placeholder="EMP-1001" /></label>
          <label>Employment status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as EmployeeStatus })}>{(["Active", "On leave", "Inactive"] as EmployeeStatus[]).map((status) => <option key={status}>{status}</option>)}</select></label>
          <label className="wide">Full name <span>*</span><input required autoFocus maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Employee full name" /></label>
          <label>Job title <span>*</span><input required maxLength={100} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Safety Officer" /></label>
          <label>Department <span>*</span><input required maxLength={100} value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} placeholder="Health & Safety" /></label>
          <label>Employment type<select value={form.employmentType} onChange={(event) => setForm({ ...form, employmentType: event.target.value as Employee["employmentType"] })}>{(["Full-time", "Contractor", "Part-time"] as const).map((type) => <option key={type}>{type}</option>)}</select></label>
          <label>Work location <span>*</span><input required maxLength={150} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="City, country" /></label>
        </div></fieldset>
        <fieldset><legend>Company & project assignment</legend><div className="hse-company-form-grid">
          <label>Company <span>*</span><select required value={form.company} onChange={(event) => { const company = event.target.value; const projects = projectOptionsByCompany[company] ?? ["Company-wide"]; setForm({ ...form, company, project: projects.includes(form.project) ? form.project : projects[0] }); }}>{companyOptions.map((company) => <option key={company}>{company}</option>)}</select></label>
          <label>Project assignment<select value={form.project} onChange={(event) => setForm({ ...form, project: event.target.value })}>{availableProjects.map((project) => <option key={project}>{project}</option>)}</select></label>
        </div></fieldset>
        <fieldset><legend>Contact details</legend><div className="hse-company-form-grid">
          <label>Work email <span>*</span><input type="email" required maxLength={180} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@company.com" /></label>
          <label>Phone number<input type="tel" maxLength={40} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="+971 …" /></label>
        </div></fieldset>{error && <p className="hse-company-form-error" role="alert">{error}</p>}<p className="hse-company-form-hint"><ShieldCheck size={15} /> HSE access and project permissions can be managed with company membership.</p></div>
        <footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button type="submit" className="hse-company-primary">{editingId ? <><Check size={15} /> Save changes</> : <><Plus size={15} /> Add employee</>}</button></footer></form></section></div>}

      {selected && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="hse-company-modal hse-employee-detail-modal" role="dialog" aria-modal="true" aria-labelledby="hse-employee-detail-title"><header className="hse-company-modal-head"><div><span>{selected.number}</span><h3 id="hse-employee-detail-title">{selected.name}</h3><p><UserRound size={14} /> {selected.title} · {selected.department}</p></div><button type="button" onClick={() => setSelected(null)} aria-label="Close employee details"><X size={18} /></button></header><div className="hse-company-detail-body"><span className={employeeStatusClass(selected.status)}><i />{selected.status}</span><div className="hse-company-detail-grid"><div><span>Company</span><strong><Building2 size={15} />{selected.company}</strong></div><div><span>Project assignment</span><strong><FolderKanban size={15} />{selected.project}</strong></div><div><span>Employment type</span><strong>{selected.employmentType}</strong></div><div><span>Work location</span><strong><MapPin size={15} />{selected.location}</strong></div><div><span>Work email</span><strong><Mail size={15} />{selected.email}</strong></div><div><span>Phone</span><strong><Phone size={15} />{selected.phone || "Not provided"}</strong></div></div><div className="hse-company-detail-callout"><ShieldCheck size={17} /><span><strong>Workforce access</strong>Employee records are scoped to company membership and assigned HSE project responsibilities.</span></div></div><footer className="hse-company-modal-actions"><button type="button" className="hse-company-archive-action" onClick={() => { setArchiveCandidate(selected); setSelected(null); }}><Archive size={15} /> Archive employee</button><span /><button type="button" className="hse-company-secondary" onClick={() => openEdit(selected)}><Pencil size={14} /> Edit</button><button type="button" className="hse-company-primary" onClick={() => setSelected(null)}>Done</button></footer></section></div>}

      {archiveCandidate && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setArchiveCandidate(null); }}><section className="hse-company-modal hse-company-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="hse-employee-archive-title"><span><Archive size={19} /></span><h3 id="hse-employee-archive-title">Archive this employee?</h3><p><strong>{archiveCandidate.name}</strong> will be removed from the active directory. You can restore this profile later from Archived employees.</p><footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setArchiveCandidate(null)}>Keep employee</button><button type="button" className="hse-company-primary" onClick={archiveEmployee}><Archive size={15} /> Archive employee</button></footer></section></div>}
    </div>
  );
}
