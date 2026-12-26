"use client";

import Link from "next/link";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { SelectFilter, TextFilter } from "@/components/admin/Filters";
import { formatDate, words } from "@/components/admin/format";
import { useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { Status } from "@/components/admin/Status";
import { LINK, PANEL } from "@/components/admin/styles";
import type { AdminPage, AdminUserRow } from "@/lib/api";

const COLUMNS: Column<AdminUserRow>[] = [
  {
    label: "Name",
    sort: "name",
    cell: (user) => (
      <Link href={`/admin/users/${user.id}`} className={LINK}>
        {user.fullName}
      </Link>
    ),
  },
  { label: "Username", cell: (user) => user.username },
  { label: "Email", sort: "email", cell: (user) => <p className="min-w-40 [overflow-wrap:anywhere]">{user.email}</p> },
  { label: "Role", cell: (user) => words(user.role) },
  { label: "Status", cell: (user) => <Status value={user.status} /> },
  { label: "Rating", sort: "rating", number: true, cell: (user) => user.rating?.toFixed(1) ?? "None" },
  { label: "Joined", sort: "joined", number: true, cell: (user) => formatDate(user.joinedAt) },
];

export default function AdminUsersPage() {
  const { params, change, pick } = useUrlFilters();
  const list = useAdminData<AdminPage<AdminUserRow>>(`users?${pick("q", "role", "status", "sort", "asc", "page")}`);
  const value = (name: string) => params.get(name) ?? "";

  return (
    <>
      <h1 className="sr-only">Users</h1>
      <div role="search" className="mb-4 flex shrink-0 flex-wrap items-center gap-2">
        <TextFilter
          label="Name, username, email or phone"
          value={value("q")}
          onChange={(q) => change({ q }, true)}
          className="w-80"
        />
        <SelectFilter
          label="Role"
          all="All roles"
          value={value("role")}
          options={{ CUSTOMER: "Customer", WORKER: "Worker", ADMIN: "Admin" }}
          onChange={(role) => change({ role })}
        />
        <SelectFilter
          label="Status"
          all="All statuses"
          value={value("status")}
          options={{ ACTIVE: "Active", SUSPENDED: "Suspended", DELETED: "Deleted" }}
          onChange={(status) => change({ status })}
        />
        {list.data && (
          <p role="status" className="ml-auto text-sm tabular-nums text-ink-soft">
            {list.data.total} {list.data.total === 1 ? "user" : "users"}
          </p>
        )}
      </div>
      <div className={`flex min-h-0 flex-col overflow-hidden ${PANEL}`}>
        <DataTable
          caption="Users"
          columns={COLUMNS}
          list={list}
          rowKey={(user) => user.id}
          empty="No user matches these filters"
          sort={{
            by: value("sort") || "joined",
            ascending: value("asc") === "true",
            onChange: (sort, ascending) => change({ sort, asc: String(ascending) }),
          }}
          page={Number(value("page")) || 0}
          onPage={(page) => change({ page: page ? String(page) : "" })}
        />
      </div>
    </>
  );
}
