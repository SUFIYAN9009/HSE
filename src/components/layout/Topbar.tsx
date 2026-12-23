
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  Bell,
  ChevronDown,
  Command,
  Menu,
  LogOut,
  Search,
  UserRound,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type TopbarProps = {
  activePage: string;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  userEmail?: string;
};

export default function Topbar({
  activePage,
  mobileOpen,
  setMobileOpen,
  userEmail,
}: TopbarProps) {
  const [searchValue, setSearchValue] = useState("");
  const router = useRouter();

  async function signOut() {
    if (!userEmail) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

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

        <div className="topbar-account">
          <button
            type="button"
            className="topbar-user"
            aria-label={userEmail ? `Signed in as ${userEmail}` : "Administrator profile"}
            disabled={!userEmail}
          >
            <div className="topbar-avatar">
              <UserRound size={17} />
            </div>

            <div className="topbar-user-copy">
              <strong>{userEmail ?? "Safety Admin"}</strong>
              <span>{userEmail ? "Authenticated account" : "Administrator"}</span>
            </div>

            {!userEmail && <ChevronDown size={15} className="topbar-user-chevron" />}
          </button>
          {userEmail && (
            <button type="button" className="topbar-signout" onClick={signOut}>
              <LogOut size={15} />
              <span>Sign out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
