"use client";

import { allOf } from "@/components/admin/columns";
import { DataState } from "@/components/admin/DataState";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { DemandMap, isShort } from "@/components/admin/DemandMap";
import { SelectFilter } from "@/components/admin/Filters";
import { useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { Section } from "@/components/admin/Section";
import type { DemandArea, FailedSearches } from "@/lib/api";

const PERIODS = { "7": "Last 7 days", "90": "Last 90 days" };

const AREAS: Column<DemandArea>[] = [
  { label: "Area", cell: (row) => <span className="[overflow-wrap:anywhere]">{row.area}</span> },
  { label: "Requests", number: true, cell: (row) => row.requests },
  { label: "Workers", number: true, cell: (row) => <span className={isShort(row) ? "text-orange-800" : ""}>{row.workers}</span> },
  { label: "Online now", number: true, cell: (row) => row.online },
];

const hour = (value: number) => `${String(value).padStart(2, "0")}:00`;
const FAILED: Column<FailedSearches>[] = [
  { label: "Area", cell: (row) => <span className="[overflow-wrap:anywhere]">{row.area}</span> },
  { label: "Category", cell: (row) => row.category },
  { label: "Failed", number: true, cell: (row) => row.failed },
  { label: "Share", number: true, cell: (row) => `${Math.round((row.failed / row.total) * 100)}% of ${row.total}` },
  { label: "Nobody was nearby", number: true, cell: (row) => row.nobodyNearby },
  { label: "Nobody accepted", number: true, cell: (row) => row.nobodyAccepted },
  { label: "Customer cancelled", number: true, cell: (row) => row.customerCancelled },
  { label: "Usual time", number: true, cell: (row) => `${hour(row.hour)} to ${hour((row.hour + 1) % 24)}` },
];

export default function AdminDemandPage() {
  const { params, change, pick } = useUrlFilters();
  const value = (name: string) => params.get(name) ?? "";
  const query = pick("category", "days");
  const demand = useAdminData<DemandArea[]>(`insights/demand?${query}`);
  const failed = useAdminData<FailedSearches[]>(`insights/failed?${query}`);
  const { data: categories } = useAdminData<{ id: number; name: string; domain: string }[]>("categories");
  const table = { page: 0, onPage: () => {} };

  return (
    <>
      <h1 className="sr-only">Demand</h1>
      <div role="search" className="mb-4 flex shrink-0 flex-wrap items-center gap-2">
        <SelectFilter
          label="Category"
          all="All categories"
          value={value("category")}
          options={Object.fromEntries((categories ?? []).filter((c) => c.domain === "LABOR").map((c) => [c.id, c.name]))}
          onChange={(category) => change({ category })}
        />
        <SelectFilter label="Period" all="Last 30 days" value={value("days")} options={PERIODS} onChange={(days) => change({ days })} />
      </div>
      <div className="flex flex-col gap-4 xl:gap-6">
        <Section title="Requests compared with workers">
          <p className="px-4 pb-3 leading-5 text-ink-soft">
            Live requests and bookings of one worker, in squares of about 2 km. Workers are those who live there and do this work, as of now.
            Orange means more requests than workers. Areas with fewer than 3 customers are left out.
          </p>
          <div className="grid h-105 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] border-t border-ink/10">
            {demand.data ? <DemandMap areas={demand.data} /> : <DataState {...demand} />}
            <div className="flex min-h-0 flex-col border-l border-ink/10">
              <DataTable
                {...table}
                caption="Areas"
                columns={AREAS}
                list={{ ...demand, data: demand.data && allOf(demand.data).data }}
                rowKey={(row) => `${row.latitude},${row.longitude}`}
                empty="No area has requests of at least 3 customers in this time"
              />
            </div>
          </div>
        </Section>
        <Section title="Live requests that ended without a worker">
          <p className="px-4 pb-3 leading-5 text-ink-soft">
            Nobody was nearby: no free worker could be asked. Nobody accepted: at least one was asked. Customer cancelled: while the search was
            still running. The 100 rows with the most failed searches.
          </p>
          <DataTable
            {...table}
            caption="Failed searches"
            columns={FAILED}
            list={{ ...failed, data: failed.data && allOf(failed.data).data }}
            rowKey={(row) => `${row.area}|${row.category}`}
            empty="Every search found a worker in this time"
          />
        </Section>
      </div>
    </>
  );
}
