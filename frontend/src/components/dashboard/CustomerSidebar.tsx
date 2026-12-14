"use client";

import Link from "next/link";
import type { DashboardCopy } from "@/data/customerDashboardContent";

export type SidebarItemKey =
  | "dashboard"
  | "labor"
  | "machinery"
  | "services"
  | "myPosts"
  | "bookings"
  | "profile";

interface CustomerSidebarProps {
  copy: DashboardCopy;
  activeItem: SidebarItemKey;
  completionPercentage: number;
  fullName: string;
  username: string;
  profileImageUrl?: string | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectNav: (key: SidebarItemKey) => void;
  onLogout: () => void;
}

function NavIcon({ item }: { item: SidebarItemKey }) {
  const cls = "h-[17px] w-[17px] shrink-0";
  switch (item) {
    case "dashboard":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 5a1 1 0 011-1h4a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM14 5a1 1 0 011-1h4a1 1 0 011 1v2a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zM14 12a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1h-4a1 1 0 01-1-1v-7z" />
        </svg>
      );
    case "labor":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      );
    case "machinery":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      );
    case "services":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      );
    case "myPosts":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      );
    case "bookings":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      );
    case "profile":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      );
  }
}

export function CustomerSidebar({
  copy,
  activeItem,
  completionPercentage,
  fullName,
  username,
  profileImageUrl,
  mobileOpen,
  onCloseMobile,
  onSelectNav,
  onLogout,
}: CustomerSidebarProps) {
  const navItems: Array<{ key: SidebarItemKey; label: string }> = [
    { key: "dashboard", label: copy.nav.dashboard },
    { key: "labor", label: copy.nav.labor },
    { key: "machinery", label: copy.nav.machinery },
    { key: "services", label: copy.nav.services },
    { key: "myPosts", label: copy.nav.myPosts },
    { key: "bookings", label: copy.nav.bookings },
  ];

  const initials = (fullName || "KB")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#fcfcfd] px-3.5 py-5">
      <div>
        <div className="flex items-center justify-between px-2.5 pb-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-sm font-bold text-white">
              ক
            </span>
            <span className="text-[15px] font-bold tracking-tight text-slate-900">
              {copy.brand}
            </span>
          </Link>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
            aria-label="Close menu"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <nav className="space-y-0.5">
          {navItems.map((item) => {
            const isActive = activeItem === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  onSelectNav(item.key);
                  onCloseMobile();
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[13.5px] transition-colors ${
                  isActive
                    ? "bg-slate-900 font-semibold text-white"
                    : "font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <NavIcon item={item.key} />
                  <span>{item.label}</span>
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-slate-200/70 pt-4">
        <button
          type="button"
          onClick={() => {
            onSelectNav("profile");
            onCloseMobile();
          }}
          title={copy.nav.profile}
          className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
            activeItem === "profile"
              ? "bg-slate-900 text-white"
              : "hover:bg-slate-100/90"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {profileImageUrl ? (
              <img
                src={profileImageUrl}
                alt={fullName}
                className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-slate-200"
              />
            ) : (
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  activeItem === "profile"
                    ? "bg-white/15 text-white"
                    : "bg-slate-200/80 text-slate-700"
                }`}
              >
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p
                className={`truncate text-[13px] font-semibold ${
                  activeItem === "profile" ? "text-white" : "text-slate-800"
                }`}
              >
                {fullName}
              </p>
              <p
                className={`truncate text-xs ${
                  activeItem === "profile" ? "text-slate-300" : "text-slate-400"
                }`}
              >
                @{username}
              </p>
            </div>
          </div>
          {completionPercentage < 100 && (
            <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
          )}
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          <span>{copy.nav.logout}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-60 shrink-0 border-r border-slate-200/70 bg-[#fcfcfd] lg:block xl:w-64">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] border-r border-slate-200 bg-[#fcfcfd] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
