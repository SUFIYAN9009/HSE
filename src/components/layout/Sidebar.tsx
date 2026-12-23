
"use client";

import { useEffect } from "react";

import {
  Activity,
  AlertTriangle,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  FileText,
  FolderKanban,
  HardHat,
  LayoutDashboard,
  Settings,
  Shield,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

type NavigationItem = {
  label: string;
  icon: LucideIcon;
};

type NavigationGroup = {
  title: string;
  items: NavigationItem[];
};

type SidebarProps = {
  activePage: string;
  setActivePage: (page: string) => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  userEmail?: string;
  platformAdmin?: boolean;
};

const navigation: NavigationGroup[] = [
  {
    title: "WORKSPACE",
    items: [
      { label: "Dashboard", icon: LayoutDashboard },
      { label: "Projects", icon: FolderKanban },
      { label: "Companies", icon: Building2 },
      { label: "Employees", icon: Users },
      { label: "Contractors", icon: HardHat },
      { label: "Suppliers", icon: BriefcaseBusiness },
    ],
  },
  {
    title: "HEALTH & SAFETY",
    items: [
      { label: "Incidents", icon: AlertTriangle },
      { label: "Near Misses", icon: Activity },
      { label: "Safety Observations", icon: ClipboardList },
      { label: "Inspections", icon: ShieldCheck },
      { label: "Toolbox Talks", icon: HardHat },
      { label: "OJT & Training", icon: BookOpen },
      { label: "Investigations", icon: ClipboardCheck },
      { label: "Corrective Actions", icon: CheckCircle2 },
      { label: "Non-Conformance", icon: FileText },
    ],
  },
  {
    title: "OPERATIONS",
    items: [
      { label: "Documents", icon: FileText },
      { label: "Inductions", icon: Shield },
      { label: "Attendance", icon: Clock3 },
      { label: "Shifts", icon: CalendarDays },
      { label: "Overtime", icon: Clock3 },
      { label: "Approvals", icon: ClipboardCheck },
    ],
  },
  {
    title: "MANAGEMENT",
    items: [
      { label: "Reports", icon: ClipboardList },
      { label: "Analytics", icon: Activity },
      { label: "Audit Logs", icon: FileText },
      { label: "Settings", icon: Settings },
    ],
  },
];

export default function Sidebar({
  activePage,
  setActivePage,
  mobileOpen,
  setMobileOpen,
  userEmail,
  platformAdmin = false,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen, setMobileOpen]);

  const handleNavigation = (page: string) => {
    setActivePage(page);
    setMobileOpen(false);
  };

  const visibleNavigation = platformAdmin
    ? [...navigation, { title: "ADMINISTRATION", items: [{ label: "Company & Access", icon: ShieldCheck }] }]
    : navigation;

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        id="hse-main-navigation"
        className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}
        aria-label="Main navigation"
      >
        <div className="sidebar-header">
          <div className="brand">
            <div className="brand-mark">
              <svg
                aria-hidden="true"
                viewBox="0 0 48 48"
                width="40"
                height="40"
                fill="none"
              >
                <path
                  d="M24 3.5 43 10.4v13.2c0 10.2-7.3 17.2-19 21.2C12.3 40.8 5 33.8 5 23.6V10.4L24 3.5Z"
                  fill="#17345f"
                />
                <path
                  d="m14.2 24.1 6.5 6.4 13.3-13.1"
                  stroke="#46c6ae"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="brand-copy">
              <h1>
                Safeguard<span>.</span>
              </h1>
              <p>HEALTH · SAFETY · ENVIRONMENT</p>
            </div>
          </div>

          <button
            type="button"
            className="mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={19} />
          </button>
        </div>

        <div className="sidebar-workspace">
          <span className="sidebar-section-label">WORKSPACE</span>

          <div className="workspace-switcher">
            <div className="workspace-icon">
              <BriefcaseBusiness size={17} strokeWidth={1.9} />
            </div>

            <div className="workspace-copy">
              <span>Company account</span>
              <strong>Acme Construction</strong>
            </div>

            <ChevronDown
              className="workspace-chevron"
              size={16}
              strokeWidth={1.8}
            />
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Application sections">
          {visibleNavigation.map((group) => (
            <div className="nav-group" key={group.title}>
              <p className="nav-heading">{group.title}</p>

              <div className="nav-items">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.label;

                  return (
                    <button
                      type="button"
                      key={item.label}
                      className={`nav-item ${active ? "active" : ""}`}
                      onClick={() => handleNavigation(item.label)}
                      aria-current={active ? "page" : undefined}
                    >
                      <Icon
                        size={17}
                        strokeWidth={active ? 2.1 : 1.8}
                        className="nav-item-icon"
                      />

                      <span>{item.label}</span>

                      {active && (
                        <span className="nav-active-indicator" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-footer-label">
            <Shield size={15} />
            <span>HSE MANAGEMENT SYSTEM</span>
          </div>

          <div className="sidebar-profile">
            <div className="avatar">SA</div>

            <div className="profile-copy">
              <strong>{userEmail ?? "Safety Admin"}</strong>
              <span>{userEmail ? "Authenticated account" : "Administrator"}</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
