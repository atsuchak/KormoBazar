"use client";

import { useState, type FormEvent } from "react";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { formatDateTime } from "@/components/admin/format";
import { useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { ReasonDialog } from "@/components/admin/ReasonDialog";
import { Section } from "@/components/admin/Section";
import { INPUT, PRIMARY } from "@/components/admin/styles";
import { postAdmin, type AdminAnnouncement, type AdminPage, type AnnouncementAudience } from "@/lib/api";

const AUDIENCES: Record<AnnouncementAudience, string> = { ALL: "Everybody", CUSTOMER: "All customers", WORKER: "All workers" };
const EMPTY = { audience: "ALL" as AnnouncementAudience, textBn: "", textEn: "", push: false };

const COLUMNS: Column<AdminAnnouncement>[] = [
  { label: "Time", cell: (row) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(row.createdAt)}</span> },
  { label: "Admin", cell: (row) => row.adminName },
  { label: "To", cell: (row) => <span className="whitespace-nowrap">{AUDIENCES[row.audience]}</span> },
  {
    label: "Message",
    cell: (row) => (
      <div className="min-w-60 whitespace-pre-line [overflow-wrap:anywhere]">
        <p lang="bn">{row.textBn}</p>
        <p className="mt-1 text-ink-soft">{row.textEn}</p>
      </div>
    ),
  },
  { label: "Push", cell: (row) => (row.push ? "Yes" : "No") },
  { label: "Status", cell: (row) => (row.finishedAt ? "Sent" : <span className="text-amber-800">Sending</span>) },
  { label: "People", number: true, cell: (row) => row.sent },
];

export default function AdminAnnouncementsPage() {
  const { params, change, pick } = useUrlFilters();
  const list = useAdminData<AdminPage<AdminAnnouncement>>(`announcements?${pick("page")}`);
  const [draft, setDraft] = useState(EMPTY);
  // One key for each opened dialog, so a second click after a lost answer does not send it twice.
  const [key, setKey] = useState<string | null>(null);
  const recipients = useAdminData<number>(`announcements/audience?audience=${draft.audience}`);
  const people = recipients.loading ? null : recipients.data;

  const preview = (e: FormEvent) => {
    e.preventDefault();
    setKey(crypto.randomUUID());
  };

  return (
    <div className="flex flex-col gap-4 xl:gap-6">
      <h1 className="sr-only">Announcements</h1>
      <Section title="New announcement">
        <form onSubmit={preview} className="border-t border-ink/10 p-4">
          <div className="grid grid-cols-2 gap-4">
            <label className="font-medium">
              Bangla text
              <textarea
                lang="bn"
                required
                maxLength={500}
                rows={4}
                value={draft.textBn}
                onChange={(e) => setDraft({ ...draft, textBn: e.target.value })}
                className={`mt-2 block w-full py-2 font-normal leading-5 ${INPUT}`}
              />
            </label>
            <label className="font-medium">
              English text
              <textarea
                required
                maxLength={500}
                rows={4}
                value={draft.textEn}
                onChange={(e) => setDraft({ ...draft, textEn: e.target.value })}
                className={`mt-2 block w-full py-2 font-normal leading-5 ${INPUT}`}
              />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <label className="flex items-center gap-2 font-medium">
              To
              <select
                value={draft.audience}
                onChange={(e) => setDraft({ ...draft, audience: e.target.value as AnnouncementAudience })}
                className={`h-9 font-normal ${INPUT}`}
              >
                {Object.entries(AUDIENCES).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={draft.push} onChange={(e) => setDraft({ ...draft, push: e.target.checked })} className="h-4 w-4 accent-emerald-700" />
              Also as a push message to phones
            </label>
            <p role="status" className="ml-auto tabular-nums text-ink-soft">
              {people !== null ? `${people} people` : recipients.errorStatus === null ? "Counting" : "The number is not available"}
            </p>
            <button type="submit" disabled={!people || !draft.textBn.trim() || !draft.textEn.trim()} className={PRIMARY}>
              Preview
            </button>
          </div>
        </form>
      </Section>
      <Section title="Sent">
        <DataTable
          caption="Sent announcements"
          columns={COLUMNS}
          list={list}
          rowKey={(row) => row.id}
          empty="Nothing was sent yet"
          page={Number(params.get("page")) || 0}
          onPage={(page) => change({ page: page ? String(page) : "" })}
        />
      </Section>
      {key && (
        <ReasonDialog
          title={`Send to ${people} people`}
          text={`${AUDIENCES[draft.audience]}, in the app${draft.push ? " and as a push message" : ""}. It cannot be taken back.`}
          reasonLabel="Reason, only admins see it"
          confirm="Send now"
          onConfirm={async (reason) => {
            await postAdmin("announcements", { ...draft, key, reason });
          }}
          onClose={(sent) => {
            setKey(null);
            if (sent) setDraft(EMPTY);
            list.reload();
          }}
        >
          <div className="mt-4 divide-y divide-ink/10 rounded-lg border border-ink/10">
            <p lang="bn" className="font-bangla-mode whitespace-pre-line px-3 py-2 leading-5 [overflow-wrap:anywhere]">
              {draft.textBn.trim()}
            </p>
            <p className="whitespace-pre-line px-3 py-2 leading-5 [overflow-wrap:anywhere]">{draft.textEn.trim()}</p>
          </div>
        </ReasonDialog>
      )}
    </div>
  );
}
