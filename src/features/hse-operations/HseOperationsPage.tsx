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
  Clock3,
  FileText,
  BookOpen,
  FileWarning,
  FolderKanban,
  GraduationCap,
  MapPin,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserRound,
  Users,
  Wrench,
  X,
} from "lucide-react";

export type HseModuleKey = "Inspections" | "Toolbox Talks" | "OJT & Training" | "Investigations" | "Corrective Actions" | "Non-Conformance" | "Documents" | "Inductions" | "Attendance" | "Shifts" | "Overtime" | "Approvals";
type Priority = "Low" | "Medium" | "High" | "Critical";
type FieldType = "text" | "number" | "date" | "select";
type ExtraField = { key: string; label: string; type: FieldType; placeholder?: string; options?: string[]; wide?: boolean };
type ModuleConfig = {
  icon: typeof ClipboardCheck;
  eyebrow: string;
  description: string;
  noun: string;
  plural: string;
  referencePrefix: string;
  dateLabel: string;
  categoryLabel: string;
  categories: string[];
  statuses: string[];
  completeStatus: string;
  metricFocus: string;
  metricHigh: string;
  ownerLabel: string;
  extraFields: ExtraField[];
  detailTitleLabel: string;
  detailTextLabel: string;
  actionLabel: string;
  samples: Omit<OperationalRecord, "archived">[];
};
type OperationalRecord = {
  id: string;
  reference: string;
  title: string;
  category: string;
  company: string;
  project: string;
  location: string;
  date: string;
  dueDate: string;
  owner: string;
  status: string;
  priority: Priority;
  description: string;
  action: string;
  extra: Record<string, string>;
  archived?: boolean;
};
type RecordForm = Omit<OperationalRecord, "id" | "archived">;
type ModuleFilter = "All records" | string;

const companies = ["Acme Construction", "Northstar Health Group", "Harbour Industrial Co.", "Cedar Development", "Al Noor Education"];
const projectsByCompany: Record<string, string[]> = {
  "Acme Construction": ["Northstar Medical Centre", "East District Utilities Upgrade", "Company-wide"],
  "Northstar Health Group": ["Northstar Medical Centre", "Company-wide"],
  "Harbour Industrial Co.": ["Harbour Logistics Phase II", "Company-wide"],
  "Cedar Development": ["Cedar Heights Residences", "Company-wide"],
  "Al Noor Education": ["Al Noor School Extension", "Company-wide"],
};
const priorities: Priority[] = ["Low", "Medium", "High", "Critical"];

const moduleConfigs: Record<HseModuleKey, ModuleConfig> = {
  Inspections: {
    icon: ClipboardCheck, eyebrow: "HEALTH & SAFETY / ASSURANCE", description: "Plan site checks, record findings and track inspection actions to completion.", noun: "Inspection", plural: "inspections", referencePrefix: "INSP-2026-", dateLabel: "Inspection date", categoryLabel: "Inspection type", categories: ["Routine site", "Equipment", "Environmental", "Fire & emergency", "Welfare", "Work at height"], statuses: ["Scheduled", "In progress", "Findings open", "Completed"], completeStatus: "Completed", metricFocus: "Scheduled", metricHigh: "High risk findings", ownerLabel: "Inspector", extraFields: [{ key: "checklist", label: "Checklist / standard", type: "text", placeholder: "Site HSE checklist" }, { key: "score", label: "Completion score (%)", type: "number", placeholder: "0–100" }], detailTitleLabel: "Inspection scope", detailTextLabel: "Inspection notes", actionLabel: "Findings / actions",
    samples: [
      { id: "insp-01", reference: "INSP-2026-0048", title: "Weekly site HSE walk-through", category: "Routine site", company: "Acme Construction", project: "Northstar Medical Centre", location: "Tower A · all active levels", date: "2026-09-22", dueDate: "2026-09-22", owner: "Amina Rahman", status: "Scheduled", priority: "Medium", description: "Review housekeeping, access routes, edge protection, permits and workforce welfare across the active work areas.", action: "Record findings, assign an owner and agree target dates before closing the inspection.", extra: { checklist: "Project HSE walk-through v3", score: "" } },
      { id: "insp-02", reference: "INSP-2026-0047", title: "Lifting equipment and rigging check", category: "Equipment", company: "Harbour Industrial Co.", project: "Harbour Logistics Phase II", location: "Laydown yard · Zone B", date: "2026-09-19", dueDate: "2026-09-20", owner: "Daniel Mensah", status: "Findings open", priority: "High", description: "Check current certification, visual condition, tagging and storage of lifting accessories in the laydown yard.", action: "Quarantine two items with unreadable identification and verify the current register.", extra: { checklist: "Lifting gear register", score: "82" } },
      { id: "insp-03", reference: "INSP-2026-0044", title: "Fire point and emergency access review", category: "Fire & emergency", company: "Cedar Development", project: "Cedar Heights Residences", location: "Block C · ground floor", date: "2026-09-15", dueDate: "2026-09-16", owner: "Sara Nasser", status: "Completed", priority: "Low", description: "Check extinguisher access, fire point signage, alarm call point visibility and emergency route clearance.", action: "Moved stored materials away from the fire point and rechecked the exit route.", extra: { checklist: "Emergency readiness checklist", score: "96" } },
    ],
  },
  "Toolbox Talks": {
    icon: Users, eyebrow: "HEALTH & SAFETY / CREW ENGAGEMENT", description: "Schedule briefings, capture attendance and share the safety topic covered with each crew.", noun: "Toolbox talk", plural: "toolbox talks", referencePrefix: "TBT-2026-", dateLabel: "Talk date & time", categoryLabel: "Topic area", categories: ["Working at height", "Manual handling", "Plant & traffic", "PPE", "Emergency response", "Housekeeping", "Permit to work"], statuses: ["Scheduled", "Delivered", "Follow-up assigned"], completeStatus: "Delivered", metricFocus: "Scheduled", metricHigh: "Follow-ups", ownerLabel: "Presenter", extraFields: [{ key: "presenter", label: "Presenter", type: "text", placeholder: "Presenter name" }, { key: "attendees", label: "Attendee count", type: "number", placeholder: "0" }, { key: "duration", label: "Duration (minutes)", type: "number", placeholder: "15" }], detailTitleLabel: "Talk topic", detailTextLabel: "Discussion notes", actionLabel: "Key takeaways / follow-up",
    samples: [
      { id: "tbt-01", reference: "TBT-2026-0036", title: "Safe access around mobile plant", category: "Plant & traffic", company: "Acme Construction", project: "Northstar Medical Centre", location: "Tower B · morning briefing area", date: "2026-09-22T06:45", dueDate: "2026-09-22", owner: "Amina Rahman", status: "Scheduled", priority: "High", description: "Brief the crew on pedestrian segregation, reversing controls, banksman signals and stopping work when routes are unclear.", action: "Capture attendance and confirm the revised delivery route is understood by the affected crews.", extra: { presenter: "Amina Rahman", attendees: "24", duration: "15" } },
      { id: "tbt-02", reference: "TBT-2026-0035", title: "Hand safety and pinch points", category: "Manual handling", company: "Harbour Industrial Co.", project: "Harbour Logistics Phase II", location: "Workshop · west bay", date: "2026-09-19T07:00", dueDate: "2026-09-19", owner: "Daniel Mensah", status: "Delivered", priority: "Medium", description: "Discuss hand placement, load stability, gloves and team lifting before handling steel sections and components.", action: "Crew repeated the lift plan and identified pinch points on the task setup.", extra: { presenter: "Daniel Mensah", attendees: "18", duration: "12" } },
      { id: "tbt-03", reference: "TBT-2026-0032", title: "Emergency response and muster points", category: "Emergency response", company: "Cedar Development", project: "Cedar Heights Residences", location: "Block C · muster point", date: "2026-09-16T06:50", dueDate: "2026-09-16", owner: "Sara Nasser", status: "Follow-up assigned", priority: "Medium", description: "Review alarm response, evacuation routes, assembly points and the process for reporting an unaccounted person.", action: "Post updated muster point signs at two subcontractor work areas.", extra: { presenter: "Sara Nasser", attendees: "31", duration: "18" } },
    ],
  },
  "OJT & Training": {
    icon: GraduationCap, eyebrow: "HEALTH & SAFETY / COMPETENCE", description: "Track onboarding, on-the-job coaching, course completion and qualification expiry.", noun: "Training record", plural: "training records", referencePrefix: "TRN-2026-", dateLabel: "Training date", categoryLabel: "Training type", categories: ["Induction", "Task-specific", "Equipment competency", "Emergency response", "Refresher", "On-the-job coaching"], statuses: ["Scheduled", "In progress", "Completed", "Expiring"], completeStatus: "Completed", metricFocus: "Scheduled", metricHigh: "Expiring records", ownerLabel: "Trainer / coach", extraFields: [{ key: "course", label: "Course / skill", type: "text", placeholder: "Course or skill name" }, { key: "learner", label: "Learner", type: "text", placeholder: "Employee name" }, { key: "expiry", label: "Qualification expiry", type: "date" }], detailTitleLabel: "Training / skill", detailTextLabel: "Learning record", actionLabel: "Assessment / next step",
    samples: [
      { id: "trn-01", reference: "TRN-2026-0091", title: "MEWP operator familiarization", category: "Equipment competency", company: "Acme Construction", project: "Northstar Medical Centre", location: "South access road", date: "2026-09-23", dueDate: "2026-09-23", owner: "Amina Rahman", status: "Scheduled", priority: "High", description: "Practical familiarization covering pre-use checks, safe operating zone, emergency lowering and site-specific traffic controls.", action: "Complete a supervised practical assessment before assigning independent operation.", extra: { course: "MEWP familiarization", learner: "Musa Ali", expiry: "2027-09-23" } },
      { id: "trn-02", reference: "TRN-2026-0089", title: "New starter HSE induction", category: "Induction", company: "Harbour Industrial Co.", project: "Harbour Logistics Phase II", location: "Site training room", date: "2026-09-20", dueDate: "2026-09-20", owner: "Daniel Mensah", status: "Completed", priority: "Medium", description: "Project rules, emergency response, reporting routes, PPE requirements and restricted work areas for new site personnel.", action: "Induction acknowledged and attendance recorded for the learner.", extra: { course: "Project HSE induction", learner: "Ibrahim Saleh", expiry: "" } },
      { id: "trn-03", reference: "TRN-2026-0084", title: "First aid certificate renewal", category: "Refresher", company: "Cedar Development", project: "Cedar Heights Residences", location: "Training centre · Sharjah", date: "2026-09-18", dueDate: "2026-09-18", owner: "Sara Nasser", status: "Expiring", priority: "High", description: "Renewal evidence is required for the designated first aid responder before the current qualification reaches expiry.", action: "Book renewal session and upload current evidence to the employee training record.", extra: { course: "Emergency first aid", learner: "Sara Nasser", expiry: "2026-10-01" } },
    ],
  },
  Investigations: {
    icon: ShieldAlert, eyebrow: "HEALTH & SAFETY / LEARNING REVIEW", description: "Coordinate evidence, causal analysis and recommendations following safety events.", noun: "Investigation", plural: "investigations", referencePrefix: "INV-2026-", dateLabel: "Event date", categoryLabel: "Investigation type", categories: ["Injury", "Property damage", "Environmental", "High-potential event", "Vehicle / plant", "Other"], statuses: ["Open", "Evidence review", "Findings", "Closed"], completeStatus: "Closed", metricFocus: "Open", metricHigh: "High priority cases", ownerLabel: "Lead investigator", extraFields: [{ key: "eventRef", label: "Linked event reference", type: "text", placeholder: "Incident reference" }, { key: "cause", label: "Primary cause area", type: "select", options: ["People / competency", "Procedure / planning", "Equipment / maintenance", "Environment / conditions", "Management system"] }], detailTitleLabel: "Investigation scope", detailTextLabel: "Known facts / findings", actionLabel: "Recommendations",
    samples: [
      { id: "inv-01", reference: "INV-2026-0024", title: "Electrical flash at temporary board", category: "High-potential event", company: "Cedar Development", project: "Cedar Heights Residences", location: "Temporary power room", date: "2026-09-12", dueDate: "2026-09-25", owner: "Omar Khalid", status: "Evidence review", priority: "Critical", description: "Establish the work sequence, isolation state, equipment condition and competence checks associated with the electrical flash.", action: "Review photographs, isolation records, witness statements and competent-person inspection findings.", extra: { eventRef: "INC-2026-0134", cause: "Equipment / maintenance" } },
      { id: "inv-02", reference: "INV-2026-0022", title: "Hand injury during rebar handling", category: "Injury", company: "Acme Construction", project: "Northstar Medical Centre", location: "Tower B · Level 04", date: "2026-09-18", dueDate: "2026-09-24", owner: "Amina Rahman", status: "Open", priority: "High", description: "Review the handling method, task planning, hand protection and work area conditions related to the first-aid injury.", action: "Interview the crew and supervisor; compare the task risk assessment with the field conditions.", extra: { eventRef: "INC-2026-0142", cause: "Procedure / planning" } },
      { id: "inv-03", reference: "INV-2026-0019", title: "Hydraulic oil spill response review", category: "Environmental", company: "Acme Construction", project: "East District Utilities Upgrade", location: "Utility corridor", date: "2026-09-14", dueDate: "2026-09-19", owner: "Leila Haddad", status: "Closed", priority: "Low", description: "Confirm release volume, containment effectiveness, waste handling and any prevention opportunities.", action: "Spill response was effective; update the equipment inspection frequency for mobile plant.", extra: { eventRef: "INC-2026-0136", cause: "Equipment / maintenance" } },
    ],
  },
  "Corrective Actions": {
    icon: Wrench, eyebrow: "HEALTH & SAFETY / ACTION CONTROL", description: "Assign accountable owners, due dates and verification for findings from HSE activity.", noun: "Corrective action", plural: "corrective actions", referencePrefix: "CA-2026-", dateLabel: "Action raised", categoryLabel: "Action source", categories: ["Inspection finding", "Incident investigation", "Safety observation", "Audit finding", "Risk assessment", "Other"], statuses: ["Open", "In progress", "Verification", "Closed"], completeStatus: "Closed", metricFocus: "Open", metricHigh: "High priority actions", ownerLabel: "Action owner", extraFields: [{ key: "sourceRef", label: "Source reference", type: "text", placeholder: "Inspection / incident reference" }, { key: "verification", label: "Verification method", type: "select", options: ["Site recheck", "Document review", "Photo evidence", "Competent person sign-off"] }], detailTitleLabel: "Action summary", detailTextLabel: "Issue / cause", actionLabel: "Required control",
    samples: [
      { id: "ca-01", reference: "CA-2026-0062", title: "Secure cover for open floor penetration", category: "Safety observation", company: "Acme Construction", project: "Northstar Medical Centre", location: "Tower A · Level 05", date: "2026-09-18", dueDate: "2026-09-22", owner: "Amina Rahman", status: "In progress", priority: "Critical", description: "An uncovered floor penetration creates a fall risk in an active work area.", action: "Install and secure a load-rated cover, label it and confirm the floor-opening register is updated.", extra: { sourceRef: "SO-2026-0111", verification: "Site recheck" } },
      { id: "ca-02", reference: "CA-2026-0060", title: "Reinstate clear pedestrian route", category: "Safety observation", company: "Acme Construction", project: "East District Utilities Upgrade", location: "Welfare block · east exit", date: "2026-09-15", dueDate: "2026-09-20", owner: "Omar Khalid", status: "Verification", priority: "High", description: "Stored pallets narrowed the marked emergency access route.", action: "Remove stored materials, mark a no-storage zone and record the route clearance check.", extra: { sourceRef: "SO-2026-0104", verification: "Photo evidence" } },
      { id: "ca-03", reference: "CA-2026-0057", title: "Replace damaged lifting gear labels", category: "Inspection finding", company: "Harbour Industrial Co.", project: "Harbour Logistics Phase II", location: "Laydown yard · Zone B", date: "2026-09-19", dueDate: "2026-09-23", owner: "Daniel Mensah", status: "Open", priority: "High", description: "Two lifting items have unreadable identification and cannot be confirmed against the current register.", action: "Keep items quarantined until competent inspection and identification records are complete.", extra: { sourceRef: "INSP-2026-0047", verification: "Competent person sign-off" } },
    ],
  },
  "Non-Conformance": {
    icon: FileWarning, eyebrow: "HEALTH & SAFETY / COMPLIANCE CONTROL", description: "Register deviations from requirements, contain risk and track corrective response to verification.", noun: "Non-conformance", plural: "non-conformances", referencePrefix: "NC-2026-", dateLabel: "Raised date", categoryLabel: "Requirement area", categories: ["Legal / regulatory", "Project procedure", "Permit to work", "Equipment standard", "Environmental requirement", "Client requirement"], statuses: ["Open", "Containment", "Corrective action", "Closed"], completeStatus: "Closed", metricFocus: "Open", metricHigh: "Major findings", ownerLabel: "NC owner", extraFields: [{ key: "requirement", label: "Requirement / clause", type: "text", placeholder: "Procedure or clause reference" }, { key: "classification", label: "Classification", type: "select", options: ["Minor", "Major", "Critical"] }], detailTitleLabel: "Non-conformance statement", detailTextLabel: "Evidence / details", actionLabel: "Containment / corrective response",
    samples: [
      { id: "nc-01", reference: "NC-2026-0018", title: "Expired inspection certificate on lifting accessory", category: "Equipment standard", company: "Harbour Industrial Co.", project: "Harbour Logistics Phase II", location: "Laydown yard · Zone B", date: "2026-09-19", dueDate: "2026-09-23", owner: "Daniel Mensah", status: "Containment", priority: "Critical", description: "A lifting accessory was present in the available-for-use rack with an expired examination certificate.", action: "Keep the item quarantined; review the inspection register and verify the full accessory set before release.", extra: { requirement: "Lifting equipment control procedure · 6.2", classification: "Major" } },
      { id: "nc-02", reference: "NC-2026-0016", title: "Emergency route obstructed by stored materials", category: "Project procedure", company: "Acme Construction", project: "East District Utilities Upgrade", location: "Welfare block · east exit", date: "2026-09-15", dueDate: "2026-09-20", owner: "Omar Khalid", status: "Corrective action", priority: "High", description: "The designated emergency route did not meet the minimum clear width required by the project emergency plan.", action: "Clear route, establish marked no-storage boundary and include it in the daily area check.", extra: { requirement: "Emergency plan · section 4.1", classification: "Major" } },
      { id: "nc-03", reference: "NC-2026-0013", title: "Waste transfer documentation incomplete", category: "Environmental requirement", company: "Cedar Development", project: "Cedar Heights Residences", location: "Waste holding area", date: "2026-09-11", dueDate: "2026-09-17", owner: "Sara Nasser", status: "Closed", priority: "Medium", description: "A recent waste movement record did not include the final receiving-facility confirmation.", action: "Obtained the receiving record and updated the transfer log review checklist.", extra: { requirement: "Waste control procedure · 5.4", classification: "Minor" } },
    ],
  },
  Documents: {
    icon: FileText, eyebrow: "OPERATIONS / CONTROLLED INFORMATION", description: "Manage project documents, revision status, reviews and distribution to the right teams.", noun: "Document", plural: "documents", referencePrefix: "DOC-2026-", dateLabel: "Review date", categoryLabel: "Document type", categories: ["Policy", "Procedure", "Risk assessment", "Method statement", "Permit", "Form / checklist", "Plan"], statuses: ["Draft", "In review", "Approved", "Revision due", "Superseded"], completeStatus: "Approved", metricFocus: "In review", metricHigh: "Revision due", ownerLabel: "Document owner", extraFields: [{ key: "revision", label: "Revision", type: "text", placeholder: "e.g. Rev 03" }, { key: "approver", label: "Approver", type: "text", placeholder: "Approver name" }, { key: "reviewDate", label: "Next review date", type: "date" }], detailTitleLabel: "Document title", detailTextLabel: "Purpose / scope", actionLabel: "Distribution / change notes",
    samples: [
      { id: "doc-01", reference: "DOC-2026-0142", title: "Project emergency response plan", category: "Plan", company: "Acme Construction", project: "Northstar Medical Centre", location: "All work areas", date: "2026-09-18", dueDate: "2026-10-18", owner: "Amina Rahman", status: "In review", priority: "High", description: "Current project emergency arrangements, contacts, evacuation routes and muster point responsibilities.", action: "Review updated floor plans with the project manager and distribute the approved revision to supervisors.", extra: { revision: "Rev 04", approver: "Project Director", reviewDate: "2026-10-18" } },
      { id: "doc-02", reference: "DOC-2026-0138", title: "Lifting operations procedure", category: "Procedure", company: "Harbour Industrial Co.", project: "Harbour Logistics Phase II", location: "Lifting operations", date: "2026-08-12", dueDate: "2026-09-30", owner: "Daniel Mensah", status: "Revision due", priority: "High", description: "Defines lift planning, equipment checks, role competency and exclusion zone controls.", action: "Update references to the new lifting equipment register and brief appointed persons.", extra: { revision: "Rev 02", approver: "Operations Manager", reviewDate: "2026-09-30" } },
    ],
  },
  Inductions: {
    icon: BookOpen, eyebrow: "OPERATIONS / SITE ACCESS", description: "Track workforce induction completion, acknowledgements and access readiness by project.", noun: "Induction", plural: "inductions", referencePrefix: "IND-2026-", dateLabel: "Induction date", categoryLabel: "Induction type", categories: ["Employee onboarding", "Contractor site induction", "Visitor briefing", "Refresher", "Project transfer"], statuses: ["Scheduled", "In progress", "Completed", "Expired", "No show"], completeStatus: "Completed", metricFocus: "Scheduled", metricHigh: "Expired", ownerLabel: "Induction lead", extraFields: [{ key: "person", label: "Worker / visitor", type: "text", placeholder: "Full name" }, { key: "employer", label: "Employer", type: "text", placeholder: "Company name" }, { key: "validUntil", label: "Valid until", type: "date" }], detailTitleLabel: "Induction session", detailTextLabel: "Topics / notes", actionLabel: "Acknowledgement / follow-up",
    samples: [
      { id: "ind-01", reference: "IND-2026-0318", title: "New contractor site induction", category: "Contractor site induction", company: "Acme Construction", project: "Northstar Medical Centre", location: "Site induction room", date: "2026-09-23", dueDate: "2026-09-23", owner: "Amina Rahman", status: "Scheduled", priority: "Medium", description: "Site access, emergency response, PPE, permits, restricted areas and reporting expectations.", action: "Confirm identity and employer details, complete briefing and capture signed acknowledgement.", extra: { person: "Musa Ali", employer: "Gulf Access Services", validUntil: "2027-09-23" } },
      { id: "ind-02", reference: "IND-2026-0309", title: "Project transfer briefing", category: "Project transfer", company: "Cedar Development", project: "Cedar Heights Residences", location: "Block C", date: "2026-09-16", dueDate: "2027-09-16", owner: "Sara Nasser", status: "Completed", priority: "Low", description: "Personnel transferred from another project completed the local emergency and site risk briefing.", action: "Acknowledgement stored against the worker access record.", extra: { person: "Nadia Saeed", employer: "Cedar Development", validUntil: "2027-09-16" } },
    ],
  },
  Attendance: {
    icon: Clock3, eyebrow: "OPERATIONS / WORKFORCE RECORDS", description: "Review daily workforce presence, hours, project allocation and missing check-ins.", noun: "Attendance record", plural: "attendance records", referencePrefix: "ATT-2026-", dateLabel: "Attendance date", categoryLabel: "Attendance type", categories: ["Site check-in", "Site check-out", "Daily attendance", "Absence", "Correction request"], statuses: ["Present", "Late", "Absent", "On leave", "Review required"], completeStatus: "Present", metricFocus: "Review required", metricHigh: "Absent", ownerLabel: "Recorded by", extraFields: [{ key: "person", label: "Employee / worker", type: "text", placeholder: "Full name" }, { key: "checkIn", label: "Check-in time", type: "text", placeholder: "06:45" }, { key: "checkOut", label: "Check-out time", type: "text", placeholder: "16:30" }], detailTitleLabel: "Attendance entry", detailTextLabel: "Attendance notes", actionLabel: "Review / correction notes",
    samples: [
      { id: "att-01", reference: "ATT-2026-0922-018", title: "Daily workforce attendance · Tower A", category: "Daily attendance", company: "Acme Construction", project: "Northstar Medical Centre", location: "Tower A access point", date: "2026-09-22", dueDate: "2026-09-22", owner: "Amina Rahman", status: "Present", priority: "Low", description: "Daily muster count reconciled against assigned workforce and site access log.", action: "Record confirmed crew count and escalate any unaccounted worker to the supervisor.", extra: { person: "Tower A workforce (86)", checkIn: "06:30", checkOut: "16:30" } },
      { id: "att-02", reference: "ATT-2026-0922-021", title: "Missing checkout confirmation", category: "Correction request", company: "Harbour Industrial Co.", project: "Harbour Logistics Phase II", location: "Gate 2", date: "2026-09-22", dueDate: "2026-09-23", owner: "Daniel Mensah", status: "Review required", priority: "Medium", description: "A worker has no recorded checkout event at the end of the shift; presence and safe departure need confirmation.", action: "Confirm with line supervisor and correct the attendance record with an audit note.", extra: { person: "Ibrahim Saleh", checkIn: "06:52", checkOut: "" } },
    ],
  },
  Shifts: {
    icon: CalendarDays, eyebrow: "OPERATIONS / SHIFT PLANNING", description: "Plan workforce coverage, shift assignments, handovers and rest periods across projects.", noun: "Shift", plural: "shifts", referencePrefix: "SHF-2026-", dateLabel: "Shift date", categoryLabel: "Shift type", categories: ["Day shift", "Night shift", "Weekend", "Split shift", "On call"], statuses: ["Planned", "Confirmed", "In progress", "Handed over", "Cancelled"], completeStatus: "Handed over", metricFocus: "Planned", metricHigh: "Coverage gaps", ownerLabel: "Shift supervisor", extraFields: [{ key: "team", label: "Team / crew", type: "text", placeholder: "Crew name" }, { key: "start", label: "Shift start", type: "text", placeholder: "06:00" }, { key: "end", label: "Shift end", type: "text", placeholder: "18:00" }], detailTitleLabel: "Shift assignment", detailTextLabel: "Coverage / handover notes", actionLabel: "Handover actions",
    samples: [
      { id: "shf-01", reference: "SHF-2026-0923-A", title: "Tower B day crew coverage", category: "Day shift", company: "Acme Construction", project: "Northstar Medical Centre", location: "Tower B", date: "2026-09-23", dueDate: "2026-09-23", owner: "Amina Rahman", status: "Confirmed", priority: "Medium", description: "Day crew assignment covering concrete works, access routes, plant movements and emergency response roles.", action: "Conduct toolbox handover at shift start and confirm relief coverage before demobilization.", extra: { team: "Tower B civil crew (32)", start: "06:00", end: "18:00" } },
      { id: "shf-02", reference: "SHF-2026-0923-N", title: "Night shift utilities works", category: "Night shift", company: "Acme Construction", project: "East District Utilities Upgrade", location: "Utility corridor · Zone 4", date: "2026-09-23", dueDate: "2026-09-23", owner: "Omar Khalid", status: "Planned", priority: "High", description: "Night crew schedule for utility tie-in with lighting, traffic diversion and standby arrangements.", action: "Verify lighting inspection and permit handover before crew mobilization.", extra: { team: "Utilities crew (14)", start: "18:00", end: "06:00" } },
    ],
  },
  Overtime: {
    icon: Clock3, eyebrow: "OPERATIONS / HOURS CONTROL", description: "Record additional hours, fatigue considerations and approval decisions for project staff.", noun: "Overtime request", plural: "overtime requests", referencePrefix: "OT-2026-", dateLabel: "Work date", categoryLabel: "Overtime reason", categories: ["Critical work", "Shift extension", "Emergency response", "Weekend work", "Handover coverage"], statuses: ["Draft", "Submitted", "Approved", "Declined", "Completed"], completeStatus: "Completed", metricFocus: "Submitted", metricHigh: "Hours requested", ownerLabel: "Requested by", extraFields: [{ key: "person", label: "Worker", type: "text", placeholder: "Full name" }, { key: "hours", label: "Additional hours", type: "number", placeholder: "2" }, { key: "approver", label: "Approver", type: "text", placeholder: "Manager name" }], detailTitleLabel: "Overtime request", detailTextLabel: "Reason / fatigue check", actionLabel: "Approval conditions / outcome",
    samples: [
      { id: "ot-01", reference: "OT-2026-0086", title: "Concrete pour shift extension", category: "Critical work", company: "Acme Construction", project: "Northstar Medical Centre", location: "Tower A · Level 06", date: "2026-09-23", dueDate: "2026-09-23", owner: "Amina Rahman", status: "Submitted", priority: "High", description: "Requested extension to complete a controlled pour and maintain the agreed concrete sequence. Fatigue and transport arrangements require review.", action: "Check hours worked in the previous 24 hours, break plan and safe transport before approval.", extra: { person: "Musa Ali", hours: "2", approver: "Project Manager" } },
      { id: "ot-02", reference: "OT-2026-0081", title: "Weekend emergency repair coverage", category: "Emergency response", company: "Harbour Industrial Co.", project: "Harbour Logistics Phase II", location: "Loading bay 3", date: "2026-09-20", dueDate: "2026-09-20", owner: "Daniel Mensah", status: "Approved", priority: "Medium", description: "Approved additional coverage for urgent repair to restore safe loading bay operations.", action: "Approval capped at three hours with supervisor check-in and replacement rest period recorded.", extra: { person: "Ibrahim Saleh", hours: "3", approver: "Operations Manager" } },
    ],
  },
  Approvals: {
    icon: CheckCircle2, eyebrow: "OPERATIONS / DECISION CONTROL", description: "Route operational requests to accountable approvers and maintain a clear decision trail.", noun: "Approval request", plural: "approval requests", referencePrefix: "APR-2026-", dateLabel: "Requested date", categoryLabel: "Request type", categories: ["Permit", "Overtime", "Document release", "Worker access", "Purchase", "Shift change", "Other"], statuses: ["Pending review", "In review", "Approved", "Rejected", "Returned"], completeStatus: "Approved", metricFocus: "Pending review", metricHigh: "Overdue reviews", ownerLabel: "Approver", extraFields: [{ key: "requester", label: "Requested by", type: "text", placeholder: "Requester name" }, { key: "due", label: "Decision due date", type: "date" }, { key: "reference", label: "Related record", type: "text", placeholder: "Record reference" }], detailTitleLabel: "Approval request", detailTextLabel: "Request summary", actionLabel: "Decision notes",
    samples: [
      { id: "apr-01", reference: "APR-2026-0214", title: "Release revised emergency plan", category: "Document release", company: "Acme Construction", project: "Northstar Medical Centre", location: "Project-wide", date: "2026-09-22", dueDate: "2026-09-24", owner: "Mariam Al Hashimi", status: "Pending review", priority: "High", description: "Approval requested to publish revised emergency arrangements and distribute the controlled copy to site teams.", action: "Review revision summary and confirm emergency contacts and muster diagrams before release.", extra: { requester: "Amina Rahman", due: "2026-09-24", reference: "DOC-2026-0142" } },
      { id: "apr-02", reference: "APR-2026-0209", title: "Approve additional shift coverage", category: "Overtime", company: "Harbour Industrial Co.", project: "Harbour Logistics Phase II", location: "Loading bay 3", date: "2026-09-20", dueDate: "2026-09-20", owner: "Daniel Mensah", status: "Approved", priority: "Medium", description: "Request for weekend coverage to complete an urgent repair and restore safe operations.", action: "Approved for three hours; supervisor to confirm handover and rest plan.", extra: { requester: "Daniel Mensah", due: "2026-09-20", reference: "OT-2026-0081" } },
    ],
  },
};

function formatDate(value: string) {
  if (!value) return "Not set";
  const parsed = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  return parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function formatDateTime(value: string) {
  if (!value) return "Date not set";
  return new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function initials(value: string) {
  return value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}

function statusClass(status: string) {
  return `hse-ops-status hse-ops-status-${status.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}

function priorityClass(priority: Priority) {
  return `hse-incident-severity hse-incident-severity-${priority.toLowerCase()}`;
}

function makeBlankForm(config: ModuleConfig): RecordForm {
  const extra = Object.fromEntries(config.extraFields.map((field) => [field.key, ""]));
  return { reference: "", title: "", category: config.categories[0], company: companies[0], project: "Company-wide", location: "", date: "", dueDate: "", owner: "", status: config.statuses[0], priority: "Medium", description: "", action: "", extra };
}

export default function HseOperationsPage({ module }: { module: HseModuleKey }) {
  const config = moduleConfigs[module];
  const Icon = config.icon;
  const [records, setRecords] = useState<OperationalRecord[]>(config.samples);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ModuleFilter>("All records");
  const [archivedView, setArchivedView] = useState(false);
  const [newestFirst, setNewestFirst] = useState(true);
  const [form, setForm] = useState<RecordForm>(() => makeBlankForm(config));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<OperationalRecord | null>(null);
  const [archiveCandidate, setArchiveCandidate] = useState<OperationalRecord | null>(null);
  const [error, setError] = useState("");

  const currentRecords = records.filter((record) => !record.archived);
  const archivedRecords = records.filter((record) => record.archived);
  const visibleRecords = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return records
      .filter((record) => Boolean(record.archived) === archivedView)
      .filter((record) => filter === "All records" || record.status === filter)
      .filter((record) => [record.reference, record.title, record.category, record.company, record.project, record.location, record.owner, record.description, ...Object.values(record.extra)].join(" ").toLocaleLowerCase().includes(needle))
      .sort((a, b) => newestFirst ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date));
  }, [records, query, filter, archivedView, newestFirst]);

  useEffect(() => {
    if (!formOpen && !selected && !archiveCandidate) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") { setFormOpen(false); setSelected(null); setArchiveCandidate(null); } };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [formOpen, selected, archiveCandidate]);

  function openCreate() {
    const next = records.reduce((highest, record) => Math.max(highest, Number(record.reference.slice(-4)) || 0), 0) + 1;
    setEditingId(null); setForm({ ...makeBlankForm(config), reference: `${config.referencePrefix}${String(next).padStart(4, "0")}` }); setError(""); setFormOpen(true);
  }

  function openEdit(record: OperationalRecord) {
    setEditingId(record.id);
    setForm({ reference: record.reference, title: record.title, category: record.category, company: record.company, project: record.project, location: record.location, date: record.date, dueDate: record.dueDate, owner: record.owner, status: record.status, priority: record.priority, description: record.description, action: record.action, extra: { ...record.extra } });
    setSelected(null); setError(""); setFormOpen(true);
  }

  function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = { ...form, reference: form.reference.trim().toUpperCase(), title: form.title.trim(), location: form.location.trim(), owner: form.owner.trim(), description: form.description.trim(), action: form.action.trim(), extra: Object.fromEntries(Object.entries(form.extra).map(([key, value]) => [key, value.trim()])) };
    if (records.some((record) => record.reference.toLowerCase() === clean.reference.toLowerCase() && record.id !== editingId)) { setError("That reference is already in use. Enter a unique reference."); return; }
    if (editingId) setRecords((current) => current.map((record) => record.id === editingId ? { ...record, ...clean } : record));
    else setRecords((current) => [{ id: crypto.randomUUID(), ...clean }, ...current]);
    setFormOpen(false); setEditingId(null); setForm(makeBlankForm(config)); setError("");
  }

  function advanceWorkflow(record: OperationalRecord) {
    const index = config.statuses.indexOf(record.status);
    const next = config.statuses[Math.min(index + 1, config.statuses.length - 1)];
    setRecords((current) => current.map((item) => item.id === record.id ? { ...item, status: next } : item));
    setSelected({ ...record, status: next });
  }

  function archiveRecord() {
    if (!archiveCandidate) return;
    setRecords((current) => current.map((record) => record.id === archiveCandidate.id ? { ...record, archived: true } : record));
    setArchiveCandidate(null);
  }

  function restoreRecord(record: OperationalRecord) {
    setRecords((current) => current.map((item) => item.id === record.id ? { ...item, archived: false } : item));
  }

  const highCount = currentRecords.filter((record) => record.priority === "High" || record.priority === "Critical").length;
  const metricHighCount = config.metricHigh === "Expiring records" ? currentRecords.filter((record) => record.status === "Expiring").length
    : ["Revision due", "Expired", "Absent"].includes(config.metricHigh) ? currentRecords.filter((record) => record.status === config.metricHigh).length
    : config.metricHigh === "Hours requested" ? currentRecords.reduce((sum, record) => sum + (Number(record.extra.hours) || 0), 0)
    : config.metricHigh === "Overdue reviews" ? currentRecords.filter((record) => record.status === "Pending review" || record.status === "In review").length
    : config.metricHigh === "Follow-ups" ? currentRecords.filter((record) => record.status === "Follow-up assigned").length
    : highCount;
  const metricHighHint = config.metricHigh === "Expiring records" ? "Qualification needs renewal"
    : config.metricHigh === "Revision due" ? "Documents due for review"
    : config.metricHigh === "Expired" ? "Induction validity lapsed"
    : config.metricHigh === "Absent" ? "Absence records"
    : config.metricHigh === "Hours requested" ? "Additional hours requested"
    : config.metricHigh === "Overdue reviews" ? "Pending decision queue"
    : config.metricHigh === "Follow-ups" ? "Talk follow-up required"
    : config.metricHigh === "Coverage gaps" ? "High priority shift plans"
    : "High or critical priority";
  const completeCount = currentRecords.filter((record) => record.status === config.completeStatus).length;
  const availableProjects = projectsByCompany[form.company] ?? ["Company-wide"];
  const iconForItem = <Icon size={18} />;

  return (
    <div className="hse-ops-page">
      <section className="hse-ops-heading"><div><div className="hse-companies-eyebrow"><span />{config.eyebrow.replace(" / ", "  /  ")}</div><h2>{module}</h2><p>{config.description}</p></div><button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={17} /> Add {config.noun.toLowerCase()}</button></section>
      <section className="hse-company-preview-note" aria-label="Preview data notice"><span className="hse-company-preview-icon"><CircleDot size={16} /></span><div><strong>Preview workspace</strong><span>Example {config.plural} are shown for review. Changes are temporary until database access is connected.</span></div><span className="hse-company-preview-tag">DEMO DATA</span></section>
      <section className="hse-company-metrics" aria-label={`${module} summary`}><article className="hse-company-metric"><div><span>Total {config.plural}</span><i>{iconForItem}</i></div><strong>{currentRecords.length}</strong><small>Across current projects</small></article><article className="hse-company-metric"><div><span>{config.metricFocus}</span><i className="amber"><CircleDot size={18} /></i></div><strong>{currentRecords.filter((record) => record.status === config.metricFocus).length}</strong><small>Current workflow stage</small></article><article className="hse-company-metric"><div><span>{config.metricHigh}</span><i className="violet"><ShieldAlert size={18} /></i></div><strong>{metricHighCount}</strong><small>{metricHighHint}</small></article><article className="hse-company-metric"><div><span>{config.completeStatus}</span><i className="green"><CheckCircle2 size={18} /></i></div><strong>{completeCount}</strong><small>Workflow completed</small></article></section>
      <section className="hse-company-register"><div className="hse-company-register-head"><div><span className="hse-companies-kicker">{module.toUpperCase()} REGISTER</span><h3>{archivedView ? `Archived ${config.plural}` : `All ${config.plural}`}</h3><p>{config.description}</p></div><button type="button" className={`hse-company-archive-toggle ${archivedView ? "selected" : ""}`} onClick={() => setArchivedView((value) => !value)}><Archive size={15} /> {archivedView ? "View active" : `Archived (${archivedRecords.length})`}</button></div>
        <div className="hse-company-filter-row"><div className="hse-company-tabs" role="group" aria-label={`Filter ${config.plural} by status`}><button type="button" className={filter === "All records" ? "active" : ""} aria-pressed={filter === "All records"} onClick={() => setFilter("All records")}>All <span>{archivedView ? archivedRecords.length : currentRecords.length}</span></button>{config.statuses.map((status) => <button type="button" key={status} className={filter === status ? "active" : ""} aria-pressed={filter === status} onClick={() => setFilter(status)}>{status}</button>)}</div><div className="hse-company-tools"><label className="hse-company-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${config.plural}…`} aria-label={`Search ${config.plural} by reference, title, project or owner`} />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={14} /></button>}</label><button type="button" className="hse-company-sort" onClick={() => setNewestFirst((value) => !value)} aria-label={`Sort by ${config.dateLabel}, currently ${newestFirst ? "newest first" : "oldest first"}`}><ArrowDownUp size={15} /><span>{newestFirst ? "Newest" : "Oldest"}</span></button></div></div>
        {visibleRecords.length ? <div className="hse-incident-list">{visibleRecords.map((record) => <article className="hse-incident-card" key={record.id}><div className="hse-incident-card-side"><span className="hse-ops-record-icon"><Icon size={18} /></span><span className={priorityClass(record.priority)}>{record.priority}</span></div><div className="hse-incident-card-main"><div className="hse-incident-card-heading"><div><span className="hse-incident-reference">{record.reference} <i>·</i> {record.category}</span><button type="button" className="hse-incident-title" onClick={() => setSelected(record)}>{record.title}</button></div><span className={statusClass(record.status)}><i />{record.status}</span></div><div className="hse-incident-meta"><span><CalendarDays size={14} />{formatDate(record.date)}</span><span><Building2 size={14} />{record.company}</span><span><FolderKanban size={14} />{record.project}</span><span><MapPin size={14} />{record.location}</span></div><div className="hse-incident-card-footer"><span className="hse-incident-reporter"><i>{initials(record.owner)}</i>{config.ownerLabel} <strong>{record.owner}</strong></span>{record.dueDate && <span className="hse-ops-due-date">Due <strong>{formatDate(record.dueDate)}</strong></span>}<button type="button" onClick={() => setSelected(record)}>Open record <ArrowUpRight size={14} /></button></div></div></article>)}</div> : <div className="hse-company-empty"><span><Icon size={22} /></span><h4>{query || filter !== "All records" ? `No ${config.plural} match these filters` : archivedView ? `No archived ${config.plural}` : `Your ${module.toLowerCase()} register is ready`}</h4><p>{query || filter !== "All records" ? "Try another search or clear the status filter." : archivedView ? "Archived records can be restored to the register." : `Add a ${config.noun.toLowerCase()} record to begin tracking project work.`}</p>{query || filter !== "All records" ? <button type="button" className="hse-company-secondary" onClick={() => { setQuery(""); setFilter("All records"); }}>Clear filters</button> : !archivedView && <button type="button" className="hse-company-primary" onClick={openCreate}><Plus size={15} /> Add {config.noun.toLowerCase()}</button>}</div>}
        <footer className="hse-company-register-foot"><span>Showing <strong>{visibleRecords.length}</strong> {visibleRecords.length === 1 ? config.noun.toLowerCase() : config.plural}</span><span><ShieldCheck size={14} /> Record ownership follows project HSE permissions</span></footer>
      </section>
      <footer className="hse-companies-footer"><span>Safeguard <i>·</i> HSE Management System</span><span><i /> Records are preview data</span></footer>

      {formOpen && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}><section className="hse-company-modal" role="dialog" aria-modal="true" aria-labelledby="hse-ops-form-title"><header className="hse-company-modal-head"><div><span>{module.toUpperCase()} SETUP</span><h3 id="hse-ops-form-title">{editingId ? `Edit ${config.noun.toLowerCase()}` : `Add ${config.noun.toLowerCase()}`}</h3><p>Complete the record and assign clear ownership for follow-up.</p></div><button type="button" onClick={() => setFormOpen(false)} aria-label={`Close ${config.noun.toLowerCase()} form`}><X size={18} /></button></header><form onSubmit={saveRecord}><div className="hse-company-form-body"><fieldset><legend>Record details</legend><div className="hse-company-form-grid"><label>Reference <span>*</span><input required maxLength={35} value={form.reference} onChange={(event) => setForm({ ...form, reference: event.target.value.toUpperCase() })} /></label><label>{config.dateLabel} <span>*</span><input required type={config.dateLabel.includes("& time") ? "datetime-local" : "date"} value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></label><label className="wide">{config.noun} title <span>*</span><input required autoFocus maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder={`Briefly describe this ${config.noun.toLowerCase()}`} /></label><label>{config.categoryLabel} <span>*</span><select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{config.categories.map((category) => <option key={category}>{category}</option>)}</select></label><label>Priority <select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as Priority })}>{priorities.map((priority) => <option key={priority}>{priority}</option>)}</select></label><label className="wide">{config.detailTextLabel} <span>*</span><textarea required maxLength={2500} rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Describe the current state, evidence or context" /></label>{config.extraFields.map((field) => <label className={field.wide ? "wide" : ""} key={field.key}>{field.label}{field.type !== "date" && <span> *</span>}{field.type === "select" ? <select required value={form.extra[field.key] ?? ""} onChange={(event) => setForm({ ...form, extra: { ...form.extra, [field.key]: event.target.value } })}><option value="">Select…</option>{field.options?.map((option) => <option key={option}>{option}</option>)}</select> : <input required={field.type !== "date"} type={field.type} min={field.type === "number" ? "0" : undefined} placeholder={field.placeholder} value={form.extra[field.key] ?? ""} onChange={(event) => setForm({ ...form, extra: { ...form.extra, [field.key]: event.target.value } })} />}</label>)}</div></fieldset><fieldset><legend>Project context & assignment</legend><div className="hse-company-form-grid"><label>Company <span>*</span><select value={form.company} onChange={(event) => { const company = event.target.value; const projects = projectsByCompany[company] ?? ["Company-wide"]; setForm({ ...form, company, project: projects.includes(form.project) ? form.project : projects[0] }); }}>{companies.map((company) => <option key={company}>{company}</option>)}</select></label><label>Project <span>*</span><select value={form.project} onChange={(event) => setForm({ ...form, project: event.target.value })}>{availableProjects.map((project) => <option key={project}>{project}</option>)}</select></label><label className="wide">Work area / location <span>*</span><input required maxLength={160} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="Area, building, level or zone" /></label><label>{config.ownerLabel} <span>*</span><input required maxLength={120} value={form.owner} onChange={(event) => setForm({ ...form, owner: event.target.value })} placeholder="Responsible person" /></label><label>Status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>{config.statuses.map((status) => <option key={status}>{status}</option>)}</select></label><label>Due date<input type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></label></div></fieldset><fieldset><legend>{config.actionLabel}</legend><div className="hse-company-form-grid"><label className="wide">Action / outcome <span>*</span><textarea required maxLength={2000} rows={3} value={form.action} onChange={(event) => setForm({ ...form, action: event.target.value })} placeholder="Record the next step, result or required control" /></label></div></fieldset>{error && <p className="hse-company-form-error" role="alert">{error}</p>}<p className="hse-company-form-hint"><ShieldCheck size={15} /> Assign an owner and due date when the record requires follow-up.</p></div><footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button type="submit" className="hse-company-primary">{editingId ? <><Check size={15} /> Save changes</> : <><Plus size={15} /> Save {config.noun.toLowerCase()}</>}</button></footer></form></section></div>}

      {selected && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="hse-company-modal hse-ops-detail-modal" role="dialog" aria-modal="true" aria-labelledby="hse-ops-detail-title"><header className="hse-company-modal-head"><div><span>{selected.reference}</span><h3 id="hse-ops-detail-title">{selected.title}</h3><p><CalendarDays size={14} /> {formatDateTime(selected.date)} · {selected.category}</p></div><button type="button" onClick={() => setSelected(null)} aria-label={`Close ${config.noun.toLowerCase()} details`}><X size={18} /></button></header><div className="hse-company-detail-body"><div className="hse-incident-detail-badges"><span className={priorityClass(selected.priority)}>{selected.priority} priority</span><span className={statusClass(selected.status)}><i />{selected.status}</span></div><div className="hse-company-detail-grid"><div><span>Company</span><strong><Building2 size={15} />{selected.company}</strong></div><div><span>Project</span><strong><FolderKanban size={15} />{selected.project}</strong></div><div><span>Location</span><strong><MapPin size={15} />{selected.location}</strong></div><div><span>{config.ownerLabel}</span><strong><UserRound size={15} />{selected.owner}</strong></div><div><span>{config.categoryLabel}</span><strong>{selected.category}</strong></div><div><span>Due date</span><strong><CalendarDays size={15} />{formatDate(selected.dueDate)}</strong></div>{config.extraFields.map((field) => <div key={field.key}><span>{field.label}</span><strong>{selected.extra[field.key] || "Not recorded"}</strong></div>)}</div><section className="hse-incident-description"><h4>{config.detailTextLabel}</h4><p>{selected.description}</p></section><section className="hse-incident-description hse-nearmiss-immediate"><h4>{config.actionLabel}</h4><p>{selected.action}</p></section><section className="hse-incident-workflow"><div><span>WORKFLOW</span><strong>{selected.status}</strong></div>{selected.status !== config.completeStatus && <button type="button" className="hse-company-secondary" onClick={() => advanceWorkflow(selected)}>Advance to {config.statuses[config.statuses.indexOf(selected.status) + 1]} <ArrowRight size={14} /></button>}</section></div><footer className="hse-company-modal-actions"><button type="button" className="hse-company-archive-action" onClick={() => { setArchiveCandidate(selected); setSelected(null); }}><Archive size={15} /> Archive record</button><span /><button type="button" className="hse-company-secondary" onClick={() => openEdit(selected)}><Pencil size={14} /> Edit</button><button type="button" className="hse-company-primary" onClick={() => setSelected(null)}>Done</button></footer></section></div>}

      {archiveCandidate && <div className="hse-company-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setArchiveCandidate(null); }}><section className="hse-company-modal hse-company-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="hse-ops-archive-title"><span><Archive size={19} /></span><h3 id="hse-ops-archive-title">Archive this {config.noun.toLowerCase()}?</h3><p><strong>{archiveCandidate.reference} · {archiveCandidate.title}</strong> will be removed from the active register. You can restore it from Archived {config.plural}.</p><footer className="hse-company-modal-actions"><button type="button" className="hse-company-secondary" onClick={() => setArchiveCandidate(null)}>Keep record</button><button type="button" className="hse-company-primary" onClick={archiveRecord}><Archive size={15} /> Archive record</button></footer></section></div>}
    </div>
  );
}
