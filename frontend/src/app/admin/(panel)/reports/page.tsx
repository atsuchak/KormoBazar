"use client";

import { Choice } from "@/components/admin/Choice";
import { REPORT_COLUMNS, REPORT_TARGETS } from "@/components/admin/columns";
import { DataTable } from "@/components/admin/DataTable";
import { SelectFilter } from "@/components/admin/Filters";
import { useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { PANEL } from "@/components/admin/styles";
import type { AdminPage, AdminReport } from "@/lib/api";

export default function AdminReportsPage() {
  const { params, change, pick } = useUrlFilters();
  const closed = params.get("open") === "false";
  const query = pick("target", "page");
  query.set("open", String(!closed));
  const list = useAdminData<AdminPage<AdminReport>>(`reports?${query}`);

  return (
    <>
      <h1 className="sr-only">Reports</h1>
      <div role="search" className="mb-4 flex shrink-0 flex-wrap items-center gap-2">
        <Choice
          label="List"
          value={String(!closed)}
          options={{ true: "Open", false: "Closed" }}
          onChange={(open) => change({ open: open === "true" ? "" : open })}
        />
        <SelectFilter label="About" all="About anything" value={params.get("target") ?? ""} options={REPORT_TARGETS} onChange={(target) => change({ target })} />
      </div>
      <div className={`flex min-h-40 flex-col overflow-hidden ${PANEL}`}>
        <DataTable
          caption="Reports"
          columns={REPORT_COLUMNS}
          list={list}
          rowKey={(row) => row.id}
          empty={closed ? "No report was closed yet" : "No open reports"}
          page={Number(params.get("page")) || 0}
          onPage={(page) => change({ page: page ? String(page) : "" })}
        />
      </div>
    </>
  );
}
