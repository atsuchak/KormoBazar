"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useId, useState } from "react";
import { allOf, PAYOUT_COLUMNS, without } from "@/components/admin/columns";
import { DataState } from "@/components/admin/DataState";
import { DataTable } from "@/components/admin/DataTable";
import { formatBdt, formatDateTime } from "@/components/admin/format";
import { caseDecided, useAdminData, type AdminData } from "@/components/admin/hooks";
import { PrivateChat } from "@/components/admin/PrivateChat";
import { ReasonDialog } from "@/components/admin/ReasonDialog";
import { RentalPhotoPairs } from "@/components/admin/RentalPhotoPairs";
import { SandboxNotice } from "@/components/admin/SandboxNotice";
import { Details, Fact, PersonLink, Section } from "@/components/admin/Section";
import { Status } from "@/components/admin/Status";
import { INPUT, LINK, SECONDARY } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/Timeline";
import { postAdmin, type AdminDamageDetails, type AdminRental, type Rental } from "@/lib/api";

export default function AdminDamageClaimPage() {
  const { id } = useParams<{ id: string }>();
  const details = useAdminData<AdminDamageDetails>(`damage-claims/${id}`);
  if (!details.data) return <DataState {...details} />;
  return <Claim key={id} details={details.data} reload={details.reload} />;
}

function Claim({ details, reload }: { details: AdminDamageDetails; reload: () => void }) {
  const { claim } = details;
  const rental = useAdminData<AdminRental>(`rentals/${claim.rentalId}`);

  return (
    <Details
      back={{ href: "/admin/damage", label: "All damage claims" }}
      title={claim.machineName}
      subtitle={`Damage claim ${claim.id}, reported ${formatDateTime(claim.createdAt)}`}
      aside={
        <Decision
          details={details}
          rental={rental.data?.rental ?? null}
          onChanged={() => {
            reload();
            rental.reload();
            caseDecided();
          }}
        />
      }
    >
      <Section title="What the two sides say">
        <dl className="grid grid-cols-2 gap-6 px-4 pb-4">
          {[
            { role: "Owner", person: claim.owner, statement: details.ownerStatement },
            { role: "Renter", person: claim.renter, statement: details.renterStatement },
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
      <RentalFacts claim={details} rental={rental} />
      <Section title="Chat of the rental">
        <PrivateChat path={`damage-claims/${claim.id}/chat`} />
      </Section>
    </Details>
  );
}

function RentalFacts({ claim: { claim }, rental: loaded }: { claim: AdminDamageDetails; rental: AdminData<AdminRental> }) {
  if (!loaded.data) return <DataState {...loaded} />;
  const { booking, rental, timeline, payouts, handoverPhotosAt, returnPhotosAt } = loaded.data;
  return (
    <>
      <Section title="Photos">
        <RentalPhotoPairs
          rentalId={claim.rentalId}
          handover={rental.handoverPhotos}
          returned={rental.returnPhotos}
          handoverAt={handoverPhotosAt}
          returnedAt={returnPhotosAt}
        />
      </Section>
      <Section title="Rental">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 px-4 pb-4 xl:grid-cols-3">
          <Fact label="Booking">
            <Link href={`/admin/bookings/rentals/${claim.rentalId}`} className={LINK}>
              Rental {claim.rentalId}
            </Link>
          </Fact>
          <Fact label="From">{formatDateTime(booking.startAt)}</Fact>
          <Fact label="To">{formatDateTime(booking.endAt)}</Fact>
          <Fact label="Rent">{formatBdt(rental.price)}</Fact>
          <Fact label="Rent for the extra time">{formatBdt(rental.lateFee)}</Fact>
          <Fact label="Late fine">{formatBdt(rental.lateFine)}</Fact>
          <Fact label="Deposit">{rental.deposit ? formatBdt(rental.deposit.amount) : "None"}</Fact>
          <Fact label="Claimed for the damage">{formatBdt(claim.claimed)}</Fact>
        </dl>
      </Section>
      {payouts.length > 0 && (
        <Section title="Payouts">
          <SandboxNotice />
          <DataTable caption="Payouts" columns={without(PAYOUT_COLUMNS, "Booking", "Created")} list={allOf(payouts)} rowKey={(row) => row.id} empty="" page={0} onPage={() => {}} />
        </Section>
      )}
      <Section title="Timeline">
        <Timeline createdAt={booking.createdAt} changes={timeline} />
      </Section>
    </>
  );
}

/** What a decision does to the money. Only a preview, the backend works it out again in Deposit.afterReturn. */
function effect({ price, lateFee, lateFine, deposit }: Rental, damage: number): string {
  const total = price + lateFee + damage;
  if (!deposit) return `There is no deposit. The renter owes the owner ${formatBdt(total + lateFine)} in cash.`;
  const kept = Math.min(lateFine, deposit.amount);
  const toOwner = Math.min(total, deposit.amount - kept);
  const toRenter = deposit.amount - kept - toOwner;
  return [
    `From the deposit the owner gets ${formatBdt(toOwner)}`,
    toRenter > 0 && `, the renter gets ${formatBdt(toRenter)} back`,
    kept > 0 && `, KormoBazar keeps ${formatBdt(kept)}`,
    `. The renter pays the owner ${formatBdt(total - toOwner)} in cash.`,
  ]
    .filter(Boolean)
    .join("");
}

function Decision({ details, rental, onChanged }: { details: AdminDamageDetails; rental: Rental | null; onChanged: () => void }) {
  const { claim } = details;
  const id = useId();
  const [open, setOpen] = useState<"approve" | "reject" | null>(null);
  const [amount, setAmount] = useState(String(claim.claimed));
  const approve = open === "approve";

  return (
    <Section title="Status">
      <div className="px-4 pb-4">
        <p className="text-base font-medium">
          <Status value={claim.status} />
        </p>
        {claim.status === "OPEN" ? (
          <>
            <p className="mt-1 leading-5 text-ink-soft">
              The deposit is held and nobody can end the rental until you decide. Normal wear is not damage. The renter
              {details.renterStatement ? " has answered." : " has not answered yet."}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button type="button" disabled={!rental} onClick={() => setOpen("approve")} className={SECONDARY}>
                Approve or lower the amount
              </button>
              <button type="button" disabled={!rental} onClick={() => setOpen("reject")} className={SECONDARY}>
                Reject the claim
              </button>
            </div>
          </>
        ) : (
          <dl className="mt-3 flex flex-col gap-3">
            {claim.approved !== null && (
              <Fact label="Approved">
                {formatBdt(claim.approved)} of {formatBdt(claim.claimed)}
              </Fact>
            )}
            <Fact label="Reason">{details.decisionReason}</Fact>
            <Fact label="Decided by">{details.decidedBy ?? "Unknown"}</Fact>
            {details.decidedAt && <Fact label="Decided">{formatDateTime(details.decidedAt)}</Fact>}
          </dl>
        )}
      </div>
      {open && rental && (
        <ReasonDialog
          title={`${approve ? "Approve" : "Reject"} the damage claim of ${claim.owner.name}, rental ${claim.rentalId}`}
          text={`The rental is completed. ${effect(rental, approve ? Number(amount) || 0 : 0)} This cannot be undone.`}
          reasonLabel="Reason, both sides see it"
          confirm={approve ? "Approve claim" : "Reject claim"}
          onConfirm={async (reason) => {
            await postAdmin(`damage-claims/${claim.id}/decide`, { approve, amount: approve ? Number(amount) : null, reason });
          }}
          onClose={() => {
            setOpen(null);
            // Also after a refusal, since another admin may have been faster.
            onChanged();
          }}
        >
          {approve && (
            <>
              <label htmlFor={`${id}-amount`} className="mb-2 mt-4 block font-medium">
                Amount in BDT, at most {formatBdt(claim.claimed)}
              </label>
              <input
                id={`${id}-amount`}
                type="number"
                required
                autoFocus
                min={1}
                max={claim.claimed}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={`h-9 w-full ${INPUT}`}
              />
            </>
          )}
        </ReasonDialog>
      )}
    </Section>
  );
}
