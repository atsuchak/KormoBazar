"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { allOf, PAYMENT_COLUMNS, PAYOUT_COLUMNS, without } from "@/components/admin/columns";
import { DataState } from "@/components/admin/DataState";
import { DataTable } from "@/components/admin/DataTable";
import { formatBdt, formatDateTime } from "@/components/admin/format";
import { caseDecided, useAdminData } from "@/components/admin/hooks";
import { PrivateChat } from "@/components/admin/PrivateChat";
import { ReasonDialog } from "@/components/admin/ReasonDialog";
import { SandboxNotice } from "@/components/admin/SandboxNotice";
import { Details, Fact, PersonLink, Section } from "@/components/admin/Section";
import { Status } from "@/components/admin/Status";
import { DANGER, LINK, SECONDARY } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/Timeline";
import { postAdmin, type AdminDisputeDetails, type AdminWork } from "@/lib/api";

const none = { page: 0, onPage: () => {} };

export default function AdminDisputePage() {
  const { id } = useParams<{ id: string }>();
  const details = useAdminData<AdminDisputeDetails>(`disputes/${id}`);
  if (!details.data) return <DataState {...details} />;
  return <Dispute details={details.data} reload={details.reload} />;
}

function Dispute({ details, reload }: { details: AdminDisputeDetails; reload: () => void }) {
  const { dispute } = details;
  const work = useAdminData<AdminWork>(`work/${dispute.requestId}`);

  return (
    <Details
      back={{ href: "/admin/disputes", label: "All disputes" }}
      title={`${dispute.category}, ${dispute.area}`}
      subtitle={`Dispute ${dispute.id}, opened by the ${dispute.openedByWorker ? "worker" : "customer"}`}
      aside={
        <Decision
          details={details}
          onChanged={() => {
            reload();
            work.reload();
            caseDecided();
          }}
        />
      }
    >
      <Section title="What the two sides say">
        <dl className="grid grid-cols-2 gap-6 px-4 pb-4">
          {[
            { role: "Customer", person: dispute.customer, statement: details.customerStatement },
            { role: "Worker", person: dispute.worker, statement: details.workerStatement },
          ].map(({ role, person, statement }) => (
            <div key={role}>
              <dt className="text-[13px] leading-5 text-ink-soft">
                {role}, <PersonLink person={person} />
              </dt>
              <dd className="mt-1 whitespace-pre-line leading-5 [overflow-wrap:anywhere]">
                {statement ?? <span className="text-ink-soft">Has not written anything</span>}
              </dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section title="Chat">
        <PrivateChat path={`disputes/${dispute.id}/chat`} />
      </Section>
      <Section title="Work">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 px-4 pb-4 xl:grid-cols-3">
          <Fact label="Booking">
            <Link href={`/admin/bookings/work/${dispute.requestId}`} className={LINK}>
              Work {dispute.requestId}
            </Link>
          </Fact>
          <Fact label="Agreed price">{formatBdt(details.price)}</Fact>
          <Fact label="Paid in advance">{details.advancePaid === null ? "Nothing" : formatBdt(details.advancePaid)}</Fact>
          <Fact label="Booked">
            {work.data ? `${formatDateTime(work.data.booking.startAt)} to ${formatDateTime(work.data.booking.endAt)}` : "Loading"}
          </Fact>
          <Fact label="Started">
            {!work.data ? "Loading" : work.data.workStartedAt ? formatDateTime(work.data.workStartedAt) : "Not marked as started"}
          </Fact>
          <Fact label="Said to be done">
            {formatDateTime(details.submittedAt)}, by the {details.submittedByWorker ? "worker" : "customer"}
          </Fact>
          <Fact label="Extra time then">
            {details.extraMinutes ? `${details.extraMinutes} minutes, ${formatBdt(details.extraAmount)}` : "None"}
          </Fact>
        </dl>
      </Section>
      {work.data ? (
        <>
          <Section title="Timeline">
            <Timeline createdAt={work.data.booking.createdAt} changes={work.data.timeline} />
          </Section>
          <Section title="Payments">
            <DataTable caption="Payments" columns={without(PAYMENT_COLUMNS, "Booking", "Customer")} list={allOf(work.data.payments)} rowKey={(row) => row.id} empty="No online payment" {...none} />
          </Section>
          {work.data.payouts.length > 0 && (
            <Section title="Payouts">
              <SandboxNotice />
              <DataTable caption="Payouts" columns={without(PAYOUT_COLUMNS, "Booking", "Created")} list={allOf(work.data.payouts)} rowKey={(row) => row.id} empty="" {...none} />
            </Section>
          )}
        </>
      ) : (
        <DataState {...work} />
      )}
    </Details>
  );
}

const DECISIONS = {
  COMPLETE: "Work is done",
  COMPLETE_WITH_EXTRA: "Done, with extra time",
  CUSTOMER_FAULT: "Cancel, customer at fault",
  WORKER_FAULT: "Cancel, worker at fault",
};
type DecisionKey = keyof typeof DECISIONS;

/** What a decision does to the money, in the same way as when the two sides had ended the work themselves. */
function effect(decision: DecisionKey, { advancePaid, extraMinutes, extraAmount }: AdminDisputeDetails): string {
  const advance = advancePaid === null ? null : formatBdt(advancePaid);
  switch (decision) {
    case "COMPLETE":
    case "COMPLETE_WITH_EXTRA":
      return [
        "The work counts as completed and both sides can rate each other.",
        decision === "COMPLETE_WITH_EXTRA"
          ? `The bill includes ${extraMinutes} minutes of extra time, ${formatBdt(extraAmount)}.`
          : extraMinutes > 0 && "The extra time is not charged.",
        advance ? `The advance of ${advance} is paid out as for any completed work. The customer pays the rest to the worker.` : "The customer pays the worker directly.",
      ]
        .filter(Boolean)
        .join(" ");
    case "CUSTOMER_FAULT":
      return `The work is cancelled and counts as a cancellation of the customer. ${
        advance ? `The advance of ${advance} is split as when a customer cancels: a part goes back to the customer, a part to the worker.` : "There was no advance, so no money moves."
      }`;
    case "WORKER_FAULT":
      return `The work is cancelled and counts as a cancellation of the worker. ${
        advance ? `The whole advance of ${advance} goes back to the customer. The worker gets nothing.` : "There was no advance, so no money moves."
      }`;
  }
}

function Decision({ details, onChanged }: { details: AdminDisputeDetails; onChanged: () => void }) {
  const [open, setOpen] = useState<DecisionKey | null>(null);
  const { dispute } = details;

  return (
    <Section title="Status">
      <div className="px-4 pb-4">
        <p className="text-base font-medium">
          <Status value={dispute.status} />
        </p>
        {dispute.status === "OPEN" ? (
          <>
            <p className="mt-1 leading-5 text-ink-soft">Nobody can end or cancel the work until you decide. The next step shows what happens to the money.</p>
            <div className="mt-4 flex flex-col gap-2">
              {(Object.keys(DECISIONS) as DecisionKey[])
                .filter((key) => key !== "COMPLETE_WITH_EXTRA" || details.extraMinutes > 0)
                .map((key) => (
                  <button key={key} type="button" onClick={() => setOpen(key)} className={key.endsWith("FAULT") ? DANGER : SECONDARY}>
                    {DECISIONS[key]}
                  </button>
                ))}
            </div>
          </>
        ) : (
          <dl className="mt-3 flex flex-col gap-3">
            <Fact label="Reason">{details.decisionReason}</Fact>
            <Fact label="Decided by">{details.decidedBy ?? "Unknown"}</Fact>
            {details.decidedAt && <Fact label="Decided">{formatDateTime(details.decidedAt)}</Fact>}
          </dl>
        )}
      </div>
      {open && (
        <ReasonDialog
          title={`${DECISIONS[open]}, dispute ${dispute.id}`}
          text={`${effect(open, details)} This cannot be undone.`}
          reasonLabel="Reason, both sides see it"
          confirm="Save decision"
          danger={open.endsWith("FAULT")}
          onConfirm={async (reason) => {
            await postAdmin(`disputes/${dispute.id}/decide`, { decision: open, reason });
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
