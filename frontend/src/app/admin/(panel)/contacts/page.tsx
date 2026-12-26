"use client";

import { useState } from "react";
import { Choice } from "@/components/admin/Choice";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { formatDateTime } from "@/components/admin/format";
import { caseDecided, useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { ReasonDialog } from "@/components/admin/ReasonDialog";
import { LINK, PANEL, SECONDARY } from "@/components/admin/styles";
import { postAdmin, type AdminContactRequest, type AdminPage } from "@/lib/api";

const columns = (called: (row: AdminContactRequest) => void): Column<AdminContactRequest>[] => [
  { label: "Asked", cell: (row) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(row.createdAt)}</span> },
  {
    label: "Phone",
    cell: (row) => (
      <a href={`tel:${row.phone}`} className={`whitespace-nowrap tabular-nums ${LINK}`}>
        {row.phone}
      </a>
    ),
  },
  {
    label: "Question",
    cell: ({ question }) => (
      <p className={`min-w-60 whitespace-pre-line [overflow-wrap:anywhere] ${question ? "" : "text-ink-soft"}`}>{question ?? "No question"}</p>
    ),
  },
  {
    label: "Call",
    cell: (row) =>
      row.calledAt ? (
        <div className="min-w-44">
          {row.note}
          <p className="text-ink-soft">
            {row.calledBy ?? "Deleted admin"}, {formatDateTime(row.calledAt)}
          </p>
        </div>
      ) : (
        <button type="button" onClick={() => called(row)} className={`whitespace-nowrap ${SECONDARY}`}>
          Mark as called
        </button>
      ),
  },
];

/** Visitors who left their number on the landing page. */
export default function AdminContactsPage() {
  const { params, change, pick } = useUrlFilters();
  const [calling, setCalling] = useState<AdminContactRequest | null>(null);
  const done = params.get("open") === "false";
  const list = useAdminData<AdminPage<AdminContactRequest>>(`contact-requests?${pick("open", "page")}`);

  return (
    <>
      <h1 className="sr-only">Call requests</h1>
      <div role="search" className="mb-4 flex shrink-0 flex-wrap items-center gap-2">
        <Choice
          label="List"
          value={String(!done)}
          options={{ true: "To call", false: "Called" }}
          onChange={(open) => change({ open: open === "true" ? "" : open })}
        />
      </div>
      <div className={`flex min-h-40 flex-col overflow-hidden ${PANEL}`}>
        <DataTable
          caption="Call requests"
          columns={columns(setCalling)}
          list={list}
          rowKey={(row) => row.id}
          empty={done ? "Nobody was called yet" : "Nobody is waiting for a call"}
          page={Number(params.get("page")) || 0}
          onPage={(page) => change({ page: page ? String(page) : "" })}
        />
      </div>
      {calling && (
        <ReasonDialog
          title={`Called ${calling.phone}`}
          text="It moves to the called list. Only admins can read the note."
          reasonLabel="What came out of the call"
          confirm="Mark as called"
          onConfirm={async (reason) => {
            await postAdmin(`contact-requests/${calling.id}/called`, { reason });
          }}
          onClose={() => {
            setCalling(null);
            // Another admin may have called meanwhile.
            list.reload();
            caseDecided();
          }}
        />
      )}
    </>
  );
}
