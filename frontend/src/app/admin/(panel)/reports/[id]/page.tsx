"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { AuditTable } from "@/components/admin/AuditTable";
import { allOf, REPORT_COLUMNS, REPORT_TARGETS, without } from "@/components/admin/columns";
import { DataState } from "@/components/admin/DataState";
import { DataTable } from "@/components/admin/DataTable";
import { errorText, formatBdt, formatDateTime, words } from "@/components/admin/format";
import { caseDecided, useAdminData } from "@/components/admin/hooks";
import { ReasonDialog } from "@/components/admin/ReasonDialog";
import { Details, Fact, PersonLink, Section } from "@/components/admin/Section";
import { Status } from "@/components/admin/Status";
import { DANGER, LINK, SECONDARY } from "@/components/admin/styles";
import { Avatar } from "@/components/customer/Avatar";
import { machinePhoto, postAdmin, type AdminPage, type AdminReport, type AdminReportDetails, type AuditEntry, type ReportSnapshot } from "@/lib/api";

export default function AdminReportPage() {
  const { id } = useParams<{ id: string }>();
  return <Report key={id} id={id} />;
}

function Report({ id }: { id: string }) {
  const details = useAdminData<AdminReportDetails>(`reports/${id}`);
  const [page, setPage] = useState(0);
  const history = useAdminData<AdminPage<AuditEntry>>(`audit?targetType=REPORT&targetId=${id}&page=${page}`);
  if (!details.data) return <DataState {...details} />;
  const { report, note, snapshot, others } = details.data;
  const about = REPORT_TARGETS[report.target];

  return (
    <Details
      back={{ href: "/admin/reports", label: "All reports" }}
      title={`${about} of ${report.reported?.name ?? "a deleted account"}`}
      subtitle={`Report ${report.id}, ${words(report.reason).toLowerCase()}`}
      aside={
        <Decision
          details={details.data}
          onChanged={() => {
            details.reload();
            history.reload();
            caseDecided();
          }}
        />
      }
    >
      <Section title="Report">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 px-4 pb-4 xl:grid-cols-3">
          <Fact label="Problem">{words(report.reason)}</Fact>
          <Fact label="Sent by">{report.reporter ? <PersonLink person={report.reporter} /> : "Deleted account"}</Fact>
          <Fact label="Sent">{formatDateTime(report.createdAt)}</Fact>
          <Fact label="Reported user">{report.reported ? <PersonLink person={report.reported} /> : "Deleted account"}</Fact>
          <Fact label="Where">
            <Where report={report} />
          </Fact>
          <Fact label="Open reports on it">{report.sameTarget}</Fact>
        </dl>
        <dl className="border-t border-ink/10 px-4 py-4">
          <Fact label="What the user wrote">{note ?? "Nothing"}</Fact>
        </dl>
      </Section>
      <Section title={report.target === "CHAT" ? "Reported chat" : `${about} when it was reported`}>
        {report.target === "CHAT" ? (
          <Chat id={report.id} onRead={history.reload} />
        ) : snapshot ? (
          <Snapshot snapshot={snapshot} />
        ) : (
          <p className="px-4 pb-4 text-ink-soft">Removed, because the case is closed and the account was deleted</p>
        )}
      </Section>
      <Section title="Other reports about this user">
        <DataTable
          caption="Other reports about this user"
          columns={without(REPORT_COLUMNS, "Reported user", "Open reports on it")}
          list={allOf(others)}
          rowKey={(row) => row.id}
          empty="No other reports"
          page={0}
          onPage={() => {}}
        />
      </Section>
      <Section title="Admin history">
        <AuditTable hideTarget list={history} page={page} onPage={setPage} empty="No admin has done anything here" />
      </Section>
    </Details>
  );
}

/** The page of the reported thing, where the panel has one. */
function Where({ report: { target, targetId, reported } }: { report: AdminReport }) {
  const page = {
    USER: reported && `users/${reported.id}`,
    CHAT: targetId < 0 ? `bookings/rentals/${-targetId}` : `bookings/work/${targetId}`,
    JOB_POST: `bookings/jobs/${targetId}`,
    GIG: null,
    MACHINE: null,
    REVIEW: null,
  }[target];
  const text = target === "CHAT" ? `${targetId < 0 ? "Rental" : "Work"} ${Math.abs(targetId)}` : `${REPORT_TARGETS[target]} ${targetId}`;
  return page ? (
    <Link href={`/admin/${page}`} className={LINK}>
      {text}
    </Link>
  ) : (
    text
  );
}

function Snapshot({ snapshot }: { snapshot: ReportSnapshot }) {
  const { name, photo, photos, title, text, about, price, unit, startAt, rating } = snapshot;
  return (
    <div className="px-4 pb-4">
      {name && (
        <div className="mb-3 flex items-center gap-3">
          <Avatar name={name} src={photo ?? null} className="h-14 w-14 text-xl" />
          <p className="font-medium [overflow-wrap:anywhere]">{name}</p>
        </div>
      )}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 xl:grid-cols-3">
        {title && <Fact label="Title">{title}</Fact>}
        {snapshot.username && <Fact label="Username">{snapshot.username}</Fact>}
        {rating !== undefined && <Fact label="Rating">{rating} of 5</Fact>}
        {snapshot.category && <Fact label="Category">{snapshot.category}</Fact>}
        {price != null && <Fact label="Price">{`${formatBdt(price)}${unit ? `, ${words(unit).toLowerCase()}` : ""}`}</Fact>}
        {snapshot.area && <Fact label="Area">{snapshot.area}</Fact>}
        {startAt && <Fact label="Starts">{formatDateTime(startAt)}</Fact>}
        {about !== undefined && <Fact label={name ? "About" : "Review of"}>{about ?? "Nothing"}</Fact>}
        {text !== undefined && (
          <div className="col-span-full">
            <Fact label="Text">{text ?? "Nothing"}</Fact>
          </div>
        )}
      </dl>
      {photos && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {photos.map((photoId, i) => (
            <li key={photoId}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={machinePhoto(photoId)} alt={`Photo ${i + 1}, or no longer there`} className="h-28 w-36 rounded-lg border border-ink/10 object-cover" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface Message {
  senderId: number;
  sender: string;
  text: string;
  at: string;
}

function Chat({ id, onRead }: { id: number; onRead: () => void }) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const read = async () => {
    setBusy(true);
    setError(null);
    try {
      setMessages((await postAdmin<{ messages: Message[] }>(`reports/${id}/chat`)).messages);
      onRead();
    } catch (err) {
      setError(errorText(err));
    }
    setBusy(false);
  };

  if (!messages) {
    return (
      <div className="px-4 pb-4">
        <p className="mb-3 leading-5 text-ink-soft">This is a private chat. Opening it is written to the audit log.</p>
        <button type="button" disabled={busy} onClick={() => void read()} className={SECONDARY}>
          Read the chat
        </button>
        {error && (
          <p role="alert" className="mt-2 text-red-700">
            {error}
          </p>
        )}
      </div>
    );
  }
  if (messages.length === 0) return <p className="px-4 pb-4 text-ink-soft">No messages were kept</p>;
  return (
    <ol className="max-h-120 divide-y divide-ink/8 overflow-y-auto border-t border-ink/10">
      {messages.map((message, i) => (
        <li key={i} className="grid grid-cols-[160px_minmax(0,1fr)] gap-x-4 px-4 py-2.5 leading-5">
          <time dateTime={message.at} className="tabular-nums text-ink-soft">
            {formatDateTime(message.at)}
          </time>
          <div>
            <p className="font-medium">{message.sender}</p>
            <p className="whitespace-pre-line [overflow-wrap:anywhere]">{message.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

const DECISIONS = {
  DISMISS: {
    button: "Dismiss",
    text: "Nothing happens to the reported user.",
    label: "Reason, only admins see it",
  },
  HIDE: {
    button: "Hide it",
    text: "Nobody but its owner sees it any more. Agreed work and rentals go on. The owner gets a notification with your reason.",
    label: "Reason, the user sees it",
  },
  WARN: {
    button: "Warn user",
    text: "The user gets a notification with your reason.",
    label: "Reason, the user sees it",
  },
  SUSPEND: {
    button: "Suspend user",
    text: "The user can finish running work, but cannot start anything new, and is hidden from the marketplace. The user sees your reason.",
    label: "Reason, the user sees it",
  },
};
type DecisionKey = keyof typeof DECISIONS;

function Decision({ details, onChanged }: { details: AdminReportDetails; onChanged: () => void }) {
  const [open, setOpen] = useState<DecisionKey | null>(null);
  const { report, targetHidden } = details;
  const possible = (Object.keys(DECISIONS) as DecisionKey[]).filter(
    (key) => key === "DISMISS" || (key === "HIDE" ? targetHidden === false : report.reported)
  );

  return (
    <Section title="Status">
      <div className="px-4 pb-4">
        <p className="text-base font-medium">
          <Status value={report.status} />
        </p>
        {targetHidden && <p className="mt-1 leading-5 text-ink-soft">The content is hidden now</p>}
        {report.status === "OPEN" ? (
          <>
            {report.sameTarget > 1 && (
              <p className="mt-1 leading-5 text-ink-soft">Your decision closes all {report.sameTarget} open reports on it</p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {possible.map((key) => (
                <button key={key} type="button" onClick={() => setOpen(key)} className={key === "DISMISS" ? SECONDARY : DANGER}>
                  {DECISIONS[key].button}
                </button>
              ))}
            </div>
          </>
        ) : (
          <DecidedBy {...details} />
        )}
      </div>
      {open && (
        <ReasonDialog
          title={`${DECISIONS[open].button}, report ${report.id}`}
          text={`${DECISIONS[open].text} Whoever sent the report is told that it was looked at, without your reason.`}
          reasonLabel={DECISIONS[open].label}
          confirm={DECISIONS[open].button}
          danger={open !== "DISMISS"}
          onConfirm={async (reason) => {
            await postAdmin(`reports/${report.id}/decide`, { decision: open, reason });
          }}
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

function DecidedBy({ decidedBy, decidedAt, decisionReason }: AdminReportDetails) {
  return (
    <dl className="mt-3 flex flex-col gap-3">
      <Fact label="Reason">{decisionReason}</Fact>
      <Fact label="Decided by">{decidedBy ?? "Unknown"}</Fact>
      {decidedAt && <Fact label="Decided">{formatDateTime(decidedAt)}</Fact>}
    </dl>
  );
}
