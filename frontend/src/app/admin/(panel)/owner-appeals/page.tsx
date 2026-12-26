"use client";

import Link from "next/link";
import { Choice } from "@/components/admin/Choice";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { formatDateTime } from "@/components/admin/format";
import { useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { PersonLink } from "@/components/admin/Section";
import { Status } from "@/components/admin/Status";
import { LINK, PANEL } from "@/components/admin/styles";
import type { AdminOwnerAppeal, AdminPage } from "@/lib/api";

const COLUMNS: Column<AdminOwnerAppeal>[] = [
  {
    label: "Appeal",
    cell: (row) => (
      <Link href={`/admin/owner-appeals/${row.id}`} className={`tabular-nums ${LINK}`}>
        {row.id}
      </Link>
    ),
  },
  { label: "Owner", cell: (row) => <PersonLink person={row.user} /> },
  { label: "Status", cell: (row) => <Status value={row.status} /> },
  { label: "Sent", number: true, cell: (row) => formatDateTime(row.createdAt) },
];

export default function AdminOwnerAppealsPage() {
  const { params, change, pick } = useUrlFilters();
  const closed = params.get("open") === "false";
  const query = pick("page");
  query.set("open", String(!closed));
  const list = useAdminData<AdminPage<AdminOwnerAppeal>>(`owner-appeals?${query}`);

  return (
    <>
      <h1 className="sr-only">Owner appeals</h1>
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
          caption="Owner appeals"
          columns={COLUMNS}
          list={list}
          rowKey={(row) => row.id}
          empty={closed ? "No appeal was decided yet" : "No open appeals"}
          page={Number(params.get("page")) || 0}
          onPage={(page) => change({ page: page ? String(page) : "" })}
        />
      </div>
    </>
  );
}
