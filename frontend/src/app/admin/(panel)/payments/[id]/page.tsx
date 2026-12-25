"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { AuditTable } from "@/components/admin/AuditTable";
import { allOf, PAYOUT_COLUMNS, without } from "@/components/admin/columns";
import { DataState } from "@/components/admin/DataState";
import { DataTable } from "@/components/admin/DataTable";
import { formatAmount, formatBdt, formatDateTime } from "@/components/admin/format";
import { ADMIN_DECIDED_EVENT, useAdminData } from "@/components/admin/hooks";
import { ReasonDialog } from "@/components/admin/ReasonDialog";
import { SandboxNotice } from "@/components/admin/SandboxNotice";
import { Details, Fact, PersonLink, Section } from "@/components/admin/Section";
import { Status } from "@/components/admin/Status";
import { DANGER, LINK, SECONDARY } from "@/components/admin/styles";
import { decidePayment, type AdminPage, type AdminPaymentDetails, type AuditEntry } from "@/lib/api";

export default function AdminPaymentPage() {
  const { id } = useParams<{ id: string }>();
  const details = useAdminData<AdminPaymentDetails>(`payments/${id}`);
  const [page, setPage] = useState(0);
  const history = useAdminData<AdminPage<AuditEntry>>(`audit?targetType=PAYMENT&targetId=${id}&page=${page}`);
  if (!details.data) return <DataState {...details} />;
  const { payment, ...facts } = details.data;
  const answered = facts.valId !== null;

  return (
    <Details
      back={{ href: "/admin/payments", label: "All payments" }}
      title={`Payment of ${payment.payer.name}`}
      subtitle={`Payment ${payment.id}`}
      aside={
        <Decision
          details={details.data}
          onChanged={() => {
            details.reload();
            history.reload();
            window.dispatchEvent(new Event(ADMIN_DECIDED_EVENT));
          }}
        />
      }
    >
      <Section title="What the app stored">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 px-4 pb-4 xl:grid-cols-3">
          <Fact label="Customer">
            <PersonLink person={payment.payer} />
          </Fact>
          <Fact label="Booking">
            <Link href={`/admin/bookings/work/${payment.requestId}`} className={LINK}>
              Work {payment.requestId}
            </Link>
          </Fact>
          <Fact label="Asked for">
            {facts.currency} {formatAmount(payment.amount)}
          </Fact>
          <Fact label="Started">{formatDateTime(facts.createdAt)}</Fact>
          <Fact label="Transaction">{facts.tranId}</Fact>
        </dl>
      </Section>
      <Section title="What the gateway answered">
        {answered ? (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 px-4 pb-4 xl:grid-cols-3">
            <Fact label="Amount that arrived">
              {payment.gatewayAmount === null ? "Not stored" : `${facts.gatewayCurrency} ${formatAmount(payment.gatewayAmount)}`}
            </Fact>
            <Fact label="Risk">{facts.gatewayRisky === null ? "Not stored" : facts.gatewayRisky ? "Marked as risky" : "Not risky"}</Fact>
            <Fact label="Arrived">{formatDateTime(payment.date)}</Fact>
            <Fact label="Method">{facts.method ?? "None"}</Fact>
            <Fact label="Bank transaction">{facts.bankTranId ?? "None"}</Fact>
            <Fact label="Validation">{facts.valId}</Fact>
          </dl>
        ) : (
          <p className="px-4 pb-4 text-ink-soft">The gateway has not confirmed any money for this payment</p>
        )}
      </Section>
      <Section title="Payouts">
        <SandboxNotice />
        <DataTable
          caption="Payouts"
          columns={without(PAYOUT_COLUMNS, "Payment", "Booking", "Created")}
          list={allOf(facts.payouts)}
          rowKey={(row) => row.id}
          empty="Nothing was paid out"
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

function Decision({ details, onChanged }: { details: AdminPaymentDetails; onChanged: () => void }) {
  const [open, setOpen] = useState<"refund" | "close" | null>(null);
  const { payment, refundable } = details;
  const name = `payment ${payment.id} of ${payment.payer.name}`;

  return (
    <Section title="Status">
      <div className="px-4 pb-4">
        <p className="text-base font-medium">
          <Status value={payment.status} />
        </p>
        {payment.status === "NEEDS_REVIEW" && (
          <>
            <p className="mt-1 leading-5 text-ink-soft">
              Money arrived, but it was risky or not the right amount. No decision here confirms the booking.
            </p>
            {!refundable && (
              <p className="mt-2 leading-5 text-amber-800">
                The amount in taka that arrived is not known, so it cannot be refunded here
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {refundable && (
                <button type="button" onClick={() => setOpen("refund")} className={SECONDARY}>
                  Refund in full
                </button>
              )}
              <button type="button" onClick={() => setOpen("close")} className={DANGER}>
                Close as not valid
              </button>
            </div>
          </>
        )}
      </div>
      {open && (
        <ReasonDialog
          title={open === "refund" ? `Refund ${name}` : `Close ${name}`}
          text={
            open === "refund"
              ? `${formatBdt(payment.gatewayAmount ?? 0)} is recorded as a refund for the customer, who gets a notification. The booking does not change.`
              : "The payment counts as not valid and nothing is refunded. The customer gets a notification without your reason. This cannot be undone."
          }
          reasonLabel="Reason, only admins see it"
          confirm={open === "refund" ? "Record refund" : "Close payment"}
          danger={open === "close"}
          onConfirm={(reason) => decidePayment(payment.id, open, reason)}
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
