"use client";

import Link from "next/link";
import { Choice } from "@/components/admin/Choice";
import { DataState } from "@/components/admin/DataState";
import { formatBdt, formatDateTime } from "@/components/admin/format";
import { useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { Section } from "@/components/admin/Section";
import { LINK, PANEL } from "@/components/admin/styles";
import type { AdminDashboard, AdminNumbers } from "@/lib/api";

const PERIODS = { "1": "Today", "7": "7 days", "30": "30 days" };

const CASES: Record<AdminDashboard["open"][number]["kind"], { label: string; href: string }> = {
  REPORTS: { label: "Reports", href: "/admin/reports" },
  DISPUTES: { label: "Disputes", href: "/admin/disputes" },
  APPEALS: { label: "No-show appeals", href: "/admin/appeals" },
  DAMAGE: { label: "Damage claims", href: "/admin/damage" },
  OWNER_APPEALS: { label: "Owner appeals", href: "/admin/owner-appeals" },
  NOT_BACK: { label: "Machines not back", href: "/admin/overdue" },
  PAYMENTS: { label: "Payments to review", href: "/admin/payments?view=review" },
};

/** Lists cannot be filtered by the time of a confirmation, so those links open the list without the period. */
const NUMBERS: { name: keyof AdminNumbers; label: string; note: string; href: (period: string) => string }[] = [
  { name: "newUsers", label: "New users", note: "Customers and workers who signed up", href: () => "/admin/users" },
  { name: "workRequests", label: "Work requests", note: "Live requests and bookings that were made", href: (period) => `/admin/bookings?type=work&${period}` },
  { name: "confirmed", label: "Confirmed", note: "Work confirmed in this time, whenever it was requested", href: () => "/admin/bookings?type=work&status=CONFIRMED" },
  { name: "completed", label: "Completed", note: "Work completed in this time", href: () => "/admin/bookings?type=work&status=COMPLETED" },
  { name: "cancelled", label: "Cancelled", note: "Work cancelled in this time by anyone, also before it was confirmed", href: () => "/admin/bookings?type=work&status=CANCELLED" },
  { name: "rentals", label: "Rentals", note: "Machine rentals that were requested", href: (period) => `/admin/bookings?type=rentals&${period}` },
  { name: "kept", label: "Kept by KormoBazar", note: "Of the payments that arrived in this time", href: (period) => `/admin/payments?${period}` },
];

const shortDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default function AdminDashboardPage() {
  const { params, change } = useUrlFilters();
  const chosen = params.get("days") ?? "";
  const days = chosen in PERIODS ? chosen : "7";
  const dashboard = useAdminData<AdminDashboard>(`dashboard?days=${days}`);
  const { data } = dashboard;
  if (!data) return <DataState {...dashboard} />;
  const period = `from=${data.from}&to=${data.to}`;

  return (
    <div className={`flex flex-col gap-4 transition-opacity xl:gap-6 ${dashboard.loading ? "opacity-60" : ""}`} aria-busy={dashboard.loading}>
      <h1 className="sr-only">Dashboard</h1>
      <Section title="Needs action">
        <ul className="grid grid-cols-7 divide-x divide-ink/10 border-t border-ink/10">
          {data.open.map(({ kind, count, oldest }) => (
            <li key={kind} className="px-4 py-3">
              <Link href={CASES[kind].href} className={LINK}>
                {CASES[kind].label}
              </Link>
              <p className={`text-xl font-medium leading-8 tabular-nums ${count > 0 ? "text-amber-800" : ""}`}>{count}</p>
              <p className="text-[13px] leading-5 text-ink-soft">{oldest ? `Oldest from ${formatDateTime(oldest)}` : "Nothing is open"}</p>
            </li>
          ))}
        </ul>
      </Section>

      <div className="flex items-center justify-between gap-4">
        <Choice label="Period" value={days} options={PERIODS} onChange={(next) => change({ days: next })} />
        <p className="tabular-nums">
          <span className="font-medium">{data.onlineWorkers}</span> workers are online now
        </p>
      </div>
      <dl className={`grid grid-cols-4 gap-x-6 gap-y-5 p-4 ${PANEL}`}>
        {NUMBERS.map(({ name, label, note, href }) => {
          const show = (value: number) => (name === "kept" ? formatBdt(value) : String(value));
          return (
            <div key={name}>
              <dt>
                <Link href={href(period)} className={LINK}>
                  {label}
                </Link>
              </dt>
              <dd>
                <p className="text-xl font-medium leading-8 tabular-nums">{show(data.now[name])}</p>
                <p className="tabular-nums leading-5">Before: {show(data.before[name])}</p>
                <p className="text-[13px] leading-5 text-ink-soft">{note}</p>
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="-mt-2 text-ink-soft">
        &ldquo;Before&rdquo; is {days === "1" ? "yesterday" : `the ${days} days before`}, up to the same time of day as now.
      </p>

      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start gap-4 xl:gap-6">
        <Section title="Requested and completed work per day">
          <DayChart days={data.days} />
        </Section>
        <Section title="Work requests per category">
          <CategoryChart categories={data.categories} />
        </Section>
      </div>
    </div>
  );
}

function DayChart({ days }: { days: AdminDashboard["days"] }) {
  const top = Math.max(1, ...days.flatMap(({ requests, completed }) => [requests, completed]));
  const every = Math.ceil(days.length / 7);
  return (
    <figure className="px-4 pb-4">
      <figcaption className="mb-3 flex gap-4 text-[13px] text-ink-soft">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Requested
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-emerald-700" /> Completed
        </span>
        <span className="ml-auto">Highest: {top}</span>
      </figcaption>
      <ol className="flex h-44 items-stretch gap-1 border-b border-ink/15">
        {days.map(({ day, requests, completed }) => {
          const text = `${shortDay.format(new Date(day))}: ${requests} requested, ${completed} completed`;
          return (
            <li key={day} title={text} className="flex min-w-0 flex-1 items-end justify-center gap-px rounded-t hover:bg-ink/4">
              <span className="sr-only">{text}</span>
              <span aria-hidden="true" className="w-full max-w-5 rounded-t-sm bg-amber-500" style={{ height: `${(requests / top) * 100}%` }} />
              <span aria-hidden="true" className="w-full max-w-5 rounded-t-sm bg-emerald-700" style={{ height: `${(completed / top) * 100}%` }} />
            </li>
          );
        })}
      </ol>
      <div aria-hidden="true" className="mt-1.5 flex gap-1 text-xs tabular-nums text-ink-soft">
        {days.map(({ day }, i) => (
          <span key={day} className="flex min-w-0 flex-1 justify-center whitespace-nowrap">
            {i % every === 0 && shortDay.format(new Date(day))}
          </span>
        ))}
      </div>
    </figure>
  );
}

function CategoryChart({ categories }: { categories: AdminDashboard["categories"] }) {
  if (categories.length === 0) return <p className="px-4 pb-6 pt-2 text-ink-soft">No work requests in this time</p>;
  return (
    <ul className="flex flex-col gap-2.5 px-4 pb-4">
      {categories.map(({ name, count }) => (
        <li key={name}>
          <div className="flex justify-between gap-4">
            <span className="truncate">{name}</span>
            <span className="tabular-nums">{count}</span>
          </div>
          <div aria-hidden="true" className="mt-1 h-1.5 rounded-full bg-ink/6">
            <div className="h-full rounded-full bg-emerald-700" style={{ width: `${(count / categories[0].count) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
