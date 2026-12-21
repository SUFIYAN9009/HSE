"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  Activity, AlertTriangle, ArrowDownToLine, ArrowRight, BarChart3,
  Bell, Building2, Check, CheckCircle2, ChevronDown, Clock3,
  FileBarChart2, FileText, Filter, LockKeyhole, Search, Settings2, Shield,
  ShieldCheck, SlidersHorizontal, Users, X,
} from "lucide-react";

export type ManagementModuleKey = "Reports" | "Analytics" | "Audit Logs" | "Settings";

type AuditEntry = {
  id: string; time: string; actor: string; role: string; action: string;
  module: string; target: string; project: string; result: "Success" | "Review" | "Blocked";
  details: string;
};

const auditEntries: AuditEntry[] = [
  { id: "AUD-00942", time: "2026-09-23T10:42:00", actor: "Amina Rahman", role: "Project HSE Manager", action: "Updated", module: "Corrective Actions", target: "CA-2026-0062 · Secure cover for open floor penetration", project: "Northstar Medical Centre", result: "Success", details: "Changed status from Open to In progress; target date retained." },
  { id: "AUD-00941", time: "2026-09-23T10:15:00", actor: "Mariam Al Hashimi", role: "Company Administrator", action: "Approved", module: "Documents", target: "DOC-2026-0136 · Project HSE plan", project: "Northstar Medical Centre", result: "Success", details: "Revision 04 approved and released to project workspace." },
  { id: "AUD-00940", time: "2026-09-23T09:58:00", actor: "Daniel Mensah", role: "Site Supervisor", action: "Submitted", module: "Overtime", target: "OT-2026-0086 · Concrete pour shift extension", project: "Northstar Medical Centre", result: "Review", details: "Submitted two additional hours for manager review." },
  { id: "AUD-00939", time: "2026-09-23T09:21:00", actor: "Sara Nasser", role: "HSE Officer", action: "Created", module: "Inspections", target: "INSP-2026-0048 · Weekly site HSE walk-through", project: "Northstar Medical Centre", result: "Success", details: "Scheduled inspection and assigned inspector." },
  { id: "AUD-00938", time: "2026-09-23T08:47:00", actor: "Omar Khalid", role: "Project Supervisor", action: "Viewed", module: "Attendance", target: "ATT-2026-0922-021 · Missing checkout confirmation", project: "Harbour Logistics Phase II", result: "Success", details: "Viewed attendance correction request." },
  { id: "AUD-00937", time: "2026-09-23T08:10:00", actor: "System", role: "Automated process", action: "Flagged", module: "Training", target: "TRN-2026-0084 · First aid certificate renewal", project: "Cedar Heights Residences", result: "Review", details: "Qualification is within the configured renewal reminder period." },
  { id: "AUD-00936", time: "2026-09-22T17:32:00", actor: "Mariam Al Hashimi", role: "Company Administrator", action: "Exported", module: "Reports", target: "Monthly HSE performance report", project: "All projects", result: "Success", details: "Generated report preview for September 2026." },
  { id: "AUD-00935", time: "2026-09-22T16:55:00", actor: "Unknown session", role: "Unauthenticated", action: "Sign-in attempt", module: "Authentication", target: "Company administrator account", project: "Company-wide", result: "Blocked", details: "Sign-in attempt blocked by the configured access policy." },
];

const reportTemplates = [
  { name: "Monthly HSE performance", category: "Executive", description: "Incidents, observations, actions and compliance status", cadence: "Monthly", icon: BarChart3 },
  { name: "Incident and near miss register", category: "Health & Safety", description: "Event classification, severity, investigation and close-out", cadence: "On demand", icon: AlertTriangle },
  { name: "Workforce competence matrix", category: "Workforce", description: "Training completion and qualification expiry by project", cadence: "Weekly", icon: Users },
  { name: "Inspection findings and actions", category: "Assurance", description: "Inspection outcomes, open findings and overdue actions", cadence: "Weekly", icon: CheckCircle2 },
  { name: "Document review status", category: "Governance", description: "Current revisions, approvals and upcoming reviews", cadence: "Monthly", icon: FileText },
  { name: "Attendance and overtime summary", category: "Operations", description: "Presence, hours, exceptions and approval status", cadence: "Daily", icon: Clock3 },
];

const chartSeries = [
  { month: "Apr", incidents: 12, observations: 24, actions: 19 },
  { month: "May", incidents: 10, observations: 31, actions: 22 },
  { month: "Jun", incidents: 8, observations: 35, actions: 25 },
  { month: "Jul", incidents: 11, observations: 38, actions: 28 },
  { month: "Aug", incidents: 7, observations: 42, actions: 32 },
  { month: "Sep", incidents: 6, observations: 47, actions: 36 },
];

const projects = ["All projects", "Northstar Medical Centre", "Harbour Logistics Phase II", "Cedar Heights Residences", "East District Utilities Upgrade"];

function formatAuditTime(value: string) {
  return new Date(value).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function ReportsPage() {
  const [period, setPeriod] = useState("September 2026");
  const [project, setProject] = useState(projects[0]);
  const [category, setCategory] = useState("All reports");
  const [query, setQuery] = useState("");
  const [generated, setGenerated] = useState<string | null>(null);
  const categories = ["All reports", "Executive", "Health & Safety", "Workforce", "Assurance", "Governance", "Operations"];
  const filteredReports = reportTemplates.filter((report) => (category === "All reports" || report.category === category) && `${report.name} ${report.description} ${report.category}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="management-page">
    <section className="management-heading"><div><span className="management-eyebrow"><FileBarChart2 size={14} /> MANAGEMENT / REPORTING</span><h2>Reports</h2><p>Prepare consistent HSE and operations summaries for project and company reviews.</p></div><button type="button" className="management-primary" onClick={() => setGenerated("Custom report setup") }><FileBarChart2 size={16} /> Build a report</button></section>
    <section className="management-banner"><span><ShieldCheck size={17} /></span><div><strong>Report workspace</strong><p>Choose a reporting period, project and report template. Preview figures are illustrative until live data is connected.</p></div><span className="management-demo-tag">PREVIEW DATA</span></section>
    <section className="management-toolbar"><label>Reporting period<select value={period} onChange={(event) => setPeriod(event.target.value)}><option>September 2026</option><option>August 2026</option><option>Q3 2026</option><option>Year to date 2026</option></select><ChevronDown size={14} /></label><label>Project<select value={project} onChange={(event) => setProject(event.target.value)}>{projects.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></label><button type="button" className="management-secondary" onClick={() => setGenerated(`HSE overview · ${period}`)}><Activity size={15} /> Preview HSE overview</button></section>
    <section className="management-metrics"><article><span>Reports available</span><strong>{reportTemplates.length}</strong><small>Reusable report templates</small></article><article><span>Current period</span><strong>{period}</strong><small>Selected reporting window</small></article><article><span>Project scope</span><strong>{project === "All projects" ? "Company-wide" : "1 project"}</strong><small>{project}</small></article><article><span>Scheduled reports</span><strong>3</strong><small>Daily, weekly and monthly</small></article></section>
    <section className="management-panel"><div className="management-panel-heading"><div><span className="management-kicker">REPORT LIBRARY</span><h3>Report templates</h3><p>Select a report to prepare a review-ready preview.</p></div><label className="management-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search templates" aria-label="Search report templates" />{query && <button type="button" aria-label="Clear search" onClick={() => setQuery("")}><X size={13} /></button>}</label></div><div className="management-tabs" role="group" aria-label="Filter report category">{categories.map((item) => <button key={item} type="button" aria-pressed={category === item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div><div className="management-report-list">{filteredReports.map((report) => { const Icon = report.icon; return <article className="management-report-card" key={report.name}><span className="management-report-icon"><Icon size={18} /></span><div><span>{report.category} · {report.cadence}</span><h4>{report.name}</h4><p>{report.description}</p></div><button type="button" onClick={() => setGenerated(report.name)} aria-label={`Prepare ${report.name}`}><span>Prepare</span><ArrowRight size={15} /></button></article>; })}{!filteredReports.length && <div className="management-empty">No report templates match. Try another category or search term.</div>}</div></section>
    {generated && <div className="management-toast" role="status"><CheckCircle2 size={17} /><span><strong>{generated}</strong> preview prepared for {project} · {period}.</span><button type="button" onClick={() => setGenerated(null)} aria-label="Dismiss report notice"><X size={15} /></button></div>}
    <footer className="management-footer">Safeguard · HSE Management System <span>Report previews use illustrative workspace data</span></footer>
  </div>;
}

function AnalyticsPage() {
  const [range, setRange] = useState("Last 6 months");
  const [project, setProject] = useState(projects[0]);
  const visibleSeries = range === "Last 30 days" ? chartSeries.slice(-1) : range === "Last 90 days" ? chartSeries.slice(-3) : chartSeries;
  return <div className="management-page">
    <section className="management-heading"><div><span className="management-eyebrow"><BarChart3 size={14} /> MANAGEMENT / PERFORMANCE</span><h2>Analytics</h2><p>Read trends across safety reporting, action close-out and workforce compliance.</p></div><span className="management-live-chip"><i /> Illustrative preview</span></section>
    <section className="management-banner"><span><Activity size={17} /></span><div><strong>Performance overview</strong><p>Charts help identify changes over time. Connect operational records to populate verified company metrics.</p></div><span className="management-demo-tag">DEMO METRICS</span></section>
    <section className="management-toolbar"><label>Time range<select value={range} onChange={(event) => setRange(event.target.value)}><option>Last 6 months</option><option>Last 90 days</option><option>Last 30 days</option></select><ChevronDown size={14} /></label><label>Project<select value={project} onChange={(event) => setProject(event.target.value)}>{projects.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></label><span className="management-filter-note"><Filter size={14} /> All figures are sample values</span></section>
    <section className="management-metrics"><article><span>Recordable incidents</span><strong>6</strong><small className="management-positive">↓ 14% versus prior period</small></article><article><span>Observations submitted</span><strong>47</strong><small className="management-positive">↑ 12% reporting activity</small></article><article><span>Actions closed on time</span><strong>86%</strong><small>Across the selected scope</small></article><article><span>Training compliance</span><strong>92%</strong><small>Current worker qualifications</small></article></section>
    <section className="management-analytics-grid"><article className="management-panel management-chart-panel"><div className="management-panel-heading"><div><span className="management-kicker">REPORTING TREND</span><h3>Safety activity by month</h3><p>{project} · {range.toLowerCase()}</p></div><span className="management-chart-unit">Records</span></div><div className="management-chart-legend"><span><i className="incident" /> Incidents</span><span><i className="observation" /> Observations</span><span><i className="actions" /> Actions closed</span></div><div className="management-chart" role="img" aria-label="Grouped bar chart comparing incidents, observations and actions closed by month">{visibleSeries.map((item) => <div className="management-chart-group" key={item.month}><div className="management-bars"><i className="incident" style={{ height: `${item.incidents * 1.8}px` }} title={`${item.incidents} incidents`} /><i className="observation" style={{ height: `${item.observations * 1.8}px` }} title={`${item.observations} observations`} /><i className="actions" style={{ height: `${item.actions * 1.8}px` }} title={`${item.actions} actions closed`} /></div><span>{item.month}</span></div>)}</div><div className="management-chart-scale"><span>0</span><span>25</span><span>50</span></div></article>
      <article className="management-panel management-insight-panel"><div className="management-panel-heading"><div><span className="management-kicker">ATTENTION AREAS</span><h3>Signals to review</h3><p>Use these indicators to guide the next review.</p></div><AlertTriangle size={18} /></div><div className="management-insight"><span className="amber"><Clock3 size={16} /></span><div><strong>14 actions are overdue</strong><p>Check ownership and revised completion dates with project leads.</p></div></div><div className="management-insight"><span className="blue"><Shield size={16} /></span><div><strong>8 qualifications need renewal</strong><p>Confirm renewal bookings before assigning safety-critical tasks.</p></div></div><div className="management-insight"><span className="green"><Activity size={16} /></span><div><strong>Reporting participation is rising</strong><p>Observation submissions increased in the selected period.</p></div></div></article>
    </section><footer className="management-footer">Safeguard · HSE Management System <span>Sample metrics are not verified operational results</span></footer>
  </div>;
}

function AuditLogsPage() {
  const [query, setQuery] = useState("");
  const [module, setModule] = useState("All modules");
  const [result, setResult] = useState("All results");
  const [selected, setSelected] = useState<AuditEntry | null>(null);
  const modules = ["All modules", ...Array.from(new Set(auditEntries.map((entry) => entry.module)))];
  const visible = useMemo(() => auditEntries.filter((entry) => (module === "All modules" || entry.module === module) && (result === "All results" || entry.result === result) && `${entry.id} ${entry.actor} ${entry.action} ${entry.module} ${entry.target} ${entry.project}`.toLowerCase().includes(query.trim().toLowerCase())), [module, result, query]);
  function exportVisibleEvents() {
    const columns: (keyof AuditEntry)[] = ["id", "time", "actor", "role", "action", "module", "target", "project", "result", "details"];
    const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const csv = [columns.join(","), ...visible.map((entry) => columns.map((column) => quote(entry[column])).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "safeguard-audit-log-preview.csv";
    link.click();
    URL.revokeObjectURL(url);
  }
  return <div className="management-page">
    <section className="management-heading"><div><span className="management-eyebrow"><Shield size={14} /> MANAGEMENT / ACCOUNTABILITY</span><h2>Audit Logs</h2><p>Review who changed, approved or accessed HSE workspace records.</p></div><button type="button" className="management-secondary" onClick={exportVisibleEvents}><ArrowDownToLine size={15} /> Export visible events</button></section>
    <section className="management-banner"><span><LockKeyhole size={17} /></span><div><strong>Audit trail preview</strong><p>Audit events are shown as an example. Connected production logs should be append-only and access-controlled.</p></div><span className="management-demo-tag">SAMPLE EVENTS</span></section>
    <section className="management-metrics"><article><span>Events shown</span><strong>{auditEntries.length}</strong><small>Current preview page</small></article><article><span>Successful actions</span><strong>{auditEntries.filter((entry) => entry.result === "Success").length}</strong><small>Completed workspace events</small></article><article><span>Need review</span><strong>{auditEntries.filter((entry) => entry.result === "Review").length}</strong><small>Submitted or system flagged</small></article><article><span>Blocked events</span><strong>{auditEntries.filter((entry) => entry.result === "Blocked").length}</strong><small>Access policy response</small></article></section>
    <section className="management-panel"><div className="management-panel-heading"><div><span className="management-kicker">EVENT HISTORY</span><h3>Workspace activity</h3><p>Filter records by module and outcome. Select an event for its detail.</p></div><label className="management-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search audit events" aria-label="Search audit events" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={13} /></button>}</label></div><div className="management-toolbar management-audit-filters"><label>Module<select value={module} onChange={(event) => setModule(event.target.value)}>{modules.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></label><label>Outcome<select value={result} onChange={(event) => setResult(event.target.value)}>{["All results", "Success", "Review", "Blocked"].map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></label><span className="management-filter-note"><SlidersHorizontal size={14} /> Newest first</span></div><div className="management-audit-list">{visible.map((entry) => <button type="button" className="management-audit-row" key={entry.id} onClick={() => setSelected(entry)}><span className={`management-audit-result ${entry.result.toLowerCase()}`}><i /></span><span className="management-audit-main"><strong>{entry.action} · {entry.target}</strong><small>{entry.actor} · {entry.role} · {entry.module}</small></span><span className="management-audit-project">{entry.project}</span><time>{formatAuditTime(entry.time)}</time><ArrowRight size={15} /></button>)}{!visible.length && <div className="management-empty">No audit events match these filters.</div>}</div><footer className="management-list-footer">Showing <strong>{visible.length}</strong> of {auditEntries.length} preview events <span><LockKeyhole size={13} /> Audit records are read-only in this preview</span></footer></section>
    {selected && <div className="management-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="management-modal" role="dialog" aria-modal="true" aria-labelledby="audit-event-title"><header><div><span>{selected.id} · {selected.result}</span><h3 id="audit-event-title">{selected.action} record</h3><p>{formatAuditTime(selected.time)}</p></div><button type="button" onClick={() => setSelected(null)} aria-label="Close audit details"><X size={18} /></button></header><dl><div><dt>Actor</dt><dd>{selected.actor} · {selected.role}</dd></div><div><dt>Module</dt><dd>{selected.module}</dd></div><div><dt>Project</dt><dd>{selected.project}</dd></div><div><dt>Target</dt><dd>{selected.target}</dd></div><div className="wide"><dt>Event details</dt><dd>{selected.details}</dd></div></dl><footer><button type="button" className="management-primary" onClick={() => setSelected(null)}>Done</button></footer></section></div>}
    <footer className="management-footer">Safeguard · HSE Management System <span>Sample audit events · not a production security log</span></footer>
  </div>;
}

function SettingsPage() {
  const [section, setSection] = useState("Company profile");
  const [saved, setSaved] = useState(false);
  const [companyName, setCompanyName] = useState("Acme Construction");
  const [timezone, setTimezone] = useState("Asia/Dubai (UTC+04:00)");
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [weeklySummary, setWeeklySummary] = useState(true);
  const [approvalAlerts, setApprovalAlerts] = useState(true);
  const [mfa, setMfa] = useState(true);
  const [sessionTimeout, setSessionTimeout] = useState("30 minutes");
  const [retention, setRetention] = useState("7 years");
  const sections = ["Company profile", "Users & permissions", "Notifications", "Security & retention"];
  const save = () => { setSaved(true); window.setTimeout(() => setSaved(false), 3500); };
  return <div className="management-page">
    <section className="management-heading"><div><span className="management-eyebrow"><Settings2 size={14} /> MANAGEMENT / WORKSPACE</span><h2>Settings</h2><p>Manage workspace preferences, access defaults and notification behavior.</p></div><button type="button" className="management-primary" onClick={save}><Check size={16} /> Save settings</button></section>
    <section className="management-banner"><span><ShieldCheck size={17} /></span><div><strong>Company workspace settings</strong><p>Changes in this frontend preview are held in the current page only. Production settings require authenticated database permissions.</p></div><span className="management-demo-tag">LOCAL PREVIEW</span></section>
    <div className="management-settings-layout"><nav className="management-settings-nav" aria-label="Settings sections">{sections.map((item, index) => { const icons = [Building2, Users, Bell, LockKeyhole]; const Icon = icons[index]; return <button key={item} type="button" className={section === item ? "active" : ""} aria-current={section === item ? "page" : undefined} onClick={() => setSection(item)}><Icon size={16} />{item}<ArrowRight size={14} /></button>; })}<div className="management-settings-nav-note"><LockKeyhole size={15} /><span>Workspace settings are limited to authorized administrators.</span></div></nav>
      <section className="management-settings-panel"><div className="management-panel-heading"><div><span className="management-kicker">CONFIGURATION</span><h3>{section}</h3><p>Review these defaults for the company workspace.</p></div></div>
        {section === "Company profile" && <div className="management-settings-fields"><label>Company name<input value={companyName} onChange={(event) => setCompanyName(event.target.value)} /></label><label>Default timezone<select value={timezone} onChange={(event) => setTimezone(event.target.value)}><option>Asia/Dubai (UTC+04:00)</option><option>Asia/Riyadh (UTC+03:00)</option><option>Europe/London (UTC+00:00)</option></select></label><label>Default date format<select defaultValue="DD MMM YYYY"><option>DD MMM YYYY</option><option>YYYY-MM-DD</option><option>MM/DD/YYYY</option></select></label><label>Default language<select defaultValue="English"><option>English</option><option>Arabic</option></select></label><div className="management-setting-info"><Building2 size={16} /><span>Company-wide defaults apply to new projects unless a project administrator sets a local preference.</span></div></div>}
        {section === "Users & permissions" && <div className="management-permission-list"><div className="management-permission-row"><span className="management-role-icon"><ShieldCheck size={16} /></span><div><strong>Company Administrator</strong><p>Manage company settings, users, projects and all HSE records.</p></div><span>Full access</span></div><div className="management-permission-row"><span className="management-role-icon"><Users size={16} /></span><div><strong>Project HSE Manager</strong><p>Manage HSE records and assigned workforce within authorized projects.</p></div><span>Project scope</span></div><div className="management-permission-row"><span className="management-role-icon"><FileText size={16} /></span><div><strong>Supervisor / Reporter</strong><p>Submit assigned records and review items permitted for the role.</p></div><span>Limited access</span></div><div className="management-setting-info"><LockKeyhole size={16} /><span>Assign users and projects from the Users & permissions area after authentication is connected.</span></div></div>}
        {section === "Notifications" && <div className="management-toggle-list"><ToggleRow icon={<Bell size={16} />} title="Email notifications" text="Send account and assigned-action notices to a verified email address." checked={emailAlerts} onChange={setEmailAlerts} /><ToggleRow icon={<CheckCircle2 size={16} />} title="Approval updates" text="Notify requesters when an approval is submitted, returned or decided." checked={approvalAlerts} onChange={setApprovalAlerts} /><ToggleRow icon={<BarChart3 size={16} />} title="Weekly HSE summary" text="Prepare a weekly digest of incidents, inspections and open actions." checked={weeklySummary} onChange={setWeeklySummary} /></div>}
        {section === "Security & retention" && <div className="management-settings-fields"><label>Multi-factor authentication<select value={mfa ? "Required for administrators" : "Optional"} onChange={(event) => setMfa(event.target.value === "Required for administrators")}><option>Required for administrators</option><option>Optional</option></select></label><label>Session idle timeout<select value={sessionTimeout} onChange={(event) => setSessionTimeout(event.target.value)}><option>15 minutes</option><option>30 minutes</option><option>60 minutes</option></select></label><label>Record retention period<select value={retention} onChange={(event) => setRetention(event.target.value)}><option>3 years</option><option>5 years</option><option>7 years</option><option>10 years</option></select></label><div className="management-setting-info"><LockKeyhole size={16} /><span>Retention must follow applicable legal, client and company requirements. Confirm the approved schedule before production configuration.</span></div></div>}
        <footer className="management-settings-actions"><span>{saved ? <><CheckCircle2 size={15} /> Settings saved for this preview session</> : "Changes apply to this preview page only"}</span><button type="button" className="management-primary" onClick={save}><Check size={15} /> Save changes</button></footer>
      </section>
    </div><footer className="management-footer">Safeguard · HSE Management System <span>Configuration preview · database connection pending</span></footer>
  </div>;
}

function ToggleRow({ icon, title, text, checked, onChange }: { icon: ReactNode; title: string; text: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <div className="management-toggle-row"><span className="management-role-icon">{icon}</span><div><strong>{title}</strong><p>{text}</p></div><button type="button" role="switch" aria-checked={checked} aria-label={title} className={`management-switch ${checked ? "on" : ""}`} onClick={() => onChange(!checked)}><i /></button></div>;
}

export default function ManagementPage({ module }: { module: ManagementModuleKey }) {
  if (module === "Reports") return <ReportsPage />;
  if (module === "Analytics") return <AnalyticsPage />;
  if (module === "Audit Logs") return <AuditLogsPage />;
  return <SettingsPage />;
}
