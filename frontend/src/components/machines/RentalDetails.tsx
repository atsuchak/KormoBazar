"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import {
  basePath,
  CARD,
  isOpenRental,
  MachinePhoto,
  rentalStatus,
  rentalWhen,
  Screen,
  type RoleProps,
} from "@/components/machines/MachineParts";
import { CameraPhotos, RentalPhotos } from "@/components/machines/CameraPhotos";
import { DamageCase, DamageForm } from "@/components/machines/RentalDamage";
import { DepositPayment, DepositSplit } from "@/components/machines/RentalDeposit";
import { RefundSplit } from "@/components/customer/RefundSplit";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { CancelReasons, OWNER_REASONS, RENTER_REASONS } from "@/components/shared/CancelReasons";
import { NoShowAppeal } from "@/components/shared/NoShowAppeal";
import { PointMap } from "@/components/shared/PointMap";
import { RatingText, StarPicker } from "@/components/shared/Stars";
import { Icon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { handoverContent } from "@/data/handoverContent";
import { machineContent } from "@/data/machineContent";
import {
  answerRental,
  answerRentalStep,
  ApiError,
  cancelRental,
  fetchRental,
  rateRental,
  reportNotBack,
  reportRentalNoShow,
  sendRentalPhotos,
  type Rental,
} from "@/lib/api";
import { formatMoment, formatMoney, formatNumber, isPast } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** One rental, for its renter and for the owner of the machine. */
export function RentalDetails({ worker }: RoleProps) {
  const { id } = useParams<{ id: string }>();
  // A new key per rental, so nothing carries over to another one.
  return <Details key={id} id={Number(id)} worker={worker} />;
}

function Details({ id, worker }: RoleProps & { id: number }) {
  const [lang] = useLanguage();
  const { rental: copy, rent, count } = machineContent[lang];
  const steps = handoverContent[lang];
  const { version } = useNotifications();
  const [rental, setRental] = useState<Rental | null>(null);
  const [loadError, setLoadError] = useState<"notFound" | "failed" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [stars, setStars] = useState(0);

  const load = useCallback(() => {
    fetchRental(id)
      .then((data) => {
        setRental(data);
        setLoadError(null);
      })
      .catch((err) =>
        setLoadError(err instanceof ApiError && (err.status === 404 || err.status === 400) ? "notFound" : "failed")
      );
  }, [id]);
  // A new notification can mean that this rental changed.
  useEffect(() => load(), [load, version]);

  const back = `${basePath(worker)}/${rental && !rental.mine ? "rentals" : "machines"}`;
  if (!rental || loadError === "notFound") {
    return (
      <Screen worker={worker} title={copy.title} back={back}>
        {loadError === "notFound" ? (
          <p className="py-12 text-center text-lg">{copy.notFound}</p>
        ) : (
          <LoadState failed={loadError !== null} onRetry={load} />
        )}
      </Screen>
    );
  }

  const run = async (action: () => Promise<Rental>) => {
    setBusy(true);
    setError(null);
    try {
      setRental(await action());
      setCancelling(false);
      setReporting(false);
    } catch (err) {
      const reasons: Record<number, string> = { 409: copy.errors.taken, 410: copy.errors.gone, 423: copy.errors.blocked };
      const status = err instanceof ApiError ? err.status : 0;
      setError(reasons[status] ?? copy.errors.failed);
      if (status === 410) load();
    } finally {
      setBusy(false);
    }
  };

  const { mine, status, place } = rental;
  // Phone number and messages stay open from the deposit until the machine is back.
  const active = ["CONFIRMED", "HANDOVER_SUBMITTED", "IN_USE", "RETURN_SUBMITTED", "DISPUTED"].includes(status);
  const units = count[rental.rentUnit](formatNumber(rental.units, lang));
  const damage = rental.damage?.approved ?? 0;
  const offered = rental.price < rental.listedPrice;
  const costs: [string, number][] = [[rent.machineCost, rental.rate]];
  if (rental.operatorFee !== null) costs.push([rent.operatorCost, rental.operatorFee]);

  const question = (step: "handover" | "return") => {
    const ask = step === "handover" ? steps.handover : steps.back;
    return (
      <section className={`${CARD} p-4`}>
        <h2 className="text-lg font-semibold leading-7">{ask.ask}</h2>
        <p className="text-base leading-6 text-ink-soft">{ask.askNote}</p>
        <div className="mt-4 flex gap-3">
          <button type="button" disabled={busy} onClick={() => void run(() => answerRentalStep(id, step, "reject"))} className={SECONDARY_BUTTON}>
            {ask.no}
          </button>
          <button type="button" disabled={busy} onClick={() => void run(() => answerRentalStep(id, step, "confirm"))} className={PRIMARY_BUTTON}>
            {ask.yes}
          </button>
        </div>
      </section>
    );
  };

  return (
    <Screen worker={worker} title={rental.machineName} back={back}>
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <MachinePhoto id={rental.photo} className="h-24 w-24 shrink-0 rounded-2xl" />
          <div className="min-w-0">
            <p className={`text-lg font-semibold leading-7 ${isOpenRental(rental) ? "text-emerald-800" : ""}`}>
              {rentalStatus(rental, lang)}
            </p>
            <p className="text-base leading-6">{rentalWhen(rental, lang)}</p>
            <p className="text-base leading-6 text-ink-soft">{units}</p>
          </div>
        </div>

        <DepositPayment rental={rental} onFailed={load} />

        <dl className={`${CARD} p-4 text-base leading-7 tabular-nums`}>
          {costs.map(([label, rate]) => (
            <div key={label} className="flex justify-between gap-4 text-ink-soft">
              <dt>
                {label}, {formatMoney(rate, lang)} × {units}
              </dt>
              <dd>{formatMoney(rate * rental.units, lang)}</dd>
            </div>
          ))}
          {offered && (
            <div className="flex justify-between gap-4 text-ink-soft">
              <dt>{copy.listed}</dt>
              <dd>{formatMoney(rental.listedPrice, lang)}</dd>
            </div>
          )}
          <div className="mt-2 flex justify-between gap-4 border-t border-ink/8 pt-2 text-lg font-semibold">
            <dt>{offered ? copy.offer : copy.price}</dt>
            <dd>{formatMoney(rental.price, lang)}</dd>
          </div>
          {rental.lateUnits > 0 && (
            <>
              <div className="mt-2 flex justify-between gap-4 text-red-800">
                <dt>{steps.late.fee(count[rental.rentUnit](formatNumber(rental.lateUnits, lang)))}</dt>
                <dd>{formatMoney(rental.lateFee, lang)}</dd>
              </div>
              <div className="flex justify-between gap-4 text-red-800">
                <dt>{steps.late.fine}</dt>
                <dd>{formatMoney(rental.lateFine, lang)}</dd>
              </div>
            </>
          )}
          {damage > 0 && (
            <div className="mt-2 flex justify-between gap-4 text-red-800">
              <dt>{steps.damage.approved}</dt>
              <dd>{formatMoney(damage, lang)}</dd>
            </div>
          )}
          {(rental.lateUnits > 0 || damage > 0) && (
            <div className="mt-2 flex justify-between gap-4 border-t border-ink/8 pt-2 text-lg font-semibold">
              <dt>{damage > 0 ? steps.damage.total : steps.late.total}</dt>
              <dd>{formatMoney(rental.price + rental.lateFee + rental.lateFine + damage, lang)}</dd>
            </div>
          )}
        </dl>
        {rental.lateUnits > 0 && status === "IN_USE" && (
          <p className="rounded-xl bg-amber-100 px-4 py-3 text-base leading-6 text-amber-950">{steps.late.running}</p>
        )}
        {status === "IN_USE" && mine && isPast(rental.endAt) &&
          (rental.notBackReportedAt ? (
            <p className="text-base leading-6 text-ink-soft">{steps.late.reported}</p>
          ) : (
            <div>
              <button type="button" disabled={busy} onClick={() => void run(() => reportNotBack(id))} className={SECONDARY_BUTTON}>
                {steps.late.notBack}
              </button>
              <p className="mt-2 text-base leading-6 text-ink-soft">{steps.late.notBackNote}</p>
            </div>
          ))}
        <DepositSplit rental={rental} />

        <div className={`${CARD} p-4`}>
          <p className="text-sm leading-5 text-ink-soft">{mine ? copy.renter : copy.owner}</p>
          <p className="text-lg font-medium leading-7 [overflow-wrap:anywhere]">{rental.otherName}</p>
          <RatingText rating={rental.otherRating} count={rental.otherRatings} />
          {rental.note && (
            <p className="mt-2 text-base leading-6 [overflow-wrap:anywhere]">
              {mine && <span className="block text-sm leading-5 text-ink-soft">{copy.note}</span>}
              {rental.note}
            </p>
          )}
          {active && (
            <>
              {!rental.otherPhone && <p className="mt-2 text-base text-ink-soft">{copy.noPhone}</p>}
              <div className="mt-3 flex gap-3">
                <Link href={`${basePath(worker)}/messages/-${id}`} className={`${SECONDARY_BUTTON} gap-2`}>
                  <Icon name="messages" className="h-5 w-5" />
                  {steps.message}
                </Link>
                {rental.otherPhone && (
                  <a href={`tel:${rental.otherPhone}`} className={`${SECONDARY_BUTTON} gap-2`}>
                    <Icon name="phone" className="h-5 w-5" />
                    {copy.call}
                  </a>
                )}
              </div>
            </>
          )}
        </div>

        {status === "CONFIRMED" && mine && !rental.canHandOver && !rental.canReportNoShow && !isPast(rental.endAt) && (
          <p className="text-base leading-6 text-ink-soft">{steps.handover.early}</p>
        )}
        {rental.canHandOver && mine && (
          <CameraPhotos
            title={steps.handover.title}
            note={steps.handover.note}
            submitLabel={steps.handover.submit}
            busy={busy}
            onSubmit={(photos) => void run(() => sendRentalPhotos(id, "handover", photos))}
          />
        )}
        {status === "IN_USE" && !mine && (
          <CameraPhotos
            title={steps.back.title}
            note={steps.back.note}
            submitLabel={steps.back.submit}
            busy={busy}
            onSubmit={(photos) => void run(() => sendRentalPhotos(id, "return", photos))}
          />
        )}
        {status === "HANDOVER_SUBMITTED" && !mine && question("handover")}
        {status === "RETURN_SUBMITTED" && mine && (
          <>
            {question("return")}
            <DamageForm rentalId={id} onSent={setRental} />
          </>
        )}
        <DamageCase rental={rental} onChange={setRental} />
        {status === "RETURN_SUBMITTED" && !mine && <p className="text-base leading-6 text-ink-soft">{steps.back.waiting}</p>}
        {status === "HANDOVER_SUBMITTED" && mine && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => answerRentalStep(id, "handover", "reject"))}
            className={SECONDARY_BUTTON}
          >
            {steps.handover.undo}
          </button>
        )}
        {status === "CANCELLED" && <NoShowAppeal of="rentalId" id={id} optional />}
        {/* An earlier try that was not accepted keeps no photos on the screen. */}
        {status !== "CONFIRMED" && status !== "CANCELLED" && (
          <>
            <RentalPhotos rentalId={id} title={steps.handover.photos} ids={rental.handoverPhotos} />
            {status !== "IN_USE" && <RentalPhotos rentalId={id} title={steps.back.photos} ids={rental.returnPhotos} />}
          </>
        )}
        {status === "COMPLETED" &&
          (rental.rated ? (
            <p className="text-base leading-6 text-ink-soft">{steps.rate.thanks}</p>
          ) : (
            <div className={`${CARD} p-4`}>
              <fieldset disabled={busy}>
                <legend className="text-lg font-semibold leading-7">{mine ? steps.rate.owner : steps.rate.renter}</legend>
                <StarPicker value={stars} onChange={setStars} />
              </fieldset>
              <button
                type="button"
                disabled={busy || stars === 0}
                onClick={() => void run(() => rateRental(id, stars))}
                className={`${PRIMARY_BUTTON} mt-3 disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {steps.rate.send}
              </button>
            </div>
          ))}

        {!mine && status !== "COMPLETED" && (place || rental.area) && (
          <section>
            <h2 className="text-lg font-semibold leading-7">{copy.place}</h2>
            <p className="text-base leading-6 text-ink-soft [overflow-wrap:anywhere]">{place?.address ?? rental.area}</p>
            {place && (
              <div className="mt-3 h-64 overflow-hidden rounded-2xl border border-ink/10">
                <PointMap center={place} hideCenter points={[place]} dotLabel={copy.place} />
              </div>
            )}
            {(status === "REQUESTED" || status === "AWAITING_PAYMENT") && <p className="mt-1 text-sm leading-5 text-ink-soft">{copy.locked}</p>}
          </section>
        )}

        {status === "REQUESTED" && (
          <p className="text-base leading-6 text-ink-soft">{copy.answerBy(formatMoment(rental.answerBy, lang))}</p>
        )}
        <FormError message={error} />
        {status === "REQUESTED" && mine && (
          <div>
            <div className="flex gap-3">
              <button type="button" disabled={busy} onClick={() => void run(() => answerRental(id, "decline"))} className={SECONDARY_BUTTON}>
                {copy.decline}
              </button>
              <button type="button" disabled={busy} onClick={() => void run(() => answerRental(id, "accept"))} className={PRIMARY_BUTTON}>
                {copy.accept}
              </button>
            </div>
            <p className="mt-2 text-sm leading-5 text-ink-soft">{copy.acceptNote}</p>
          </div>
        )}
        {rental.canReportNoShow &&
          (reporting ? (
            <section className={`${CARD} p-4`}>
              <p className="mb-4 text-base font-medium leading-6">{steps.noShow.ask}</p>
              <div className="flex gap-3">
                <button type="button" disabled={busy} onClick={() => setReporting(false)} className={SECONDARY_BUTTON}>
                  {copy.keep}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void run(() => reportRentalNoShow(id))}
                  className={`${SECONDARY_BUTTON} border-red-700/40! text-red-800!`}
                >
                  {steps.noShow.yes}
                </button>
              </div>
            </section>
          ) : (
            <button type="button" onClick={() => setReporting(true)} className={`${SECONDARY_BUTTON} text-red-800!`}>
              {mine ? steps.noShow.renter : steps.noShow.owner}
            </button>
          ))}
        {rental.cancellable &&
          (cancelling ? (
            <section className={`${CARD} p-4`}>
              {mine && <p className="mb-4 rounded-xl bg-amber-100 px-4 py-3 text-base leading-6 text-amber-950">{copy.ownerCancelNote}</p>}
              {rental.cancelRefund !== null && rental.deposit && (
                <div className="mb-4">
                  <RefundSplit refund={rental.cancelRefund} advance={rental.deposit.amount} cancelled={false} />
                </div>
              )}
              <CancelReasons
                reasons={mine ? OWNER_REASONS : RENTER_REASONS}
                keepLabel={copy.keep}
                cancelLabel={copy.yesCancel}
                busy={busy}
                onKeep={() => setCancelling(false)}
                onCancel={(reason, note) => void run(() => cancelRental(id, reason, note))}
              />
            </section>
          ) : (
            <button type="button" onClick={() => setCancelling(true)} className={`${SECONDARY_BUTTON} text-red-800!`}>
              {status === "REQUESTED" || status === "AWAITING_PAYMENT" ? copy.withdraw : copy.cancel}
            </button>
          ))}
        {!mine && !isOpenRental(rental) && (
          <Link href={`/marketplace/machines/${rental.machineId}`} className={SECONDARY_BUTTON}>
            {copy.again}
          </Link>
        )}
      </div>
    </Screen>
  );
}
