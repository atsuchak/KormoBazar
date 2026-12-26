"use client";

import Link from "next/link";
import { useState } from "react";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { formatDateTime } from "@/components/admin/format";
import { caseDecided, useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { ReasonDialog } from "@/components/admin/ReasonDialog";
import { PersonLink } from "@/components/admin/Section";
import { Status } from "@/components/admin/Status";
import { LINK, PANEL, SECONDARY } from "@/components/admin/styles";
import { postAdmin, type AdminOverdueRental, type AdminPage } from "@/lib/api";

/** "2 days 3 h" since the end. */
function since(iso: string): string {
  const hours = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 3_600_000));
  const days = Math.floor(hours / 24);
  return days ? `${days} day${days === 1 ? "" : "s"} ${hours % 24} h` : hours ? `${hours} h` : "Less than 1 h";
}

const columns = (remind: (row: AdminOverdueRental) => void): Column<AdminOverdueRental>[] => [
  {
    label: "Rental",
    cell: (row) => (
      <Link href={`/admin/bookings/rentals/${row.id}`} className={`tabular-nums ${LINK}`}>
        {row.id}
      </Link>
    ),
  },
  { label: "Machine", cell: (row) => row.machineName },
  {
    label: "Renter",
    cell: (row) => (
      <>
        <PersonLink person={row.renter} />
        <p className="whitespace-nowrap tabular-nums">
          {row.renterPhone ? (
            <a href={`tel:${row.renterPhone}`} className={LINK}>
              {row.renterPhone}
            </a>
          ) : (
            <span className="text-ink-soft">No phone number</span>
          )}
        </p>
        <button type="button" onClick={() => remind(row)} className={`mt-2 whitespace-nowrap ${SECONDARY}`}>
          Send reminder
        </button>
      </>
    ),
  },
  { label: "Owner", cell: (row) => <PersonLink person={row.owner} /> },
  {
    label: "Should be back",
    number: true,
    cell: (row) => (
      <>
        {formatDateTime(row.endAt)}
        <p className="text-ink-soft">{since(row.endAt)} ago</p>
      </>
    ),
  },
  {
    label: "Owner says not back",
    number: true,
    cell: ({ notBackReportedAt }) =>
      notBackReportedAt ? <span className="text-amber-800">{formatDateTime(notBackReportedAt)}</span> : "Not reported",
  },
  {
    label: "Next rental",
    cell: ({ next }) =>
      next ? (
        <div className="min-w-44">
          <Link href={`/admin/bookings/rentals/${next.id}`} className={LINK}>
            Rental {next.id}
          </Link>
          , <Status value={next.status} />
          <p className={Date.parse(next.startAt) < Date.now() ? "text-amber-800" : "text-ink-soft"}>
            {Date.parse(next.startAt) < Date.now() ? "Should have started" : "Starts"} {formatDateTime(next.startAt)}
          </p>
          <PersonLink person={next.renter} />
        </div>
      ) : (
        "None"
      ),
  },
];

export default function AdminOverduePage() {
  const { params, change, pick } = useUrlFilters();
  const [reminding, setReminding] = useState<AdminOverdueRental | null>(null);
  const list = useAdminData<AdminPage<AdminOverdueRental>>(`rentals/overdue?${pick("page")}`);
  return (
    <>
      <h1 className="sr-only">Overdue machines</h1>
      <div className={`flex min-h-40 flex-col overflow-hidden ${PANEL}`}>
        <DataTable
          caption="Overdue machines"
          columns={columns(setReminding)}
          list={list}
          rowKey={(row) => row.id}
          empty="No machine is overdue"
          page={Number(params.get("page")) || 0}
          onPage={(page) => change({ page: page ? String(page) : "" })}
        />
      </div>
      {reminding && (
        <ReasonDialog
          title={`Remind ${reminding.renter.name}, rental ${reminding.id}`}
          text={`The renter gets a notification to bring back "${reminding.machineName}". The rental and the money stay as they are.`}
          reasonLabel="Message, the renter reads it"
          confirm="Send reminder"
          onConfirm={async (reason) => {
            await postAdmin(`rentals/${reminding.id}/remind`, { reason });
          }}
          onClose={() => {
            setReminding(null);
            // The machine may be back meanwhile.
            list.reload();
            caseDecided();
          }}
        />
      )}
    </>
  );
}
