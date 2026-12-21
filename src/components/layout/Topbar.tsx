
"use client";

import { useState } from "react";

import {
  Bell,
  ChevronDown,
  Command,
  Menu,
  Search,
  UserRound,
} from "lucide-react";

type TopbarProps = {
  activePage: string;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
};

export default function Topbar({
  activePage,
  mobileOpen,
  setMobileOpen,
}: TopbarProps) {
  const [searchValue, setSearchValue] = useState("");

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={mobileOpen}
          aria-controls="hse-main-navigation"
        >
          <Menu size={20} />
        </button>

        <div className="topbar-heading">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-separator">/</span>
            <strong>{activePage}</strong>
          </div>

          <p className="topbar-subtitle">
            Health, safety and operational management
          </p>
        </div>
      </div>

      <div className="topbar-actions">
        <label className="search-box">
          <Search size={16} aria-hidden="true" />

          <input
            type="search"
            placeholder="Search workspace"
            aria-label="Search workspace"
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value)}
          />

          <span className="search-shortcut" aria-hidden="true">
            <Command size={11} />
            <kbd>K</kbd>
          </span>
        </label>

        <button
          type="button"
          className="notification-button"
          aria-label="Notifications"
          disabled
          title="Notifications are not implemented yet"
        >
          <Bell size={18} />
        </button>

        <div className="topbar-divider" />

        <button
          type="button"
          className="topbar-user"
          aria-label="Administrator profile"
          disabled
          title="Profile menu is not implemented yet"
        >
          <div className="topbar-avatar">
            <UserRound size={17} />
          </div>

          <div className="topbar-user-copy">
            <strong>Safety Admin</strong>
            <span>Administrator</span>
          </div>

          <ChevronDown size={15} className="topbar-user-chevron" />
        </button>
      </div>
    </header>
  );
}
