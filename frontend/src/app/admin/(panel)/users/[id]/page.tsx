"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuditTable } from "@/components/admin/AuditTable";
import { Choice } from "@/components/admin/Choice";
import { DataState } from "@/components/admin/DataState";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { errorText, formatBdt, formatDate, formatDateTime, words } from "@/components/admin/format";
import { useAdminData, useUrlFilters } from "@/components/admin/hooks";
import { ReasonDialog } from "@/components/admin/ReasonDialog";
import { Fact, Section } from "@/components/admin/Section";
import { Status } from "@/components/admin/Status";
import { DANGER, INPUT, LINK, PRIMARY, SECONDARY } from "@/components/admin/styles";
import {
  changeUserAsAdmin,
  type AdminPage,
  type AdminRecord,
  type AdminUser,
  type AdminUserAction,
  type AuditEntry,
} from "@/lib/api";

const KINDS = { WORK: "Work", JOBS: "Job posts", GIGS: "Gigs", MACHINES: "Machines", RENTALS: "Rentals", PAYMENTS: "Payments" };

/** Activities that have a page of their own. */
const PAGES: Record<string, string> = { WORK: "work", JOBS: "jobs", RENTALS: "rentals" };

const recordColumns = (kind: string): Column<AdminRecord>[] => [
  { label: "ID", cell: (record) => <span className="tabular-nums">{record.id}</span> },
  {
    label: "Title",
    cell: (record) => (
      <p className="min-w-32 break-words">
        {PAGES[kind] ? (
          <Link href={`/admin/bookings/${PAGES[kind]}/${record.id}`} className={LINK}>
            {record.title}
          </Link>
        ) : (
          record.title
        )}
      </p>
    ),
  },
  { label: "As", cell: (record) => <span className="whitespace-nowrap">{record.role ? words(record.role) : ""}</span> },
  { label: "Other side", cell: (record) => record.otherName },
  { label: "Status", cell: (record) => <Status value={record.status} /> },
  { label: "Amount", number: true, cell: (record) => (record.amount === null ? "" : formatBdt(record.amount)) },
  { label: "Created", number: true, cell: (record) => formatDate(record.createdAt) },
];

export default function AdminUserPage() {
  const { id } = useParams<{ id: string }>();
  const { params, change } = useUrlFilters();
  const details = useAdminData<AdminUser>(`users/${id}`);
  const kind = params.get("kind") ?? "WORK";
  const page = Number(params.get("page")) || 0;
  const records = useAdminData<AdminPage<AdminRecord>>(`users/${id}/records?kind=${encodeURIComponent(kind)}&page=${page}`);
  const [historyPage, setHistoryPage] = useState(0);
  const about = `audit?targetType=USER&targetId=${id}`;
  const history = useAdminData<AdminPage<AuditEntry>>(`${about}&page=${historyPage}`);
  const notes = useAdminData<AdminPage<AuditEntry>>(`${about}&action=NOTE`);

  const reload = () => {
    details.reload();
    records.reload();
    history.reload();
    notes.reload();
  };

  if (!details.data) return <DataState {...details} />;
  const { user, ...facts } = details.data;

  return (
    <>
      <Link href="/admin/users" className={`w-fit ${LINK}`}>
        All users
      </Link>
      <div className="mb-4 mt-2">
        <h1 className="text-xl font-medium leading-7 [overflow-wrap:anywhere]">{user.fullName}</h1>
        <p className="text-ink-soft">
          {words(user.role)}, ID {user.id}
        </p>
      </div>

      {/* Below 1280 px the tables need the whole width, so they move under both columns. */}
      <div className="grid grid-cols-[minmax(0,1fr)_280px] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_336px] xl:grid-rows-[auto_1fr] xl:gap-6">
        <Section title="Profile">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 px-4 pb-4 xl:grid-cols-3">
            <Fact label="Username">{user.username}</Fact>
            <Fact label="Email">
              {user.email}, {facts.emailVerified ? "verified" : "not verified"}
            </Fact>
            <Fact label="Phone">{facts.phone ?? "None"}</Fact>
            <Fact label="bKash">{facts.bkashNumber ?? "None"}</Fact>
            <Fact label="Address">{facts.address ?? "None"}</Fact>
            <Fact label="Joined">{formatDate(user.joinedAt)}</Fact>
          </dl>
          <dl className="grid grid-cols-3 gap-x-6 gap-y-3 border-t border-ink/10 px-4 py-4">
            <Fact label="Work rating">{rating(user.rating, facts.reviews)}</Fact>
            <Fact label="Rental rating">{rating(facts.rentalRating, facts.rentalReviews)}</Fact>
            <Fact label="Completed work">{facts.completedWork}</Fact>
            <Fact label="Completed rentals">{facts.completedRentals}</Fact>
            <Fact label="Cancelled after confirming">{facts.cancellations}</Fact>
            <Fact label="Did not come">{facts.noShows}</Fact>
          </dl>
        </Section>

        <aside className="flex flex-col gap-4 xl:row-span-2 xl:gap-6">
          <StatusPanel details={details.data} onChanged={reload} />
          <Notes key={id} userId={user.id} notes={notes.data?.items} onChanged={reload} />
        </aside>

        <div className="col-span-2 flex min-w-0 flex-col gap-4 xl:col-span-1 xl:gap-6">
          <Section title="Activity">
            <div className="border-b border-ink/10 px-3 pb-3">
              <Choice label="Kind of activity" value={kind} options={KINDS} onChange={(next) => change({ kind: next })} />
            </div>
            <DataTable
              caption={KINDS[kind as keyof typeof KINDS] ?? "Activity"}
              columns={recordColumns(kind)}
              list={records}
              rowKey={(record) => `${record.role}-${record.id}`}
              empty="Nothing here yet"
              page={page}
              onPage={(next) => change({ page: next ? String(next) : "" })}
            />
          </Section>

          <Section title="Admin history">
            <AuditTable hideTarget list={history} page={historyPage} onPage={setHistoryPage} empty="No admin has done anything here" />
          </Section>
        </div>
      </div>
    </>
  );
}

const rating = (average: number | null, count: number) =>
  average === null ? "None" : `${average.toFixed(1)} from ${count} ${count === 1 ? "review" : "reviews"}`;

type Decision = Exclude<AdminUserAction, "notes">;

const DECISIONS: Record<Decision, { title: (name: string) => string; text: string; reason: string; confirm: string; danger?: boolean }> = {
  warn: {
    title: (name) => `Warn ${name}`,
    text: "The user gets a notification with your reason. Nothing else changes.",
    reason: "Reason, the user will read it",
    confirm: "Send warning",
  },
  suspend: {
    title: (name) => `Suspend ${name}`,
    text: "The user can finish confirmed work and rentals but cannot start anything new. Open job posts and unanswered requests are closed now and stay closed.",
    reason: "Reason, the user will read it",
    confirm: "Suspend",
    danger: true,
  },
  unsuspend: {
    title: (name) => `End the suspension of ${name}`,
    text: "Gigs and machines are visible again. Closed posts and requests stay closed.",
    reason: "Reason, the user will read it",
    confirm: "End suspension",
  },
};

function StatusPanel({ details, onChanged }: { details: AdminUser; onChanged: () => void }) {
  const [open, setOpen] = useState<Decision | null>(null);
  const { user, suspendedAt, suspensionReason } = details;
  const suspended = user.status === "SUSPENDED";

  return (
    <Section title="Status">
      <div className="px-4 pb-4">
        <p className="text-base font-medium">
          <Status value={user.status} />
        </p>
        {suspendedAt && (
          <div className="mt-1 leading-5 text-ink-soft">
            <p>Since {formatDateTime(suspendedAt)}</p>
            <p className="whitespace-pre-line [overflow-wrap:anywhere]">{suspensionReason}</p>
          </div>
        )}
        {user.role === "ADMIN" ? (
          <p className="mt-2 leading-5 text-ink-soft">Admins cannot be warned or suspended here</p>
        ) : user.status === "DELETED" ? (
          <p className="mt-2 leading-5 text-ink-soft">The owner has deleted this account</p>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => setOpen("warn")} className={SECONDARY}>
              Warn
            </button>
            {suspended ? (
              <button type="button" onClick={() => setOpen("unsuspend")} className={SECONDARY}>
                End suspension
              </button>
            ) : (
              <button type="button" onClick={() => setOpen("suspend")} className={DANGER}>
                Suspend
              </button>
            )}
          </div>
        )}
      </div>
      {open && (
        <ReasonDialog
          title={DECISIONS[open].title(user.fullName)}
          text={DECISIONS[open].text}
          reasonLabel={DECISIONS[open].reason}
          confirm={DECISIONS[open].confirm}
          danger={DECISIONS[open].danger}
          onConfirm={(reason) => changeUserAsAdmin(user.id, open, reason)}
          onClose={() => {
            setOpen(null);
            // Also after a refusal, since another admin may have been faster.
            onChanged();
          }}
        />
      )}
    </Section>
  );
}

function Notes({ userId, notes, onChanged }: { userId: number; notes?: AuditEntry[]; onChanged: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await changeUserAsAdmin(userId, "notes", text.trim());
      setText("");
      onChanged();
    } catch (err) {
      setError(errorText(err));
    }
    setBusy(false);
  };

  return (
    <Section title="Internal notes">
      <form onSubmit={save} className="px-4 pb-4">
        <label htmlFor="admin-note" className="mb-2 block leading-5 text-ink-soft">
          Only admins see notes, and they cannot be changed later
        </label>
        <textarea
          id="admin-note"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          rows={3}
          className={`w-full py-2 leading-5 ${INPUT}`}
        />
        {error && (
          <p role="alert" className="mt-2 text-red-700">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy || !text.trim()} className={`mt-2 ${PRIMARY}`}>
          {busy ? "Saving" : "Add note"}
        </button>
      </form>
      {notes && notes.length > 0 && (
        <ul className="divide-y divide-ink/8 border-t border-ink/10">
          {notes.map((note) => (
            <li key={note.id} className="px-4 py-3 leading-5">
              <p className="whitespace-pre-line [overflow-wrap:anywhere]">{note.reason}</p>
              <p className="mt-1 text-[13px] text-ink-soft">
                {note.adminName}, {formatDateTime(note.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
