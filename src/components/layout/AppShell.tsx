"use client";

import { useState } from "react";
import { ArrowLeft, HardHat } from "lucide-react";

import DashboardContent from "@/components/dashboard/DashboardContent";
import Sidebar from "@/components/layout/Sidebar";
import Topbar from "@/components/layout/Topbar";
import ProjectsPage from "@/features/projects/ProjectsPage";
import CompaniesPage from "@/features/companies/CompaniesPage";
import EmployeesPage from "@/features/employees/EmployeesPage";
import ContractorsPage from "@/features/contractors/ContractorsPage";
import SuppliersPage from "@/features/suppliers/SuppliersPage";
import IncidentsPage from "@/features/incidents/IncidentsPage";
import NearMissesPage from "@/features/near-misses/NearMissesPage";
import SafetyObservationsPage from "@/features/safety-observations/SafetyObservationsPage";
import HseOperationsPage, { type HseModuleKey } from "@/features/hse-operations/HseOperationsPage";
import ManagementPage, { type ManagementModuleKey } from "@/features/management/ManagementPage";
import AccessAdminPage from "@/features/access/AccessAdminPage";

export default function AppShell({ userEmail, platformAdmin = false }: { userEmail?: string; platformAdmin?: boolean }) {
  const [activePage, setActivePage] = useState("Dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        userEmail={userEmail}
        platformAdmin={platformAdmin}
      />

      <main className="main-area">
        <Topbar activePage={activePage} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} userEmail={userEmail} />

        <div className="page-content">
          {activePage === "Dashboard" ? (
            <DashboardContent />
          ) : activePage === "Projects" ? (
            <ProjectsPage />
          ) : activePage === "Companies" ? (
            <CompaniesPage />
          ) : activePage === "Employees" ? (
            <EmployeesPage />
          ) : activePage === "Contractors" ? (
            <ContractorsPage />
          ) : activePage === "Suppliers" ? (
            <SuppliersPage />
          ) : activePage === "Incidents" ? (
            <IncidentsPage />
          ) : activePage === "Near Misses" ? (
            <NearMissesPage />
          ) : activePage === "Safety Observations" ? (
            <SafetyObservationsPage />
          ) : ["Inspections", "Toolbox Talks", "OJT & Training", "Investigations", "Corrective Actions", "Non-Conformance", "Documents", "Inductions", "Attendance", "Shifts", "Overtime", "Approvals"].includes(activePage) ? (
            <HseOperationsPage key={activePage} module={activePage as HseModuleKey} />
          ) : ["Reports", "Analytics", "Audit Logs", "Settings"].includes(activePage) ? (
            <ManagementPage key={activePage} module={activePage as ManagementModuleKey} />
          ) : activePage === "Company & Access" && platformAdmin ? (
            <AccessAdminPage />
          ) : (
            <section className="module-preview" aria-labelledby="module-preview-title">
              <div className="module-preview-icon"><HardHat size={23} /></div>
              <span className="module-preview-kicker">HSE WORKSPACE</span>
              <h2 id="module-preview-title">{activePage}</h2>
              <p>This module is planned for the HSE workspace and will be connected to company and project records as it is implemented.</p>
              <button type="button" className="module-preview-back" onClick={() => setActivePage("Dashboard")}>
                <ArrowLeft size={15} /> Back to dashboard
              </button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
