"use client";

import { useState } from "react";
import { allOf } from "@/components/admin/columns";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { formatDateTime } from "@/components/admin/format";
import { useAdminData } from "@/components/admin/hooks";
import { ReasonDialog } from "@/components/admin/ReasonDialog";
import { PersonLink } from "@/components/admin/Section";
import { PANEL, SECONDARY } from "@/components/admin/styles";
import { postAdmin, type AdminHint } from "@/lib/api";

const describe = ({ kind, count }: AdminHint, days: number) =>
  ({
    SHARED_BKASH: `${count} accounts use the same bKash number`,
    CANCELLATIONS: `Gave up or missed ${count} confirmed bookings in ${days} days`,
    MUTUAL_FIVE_STARS: `Gave each other 5 stars ${count} times`,
  })[kind];

export default function AdminHintsPage() {
  const list = useAdminData<{ items: AdminHint[]; cancellationDays: number }>("insights/hints");
  const [checking, setChecking] = useState<AdminHint | null>(null);
  const days = list.data?.cancellationDays ?? 0;

  const columns: Column<AdminHint>[] = [
    { label: "What", cell: (row) => describe(row, days) },
    {
      label: "Users",
      cell: (row) => (
        <ul>
          {row.users.map((user) => (
            <li key={user.id}>
              <PersonLink person={user} />
            </li>
          ))}
        </ul>
      ),
    },
    { label: "Latest", number: true, cell: (row) => (row.latest ? formatDateTime(row.latest) : "") },
    {
      label: "Action",
      cell: (row) => (
        <button type="button" onClick={() => setChecking(row)} className={SECONDARY}>
          Mark as checked<span className="sr-only"> for {row.users.map(({ name }) => name).join(", ")}</span>
        </button>
      ),
    },
  ];

  return (
    <>
      <h1 className="sr-only">Suspicious activity</h1>
      <p className="mb-4 max-w-3xl shrink-0 leading-5 text-ink-soft">
        These are only hints. They can have a good reason, like a family with one bKash number, and nothing happens to the users by itself.
      </p>
      <div className={`flex min-h-0 flex-col overflow-hidden ${PANEL}`}>
        <DataTable
          caption="Suspicious activity"
          columns={columns}
          list={{ ...list, data: list.data && allOf(list.data.items).data }}
          rowKey={(row) => row.key}
          empty="Nothing suspicious"
          page={0}
          onPage={() => {}}
        />
      </div>
      {checking && (
        <ReasonDialog
          title={`Mark as checked: ${checking.users.map(({ name }) => name).join(", ")}`}
          text={`${describe(checking, days)}. It leaves this list until something new happens. The users are not told.`}
          reasonLabel="What you found, only admins see it"
          confirm="Mark as checked"
          onConfirm={async (reason) => {
            await postAdmin("insights/hints/check", { key: checking.key, reason });
          }}
          onClose={() => {
            setChecking(null);
            list.reload();
          }}
        />
      )}
    </>
  );
}
