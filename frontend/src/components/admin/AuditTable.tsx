"use client";

import Link from "next/link";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { ACTIONS, formatDateTime, words } from "@/components/admin/format";
import type { AdminData } from "@/components/admin/hooks";
import { LINK } from "@/components/admin/styles";
import type { AdminPage, AuditEntry } from "@/lib/api";

const text = (value: unknown) => (value === undefined || value === null ? "none" : /^[A-Z_]+$/.test(String(value)) ? words(String(value)) : String(value));

/** Targets with a page of their own. */
const PAGES: Record<string, string> = { PAYMENT: "payments", REPORT: "reports", DISPUTE: "disputes", DAMAGE_CLAIM: "damage", OWNER_APPEAL: "owner-appeals", RENTAL: "bookings/rentals" };

/** "Status: Active to Suspended" for every value that changed, "Name: Mason" for one that is new. */
function changes({ oldValues, newValues }: AuditEntry): string[] {
  const names = new Set([...Object.keys(newValues ?? {}), ...Object.keys(oldValues ?? {})]);
  return [...names]
    .filter((name) => oldValues?.[name] !== newValues?.[name])
    .map((name) =>
      oldValues && name in oldValues
        ? `${words(name)}: ${text(oldValues[name])} to ${text(newValues?.[name])}`
        : `${words(name)}: ${text(newValues?.[name])}`
    );
}

const COLUMNS: Column<AuditEntry>[] = [
  { label: "Time", cell: (entry) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(entry.createdAt)}</span> },
  { label: "Admin", cell: (entry) => entry.adminName },
  { label: "Action", cell: (entry) => <span className="whitespace-nowrap">{ACTIONS[entry.action] ?? words(entry.action)}</span> },
  {
    label: "Target",
    cell: (entry) =>
      entry.targetType === "USER" && entry.targetName ? (
        <Link href={`/admin/users/${entry.targetId}`} className={LINK}>
          {entry.targetName}
        </Link>
      ) : PAGES[entry.targetType] ? (
        <Link href={`/admin/${PAGES[entry.targetType]}/${entry.targetId}`} className={LINK}>
          {words(entry.targetType)} {entry.targetId}
        </Link>
      ) : (
        // Settings and exports are not one thing of many.
        `${words(entry.targetType)} ${entry.targetId || ""}`
      ),
  },
  { label: "Reason", cell: (entry) => <p className="min-w-36 whitespace-pre-line [overflow-wrap:anywhere]">{entry.reason}</p> },
  {
    label: "Change",
    cell: (entry) => changes(entry).map((line) => <p key={line} className="text-ink-soft [overflow-wrap:anywhere]">{line}</p>),
  },
];

interface AuditTableProps {
  list: AdminData<AdminPage<AuditEntry>>;
  page: number;
  onPage: (page: number) => void;
  empty: string;
  /** On the page of one user the target is always the same. */
  hideTarget?: boolean;
}

export function AuditTable({ hideTarget, ...table }: AuditTableProps) {
  const columns = hideTarget ? COLUMNS.filter(({ label }) => label !== "Target") : COLUMNS;
  return <DataTable caption="Audit log" columns={columns} rowKey={(entry) => entry.id} {...table} />;
}
