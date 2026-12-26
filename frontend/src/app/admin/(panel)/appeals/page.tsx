"use client";

import Link from "next/link";
import { useState } from "react";
import { Choice } from "@/components/admin/Choice";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { formatDateTime } from "@/components/admin/format";
import { caseDecided, useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { ReasonDialog } from "@/components/admin/ReasonDialog";
import { PersonLink } from "@/components/admin/Section";
import { Status } from "@/components/admin/Status";
import { LINK, PANEL, SECONDARY } from "@/components/admin/styles";
import { postAdmin, type AdminAppeal, type AdminPage } from "@/lib/api";

export default function AdminAppealsPage() {
  const { params, change, pick } = useUrlFilters();
  const closed = params.get("open") === "false";
  const query = pick("page");
  query.set("open", String(!closed));
  const list = useAdminData<AdminPage<AdminAppeal>>(`appeals?${query}`);
  const [deciding, setDeciding] = useState<{ appeal: AdminAppeal; accept: boolean } | null>(null);

  const columns: Column<AdminAppeal>[] = [
    {
      label: "Booking",
      cell: (row) => (
        <Link href={row.requestId ? `/admin/bookings/work/${row.requestId}` : `/admin/bookings/rentals/${row.rentalId}`} className={LINK}>
          {row.requestId ? `Work ${row.requestId}` : `Rental ${row.rentalId}`}
        </Link>
      ),
    },
    { label: "Booked for", cell: (row) => <Time iso={row.startAt} /> },
    {
      label: "Marked as no-show",
      cell: (row) => (
        <div className="min-w-36">
          <PersonLink person={row.user} />
          <p className="text-ink-soft">
            by <PersonLink person={row.reportedBy} />, {formatDateTime(row.reportedAt)}
          </p>
        </div>
      ),
    },
    {
      label: "What they say",
      cell: (row) => <p className="min-w-48 whitespace-pre-line [overflow-wrap:anywhere]">{row.statement}</p>,
    },
    closed
      ? {
          label: "Decision",
          cell: (row) => (
            <div className="min-w-40">
              <Status value={row.status} />
              <p className="text-ink-soft [overflow-wrap:anywhere]">{row.decisionReason}</p>
              <p className="text-ink-soft">{row.decidedBy}</p>
            </div>
          ),
        }
      : {
          label: "Decide",
          cell: (row) => (
            <div className="flex flex-wrap gap-2">
              {[true, false].map((accept) => (
                <button key={String(accept)} type="button" onClick={() => setDeciding({ appeal: row, accept })} className={SECONDARY}>
                  {accept ? "Accept" : "Reject"}
                  <span className="sr-only"> the appeal of {row.user.name}</span>
                </button>
              ))}
            </div>
          ),
        },
  ];

  return (
    <>
      <h1 className="sr-only">No-show appeals</h1>
      <div className="mb-4 shrink-0">
        <Choice
          label="List"
          value={String(!closed)}
          options={{ true: "Open", false: "Decided" }}
          onChange={(open) => change({ open: open === "true" ? "" : open })}
        />
      </div>
      <div className={`flex min-h-40 flex-col overflow-hidden ${PANEL}`}>
        <DataTable
          caption="No-show appeals"
          columns={columns}
          list={list}
          rowKey={(row) => row.id}
          empty={closed ? "No appeal was decided yet" : "No open appeals"}
          page={Number(params.get("page")) || 0}
          onPage={(page) => change({ page: page ? String(page) : "" })}
        />
      </div>
      {deciding && (
        <ReasonDialog
          title={`${deciding.accept ? "Accept" : "Reject"} the appeal of ${deciding.appeal.user.name}`}
          text={
            deciding.accept
              ? "The no-show no longer counts against this user. The booking stays cancelled and no money moves."
              : "The no-show keeps counting against this user."
          }
          reasonLabel="Reason, the user sees it"
          confirm={deciding.accept ? "Accept appeal" : "Reject appeal"}
          onConfirm={async (reason) => {
            await postAdmin(`appeals/${deciding.appeal.id}/decide`, { accept: deciding.accept, reason });
          }}
          onClose={() => {
            setDeciding(null);
            // Also after a refusal, since another admin may have been faster.
            list.reload();
            caseDecided();
          }}
        />
      )}
    </>
  );
}

/** In two lines on a narrow screen. */
function Time({ iso }: { iso: string }) {
  return <span className="inline-block min-w-22 whitespace-normal xl:whitespace-nowrap">{formatDateTime(iso)}</span>;
}
