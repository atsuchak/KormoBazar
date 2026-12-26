"use client";

import { Choice } from "@/components/admin/Choice";
import { PAYMENT_COLUMNS, PAYOUT_COLUMNS, statusOptions } from "@/components/admin/columns";
import { DataTable } from "@/components/admin/DataTable";
import { ExportButton } from "@/components/admin/ExportButton";
import { DateFilter, SelectFilter, TextFilter } from "@/components/admin/Filters";
import { formatBdt } from "@/components/admin/format";
import { useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { SandboxNotice } from "@/components/admin/SandboxNotice";
import { Fact } from "@/components/admin/Section";
import { PANEL } from "@/components/admin/styles";
import type { AdminPage, AdminPayment, AdminPaymentTotals, AdminPayout } from "@/lib/api";

const VIEWS = { payments: "Payments", review: "To review", payouts: "Payouts", waiting: "Waiting for bKash" };
type View = keyof typeof VIEWS;

/** Views that are one status of a longer list. */
const FIXED: Partial<Record<View, string>> = { review: "NEEDS_REVIEW", waiting: "WAITING_FOR_BKASH" };
const PAYMENT_STATUSES = statusOptions("INITIATED", "PAID", "NEEDS_REVIEW", "FAILED", "REFUNDED", "CLOSED");
const PAYOUT_STATUSES = statusOptions("WAITING_FOR_BKASH", "RECORDED");

export default function AdminPaymentsPage() {
  const { params, change, pick } = useUrlFilters();
  const value = (name: string) => params.get(name) ?? "";
  const view: View = value("view") in VIEWS ? (value("view") as View) : "payments";
  const payouts = view === "payouts" || view === "waiting";
  const query = pick("q", "status", "from", "to", "sort", "asc", "page");
  const fixed = FIXED[view];
  if (fixed) query.set("status", fixed);
  const list = useAdminData<AdminPage<AdminPayment | AdminPayout>>(`${payouts ? "payouts" : "payments"}?${query}`);
  const totals = useAdminData<AdminPaymentTotals>(`payments/totals?${pick("from", "to")}`);
  const amount = (name: keyof AdminPaymentTotals) => (totals.data ? formatBdt(totals.data[name]) : totals.errorStatus === null ? "Loading" : "Not available");
  const table = {
    caption: VIEWS[view],
    empty: view === "review" ? "No payment waits for a decision" : "Nothing matches these filters",
    sort: {
      by: value("sort") || "date",
      ascending: value("asc") === "true",
      onChange: (sort: string, ascending: boolean) => change({ sort, asc: String(ascending) }),
    },
    page: Number(value("page")) || 0,
    onPage: (page: number) => change({ page: page ? String(page) : "" }),
  };

  return (
    <>
      <h1 className="sr-only">Payments</h1>
      <section aria-label="Totals" className={`mb-4 shrink-0 ${PANEL}`}>
        <dl className="grid grid-cols-5 gap-x-6 px-4 pb-2 pt-4 text-base">
          <Fact label="Received">{amount("received")}</Fact>
          <Fact label="Refunded to customers">{amount("refunded")}</Fact>
          <Fact label="Paid to workers and owners">{amount("paidToWorkers")}</Fact>
          <Fact label="Held for work and rentals">{amount("held")}</Fact>
          <Fact label="Kept by KormoBazar">{amount("kept")}</Fact>
        </dl>
        <p className="px-4 pb-1 leading-5 text-ink-soft">
          {value("from") || value("to") ? "Payments that arrived in the chosen period" : "Payments of all time"}, without the ones in review
        </p>
        <SandboxNotice />
      </section>
      <div className="mb-3 shrink-0">
        <Choice label="List" value={view} options={VIEWS} onChange={(next) => change({ view: next, status: "", sort: "", asc: "" })} />
      </div>
      <div role="search" className="mb-4 flex shrink-0 flex-wrap items-center gap-2">
        <TextFilter label="Booking ID or name" value={value("q")} onChange={(q) => change({ q }, true)} className="w-60" />
        {!fixed && (
          <SelectFilter
            label="Status"
            all="All statuses"
            value={value("status")}
            options={payouts ? PAYOUT_STATUSES : PAYMENT_STATUSES}
            onChange={(status) => change({ status })}
          />
        )}
        <DateFilter label="From" value={value("from")} onChange={(from) => change({ from })} />
        <DateFilter label="to" value={value("to")} onChange={(to) => change({ to })} />
        {list.data && (
          <p role="status" className="ml-auto text-sm tabular-nums text-ink-soft">
            {list.data.total} found
          </p>
        )}
        <ExportButton path={`${payouts ? "payouts" : "payments"}?${query}`} />
      </div>
      <div className={`flex min-h-40 flex-col overflow-hidden ${PANEL}`}>
        {/* While the other list loads, the old rows do not fit the new columns. */}
        {payouts ? (
          <DataTable {...table} columns={PAYOUT_COLUMNS} list={{ ...list, data: only(list.data, isPayout) }} rowKey={(row) => row.id} />
        ) : (
          <DataTable {...table} columns={PAYMENT_COLUMNS} list={{ ...list, data: only(list.data, isPayment) }} rowKey={(row) => row.id} />
        )}
      </div>
    </>
  );
}

const isPayout = (row: AdminPayment | AdminPayout): row is AdminPayout => "paymentId" in row;
const isPayment = (row: AdminPayment | AdminPayout): row is AdminPayment => !isPayout(row);

function only<T extends AdminPayment | AdminPayout>(
  page: AdminPage<AdminPayment | AdminPayout> | null,
  fits: (row: AdminPayment | AdminPayout) => row is T
): AdminPage<T> | null {
  return page?.items.every(fits) ? { ...page, items: page.items.filter(fits) } : null;
}
