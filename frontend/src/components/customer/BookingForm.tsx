"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Field, FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { BackLink } from "@/components/customer/BackLink";
import { Calendar } from "@/components/customer/Calendar";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { RequestSlip } from "@/components/customer/RequestSlip";
import { LocationPickerMap } from "@/components/profile/LocationPickerMap";
import { Icon } from "@/components/worker/icons";
import { customerContent } from "@/data/customerContent";
import type { Language } from "@/data/landingContent";
import {
  ApiError,
  createJobPost,
  createWorkRequest,
  type CustomerHome,
  type Gig,
  type WorkCategory,
  type WorkerProfileData,
  type WorkRequest,
} from "@/lib/api";
import { busyBetween, busyDays, useBusyTimes } from "@/lib/busy";
import {
  categoryName,
  formatMoney,
  formatNumber,
  formatTime,
  formatWhen,
  lastBookingDay,
  toAsciiDigits,
  toDateInput,
} from "@/lib/format";
import { useLanguage } from "@/lib/language";

const HOUR_MS = 3_600_000;
const MAX_HOURS = 12;
const MAX_WORKERS = 50;
const MAX_AMOUNT = 999_999;
const NOW = "now";
const INPUT =
  "w-full rounded-xl border border-ink/20 bg-white px-4 text-base text-ink outline-none transition-colors focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700";

/** Every full hour of a day that is still ahead. */
function hoursOf(day: string, after: string): string[] {
  const midnight = new Date(`${day}T00:00`);
  return Array.from({ length: 24 }, (_, hour) =>
    new Date(midnight.getFullYear(), midnight.getMonth(), midnight.getDate(), hour).toISOString()
  ).filter((iso) => iso > after);
}

function dayAfter(day: string): string {
  const date = new Date(`${day}T00:00`);
  date.setDate(date.getDate() + 1);
  return toDateInput(date);
}

/** Something the chosen worker does, with the worker's own price. */
interface Offer {
  key: string;
  category: WorkCategory;
  gigId?: number;
  title: string;
  price: number;
  priceUnit: Gig["priceUnit"];
}

/** The services, then every other kind of work at the daily wage. */
function offersOf(worker: WorkerProfileData, lang: Language): Offer[] {
  const withoutService = worker.skills.filter(({ id }) => !worker.gigs.some(({ category }) => category.id === id));
  return [
    ...worker.gigs.map(({ id, category, title, price, priceUnit }) => ({
      key: `gig-${id}`,
      gigId: id,
      category,
      title,
      price,
      priceUnit,
    })),
    ...withoutService.map((category) => ({
      key: `work-${category.id}`,
      category,
      title: categoryName(category, lang),
      price: worker.expectedDailyWage,
      priceUnit: "DAILY" as const,
    })),
  ];
}

interface BookingFormProps {
  /** Ask online workers nearby, book one worker, or post a job that workers apply to. */
  mode: "live" | "direct" | "job";
  home: CustomerHome;
  /** The chosen one, only with "direct". */
  worker?: WorkerProfileData;
  /** An earlier request to fill the form with. */
  again?: WorkRequest;
  work?: number;
  /** A service of the chosen worker. */
  gigId?: number;
  /** Opens the advance booking on this day. */
  day?: string;
}

type FieldName = "work" | "start" | "place" | "address" | "area" | "amount";

export function BookingForm({ mode, home, worker, again, work, gigId, day: firstDay }: BookingFormProps) {
  const router = useRouter();
  const [lang] = useLanguage();
  const { form: copy, home: homeCopy, nav, calendar, worker: workerCopy } = customerContent[lang];
  const { refresh } = useCustomer();
  const busy = useBusyTimes(worker?.workerId);
  const [openedAt] = useState(() => new Date().toISOString());
  const [last] = useState(lastBookingDay);
  const [savedPoint] = useState(() =>
    again ? { latitude: again.latitude, longitude: again.longitude } : home.profile.location
  );
  const live = mode === "live";
  const today = toDateInput(new Date(openedAt));
  const tomorrow = dayAfter(today);
  const offers = worker ? offersOf(worker, lang) : [];
  const [offerKey, setOfferKey] = useState(() => {
    const wanted =
      offers.find((offer) => gigId !== undefined && offer.gigId === gigId) ??
      offers.find(({ category }) => category.id === (again?.category.id ?? work));
    return (wanted ?? (offers.length === 1 ? offers[0] : undefined))?.key;
  });
  const [categoryId, setCategoryId] = useState(again?.category.id ?? work);
  const [note, setNote] = useState(again?.note ?? "");
  const [title, setTitle] = useState("");
  const [people, setPeople] = useState(1);
  const [advance, setAdvance] = useState(firstDay !== undefined);
  const [chosenDay, setChosenDay] = useState(firstDay && firstDay > today && firstDay <= last ? firstDay : tomorrow);
  const [start, setStart] = useState<string | null>(null);
  const [hours, setHours] = useState(8);
  const [point, setPoint] = useState(savedPoint);
  const [address, setAddress] = useState(again?.address ?? home.profile.address ?? "");
  const [area, setArea] = useState(again?.area ?? "");
  // Null follows the worker's own price.
  const [amount, setAmount] = useState<string | null>(again && !worker ? String(again.offerAmount) : null);
  const [checked, setChecked] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const offer = offers.find(({ key }) => key === offerKey);
  const category = worker ? offer?.category : home.categories.find(({ id }) => id === categoryId);
  const day = live || (worker && !advance) ? today : chosenDay;
  const later = day > today;
  const advanceMoney = formatMoney(home.advanceAmount, lang);

  const isTaken = (value: string) => {
    const at = Date.parse(value === NOW ? openedAt : value);
    return busyBetween(busy, at, at + 1).length > 0;
  };
  // A job post needs a start in the future, everything else can start now.
  const starts = [...(day === today && mode !== "job" ? [NOW] : []), ...hoursOf(day, openedAt)];
  const free = starts.filter((value) => !isTaken(value));
  const nineOClock = new Date(`${day}T09:00`).toISOString();
  const chosenStart = start && starts.includes(start) ? start : later && free.includes(nineOClock) ? nineOClock : free[0];
  const startAt = chosenStart === undefined || chosenStart === NOW ? openedAt : chosenStart;
  const endAt = new Date(Date.parse(startAt) + hours * HOUR_MS).toISOString();
  const clash = busyBetween(busy, Date.parse(startAt), Date.parse(endAt)).length > 0;
  const takenThatDay = busyBetween(busy, Date.parse(`${day}T00:00`), Date.parse(`${dayAfter(day)}T00:00`));

  // The backend works the listed price out again, this only shows it.
  const listed = offer && (offer.priceUnit === "HOURLY" ? Math.round(offer.price * hours * 100) / 100 : offer.price);
  const shownAmount = amount ?? (listed === undefined ? "" : String(listed));
  const offerAmount = Number(shownAmount);
  const atListedPrice = listed !== undefined && offerAmount === listed;
  const problems: [FieldName, boolean][] = [
    ["work", !category],
    ["start", chosenStart === undefined],
    ["place", !point],
    ["address", !address.trim()],
    ["area", !area.trim()],
    ["amount", !(offerAmount >= 1 && offerAmount <= MAX_AMOUNT)],
  ];
  const wrong = problems.filter(([, bad]) => bad).map(([field]) => field);
  // Quiet until the first try, then each message goes away as soon as its field is right.
  const errorOf = (field: FieldName) => (checked && wrong.includes(field) ? copy.errors[field] : undefined);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setChecked(true);
    if (wrong.length > 0 || clash || !category || !point) {
      document.getElementById(`request-${wrong[0] ?? "start"}`)?.focus();
      return;
    }
    const from = chosenStart === NOW ? new Date() : new Date(startAt);
    if (chosenStart !== NOW && from <= new Date()) {
      setError(copy.errors.start);
      return;
    }

    setSending(true);
    setError(null);
    const shared = {
      categoryId: category.id,
      area: area.trim(),
      address: address.trim(),
      latitude: point.latitude,
      longitude: point.longitude,
      startAt: from.toISOString(),
      endAt: new Date(from.getTime() + hours * HOUR_MS).toISOString(),
    };
    try {
      if (mode === "job") {
        const { id } = await createJobPost({
          ...shared,
          title: title.trim() || categoryName(category, lang),
          description: note.trim() || null,
          workersNeeded: people,
          wage: offerAmount,
        });
        router.replace(`/jobs/${id}`);
        return;
      }
      const { id } = await createWorkRequest({
        ...shared,
        workerId: worker?.workerId,
        gigId: offer?.gigId,
        note: note.trim() || null,
        offerAmount,
      });
      await refresh();
      // The sent form must not come up again on the way back.
      router.replace(`/requests/${id}`);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      // Another tab already started one, refreshing shows it.
      if (live && status === 409) await refresh();
      const { errors } = copy;
      const workerReasons: Record<number, string> = { 409: errors.busyWorker, 410: errors.waiting, 412: errors.tooFar };
      setError(status === 429 ? errors.tooMany : ((worker && workerReasons[status]) ?? errors.failed));
      setSending(false);
    }
  };

  const dayField = (min: string) => (
    <div role="group" aria-label={copy.day}>
      <p className="mb-2 text-base font-medium">{copy.day}</p>
      <Calendar
        value={day}
        onChange={(picked) => {
          setChosenDay(picked);
          setStart(null);
        }}
        min={min}
        max={last}
        busy={worker && busyDays(busy)}
      />
    </div>
  );

  const startProblem = clash ? copy.errors.busyWorker : errorOf("start");
  const timeFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="request-start" className="mb-2 block text-base font-medium">
          {live || day === today ? copy.start : copy.time}
        </label>
        <select
          id="request-start"
          aria-invalid={startProblem ? true : undefined}
          aria-describedby="request-start-note"
          value={chosenStart ?? ""}
          onChange={(e) => setStart(e.target.value)}
          className={`${INPUT} h-13`}
        >
          {starts.map((value) => (
            <option key={value} value={value} disabled={isTaken(value)}>
              {value === NOW ? copy.now : formatTime(new Date(value), lang)}
              {isTaken(value) && ` (${calendar.takenOption})`}
            </option>
          ))}
        </select>
        <div id="request-start-note" className="text-sm leading-5">
          {startProblem && (
            <p role="alert" className="mt-2 text-red-700">
              {startProblem}
            </p>
          )}
          {takenThatDay.length > 0 && (
            <p className="mt-2 text-red-800">
              {calendar.taken}: {takenThatDay.map((time) => formatWhen(time.startAt, time.endAt, lang)).join("; ")}
            </p>
          )}
          {live && <p className="mt-2 text-ink-soft">{copy.todayOnly}</p>}
        </div>
      </div>
      <div>
        <label htmlFor="request-hours" className="mb-2 block text-base font-medium">
          {copy.hours}
        </label>
        <select
          id="request-hours"
          value={hours}
          onChange={(e) => setHours(Number(e.target.value))}
          className={`${INPUT} h-13`}
        >
          {Array.from({ length: MAX_HOURS }, (_, i) => (
            <option key={i} value={i + 1}>
              {formatNumber(i + 1, lang)} {copy.hourUnit(i + 1)}
            </option>
          ))}
        </select>
      </div>
      {mode === "job" && (
        <div>
          <label htmlFor="request-people" className="mb-2 block text-base font-medium">
            {copy.people}
          </label>
          <select
            id="request-people"
            value={people}
            onChange={(e) => setPeople(Number(e.target.value))}
            className={`${INPUT} h-13`}
          >
            {Array.from({ length: MAX_WORKERS }, (_, i) => (
              <option key={i} value={i + 1}>
                {formatNumber(i + 1, lang)} {copy.peopleUnit(i + 1)}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );

  const [sendLabel, sendNote] = {
    live: [copy.send, copy.sendNote],
    job: [copy.sendPost, copy.postNote],
    direct: !atListedPrice
      ? [copy.sendOffer, copy.offerNote]
      : later
        ? [copy.sendAdvance(advanceMoney), copy.advancePayNote]
        : [copy.sendBooking, copy.bookingNote],
  }[mode];

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-8">
        <div>
          <BackLink href={worker ? `/marketplace/workers/${worker.workerId}` : "/requests"} />
          <h1 className="text-[28px] font-semibold leading-10 [overflow-wrap:anywhere]">
            {worker ? copy.bookTitle(worker.fullName) : live ? nav.request : nav.post}
          </h1>
          {!worker && <p className="mt-1 text-base leading-6 text-ink-soft">{live ? homeCopy.callNote : homeCopy.postNote}</p>}
        </div>

        <div
          role={worker && "group"}
          aria-labelledby={worker && "request-work-label"}
          aria-describedby={worker && errorOf("work") && "request-work-error"}
        >
          <label id="request-work-label" htmlFor={worker ? undefined : "request-work"} className="mb-2 block text-base font-medium">
            {copy.work}
          </label>
          {worker ? (
            <div className="divide-y divide-ink/8 overflow-hidden rounded-xl border border-ink/20 bg-white">
              {offers.map((item, i) => (
                <label
                  key={item.key}
                  className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-3 transition-colors has-checked:bg-emerald-100/70 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-emerald-700"
                >
                  <input
                    id={i === 0 ? "request-work" : undefined}
                    type="radio"
                    name="work"
                    checked={offerKey === item.key}
                    onChange={() => {
                      setOfferKey(item.key);
                      setAmount(null);
                    }}
                    className="h-5 w-5 shrink-0 accent-emerald-700 outline-none"
                  />
                  <span className="min-w-0 flex-1 break-words text-base leading-6">{item.title}</span>
                  <span className="shrink-0 text-base font-medium tabular-nums">
                    {formatMoney(item.price, lang)}
                    <span className="text-sm font-normal text-ink-soft">
                      {item.priceUnit === "FIXED" && " "}
                      {workerCopy.units[item.priceUnit]}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <select
              id="request-work"
              aria-invalid={errorOf("work") ? true : undefined}
              aria-describedby={errorOf("work") && "request-work-error"}
              value={categoryId ?? ""}
              onChange={(e) => setCategoryId(Number(e.target.value))}
              className={`${INPUT} h-13`}
            >
              <option value="" disabled>
                {copy.chooseWork}
              </option>
              {home.categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {categoryName(item, lang)}
                </option>
              ))}
            </select>
          )}
          {errorOf("work") && (
            <p id="request-work-error" className="mt-2 text-sm text-red-700">
              {errorOf("work")}
            </p>
          )}
        </div>

        {mode === "job" && (
          <Field
            id="request-title"
            label={copy.title}
            hint={copy.titleHint}
            value={title}
            onChange={setTitle}
            maxLength={150}
          />
        )}

        <div>
          <label htmlFor="request-note" className="mb-2 block text-base font-medium">
            {copy.note}
          </label>
          <textarea
            id="request-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={copy.noteExample}
            maxLength={500}
            rows={3}
            className={`${INPUT} py-3 leading-6 placeholder:text-ink-soft/70`}
          />
        </div>

        {worker ? (
          <>
            {!advance && timeFields}
            <div className="rounded-2xl border border-ink/15 bg-white">
              <button
                type="button"
                aria-expanded={advance}
                onClick={() => {
                  setAdvance(!advance);
                  setStart(null);
                }}
                className="flex w-full items-center gap-3 rounded-2xl px-4 py-4 text-left focus-visible:outline-2 focus-visible:outline-emerald-700"
              >
                <Icon name="history" className="h-6 w-6 text-emerald-800" />
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-medium leading-6">{copy.advanceOpen}</span>
                  <span className="block text-sm leading-5 text-ink-soft">{copy.advanceOpenNote}</span>
                </span>
                <Icon
                  name="next"
                  className={`h-5 w-5 text-ink-soft transition-transform ${advance ? "-rotate-90" : "rotate-90"}`}
                />
              </button>
              {advance && (
                <div className="flex flex-col gap-5 border-t border-ink/8 p-4">
                  {dayField(tomorrow)}
                  {timeFields}
                  <div className="rounded-xl bg-amber-100 px-4 py-3 text-amber-950">
                    <p className="flex items-baseline justify-between gap-4 text-base font-medium leading-6">
                      {copy.payTitle}
                      <span className="text-xl font-semibold tabular-nums">{advanceMoney}</span>
                    </p>
                    <p className="mt-1 text-sm leading-5">{atListedPrice ? copy.payHow : copy.payAfter}</p>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {mode === "job" && dayField(hoursOf(today, openedAt).length > 0 ? today : tomorrow)}
            {timeFields}
          </>
        )}

        <fieldset className="flex min-w-0 flex-col gap-4">
          <legend id="request-place" tabIndex={-1} className="mb-2 text-base font-medium outline-none">
            {copy.place}
          </legend>
          <LocationPickerMap
            lang={lang}
            initialLocation={savedPoint}
            onSelectLocation={({ latitude, longitude, address: found }) => {
              setPoint({ latitude, longitude });
              if (found) setAddress(found);
            }}
          />
          {errorOf("place") && <p className="text-sm text-red-700">{errorOf("place")}</p>}
          <Field
            id="request-address"
            label={copy.address}
            hint={copy.addressHint}
            error={errorOf("address")}
            value={address}
            onChange={setAddress}
            maxLength={500}
          />
          <Field
            id="request-area"
            label={copy.area}
            hint={copy.areaHint}
            error={errorOf("area")}
            value={area}
            onChange={setArea}
            maxLength={120}
          />
        </fieldset>

        <div>
          <Field
            id="request-amount"
            label={copy.amount}
            hint={!worker ? copy.amountHint : atListedPrice ? copy.listed : copy.offered}
            error={errorOf("amount")}
            inputMode="decimal"
            value={shownAmount}
            onChange={(value) => setAmount(toAsciiDigits(value))}
            maxLength={9}
          />
          {listed !== undefined && !atListedPrice && (
            <button type="button" onClick={() => setAmount(null)} className={`mt-1 h-11 text-base ${TEXT_LINK}`}>
              {copy.useListed(formatMoney(listed, lang))}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:sticky lg:top-8">
        <RequestSlip
          title={copy.preview}
          category={category}
          placeholder={copy.work}
          amount={offerAmount || 0}
          place={area.trim()}
          startAt={startAt}
          endAt={endAt}
          note={note.trim()}
        />
        {!home.profile.phone && (
          <p className="text-base leading-6 text-ink-soft">
            {copy.noPhone}{" "}
            <Link href="/profile" className={TEXT_LINK}>
              {copy.addPhone}
            </Link>
          </p>
        )}
        {mode === "job" && later && (
          <p className="rounded-xl bg-amber-100 px-4 py-3 text-base leading-6 text-amber-950">
            {copy.postAdvanceNote(advanceMoney)}
          </p>
        )}
        <FormError message={error} />
        <p className="text-sm leading-5 text-ink-soft">{copy.extraTime}</p>
        <button type="submit" disabled={sending} className={PRIMARY_BUTTON}>
          {sending ? copy.sending : sendLabel}
        </button>
        <p className="text-sm leading-5 text-ink-soft">{sendNote}</p>
      </div>
    </form>
  );
}
