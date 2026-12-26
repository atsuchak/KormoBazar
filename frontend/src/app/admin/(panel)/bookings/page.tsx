"use client";

import { Choice } from "@/components/admin/Choice";
import { BOOKING_TYPES, bookingColumns, statusOptions, WORK_KINDS, type BookingType } from "@/components/admin/columns";
import { DataTable } from "@/components/admin/DataTable";
import { ExportButton } from "@/components/admin/ExportButton";
import { DateFilter, SelectFilter, TextFilter } from "@/components/admin/Filters";
import { useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { PANEL } from "@/components/admin/styles";
import type { AdminBooking, AdminPage } from "@/lib/api";

const STATUSES: Record<BookingType, Record<string, string>> = {
  work: statusOptions("OPEN", "REQUESTED", "HELD", "AWAITING_PAYMENT", "CONFIRMED", "COMPLETED", "DECLINED", "CANCELLED", "EXPIRED"),
  jobs: statusOptions("OPEN", "PARTIALLY_FILLED", "FILLED", "CANCELLED", "EXPIRED"),
  rentals: statusOptions(
    "REQUESTED", "AWAITING_PAYMENT", "CONFIRMED", "HANDOVER_SUBMITTED", "IN_USE", "RETURN_SUBMITTED", "DISPUTED", "COMPLETED", "DECLINED", "CANCELLED", "EXPIRED"
  ),
};

export default function AdminBookingsPage() {
  const { params, change, pick } = useUrlFilters();
  const value = (name: string) => params.get(name) ?? "";
  const type: BookingType = value("type") in BOOKING_TYPES ? (value("type") as BookingType) : "work";
  const list = useAdminData<AdminPage<AdminBooking>>(
    `${type}?${pick("q", "status", "kind", "category", "from", "to", "sort", "asc", "page")}`
  );
  const { data: categories } = useAdminData<{ id: number; name: string; domain: string }[]>("categories");
  const domain = type === "rentals" ? "MACHINERY" : "LABOR";

  return (
    <>
      <h1 className="sr-only">Bookings</h1>
      <div className="mb-3 shrink-0">
        <Choice
          label="Kind of booking"
          value={type}
          options={BOOKING_TYPES}
          // Each list has its own statuses and categories.
          onChange={(next) => change({ type: next, status: "", kind: "", category: "", sort: "", asc: "" })}
        />
      </div>
      <div role="search" className="mb-4 flex shrink-0 flex-wrap items-center gap-2">
        <TextFilter label="ID or name of either side" value={value("q")} onChange={(q) => change({ q }, true)} className="w-60" />
        <SelectFilter label="Status" all="All statuses" value={value("status")} options={STATUSES[type]} onChange={(status) => change({ status })} />
        {type === "work" && (
          <SelectFilter label="Kind" all="All kinds" value={value("kind")} options={WORK_KINDS} onChange={(kind) => change({ kind })} />
        )}
        <SelectFilter
          label="Category"
          all="All categories"
          value={value("category")}
          options={Object.fromEntries((categories ?? []).filter((c) => c.domain === domain).map((c) => [c.id, c.name]))}
          onChange={(category) => change({ category })}
        />
        <DateFilter label="Created from" value={value("from")} onChange={(from) => change({ from })} />
        <DateFilter label="to" value={value("to")} onChange={(to) => change({ to })} />
        {list.data && (
          <p role="status" className="ml-auto text-sm tabular-nums text-ink-soft">
            {list.data.total} found
          </p>
        )}
        <ExportButton path={`${type}?${pick("q", "status", "kind", "category", "from", "to")}`} />
      </div>
      <div className={`flex min-h-0 flex-col overflow-hidden ${PANEL}`}>
        <DataTable
          key={type}
          caption={BOOKING_TYPES[type]}
          columns={bookingColumns(type)}
          list={list}
          rowKey={(row) => row.id}
          empty="Nothing matches these filters"
          sort={{
            by: value("sort") || "created",
            ascending: value("asc") === "true",
            onChange: (sort, ascending) => change({ sort, asc: String(ascending) }),
          }}
          page={Number(value("page")) || 0}
          onPage={(page) => change({ page: page ? String(page) : "" })}
        />
      </div>
    </>
  );
}
