
"use client";

import { useState } from "react";

import Topbar from "@/components/layout/Topbar";
import Sidebar from "@/components/layout/Sidebar";
import DashboardContent from "@/components/dashboard/DashboardContent";
import ProjectsPage from "@/features/projects/ProjectsPage";

import { HardHat } from "lucide-react";

export default function Home() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <main className="main-area">
        <Topbar
          activePage={activePage}
          mobileOpen={mobileOpen}
          setMobileOpen={setMobileOpen}
        />

        <div className="page-content">
          {activePage === "Dashboard" ? (
            <DashboardContent />
          ) : activePage === "Projects" ? (
            <ProjectsPage />
          ) : (
            <section className="placeholder-panel">
              <div className="placeholder-icon">
                <HardHat size={28} />
              </div>

              <h2>{activePage}</h2>

              <p>
                This module will be designed and implemented in the next
                development steps.
              </p>

              <button
                type="button"
                onClick={() => setActivePage("Dashboard")}
              >
                Return to dashboard
              </button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
