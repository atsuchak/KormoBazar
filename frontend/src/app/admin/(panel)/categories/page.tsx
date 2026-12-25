"use client";

import { useId, useState } from "react";
import { allOf } from "@/components/admin/columns";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { useAdminData } from "@/components/admin/hooks";
import { ReasonDialog } from "@/components/admin/ReasonDialog";
import { INPUT, PANEL, PRIMARY, SECONDARY } from "@/components/admin/styles";
import { postAdmin, type AdminCategory } from "@/lib/api";

const DOMAINS: Record<AdminCategory["domain"], string> = { LABOR: "Work", MACHINERY: "Machines" };

export default function AdminCategoriesPage() {
  const list = useAdminData<AdminCategory[]>("categories/all");
  const [open, setOpen] = useState<{ category: AdminCategory | null; action: "save" | "switch" } | null>(null);

  const columns: Column<AdminCategory>[] = [
    { label: "English name", cell: (row) => row.name },
    { label: "Bangla name", cell: (row) => <span lang="bn">{row.nameBn ?? "None"}</span> },
    { label: "Used", number: true, cell: (row) => row.uses },
    { label: "Status", cell: (row) => (row.active ? "On" : <span className="text-amber-800">Switched off</span>) },
    {
      label: "Action",
      cell: (row) => (
        <div className="flex gap-2">
          <button type="button" onClick={() => setOpen({ category: row, action: "save" })} className={SECONDARY}>
            Rename<span className="sr-only"> {row.name}</span>
          </button>
          <button type="button" onClick={() => setOpen({ category: row, action: "switch" })} className={SECONDARY}>
            {row.active ? "Switch off" : "Switch on"}
            <span className="sr-only"> {row.name}</span>
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="mb-4 flex shrink-0 items-center justify-between gap-4">
        <h1 className="sr-only">Categories</h1>
        <p className="text-ink-soft">A category cannot be deleted, since old bookings use it. Switch it off instead.</p>
        <button type="button" onClick={() => setOpen({ category: null, action: "save" })} className={`shrink-0 ${PRIMARY}`}>
          Add category
        </button>
      </div>
      {(Object.keys(DOMAINS) as AdminCategory["domain"][]).map((domain) => (
        <section key={domain} className={`mb-4 shrink-0 overflow-hidden ${PANEL}`}>
          <h2 className="px-4 py-3 text-sm font-medium">{DOMAINS[domain]}</h2>
          <DataTable
            caption={DOMAINS[domain]}
            columns={columns}
            list={{ ...list, data: list.data && allOf(list.data.filter((row) => row.domain === domain)).data }}
            rowKey={(row) => row.id}
            empty="No category yet"
            page={0}
            onPage={() => {}}
          />
        </section>
      ))}
      {open && (
        <CategoryDialog
          {...open}
          onClose={() => {
            setOpen(null);
            list.reload();
          }}
        />
      )}
    </>
  );
}

interface CategoryDialogProps {
  /** Null for a new one. */
  category: AdminCategory | null;
  action: "save" | "switch";
  onClose: () => void;
}

function CategoryDialog({ category, action, onClose }: CategoryDialogProps) {
  const id = useId();
  const [domain, setDomain] = useState<AdminCategory["domain"]>("LABOR");
  const [name, setName] = useState(category?.name ?? "");
  const [nameBn, setNameBn] = useState(category?.nameBn ?? "");
  const field = `h-9 w-full ${INPUT}`;
  const switching = category !== null && action === "switch";
  const active = switching ? !category.active : (category?.active ?? true);

  return (
    <ReasonDialog
      title={!category ? "Add category" : switching ? `Switch ${active ? "on" : "off"} ${category.name}` : `Rename ${category.name}`}
      text={
        !category
          ? "It can be chosen everywhere at once. It gets a general picture."
          : switching
            ? active
              ? "It can be chosen for new things again."
              : category.domain === "LABOR"
                ? "Nobody can choose it for anything new and its gigs are hidden from customers. Running work and open job posts go on."
                : "No new machine can be listed in it. Machines that are listed already can still be rented."
            : "The new name shows everywhere, also on old bookings."
      }
      reasonLabel="Reason, only admins see it"
      confirm={!category ? "Add" : switching ? `Switch ${active ? "on" : "off"}` : "Rename"}
      onConfirm={async (reason) => {
        const names = { name: name.trim(), nameBn: nameBn.trim(), reason };
        await postAdmin(category ? `categories/${category.id}` : "categories", category ? { ...names, active } : { ...names, domain });
      }}
      onClose={onClose}
    >
      {(!switching || !category.nameBn) && (
        <div className="mt-4 flex flex-col gap-3">
          {!category && (
            <div>
              <label htmlFor={`${id}-domain`} className="mb-2 block font-medium">
                For
              </label>
              <select id={`${id}-domain`} value={domain} onChange={(e) => setDomain(e.target.value as typeof domain)} className={field}>
                <option value="LABOR">Work</option>
                <option value="MACHINERY">Machines</option>
              </select>
            </div>
          )}
          <div>
            <label htmlFor={`${id}-name`} className="mb-2 block font-medium">
              English name
            </label>
            <input id={`${id}-name`} required pattern=".*\S.*" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className={field} />
          </div>
          <div>
            <label htmlFor={`${id}-bn`} className="mb-2 block font-medium">
              Bangla name
            </label>
            <input id={`${id}-bn`} lang="bn" required pattern=".*\S.*" maxLength={100} value={nameBn} onChange={(e) => setNameBn(e.target.value)} className={field} />
          </div>
        </div>
      )}
    </ReasonDialog>
  );
}
