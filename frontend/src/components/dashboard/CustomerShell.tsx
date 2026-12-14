"use client";

import { useState, type ReactNode } from "react";
import type { Language } from "@/data/landingContent";
import type { DashboardCopy } from "@/data/customerDashboardContent";
import { CustomerSidebar, type SidebarItemKey } from "@/components/dashboard/CustomerSidebar";
import { ProfileRing } from "@/components/dashboard/ProfileRing";

interface CustomerShellProps {
  lang: Language;
  onToggleLang: () => void;
  copy: DashboardCopy;
  activeItem: SidebarItemKey;
  fullName: string;
  username: string;
  profileImageUrl?: string | null;
  completionPercentage: number;
  unreadNotifications: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSelectNav: (key: SidebarItemKey) => void;
  onLogout: () => void;
  children: ReactNode;
}

export function CustomerShell({
  lang,
  onToggleLang,
  copy,
  activeItem,
  fullName,
  username,
  profileImageUrl,
  completionPercentage,
  unreadNotifications,
  searchQuery,
  onSearchChange,
  onSelectNav,
  onLogout,
  children,
}: CustomerShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div
      className={`flex min-h-screen bg-[#fafafa] text-slate-900 ${
        lang === "bn" ? "font-bangla-mode" : "font-english-mode"
      }`}
    >
      <CustomerSidebar
        copy={copy}
        activeItem={activeItem}
        completionPercentage={completionPercentage}
        fullName={fullName}
        username={username}
        profileImageUrl={profileImageUrl}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onSelectNav={onSelectNav}
        onLogout={onLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur-md">
          <div className="flex h-16 w-full items-center justify-between gap-4 px-5 sm:px-8 lg:px-[2.5vw]">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
                aria-label="Open menu"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>

              <div className="relative w-full max-w-md lg:max-w-lg">
                <svg
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={copy.topbar.searchPlaceholder}
                  className="w-full rounded-lg bg-slate-100/80 py-2 pl-9 pr-3.5 text-[13.5px] text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:bg-slate-100 focus:ring-2 focus:ring-slate-900/10"
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onToggleLang}
                aria-label={copy.topbar.toggleLabel}
                title={copy.topbar.toggleLabel}
                className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-medium"
              >
                <span
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    lang === "bn" ? "bg-slate-900 text-white" : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  বাংলা
                </span>
                <span
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    lang === "en" ? "bg-slate-900 text-white" : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  EN
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSelectNav("bookings")}
                aria-label={copy.topbar.notificationsLabel}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <svg className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
                {unreadNotifications > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-600" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onSelectNav("profile")}
                title={`${copy.nav.profile} (${completionPercentage}%)`}
                className="rounded-full p-0.5 transition-transform hover:scale-105"
              >
                <ProfileRing
                  percentage={completionPercentage}
                  size={36}
                  strokeWidth={3}
                  avatarUrl={profileImageUrl}
                  alt={fullName}
                />
              </button>
            </div>
          </div>
        </header>

        <main className="w-full flex-1 px-5 py-7 sm:px-8 lg:px-[2.5vw]">
          {children}
        </main>
      </div>
    </div>
  );
}
