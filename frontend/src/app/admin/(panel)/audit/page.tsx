"use client";

import { AuditTable } from "@/components/admin/AuditTable";
import { DateFilter, SelectFilter, TextFilter } from "@/components/admin/Filters";
import { ACTIONS } from "@/components/admin/format";
import { useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { PANEL } from "@/components/admin/styles";
import type { AdminPage, AuditEntry } from "@/lib/api";

const TARGETS = {
  USER: "Users",
  PAYMENT: "Payments",
  REPORT: "Reports",
  DISPUTE: "Disputes",
  APPEAL: "Appeals",
  DAMAGE_CLAIM: "Damage claims",
  OWNER_APPEAL: "Owner appeals",
  RENTAL: "Rentals",
  GIG: "Gigs",
  JOB_POST: "Job posts",
  MACHINE: "Machines",
  REVIEW: "Reviews",
  CATEGORY: "Categories",
  SETTINGS: "Settings",
  ANNOUNCEMENT: "Announcements",
  EXPORT: "Exports",
};

export default function AdminAuditPage() {
  const { params, change, pick } = useUrlFilters();
  const query = pick("admin", "action", "targetType", "targetId", "from", "to", "page");
  const list = useAdminData<AdminPage<AuditEntry>>(`audit?${query}`);
  const value = (name: string) => params.get(name) ?? "";

  return (
    <>
      <h1 className="sr-only">Audit log</h1>
      <div role="search" className="mb-4 flex shrink-0 flex-wrap items-center gap-2">
        <TextFilter label="Admin name or email" value={value("admin")} onChange={(admin) => change({ admin }, true)} className="w-52" />
        <SelectFilter
          label="Target"
          all="All targets"
          value={value("targetType")}
          options={TARGETS}
          onChange={(targetType) => change({ targetType })}
        />
        <TextFilter label="Target ID" digits value={value("targetId")} onChange={(targetId) => change({ targetId }, true)} className="w-28" />
        <SelectFilter label="Action" all="All actions" value={value("action")} options={ACTIONS} onChange={(action) => change({ action })} />
        <DateFilter label="From" value={value("from")} onChange={(from) => change({ from })} />
        <DateFilter label="To" value={value("to")} onChange={(to) => change({ to })} />
      </div>
      <div className={`flex min-h-0 flex-col overflow-hidden ${PANEL}`}>
        <AuditTable
          list={list}
          page={Number(value("page")) || 0}
          onPage={(page) => change({ page: page ? String(page) : "" })}
          empty="No entry matches these filters"
        />
      </div>
    </>
  );
}
