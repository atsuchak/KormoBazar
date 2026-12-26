"use client";

import type { ReactNode } from "react";
import { DataState } from "@/components/admin/DataState";
import type { AdminData } from "@/components/admin/hooks";
import { SECONDARY } from "@/components/admin/styles";
import type { AdminPage } from "@/lib/api";

export interface Column<T> {
  label: string;
  /** Name of the sort column in the backend. Left out when the list cannot be sorted by it. */
  sort?: string;
  number?: boolean;
  cell: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  /** Read by screen readers. */
  caption: string;
  columns: Column<T>[];
  list: AdminData<AdminPage<T>>;
  rowKey: (row: T) => number | string;
  empty: string;
  sort?: { by: string; ascending: boolean; onChange: (by: string, ascending: boolean) => void };
  page: number;
  onPage: (page: number) => void;
}

/** Dense table with a header that stays, sorting and paging. Gets its height from the parent. */
export function DataTable<T>({ caption, columns, list, rowKey, empty, sort, page, onPage }: DataTableProps<T>) {
  const { data, loading } = list;
  if (!data) return <DataState {...list} />;
  const first = page * data.pageSize;

  return (
    <>
      <div className={`relative min-h-0 flex-1 overflow-auto transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {columns.map(({ label, sort: by, number }) => {
                const active = by !== undefined && sort?.by === by;
                return (
                  <th
                    key={label}
                    scope="col"
                    aria-sort={active ? (sort.ascending ? "ascending" : "descending") : undefined}
                    className={`sticky top-0 z-10 whitespace-nowrap border-b border-ink/10 bg-[#f8f9f8] px-3 py-2 font-medium first:pl-4 last:pr-4 xl:px-4 text-ink-soft ${
                      number ? "text-right" : ""
                    }`}
                  >
                    {by && sort ? (
                      <button
                        type="button"
                        onClick={() => sort.onChange(by, active ? !sort.ascending : by === "name" || by === "email")}
                        className={`relative rounded transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                          active ? "text-ink" : ""
                        }`}
                      >
                        {label}
                        <svg aria-hidden="true" viewBox="0 0 12 12" className={`absolute -right-4 top-1/2 h-3 w-3 -translate-y-1/2 ${active ? "" : "opacity-0"}`}>
                          <path
                            d={active && sort.ascending ? "M3 7.5 6 4.5l3 3" : "M3 4.5l3 3 3-3"}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                          />
                        </svg>
                      </button>
                    ) : (
                      label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {data.items.map((row) => (
              <tr key={rowKey(row)} className="border-b border-ink/6 align-top transition-colors last:border-0 hover:bg-ink/2">
                {columns.map(({ label, number, cell }) => (
                  <td key={label} className={`px-3 py-2.5 leading-5 first:pl-4 last:pr-4 xl:px-4 ${number ? "whitespace-nowrap text-right tabular-nums" : ""}`}>
                    {cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {data.items.length === 0 && <p className="px-4 py-12 text-center text-sm text-ink-soft">{empty}</p>}
      </div>
      {(data.total > data.pageSize || page > 0) && (
        <nav aria-label={`Pages of ${caption}`} className="flex shrink-0 items-center gap-2 border-t border-ink/10 px-4 py-3">
          <p className="flex-1 text-sm tabular-nums text-ink-soft">
            {data.items.length > 0 && `${first + 1} to ${first + data.items.length} of ${data.total}`}
          </p>
          <button type="button" disabled={page === 0 || loading} onClick={() => onPage(page - 1)} className={SECONDARY}>
            Previous
          </button>
          <button
            type="button"
            disabled={first + data.items.length >= data.total || loading}
            onClick={() => onPage(page + 1)}
            className={SECONDARY}
          >
            Next
          </button>
        </nav>
      )}
    </>
  );
}
