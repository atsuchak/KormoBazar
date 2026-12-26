"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { FormError } from "@/components/auth/Field";
import { LEAVE, PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { PastChatLink } from "@/components/chat/PastChatLink";
import {
  basePath,
  CARD,
  isOpenRental,
  MachinePhoto,
  PAY_SECONDS,
  rentalColor,
  rentalStatus,
  rentalWhen,
  Screen,
  type RoleProps,
} from "@/components/machines/MachineParts";
import { CameraPhotos, RentalPhotos } from "@/components/machines/CameraPhotos";
import { PhotoButton } from "@/components/machines/PhotoViewer";
import { DamageCase, DamageForm } from "@/components/machines/RentalDamage";
import { DepositPayment, DepositSplit } from "@/components/machines/RentalDeposit";
import { BackLink } from "@/components/customer/BackLink";
import { Banner } from "@/components/customer/Banner";
import { TimeLeft } from "@/components/customer/SearchClock";
import { RefundSplit } from "@/components/customer/RefundSplit";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { CancelReasons, OWNER_REASONS, RENTER_REASONS } from "@/components/shared/CancelReasons";
import { NoShowAppeal } from "@/components/shared/NoShowAppeal";
import { PointMap } from "@/components/shared/PointMap";
import { RatingText, StarPicker } from "@/components/shared/Stars";
import { DockPanel } from "@/components/worker/Dock";
import { Icon } from "@/components/worker/icons";
import { LoadState, PageTitle } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { handoverContent } from "@/data/handoverContent";
import { machineContent } from "@/data/machineContent";
import {
  answerRental,
  answerRentalStep,
  ApiError,
  cancelRental,
  fetchRental,
  machinePhoto,
  rateRental,
  reportNotBack,
  reportRentalNoShow,
  sendRentalPhotos,
  type Rental,
} from "@/lib/api";
import { formatDay, formatMoment, formatMoney, formatNumber, formatTime, isPast } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** The buttons are spread over a long screen, so an error comes into view by itself. */
const scrollHere = (el: HTMLElement | null) => el?.scrollIntoView({ block: "center" });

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
  const [damaged, setDamaged] = useState(false);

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

  // The question of a worker stands in the dock, with its error. It makes room while the damage is written down.
  const docked = worker && (status === "REQUESTED" || (status === "RETURN_SUBMITTED" && !damaged));
  const errorLine = error && (
    <div ref={docked ? undefined : scrollHere} className={docked ? "mb-3" : undefined}>
      <FormError message={error} />
    </div>
  );

  const question = (step: "handover" | "return") => {
    const ask = step === "handover" ? steps.handover : steps.back;
    const answers = (
      <div className="mt-4 flex gap-3">
        <button type="button" disabled={busy} onClick={() => void run(() => answerRentalStep(id, step, "reject"))} className={SECONDARY_BUTTON}>
          {ask.no}
        </button>
        <button type="button" disabled={busy} onClick={() => void run(() => answerRentalStep(id, step, "confirm"))} className={PRIMARY_BUTTON}>
          {ask.yes}
        </button>
      </div>
    );
    if (worker) {
      return (
        <>
          <p className="text-base leading-6 text-ink-soft">{ask.askNote}</p>
          {docked && (
            <DockPanel>
              {errorLine}
              <p className="px-1 text-base font-medium leading-6">{ask.ask}</p>
              {answers}
            </DockPanel>
          )}
        </>
      );
    }
    return (
      <section className={`${CARD} p-5`}>
        <h2 className="text-[22px] font-semibold leading-8">{ask.ask}</h2>
        <p className="text-base leading-6 text-ink-soft">{ask.askNote}</p>
        {answers}
      </section>
    );
  };

  const requestAnswers = (
    <div className="flex gap-3">
      <button type="button" disabled={busy} onClick={() => void run(() => answerRental(id, "decline"))} className={SECONDARY_BUTTON}>
        {copy.decline}
      </button>
      <button type="button" disabled={busy} onClick={() => void run(() => answerRental(id, "accept"))} className={PRIMARY_BUTTON}>
        {copy.accept}
      </button>
    </div>
  );

  const facts = (
    <div className={worker ? "rounded-[28px] rounded-tr-[56px] bg-white p-5 shadow-sm shadow-ink/10" : `${CARD} p-5`}>
      <dl className="text-base leading-7 tabular-nums">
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
        <div className="mt-2 flex justify-between gap-4 border-t border-ink/10 pt-2 text-lg font-semibold">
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
          <div className="mt-2 flex justify-between gap-4 border-t border-ink/10 pt-2 text-lg font-semibold">
            <dt>{damage > 0 ? steps.damage.total : steps.late.total}</dt>
            <dd>{formatMoney(rental.price + rental.lateFee + rental.lateFine + damage, lang)}</dd>
          </div>
        )}
      </dl>
      <DepositSplit rental={rental} />
    </div>
  );

  const content = (
    <>
      <DepositPayment rental={rental} worker={worker} onFailed={load} />
      {!docked && errorLine}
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
      {status === "CONFIRMED" && mine && !rental.canHandOver && !rental.canReportNoShow && !isPast(rental.endAt) && (
        <p className="text-base leading-6 text-ink-soft">{steps.handover.early}</p>
      )}
      {rental.canHandOver && mine && (
        <CameraPhotos
          worker={worker}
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
          <DamageForm rentalId={id} open={damaged} onOpen={setDamaged} onSent={setRental} />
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
      {status === "COMPLETED" &&
        (rental.rated ? (
          <p className="text-base leading-6 text-ink-soft">{steps.rate.thanks}</p>
        ) : (
          <div className={`${CARD} p-5`}>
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
      {status === "CANCELLED" && <NoShowAppeal of="rentalId" id={id} optional />}
      <section className={worker ? "" : "border-y border-ink/10 py-5"}>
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
        {(status === "COMPLETED" || status === "CANCELLED") && (
          <PastChatLink chatId={-id} basePath={`${basePath(worker)}/messages`} className="mt-3" />
        )}
      </section>
      {status === "REQUESTED" && (
        <p className="text-base leading-6 text-ink-soft">{copy.answerBy(formatMoment(rental.answerBy, lang))}</p>
      )}
      {status === "REQUESTED" && mine && (
        <div>
          {worker ? (
            <DockPanel>
              {errorLine}
              <p className="mb-3 flex items-center justify-between gap-4 px-1 text-base leading-6">
                {offered ? copy.offer : copy.price}
                <span className="shrink-0 text-2xl font-semibold leading-8 tabular-nums">{formatMoney(rental.price, lang)}</span>
              </p>
              {requestAnswers}
            </DockPanel>
          ) : (
            requestAnswers
          )}
          <p className="mt-2 text-sm leading-5 text-ink-soft">{copy.acceptNote}</p>
        </div>
      )}
      {/* An earlier try that was not accepted keeps no photos on the screen. */}
      {status !== "CONFIRMED" && status !== "CANCELLED" && (
        <>
          <RentalPhotos rentalId={id} title={steps.handover.photos} ids={rental.handoverPhotos} />
          {status !== "IN_USE" && <RentalPhotos rentalId={id} title={steps.back.photos} ids={rental.returnPhotos} />}
        </>
      )}
      {!mine && status !== "COMPLETED" && (place || rental.area) && (
        <section>
          <h2 className="text-[22px] font-semibold leading-8">{copy.place}</h2>
          <p className="text-base leading-6 text-ink-soft [overflow-wrap:anywhere]">{place?.address ?? rental.area}</p>
          {place && (
            <div className="mt-3 h-64 overflow-hidden rounded-2xl border border-ink/10">
              <PointMap center={place} hideCenter points={[place]} dotLabel={copy.place} />
            </div>
          )}
          {(status === "REQUESTED" || status === "AWAITING_PAYMENT") && <p className="mt-1 text-sm leading-5 text-ink-soft">{copy.locked}</p>}
        </section>
      )}
    </>
  );

  // Ways out, below everything else.
  const leave = (
    <>
      {rental.canReportNoShow &&
        (reporting ? (
          <section className={`${CARD} p-5`}>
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
          <button type="button" onClick={() => setReporting(true)} className={LEAVE}>
            {mine ? steps.noShow.renter : steps.noShow.owner}
          </button>
        ))}
      {rental.cancellable &&
        (cancelling ? (
          <section className={`${CARD} p-5`}>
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
          <button type="button" onClick={() => setCancelling(true)} className={LEAVE}>
            {status === "REQUESTED" || status === "AWAITING_PAYMENT" ? copy.withdraw : copy.cancel}
          </button>
        ))}
      {!mine && !isOpenRental(rental) && (
        <Link href={`/marketplace/machines/${rental.machineId}`} className={SECONDARY_BUTTON}>
          {copy.again}
        </Link>
      )}
    </>
  );

  if (worker) {
    return (
      <>
        <PageTitle
          back={back}
          side={
            <PhotoButton src={rental.photo && machinePhoto(rental.photo)} alt={rental.machineName} className="shrink-0 rounded-[18px]">
              <MachinePhoto id={rental.photo} className="h-20 w-20 shrink-0 rounded-[18px]" />
            </PhotoButton>
          }
        >
          <span className={`mb-1 block text-base font-medium leading-6 ${rentalColor(rental)}`}>{rentalStatus(rental, lang)}</span>
          {formatDay(new Date(rental.startAt), lang)}
          {rental.rentUnit === "HOURLY" && (
            <>
              , <span className="whitespace-nowrap">{formatTime(new Date(rental.startAt), lang)}</span>
            </>
          )}
        </PageTitle>
        {/* The dock floats over the end of the page on phones, but not over the reasons for cancelling. */}
        <div className="flex flex-col gap-7 px-5 pb-6 max-md:has-[[data-dock]]:pb-40 max-md:has-[[data-cancel]]:[&_[data-dock]]:hidden">
          <div className="text-base leading-6">
            <p className="text-lg font-semibold leading-7 [overflow-wrap:anywhere]">{rental.machineName}</p>
            <p className="text-ink-soft">
              {rentalWhen(rental, lang)} · <span className="whitespace-nowrap">{units}</span>
            </p>
          </div>
          {content}
          {facts}
          {leave}
        </div>
      </>
    );
  }
  return (
    <div className="mx-auto max-w-5xl">
      <Banner plain className="pt-2 lg:pb-10 lg:pt-6">
        <BackLink href={back} />
        <div role="status">
          <h1 className="max-w-2xl text-[30px] font-semibold leading-[1.3] text-balance lg:text-[40px]">{rentalStatus(rental, lang)}</h1>
        </div>
        <div className="mt-4 flex items-center gap-4">
          <PhotoButton src={rental.photo && machinePhoto(rental.photo)} alt={rental.machineName} className="shrink-0 rounded-2xl">
              <MachinePhoto id={rental.photo} className="h-20 w-20 rounded-2xl" />
            </PhotoButton>
          <div className="min-w-0 text-base leading-6">
            <p className="line-clamp-2 text-lg font-medium leading-7 [overflow-wrap:anywhere]">{rental.machineName}</p>
            <p className="text-ink-soft">
              {rentalWhen(rental, lang)} · <span className="whitespace-nowrap">{units}</span>
            </p>
            <p className="font-semibold tabular-nums">
              {offered ? `${copy.offer}: ` : ""}
              {formatMoney(rental.price, lang)}
            </p>
            {offered && <p className="text-ink-soft">{`${copy.listed}: ${formatMoney(rental.listedPrice, lang)}`}</p>}
          </div>
        </div>
        {status === "AWAITING_PAYMENT" && rental.payBy && (
          <TimeLeft label={customerContent[lang].status.holdTime} deadline={Date.parse(rental.payBy)} total={PAY_SECONDS} />
        )}
      </Banner>
      <div className="mt-1 grid items-start gap-6 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12">
        <div className="flex min-w-0 flex-col gap-6">
          {content}
          {leave}
        </div>
        {facts}
      </div>
    </div>
  );
}
