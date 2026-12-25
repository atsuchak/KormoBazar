"use client";

import { useState } from "react";
import { Choice } from "@/components/admin/Choice";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { SelectFilter, TextFilter } from "@/components/admin/Filters";
import { formatDateTime } from "@/components/admin/format";
import { useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { ReasonDialog } from "@/components/admin/ReasonDialog";
import { PersonLink } from "@/components/admin/Section";
import { DANGER, PANEL, SECONDARY } from "@/components/admin/styles";
import { postAdmin, type AdminContent, type AdminPage } from "@/lib/api";

const KINDS = { GIG: "Gigs", JOB_POST: "Job posts", MACHINE: "Machines", REVIEW: "Reviews" };
type Kind = keyof typeof KINDS;

export default function AdminContentPage() {
  const { params, change, pick } = useUrlFilters();
  const value = (name: string) => params.get(name) ?? "";
  const kind: Kind = value("kind") in KINDS ? (value("kind") as Kind) : "GIG";
  const list = useAdminData<AdminPage<AdminContent>>(`content/${kind}?${pick("q", "hidden", "page")}`);
  const [changing, setChanging] = useState<AdminContent | null>(null);

  const columns: Column<AdminContent>[] = [
    { label: "ID", cell: (row) => <span className="tabular-nums">{row.id}</span> },
    {
      label: kind === "REVIEW" ? "Review" : "Content",
      cell: (row) => (
        <div className="min-w-48 max-w-prose [overflow-wrap:anywhere]">
          <p className="font-medium">{row.title}</p>
          {row.text && <p className="line-clamp-3 whitespace-pre-line text-ink-soft">{row.text}</p>}
        </div>
      ),
    },
    { label: "Written by", cell: (row) => <PersonLink person={row.owner} /> },
    {
      label: "Visibility",
      cell: (row) =>
        row.hiddenAt ? (
          <div className="min-w-32">
            <p className="text-amber-800">Hidden, {formatDateTime(row.hiddenAt)}</p>
            <p className="text-ink-soft [overflow-wrap:anywhere]">{row.hiddenReason}</p>
          </div>
        ) : (
          "Not hidden"
        ),
    },
    { label: "Created", number: true, cell: (row) => formatDateTime(row.createdAt) },
    {
      label: "Action",
      cell: (row) => (
        <button type="button" onClick={() => setChanging(row)} className={row.hiddenAt ? SECONDARY : DANGER}>
          {row.hiddenAt ? "Show" : "Hide"}
          <span className="sr-only"> {row.title}</span>
        </button>
      ),
    },
  ];

  return (
    <>
      <h1 className="sr-only">Content</h1>
      <div className="mb-3 shrink-0">
        <Choice label="Kind of content" value={kind} options={KINDS} onChange={(next) => change({ kind: next })} />
      </div>
      <div role="search" className="mb-4 flex shrink-0 flex-wrap items-center gap-2">
        <TextFilter label="Text or name" value={value("q")} onChange={(q) => change({ q }, true)} className="w-60" />
        <SelectFilter
          label="Visibility"
          all="Hidden or not"
          value={value("hidden")}
          options={{ true: "Hidden", false: "Not hidden" }}
          onChange={(hidden) => change({ hidden })}
        />
        {list.data && (
          <p role="status" className="ml-auto text-sm tabular-nums text-ink-soft">
            {list.data.total} found
          </p>
        )}
      </div>
      <div className={`flex min-h-40 flex-col overflow-hidden ${PANEL}`}>
        <DataTable
          caption={KINDS[kind]}
          columns={columns}
          list={list}
          rowKey={(row) => row.id}
          empty="Nothing matches these filters"
          page={Number(value("page")) || 0}
          onPage={(page) => change({ page: page ? String(page) : "" })}
        />
      </div>
      {changing && (
        <ReasonDialog
          title={`${changing.hiddenAt ? "Show" : "Hide"} "${changing.title}" of ${changing.owner.name}`}
          text={
            changing.hiddenAt
              ? "Everyone can see it again. The user gets a notification with your reason."
              : kind === "REVIEW"
                ? "Nobody sees it any more and it no longer counts in the rating. The user who wrote it gets a notification with your reason."
                : "Nobody but its owner sees it any more. Agreed work and rentals go on. The owner gets a notification with your reason."
          }
          reasonLabel="Reason, the user sees it"
          confirm={changing.hiddenAt ? "Show again" : "Hide"}
          danger={!changing.hiddenAt}
          onConfirm={async (reason) => {
            await postAdmin(`content/${kind}/${changing.id}/${changing.hiddenAt ? "show" : "hide"}`, { reason });
          }}
          onClose={() => {
            setChanging(null);
            list.reload();
          }}
        />
      )}
    </>
  );
}
