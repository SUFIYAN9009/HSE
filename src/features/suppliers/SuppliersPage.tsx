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
  FileCheck2,
  Mail,
  MapPin,
  PackageCheck,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";

type SupplierStatus = "Approved" | "Pending review" | "Suspended";
type Supplier = {
  id: string;
  number: string;
  name: string;
  category: string;
  company: string;
  contactName: string;
  email: string;
  phone: string;
  location: string;
  validUntil: string;
  documents: number;
  status: SupplierStatus;
  archived?: boolean;
};
type SupplierForm = Omit<Supplier, "id" | "documents" | "archived"> & { documents: string };
type SupplierFilter = "All suppliers" | SupplierStatus;

const initialSuppliers: Supplier[] = [
  { id: "sup-01", number: "SUP-0301", name: "Gulf Safety Equipment LLC", category: "PPE & safety equipment", company: "Acme Construction", contactName: "Sameer Iqbal", email: "sameer@gulfsafety.example", phone: "+971 4 555 0301", location: "Dubai, UAE", validUntil: "2027-03-31", documents: 8, status: "Approved" },
  { id: "sup-02", number: "SUP-0302", name: "Emirates Ready Mix", category: "Concrete & building materials", company: "Harbour Industrial Co.", contactName: "Fatima Saeed", email: "fatima@emiratesmix.example", phone: "+971 4 555 0302", location: "Dubai, UAE", validUntil: "2026-12-20", documents: 6, status: "Approved" },
  { id: "sup-03", number: "SUP-0303", name: "SafeFlame Fire Systems", category: "Fire protection services", company: "Northstar Health Group", contactName: "Yousef Omar", email: "yousef@safeflame.example", phone: "+971 2 555 0303", location: "Abu Dhabi, UAE", validUntil: "2027-06-15", documents: 9, status: "Approved" },
  { id: "sup-04", number: "SUP-0304", name: "ClearPath Environmental", category: "Waste & environmental services", company: "Cedar Development", contactName: "Lina George", email: "lina@clearpath.example", phone: "+971 6 555 0304", location: "Sharjah, UAE", validUntil: "2026-10-31", documents: 4, status: "Pending review" },
  { id: "sup-05", number: "SUP-0305", name: "Metro Industrial Gases", category: "Industrial gases", company: "Acme Construction", contactName: "Khalid Hassan", email: "khalid@metrogas.example", phone: "+971 4 555 0305", location: "Dubai, UAE", validUntil: "2025-11-01", documents: 3, status: "Suspended" },
];

const companies = ["Acme Construction", "Northstar Health Group", "Harbour Industrial Co.", "Cedar Development", "Al Noor Education"];
const filters: SupplierFilter[] = ["All suppliers", "Approved", "Pending review", "Suspended"];
const blankForm: SupplierForm = { number: "", name: "", category: "", company: companies[0], contactName: "", email: "", phone: "", location: "", validUntil: "", documents: "0", status: "Pending review" };

function initials(value: string) {
  return value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}

function formatDate(value: string) {
  if (!value) return "Not set";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function statusClass(status: SupplierStatus) {
  return `hse-supplier-status hse-supplier-status-${status.toLowerCase().replace(/\s/g, "-")}`;
}

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState(initialSuppliers);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SupplierFilter>("All suppliers");
  const [archivedView, setArchivedView] = useState(false);
  const [sortAscending, setSortAscending] = useState(true);
  const [form, setForm] = useState<SupplierForm>(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<Supplier | null>(null);
  const [archiveCandidate, setArchiveCandidate] = useState<Supplier | null>(null);
  const [error, setError] = useState("");

  const currentSuppliers = suppliers.filter((supplier) => !supplier.archived);
  const archivedSuppliers = suppliers.filter((supplier) => supplier.archived);
  const visibleSuppliers = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return suppliers
      .filter((supplier) => Boolean(supplier.archived) === archivedView)
      .filter((supplier) => filter === "All suppliers" || supplier.status === filter)
      .filter((supplier) => [supplier.number, supplier.name, supplier.category, supplier.company, supplier.contactName, supplier.location, supplier.email].join(" ").toLocaleLowerCase().includes(needle))
      .sort((a, b) => sortAscending ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name));
  }, [suppliers, query, filter, archivedView, sortAscending]);

  useEffect(() => {
    if (!formOpen && !selected && !archiveCandidate) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setFormOpen(false); setSelected(null); setArchiveCandidate(null); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [formOpen, selected, archiveCandidate]);

  function openCreate() {
    setEditingId(null); setForm({ ...blankForm, number: `SUP-${String(300 + suppliers.length + 1).padStart(4, "0")}` }); setError(""); setFormOpen(true);
  }

  function openEdit(supplier: Supplier) {
    setEditingId(supplier.id);
    setForm({ ...supplier, documents: String(supplier.documents) });
    setSelected(null); setError(""); setFormOpen(true);
  }

  function saveSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = { ...form, number: form.number.trim().toUpperCase(), name: form.name.trim(), category: form.category.trim(), contactName: form.contactName.trim(), email: form.email.trim(), phone: form.phone.trim(), location: form.location.trim(), documents: Number(form.documents) };
    if (!Number.isInteger(clean.documents) || clean.documents < 0) { setError("Enter a valid compliance document count (zero or more)."); return; }
    if (suppliers.some((supplier) => supplier.number.toLowerCase() === clean.number.toLowerCase() && supplier.id !== editingId)) { setError("That supplier ID is already in use. Enter a unique ID."); return; }
    if (editingId) setSuppliers((current) => current.map((supplier) => supplier.id === editingId ? { ...supplier, ...clean } : supplier));
    else setSuppliers((current) => [{ id: crypto.randomUUID(), ...clean }, ...current]);
    setFormOpen(false); setEditingId(null); setForm(blankForm); setError("");
  }

  function archiveSupplier() {
    if (!archiveCandidate) return;
    setSuppliers((current) => current.map((supplier) => supplier.id === archiveCandidate.id ? { ...supplier, archived: true } : supplier));
    setArchiveCandidate(null);
  }

  function restoreSupplier(supplier: Supplier) {
    setSuppliers((current) => current.map((item) => item.id === supplier.id ? { ...item, archived: false } : item));
  }

  const approvedCount = currentSuppliers.filter((supplier) => supplier.status === "Approved").length;
  const pendingCount = currentSuppliers.filter((supplier) => supplier.status === "Pending review").length;
  const documentCount = currentSuppliers.reduce((sum, supplier) => sum + supplier.documents, 0);

  return (
    <div className="hse-suppliers-page">
      <section className="hse-suppliers-heading"><div><div className="hse-companies-eyebrow"><span /> COMPANY WORKSPACE <b>/</b> PROCUREMENT PARTNERS</div><h2>Suppliers</h2><p>Maintain supplier profiles, review qualification and keep compliance documents visible.</p></div><button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={17} /> Add supplier</button></section>

      <section className="hse-company-preview-note" aria-label="Preview data notice"><span className="hse-company-preview-icon"><CircleDot size={16} /></span><div><strong>Preview workspace</strong><span>Example supplier records are shown for review. Changes are temporary until database access is connected.</span></div><span className="hse-company-preview-tag">DEMO DATA</span></section>

      <section className="hse-company-metrics" aria-label="Supplier summary"><article className="hse-company-metric"><div><span>Suppliers</span><i><Truck size={18} /></i></div><strong>{currentSuppliers.length}</strong><small>In the current directory</small></article><article className="hse-company-metric"><div><span>Approved</span><i className="green"><Check size={18} /></i></div><strong>{approvedCount}</strong><small>Qualified to supply</small></article><article className="hse-company-metric"><div><span>Compliance files</span><i className="violet"><FileCheck2 size={18} /></i></div><strong>{documentCount}</strong><small>Recorded across suppliers</small></article><article className="hse-company-metric"><div><span>Pending review</span><i className="amber"><ClipboardCheck size={18} /></i></div><strong>{pendingCount}</strong><small>Awaiting qualification</small></article></section>

      <section className="hse-company-register"><div className="hse-company-register-head"><div><span className="hse-companies-kicker">SUPPLIER REGISTER</span><h3>{archivedView ? "Archived suppliers" : "All suppliers"}</h3><p>Supplier categories, qualification status and company relationships</p></div><button type="button" className={`hse-company-archive-toggle ${archivedView ? "selected" : ""}`} onClick={() => setArchivedView((value) => !value)}><Archive size={15} /> {archivedView ? "View active" : `Archived (${archivedSuppliers.length})`}</button></div>
        <div className="hse-company-filter-row"><div className="hse-company-tabs" role="group" aria-label="Filter suppliers by status">{filters.map((item) => <button type="button" key={item} className={filter === item ? "active" : ""} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}{item === "All suppliers" && <span>{archivedView ? archivedSuppliers.length : currentSuppliers.length}</span>}</button>)}</div><div className="hse-company-tools"><label className="hse-company-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search suppliers…" aria-label="Search suppliers by name, category, company or contact" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={14} /></button>}</label><button type="button" className="hse-company-sort" onClick={() => setSortAscending((value) => !value)} aria-label={`Sort suppliers ${sortAscending ? "A to Z" : "Z to A"}`}><ArrowDownUp size={15} /><span>{sortAscending ? "A to Z" : "Z to A"}</span></button></div></div>

        {visibleSuppliers.length ? <div className="hse-supplier-grid">{visibleSuppliers.map((supplier) => <article className="hse-supplier-card" key={supplier.id}><div className="hse-supplier-card-top"><span className="hse-supplier-avatar"><PackageCheck size={19} /></span><span className={statusClass(supplier.status)}><i />{supplier.status}</span></div><button type="button" className="hse-supplier-card-title" onClick={() => setSelected(supplier)}><strong>{supplier.name}</strong><span>{supplier.number} <b>·</b> {supplier.category}</span></button><div className="hse-supplier-detail-line"><Building2 size={14} />{supplier.company}</div><div className="hse-supplier-detail-line"><MapPin size={14} />{supplier.location}</div><div className="hse-supplier-card-stats"><span><FileCheck2 size={14} /><strong>{supplier.documents}</strong> compliance files</span><span>Valid until <strong>{formatDate(supplier.validUntil)}</strong></span></div><div className="hse-company-card-foot"><span className="hse-supplier-contact"><i>{initials(supplier.contactName)}</i><span><strong>{supplier.contactName}</strong><small>Supplier contact</small></span></span><button type="button" onClick={() => setSelected(supplier)}>View <ArrowUpRight size={14} /></button></div></article>)}</div> : <div className="hse-company-empty"><span><PackageCheck size={22} /></span><h4>{query || filter !== "All suppliers" ? "No suppliers match these filters" : archivedView ? "No archived suppliers" : "Your supplier register is ready"}</h4><p>{query || filter !== "All suppliers" ? "Try another search or clear the status filter." : archivedView ? "Archived suppliers can be restored to the register." : "Add a supplier to track qualification, contacts and compliance records."}</p>{query || filter !== "All suppliers" ? <button type="button" className="hse-company-secondary" onClick={() => { setQuery(""); setFilter("All suppliers"); }}>Clear filters</button> : !archivedView && <button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={15} /> Add supplier</button>}</div>}
        <footer className="hse-company-register-foot"><span>Showing <strong>{visibleSuppliers.length}</strong> {visibleSuppliers.length === 1 ? "supplier" : "suppliers"}</span><span><ShieldCheck size={14} /> Supplier qualification supports safer procurement</span></footer>
      </section>

      <footer className="hse-companies-footer"><span>Safeguard <i>·</i> HSE Management System</span><span><i /> Supplier records are preview data</span></footer>

      {formOpen && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}><section className="hse-company-modal" role="dialog" aria-modal="true" aria-labelledby="hse-supplier-form-title"><header className="hse-company-modal-head"><div><span>SUPPLIER SETUP</span><h3 id="hse-supplier-form-title">{editingId ? "Edit supplier" : "Add a supplier"}</h3><p>Enter supplier details and qualification information.</p></div><button type="button" onClick={() => setFormOpen(false)} aria-label="Close supplier form"><X size={18} /></button></header><form onSubmit={saveSupplier}><div className="hse-company-form-body"><fieldset><legend>Supplier profile</legend><div className="hse-company-form-grid"><label>Supplier ID <span>*</span><input required maxLength={30} value={form.number} onChange={(event) => setForm({ ...form, number: event.target.value.toUpperCase() })} placeholder="SUP-0306" /></label><label>Qualification status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as SupplierStatus })}>{(["Pending review", "Approved", "Suspended"] as SupplierStatus[]).map((status) => <option key={status}>{status}</option>)}</select></label><label className="wide">Supplier name <span>*</span><input required autoFocus maxLength={140} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Registered supplier name" /></label><label>Supply category <span>*</span><input required maxLength={120} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} placeholder="PPE & safety equipment" /></label><label>Compliance documents <span>*</span><input required type="number" min="0" step="1" value={form.documents} onChange={(event) => setForm({ ...form, documents: event.target.value })} /></label><label>Primary company <span>*</span><select required value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })}>{companies.map((company) => <option key={company}>{company}</option>)}</select></label><label>Qualification valid until <input type="date" value={form.validUntil} onChange={(event) => setForm({ ...form, validUntil: event.target.value })} /></label><label className="wide">Business location <span>*</span><input required maxLength={150} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="City, country" /></label></div></fieldset><fieldset><legend>Primary contact</legend><div className="hse-company-form-grid"><label>Contact name <span>*</span><input required maxLength={120} value={form.contactName} onChange={(event) => setForm({ ...form, contactName: event.target.value })} placeholder="Full name" /></label><label>Work email <span>*</span><input type="email" required maxLength={180} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@supplier.com" /></label><label className="wide">Phone number<input type="tel" maxLength={40} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="+971 …" /></label></div></fieldset>{error && <p className="hse-company-form-error" role="alert">{error}</p>}<p className="hse-company-form-hint"><ShieldCheck size={15} /> Qualification status can be supported by the supplier’s HSE and compliance documents.</p></div><footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button type="submit" className="hse-company-primary">{editingId ? <><Check size={15} /> Save changes</> : <><Plus size={15} /> Add supplier</>}</button></footer></form></section></div>}

      {selected && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="hse-company-modal hse-supplier-detail-modal" role="dialog" aria-modal="true" aria-labelledby="hse-supplier-detail-title"><header className="hse-company-modal-head"><div><span>{selected.number}</span><h3 id="hse-supplier-detail-title">{selected.name}</h3><p><PackageCheck size={14} /> {selected.category}</p></div><button type="button" onClick={() => setSelected(null)} aria-label="Close supplier details"><X size={18} /></button></header><div className="hse-company-detail-body"><span className={statusClass(selected.status)}><i />{selected.status}</span><div className="hse-company-detail-grid"><div><span>Primary company</span><strong><Building2 size={15} />{selected.company}</strong></div><div><span>Supply category</span><strong><PackageCheck size={15} />{selected.category}</strong></div><div><span>Qualification valid until</span><strong><ClipboardCheck size={15} />{formatDate(selected.validUntil)}</strong></div><div><span>Compliance documents</span><strong><FileCheck2 size={15} />{selected.documents} files recorded</strong></div><div><span>Business location</span><strong><MapPin size={15} />{selected.location}</strong></div><div><span>Primary contact</span><strong>{selected.contactName}</strong></div><div><span>Work email</span><strong><Mail size={15} />{selected.email}</strong></div><div><span>Phone</span><strong><Phone size={15} />{selected.phone || "Not provided"}</strong></div></div><div className="hse-company-detail-callout"><ShieldCheck size={17} /><span><strong>Supplier qualification</strong>Review current certifications and HSE documentation before approving a supplier for project procurement.</span></div></div><footer className="hse-company-modal-actions"><button type="button" className="hse-company-archive-action" onClick={() => { setArchiveCandidate(selected); setSelected(null); }}><Archive size={15} /> Archive supplier</button><span /><button type="button" className="hse-company-secondary" onClick={() => openEdit(selected)}><Pencil size={14} /> Edit</button><button type="button" className="hse-company-primary" onClick={() => setSelected(null)}>Done</button></footer></section></div>}

      {archiveCandidate && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setArchiveCandidate(null); }}><section className="hse-company-modal hse-company-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="hse-supplier-archive-title"><span><Archive size={19} /></span><h3 id="hse-supplier-archive-title">Archive this supplier?</h3><p><strong>{archiveCandidate.name}</strong> will be removed from the active register. You can restore it later from Archived suppliers.</p><footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setArchiveCandidate(null)}>Keep supplier</button><button type="button" className="hse-company-primary" onClick={archiveSupplier}><Archive size={15} /> Archive supplier</button></footer></section></div>}
    </div>
  );
}
