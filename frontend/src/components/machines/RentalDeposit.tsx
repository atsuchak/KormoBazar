"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON } from "@/components/auth/styles";
import { Countdown } from "@/components/customer/SearchClock";
import { CARD } from "@/components/machines/MachineParts";
import { customerContent } from "@/data/customerContent";
import { machineContent } from "@/data/machineContent";
import { ApiError, startDeposit, type Rental } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** The time to pay the deposit for both sides, and the way to the payment page for the renter. */
export function DepositPayment({ rental, onFailed }: { rental: Rental; onFailed: () => void }) {
  const [lang] = useLanguage();
  const copy = machineContent[lang].rental.deposit;
  const { status: pay } = customerContent[lang];
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set by the backend when the browser comes back from the payment page.
  const paid = useSearchParams().get("payment");
  const result = paid && pay.payResult[paid];
  const waiting = rental.status === "AWAITING_PAYMENT" && rental.deposit && rental.payBy;
  if (rental.mine && !waiting) return null;

  const open = async () => {
    setOpening(true);
    setError(null);
    try {
      const { url } = await startDeposit(rental.id);
      window.location.assign(url);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 503 ? pay.payOff : pay.payFailed);
      // The time may have run out in between.
      onFailed();
    }
    setOpening(false);
  };

  return (
    <>
      {!rental.mine && result && (waiting || ((paid === "review" || paid === "refunded") && ["EXPIRED", "CANCELLED"].includes(rental.status))) && (
        <p role="status" className="rounded-xl bg-amber-100 px-4 py-3 text-base leading-6 text-amber-950">
          {result}
        </p>
      )}
      {waiting && rental.deposit && rental.payBy && (
        <section>
          <p className="text-base leading-6">{rental.mine ? copy.ownerWaits : copy.payNote(formatMoney(rental.deposit.amount, lang))}</p>
          <Countdown label={pay.holdTime} deadline={Date.parse(rental.payBy)} />
          {!rental.mine && (
            <>
              <button type="button" disabled={opening} onClick={() => void open()} className={`${PRIMARY_BUTTON} mb-3 mt-5`}>
                {opening ? pay.paying : pay.pay(formatMoney(rental.deposit.amount, lang))}
              </button>
              <FormError message={error} />
            </>
          )}
        </section>
      )}
    </>
  );
}

/** Where the deposit goes. The numbers can still change until the machine is back. */
export function DepositSplit({ rental }: { rental: Rental }) {
  const [lang] = useLanguage();
  const copy = machineContent[lang].rental.deposit;
  const { deposit, mine, status } = rental;
  if (!deposit) return null;
  const over = status === "COMPLETED" || status === "CANCELLED";
  const rows: [string, number][] = [
    [mine ? copy.toYouOwner : copy.toOwner, deposit.toOwner],
    [mine ? copy.toRenter : copy.toYouRenter, deposit.toRenter],
    [copy.toKormoBazar, deposit.toKormoBazar],
  ];
  return (
    <section className={`${CARD} p-4`}>
      <div className="flex justify-between gap-4 text-lg font-semibold leading-7 tabular-nums">
        <h2>{deposit.paid ? copy.paid : copy.title}</h2>
        <p>{formatMoney(deposit.amount, lang)}</p>
      </div>
      <p className="text-base leading-6 text-ink-soft">{over ? copy.done : status === "DISPUTED" ? copy.held : copy.plan}</p>
      <dl className="mt-3 text-base leading-7 tabular-nums">
        {rows.map(
          ([label, amount]) =>
            amount > 0 && (
              <div key={label} className="flex justify-between gap-4 text-ink-soft">
                <dt>{label}</dt>
                <dd>{formatMoney(amount, lang)}</dd>
              </div>
            )
        )}
        {status !== "CANCELLED" && (
          <div className="mt-2 flex justify-between gap-4 border-t border-ink/8 pt-2 text-lg font-semibold">
            <dt>{mine ? copy.cashFromRenter : copy.cashToOwner}</dt>
            <dd>{formatMoney(deposit.cash, lang)}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
