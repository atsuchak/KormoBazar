"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { Icon, type IconName } from "@/components/worker/icons";
import { ADMIN_DECIDED_EVENT, useAdminData } from "@/components/admin/hooks";
import { getUserSession, homePath, leaveAccount, type AdminCounts } from "@/lib/api";

const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700";
interface NavLink {
  href: string;
  label: string;
  icon: IconName;
  /** Open cases next to the label. */
  count?: keyof AdminCounts;
}

const NAV: { group: string; links: NavLink[] }[] = [
  {
    group: "Overview",
    links: [
      { href: "/admin", label: "Dashboard", icon: "home" },
      { href: "/admin/demand", label: "Demand", icon: "map" },
      { href: "/admin/hints", label: "Suspicious activity", icon: "help" },
    ],
  },
  {
    group: "People",
    links: [
      { href: "/admin/users", label: "Users", icon: "profile" },
      { href: "/admin/contacts", label: "Call requests", icon: "phone", count: "contactRequests" },
    ],
  },
  {
    group: "Cases",
    links: [
      { href: "/admin/reports", label: "Reports", icon: "flag", count: "reports" },
      { href: "/admin/disputes", label: "Disputes", icon: "help", count: "disputes" },
      { href: "/admin/appeals", label: "No-show appeals", icon: "messages", count: "appeals" },
      { href: "/admin/damage", label: "Damage claims", icon: "camera", count: "damageClaims" },
      { href: "/admin/owner-appeals", label: "Owner appeals", icon: "lock", count: "ownerAppeals" },
    ],
  },
  {
    group: "Marketplace",
    links: [
      { href: "/admin/bookings", label: "Bookings", icon: "work" },
      { href: "/admin/overdue", label: "Overdue machines", icon: "machine", count: "notBack" },
      { href: "/admin/payments", label: "Payments", icon: "taka", count: "paymentsToReview" },
      { href: "/admin/content", label: "Content", icon: "eye" },
      { href: "/admin/categories", label: "Categories", icon: "grid" },
    ],
  },
  {
    group: "System",
    links: [
      { href: "/admin/announcements", label: "Announcements", icon: "bell" },
      { href: "/admin/settings", label: "Settings", icon: "settings" },
      { href: "/admin/audit", label: "Audit log", icon: "history" },
    ],
  },
];

/** The start page is the beginning of every other address. */
const isOpen = (href: string, pathname: string) => (href === "/admin" ? pathname === href : pathname.startsWith(href));

const subscribeNever = () => () => {};

/** Sidebar and top bar of the admin panel. The backend checks every request, this only sends others to their own area. */
export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const allowed = useSyncExternalStore(subscribeNever, () => getUserSession()?.role === "ADMIN", () => false);

  useEffect(() => {
    const session = getUserSession();
    if (session?.role !== "ADMIN") router.replace(session ? homePath(session.role) : "/admin/login");
  }, [router]);

  if (!allowed) return null;
  const session = getUserSession();
  const title = NAV.flatMap(({ links }) => links).find(({ href }) => isOpen(href, pathname))?.label;

  return (
    <div lang="en" className="font-english-mode flex h-dvh bg-[#f8f9f8] text-sm text-ink">
      <aside className="flex w-60 shrink-0 flex-col overflow-y-auto border-r border-ink/10 bg-white px-3 py-4">
        <Link href="/admin" className={`mx-2 w-fit rounded-lg ${FOCUS}`}>
          <BrandLogo size="sm" />
        </Link>
        <Navigation pathname={pathname} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-ink/10 bg-white px-6">
          <p className="text-base font-medium">{title}</p>
          <button
            type="button"
            popoverTarget="admin-account"
            className={`-mr-3 flex h-9 items-center gap-2 rounded-lg px-3 transition-colors hover:bg-ink/4 ${FOCUS}`}
          >
            {session?.fullName}
            <Icon name="next" className="h-3.5 w-3.5 rotate-90 text-ink-soft" />
          </button>
          {/* The browser closes it on Escape and on a click outside. */}
          <div
            id="admin-account"
            popover="auto"
            lang="en"
            className="font-english-mode inset-auto right-3 top-13 m-0 w-64 rounded-xl border border-ink/10 bg-white p-2 text-sm text-ink"
          >
            <p className="truncate px-3 py-2 text-ink-soft">{session?.email}</p>
            <button
              type="button"
              onClick={() => void leaveAccount()}
              className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-3 transition-colors hover:bg-ink/4 ${FOCUS}`}
            >
              <Icon name="logout" className="h-[18px] w-[18px]" />
              Sign out
            </button>
          </div>
        </header>
        <main className="relative flex min-h-0 flex-1 flex-col overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}

/** The links with the number of open cases. Asks again on every page and after every decision. */
function Navigation({ pathname }: { pathname: string }) {
  const { data, reload } = useAdminData<AdminCounts>("counts");
  useEffect(() => {
    reload();
    window.addEventListener(ADMIN_DECIDED_EVENT, reload);
    return () => window.removeEventListener(ADMIN_DECIDED_EVENT, reload);
  }, [pathname, reload]);

  return (
    <nav aria-label="Admin panel">
      {NAV.map(({ group, links }) => (
        <div key={group} className="mt-6">
          <h2 className="mb-2 px-3 text-[13px] leading-4 text-ink-soft">{group}</h2>
          <ul className="flex flex-col gap-0.5">
            {links.map(({ href, label, icon, count }) => {
              const active = isOpen(href, pathname);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-9 items-center gap-2.5 rounded-lg px-3 transition-colors ${FOCUS} ${
                      active ? "bg-emerald-50 font-medium text-emerald-900" : "text-ink-soft hover:bg-ink/4 hover:text-ink"
                    }`}
                  >
                    <Icon name={icon} className="h-[18px] w-[18px]" />
                    {label}
                    {count && data && data[count] > 0 && (
                      <span className="ml-auto text-[13px] font-medium tabular-nums text-amber-800">
                        {data[count]}
                        <span className="sr-only"> open</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
