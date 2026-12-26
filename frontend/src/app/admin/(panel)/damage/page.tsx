"use client";

import Link from "next/link";
import { Choice } from "@/components/admin/Choice";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { formatBdt, formatDateTime } from "@/components/admin/format";
import { useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { PersonLink } from "@/components/admin/Section";
import { Status } from "@/components/admin/Status";
import { LINK, PANEL } from "@/components/admin/styles";
import type { AdminDamageClaim, AdminPage } from "@/lib/api";

const COLUMNS: Column<AdminDamageClaim>[] = [
  {
    label: "Claim",
    cell: (row) => (
      <Link href={`/admin/damage/${row.id}`} className={`tabular-nums ${LINK}`}>
        {row.id}
      </Link>
    ),
  },
  { label: "Machine", cell: (row) => row.machineName },
  { label: "Owner", cell: (row) => <PersonLink person={row.owner} /> },
  { label: "Renter", cell: (row) => <PersonLink person={row.renter} /> },
  { label: "Claimed", number: true, cell: (row) => formatBdt(row.claimed) },
  { label: "Approved", number: true, cell: (row) => (row.approved === null ? "None" : formatBdt(row.approved)) },
  { label: "Status", cell: (row) => <Status value={row.status} /> },
  { label: "Reported", number: true, cell: (row) => formatDateTime(row.createdAt) },
];

export default function AdminDamagePage() {
  const { params, change, pick } = useUrlFilters();
  const closed = params.get("open") === "false";
  const query = pick("page");
  query.set("open", String(!closed));
  const list = useAdminData<AdminPage<AdminDamageClaim>>(`damage-claims?${query}`);

  return (
    <>
      <h1 className="sr-only">Damage claims</h1>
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
          caption="Damage claims"
          columns={COLUMNS}
          list={list}
          rowKey={(row) => row.id}
          empty={closed ? "No damage claim was decided yet" : "No open damage claims"}
          page={Number(params.get("page")) || 0}
          onPage={(page) => change({ page: page ? String(page) : "" })}
        />
      </div>
    </>
  );
}
