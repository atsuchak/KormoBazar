"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { allOf } from "@/components/admin/columns";
import { DataState } from "@/components/admin/DataState";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { formatDateTime, words } from "@/components/admin/format";
import { caseDecided, useAdminData } from "@/components/admin/hooks";
import { ReasonDialog } from "@/components/admin/ReasonDialog";
import { Details, Fact, PersonLink, Section } from "@/components/admin/Section";
import { Status } from "@/components/admin/Status";
import { LINK, SECONDARY } from "@/components/admin/styles";
import { postAdmin, type AdminBlockCause, type AdminOwnerAppealDetails } from "@/lib/api";

const CAUSES: Column<AdminBlockCause>[] = [
  {
    label: "Rental",
    cell: (row) => (
      <Link href={`/admin/bookings/rentals/${row.rentalId}`} className={`tabular-nums ${LINK}`}>
        {row.rentalId}
      </Link>
    ),
  },
  { label: "Machine", cell: (row) => row.machineName },
  { label: "Renter", cell: (row) => <PersonLink person={row.renter} /> },
  {
    label: "Reason",
    cell: (row) => (
      <div className="min-w-36">
        {words(row.reason)}
        {row.note && <p className="text-ink-soft [overflow-wrap:anywhere]">{row.note}</p>}
      </div>
    ),
  },
  { label: "Booked for", number: true, cell: (row) => formatDateTime(row.startAt) },
  { label: "Cancelled", number: true, cell: (row) => formatDateTime(row.cancelledAt) },
];

export default function AdminOwnerAppealPage() {
  const { id } = useParams<{ id: string }>();
  const details = useAdminData<AdminOwnerAppealDetails>(`owner-appeals/${id}`);
  const [accept, setAccept] = useState<boolean | null>(null);
  if (!details.data) return <DataState {...details} />;
  const { appeal, statement, decisionReason, decidedBy, decidedAt, causes } = details.data;

  return (
    <Details
      back={{ href: "/admin/owner-appeals", label: "All owner appeals" }}
      title={appeal.user.name}
      subtitle={`Appeal ${appeal.id}, sent ${formatDateTime(appeal.createdAt)}`}
      aside={
        <Section title="Status">
          <div className="px-4 pb-4">
            <p className="text-base font-medium">
              <Status value={appeal.status} />
            </p>
            {appeal.status === "OPEN" ? (
              <>
                <p className="mt-1 leading-5 text-ink-soft">The owner cannot rent out machines. A rejected appeal is final for this block.</p>
                <div className="mt-4 flex gap-2">
                  <button type="button" onClick={() => setAccept(true)} className={SECONDARY}>
                    Accept
                  </button>
                  <button type="button" onClick={() => setAccept(false)} className={SECONDARY}>
                    Reject
                  </button>
                </div>
              </>
            ) : (
              <dl className="mt-3 flex flex-col gap-3">
                <Fact label="Reason">{decisionReason}</Fact>
                <Fact label="Decided by">{decidedBy ?? "Unknown"}</Fact>
                {decidedAt && <Fact label="Decided">{formatDateTime(decidedAt)}</Fact>}
              </dl>
            )}
          </div>
        </Section>
      }
    >
      <Section title="What the owner says">
        <p className="px-4 pb-1">
          <PersonLink person={appeal.user} />
        </p>
        <p className="whitespace-pre-line px-4 pb-4 leading-5 [overflow-wrap:anywhere]">{statement}</p>
      </Section>
      <Section title="Cancellations and no-shows behind the block">
        <DataTable caption="Cancellations and no-shows" columns={CAUSES} list={allOf(causes)} rowKey={(row) => row.rentalId} empty="None count any more" page={0} onPage={() => {}} />
      </Section>
      {accept !== null && (
        <ReasonDialog
          title={`${accept ? "Accept" : "Reject"} the appeal of ${appeal.user.name}`}
          text={
            accept
              ? "The owner can rent out machines again, with the full search radius. The history stays, but only later cancellations count."
              : "The owner stays blocked and cannot appeal again."
          }
          reasonLabel="Reason, the owner sees it"
          confirm={accept ? "Accept appeal" : "Reject appeal"}
          onConfirm={async (reason) => {
            await postAdmin(`owner-appeals/${appeal.id}/decide`, { accept, reason });
          }}
          onClose={() => {
            setAccept(null);
            // Also after a refusal, since another admin may have been faster.
            details.reload();
            caseDecided();
          }}
        />
      )}
    </Details>
  );
}
