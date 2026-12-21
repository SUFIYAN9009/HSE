
"use client";

import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FolderKanban,
  ShieldCheck,
  Users,
} from "lucide-react";

import MetricCard from "@/components/dashboard/MetricCard";

const dashboardMetrics = [
  {
    title: "Total employees",
    value: "—",
    change: "Awaiting data",
    description: "Registered workforce",
    icon: Users,
  },
  {
    title: "Active projects",
    value: "—",
    change: "Awaiting data",
    description: "Projects under management",
    icon: FolderKanban,
  },
  {
    title: "Open incidents",
    value: "—",
    change: "Awaiting data",
    description: "Incidents requiring attention",
    icon: AlertTriangle,
  },
  {
    title: "Safety compliance",
    value: "—",
    change: "Awaiting data",
    description: "Based on verified HSE records",
    icon: ShieldCheck,
  },
];

const hseModules = [
  {
    title: "Incident management",
    description: "Record incidents, near misses and investigations.",
    icon: AlertTriangle,
  },
  {
    title: "Safety observations",
    description: "Monitor site observations and corrective actions.",
    icon: Activity,
  },
  {
    title: "Inspections",
    description: "Manage safety inspections and findings.",
    icon: ClipboardCheck,
  },
  {
    title: "Document control",
    description: "Track employee documents and expiry dates.",
    icon: FileText,
  },
];

export default function DashboardContent() {
  return (
    <div className="dashboard">

      {/* PAGE INTRODUCTION */}

      <section className="welcome-section">
        <div className="welcome-copy">
          <span className="dashboard-eyebrow">
            <span className="dashboard-eyebrow-dot" />
            MANAGEMENT OVERVIEW
          </span>

          <h2>HSE Dashboard</h2>

          <p>
            Monitor health, safety and environmental activities
            across your construction projects.
          </p>
        </div>

        <div className="dashboard-date">
          <CalendarDays size={17} />
          <span>Workspace overview</span>
        </div>
      </section>

      {/* DATA STATUS */}

      <section className="dashboard-data-notice">
        <div className="data-notice-icon">
          <Activity size={18} />
        </div>

        <div className="data-notice-copy">
          <strong>System setup in progress</strong>
          <span>
            Dashboard figures will appear after the database,
            authentication and HSE modules are connected.
          </span>
        </div>

        <span className="data-notice-status">
          Preview
        </span>
      </section>

      {/* KEY PERFORMANCE INDICATORS */}

      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div>
            <h3>Key performance indicators</h3>
            <p>Workforce, project and safety performance</p>
          </div>
        </div>

        <div className="metrics-grid">
          {dashboardMetrics.map((metric) => (
            <MetricCard
              key={metric.title}
              title={metric.title}
              value={metric.value}
              change={metric.change}
              positive={false}
              description={metric.description}
              icon={metric.icon}
              iconClass="blue"
            />
          ))}
        </div>
      </section>

      {/* SAFETY PERFORMANCE */}

      <section className="dashboard-main-grid">

        <div className="dashboard-panel performance-panel">
          <div className="dashboard-panel-header">
            <div>
              <h3>Safety performance</h3>
              <p>Incident and observation reporting overview</p>
            </div>

            <span className="panel-period">
              Live reporting
            </span>
          </div>

          <div className="empty-chart-state">
            <div className="empty-state-icon">
              <Activity size={25} />
            </div>

            <h4>Performance data will appear here</h4>

            <p>
              Incident reports and safety observations will be
              displayed once operational records are available.
            </p>
          </div>
        </div>

        {/* PROJECT OVERVIEW */}

        <div className="dashboard-panel project-overview-panel">
          <div className="dashboard-panel-header">
            <div>
              <h3>Project overview</h3>
              <p>HSE performance across managed projects</p>
            </div>

            <FolderKanban size={19} className="panel-heading-icon" />
          </div>

          <div className="empty-project-state">
            <div className="empty-state-icon">
              <FolderKanban size={25} />
            </div>

            <h4>No project records yet</h4>

            <p>
              Registered projects and their safety performance
              will appear here.
            </p>
          </div>
        </div>

      </section>

      {/* HSE MODULES */}

      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div>
            <h3>HSE management activities</h3>
            <p>Core operational areas of the management system</p>
          </div>
        </div>

        <div className="hse-modules-grid">
          {hseModules.map((module) => {
            const Icon = module.icon;

            return (
              <article className="hse-module-card" key={module.title}>
                <div className="hse-module-icon">
                  <Icon size={20} />
                </div>

                <div className="hse-module-content">
                  <h4>{module.title}</h4>
                  <p>{module.description}</p>
                </div>

                <ArrowUpRight
                  size={17}
                  className="hse-module-arrow"
                />
              </article>
            );
          })}
        </div>
      </section>

      {/* ACTIVITY AND ATTENTION */}

      <section className="dashboard-bottom-grid">

        <div className="dashboard-panel activity-panel">
          <div className="dashboard-panel-header">
            <div>
              <h3>Recent activity</h3>
              <p>Latest updates from the company workspace</p>
            </div>

            <Activity size={19} className="panel-heading-icon" />
          </div>

          <div className="dashboard-empty-list">
            <div className="empty-state-icon">
              <CheckCircle2 size={23} />
            </div>

            <h4>Activity feed is waiting for records</h4>

            <p>
              Submissions, approvals and updates will be
              recorded here.
            </p>
          </div>
        </div>

        <div className="dashboard-panel attention-panel">
          <div className="dashboard-panel-header">
            <div>
              <h3>Requires attention</h3>
              <p>Items requiring HSE team action</p>
            </div>

            <AlertTriangle size={19} className="panel-heading-icon" />
          </div>

          <div className="dashboard-empty-list">
            <div className="empty-state-icon">
              <ClipboardCheck size={23} />
            </div>

            <h4>Action tracking not connected</h4>

            <p>
              Pending approvals, corrective actions and
              expiring documents will be tracked here.
            </p>
          </div>
        </div>

      </section>

      {/* FOOTER */}

      <footer className="dashboard-footer">
        <span>
          Safeguard · HSE Management System
        </span>

        <span>
          <span className="dashboard-footer-dot" />
          Preview interface · No live operational data
        </span>
      </footer>

    </div>
  );
}
