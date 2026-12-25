"use client";

import Link from "next/link";
import { Choice } from "@/components/admin/Choice";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { formatDateTime } from "@/components/admin/format";
import { useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { PersonLink } from "@/components/admin/Section";
import { Status } from "@/components/admin/Status";
import { LINK, PANEL } from "@/components/admin/styles";
import type { AdminDispute, AdminPage } from "@/lib/api";

const COLUMNS: Column<AdminDispute>[] = [
  {
    label: "Dispute",
    cell: (row) => (
      <Link href={`/admin/disputes/${row.id}`} className={`tabular-nums ${LINK}`}>
        {row.id}
      </Link>
    ),
  },
  { label: "Work", cell: (row) => `${row.category}, ${row.area}` },
  { label: "Customer", cell: (row) => <PersonLink person={row.customer} /> },
  { label: "Worker", cell: (row) => <PersonLink person={row.worker} /> },
  { label: "Opened by", cell: (row) => (row.openedByWorker ? "Worker" : "Customer") },
  { label: "Status", cell: (row) => <Status value={row.status} /> },
  { label: "Opened", number: true, cell: (row) => formatDateTime(row.createdAt) },
];

export default function AdminDisputesPage() {
  const { params, change, pick } = useUrlFilters();
  const closed = params.get("open") === "false";
  const query = pick("page");
  query.set("open", String(!closed));
  const list = useAdminData<AdminPage<AdminDispute>>(`disputes?${query}`);

  return (
    <>
      <h1 className="sr-only">Disputes</h1>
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
          caption="Disputes"
          columns={COLUMNS}
          list={list}
          rowKey={(row) => row.id}
          empty={closed ? "No dispute was decided yet" : "No open disputes"}
          page={Number(params.get("page")) || 0}
          onPage={(page) => change({ page: page ? String(page) : "" })}
        />
      </div>
    </>
  );
}
