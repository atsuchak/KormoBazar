"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Field, FormError } from "@/components/auth/Field";
import { CHOICE, PRIMARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { Avatar } from "@/components/customer/Avatar";
import { BackLink } from "@/components/customer/BackLink";
import { Calendar } from "@/components/customer/Calendar";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { RequestSlip } from "@/components/customer/RequestSlip";
import { LocationPickerMap } from "@/components/profile/LocationPickerMap";
import { Dropdown } from "@/components/shared/Dropdown";
import { TradeIcon, tradeColor } from "@/components/worker/icons";
import { customerContent } from "@/data/customerContent";
import type { Language } from "@/data/landingContent";
import {
  ApiError,
  createJobPost,
  createWorkDays,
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
  dayAfter,
  formatDay,
  formatMoney,
  formatNumber,
  formatTime,
  formatWhen,
  hoursOf,
  lastBookingDay,
  MAX_BOOKING_DAYS,
  toAsciiDigits,
  toDateInput,
} from "@/lib/format";
import { useLanguage } from "@/lib/language";

const HOUR_MS = 3_600_000;
const MAX_HOURS = 12;
const MAX_WORKERS = 50;
const MAX_AMOUNT = 999_999;
const NOW = "now";
const HEADING = "mb-3 text-[22px] font-semibold leading-8";
/** One question of the form. */
const PART = "border-t border-ink/10 pt-8";
const INPUT =
  "w-full rounded-xl border border-ink/20 bg-white px-4 text-base text-ink outline-none transition-colors focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700";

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
  /** Opens the booking on these days, from the address. */
  days?: string[];
}

type FieldName = "work" | "day" | "start" | "people" | "place" | "address" | "area" | "amount";

export function BookingForm({ mode, home, worker, again, work, gigId, days: wantedDays = [] }: BookingFormProps) {
  const router = useRouter();
  const [lang] = useLanguage();
  const { form: copy, home: homeCopy, nav, calendar, worker: workerCopy } = customerContent[lang];
  const { refresh } = useCustomer();
  const busy = useBusyTimes(worker?.workerId);
  const [openedAt, setOpenedAt] = useState(() => new Date().toISOString());
  // The offered start hours follow the clock while the form is open.
  useEffect(() => {
    const timer = setInterval(() => setOpenedAt(new Date().toISOString()), 30_000);
    return () => clearInterval(timer);
  }, []);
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
  const [people, setPeople] = useState("1");
  const [firstDays] = useState(() =>
    [...new Set(wantedDays)]
      .filter((value) => value >= today && value <= last && toDateInput(new Date(`${value}T00:00`)) === value)
      .sort()
      .slice(0, MAX_BOOKING_DAYS)
  );
  const [advance, setAdvance] = useState(firstDays.some((value) => value > today));
  const [chosenDays, setChosenDays] = useState(() =>
    // A post is for today by default, unless no full hour is left.
    mode === "job" ? [hoursOf(today, openedAt).length > 0 ? today : tomorrow] : firstDays
  );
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
  const days = live || (worker && !advance) ? [today] : chosenDays;
  // The offered hours are those of the first day.
  const day = days[0] ?? tomorrow;
  const laterDays = days.filter((value) => value > today).length;
  const later = laterDays > 0;
  const several = days.length > 1;
  const advanceMoney = formatMoney(home.advanceAmount, lang);

  /** The same hour on every chosen day, in milliseconds. */
  const startsAt = (value: string) => {
    if (value === NOW) return [Date.parse(openedAt)];
    const clock = new Date(value);
    return days.map((date) => new Date(`${date}T00:00`).setHours(clock.getHours(), clock.getMinutes()));
  };
  const isTaken = (value: string) => startsAt(value).some((at) => busyBetween(busy, at, at + 1).length > 0);
  // A job post needs a start in the future, everything else can start now.
  const starts = [...(day === today && !several && mode !== "job" ? [NOW] : []), ...hoursOf(day, openedAt)];
  const free = starts.filter((value) => !isTaken(value));
  const nineOClock = new Date(`${day}T09:00`).toISOString();
  const chosenStart = start && starts.includes(start) ? start : (later && free.find((value) => value >= nineOClock)) || free[0];
  const startAt = chosenStart === undefined || chosenStart === NOW ? openedAt : chosenStart;
  const endAt = new Date(Date.parse(startAt) + hours * HOUR_MS).toISOString();
  const clash = startsAt(chosenStart ?? NOW).some((at) => busyBetween(busy, at, at + hours * HOUR_MS).length > 0);
  const takenThen = busy.filter((time) =>
    days.some((date) => busyBetween([time], Date.parse(`${date}T00:00`), Date.parse(`${dayAfter(date)}T00:00`)).length > 0)
  );

  // The backend works the listed price out again, this only shows it.
  const listed = offer && (offer.priceUnit === "HOURLY" ? Math.round(offer.price * hours * 100) / 100 : offer.price);
  // The backend books several days only at the listed price.
  const shownAmount = (several ? null : amount) ?? (listed === undefined ? "" : String(listed));
  const offerAmount = Number(shownAmount);
  const atListedPrice = listed !== undefined && offerAmount === listed;
  const problems: [FieldName, boolean][] = [
    ["work", !category],
    ["people", mode === "job" && !(Number(people) >= 1 && Number(people) <= MAX_WORKERS)],
    ["day", days.length === 0],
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
          workersNeeded: Number(people),
          wage: offerAmount,
        });
        router.replace(`/jobs/${id}`);
        return;
      }
      const request = {
        ...shared,
        workerId: worker?.workerId,
        gigId: offer?.gigId,
        note: note.trim() || null,
        offerAmount,
      };
      const { id } = several
        ? await createWorkDays(request, startsAt(startAt).slice(1).map((at) => new Date(at).toISOString()))
        : await createWorkRequest(request);
      await refresh();
      // The sent form must not come up again on the way back.
      router.replace(`/requests/${id}`);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      // Another tab already started one, refreshing shows it.
      if (live && status === 409) await refresh();
      const { errors } = copy;
      const workerReasons: Record<number, string> = { 409: errors.busyWorker, 410: errors.waiting, 412: errors.tooFar };
      setError(mode === "job" && status === 412 ? copy.postPhone : status === 429 ? errors.tooMany : ((worker && workerReasons[status]) ?? errors.failed));
      setSending(false);
    }
  };

  const dayField = (min: string) => (
    <div role="group" aria-label={copy.day}>
      <p className="text-base font-medium">{copy.day}</p>
      {worker && <p className="mt-1 text-sm leading-5 text-ink-soft">{calendar.pick}</p>}
      <div className="h-2" />
      <Calendar
        id="request-day"
        value={days}
        onChange={(picked) => {
          setChosenDays(picked);
          setStart(null);
        }}
        limit={worker ? MAX_BOOKING_DAYS : 1}
        min={min}
        max={last}
        busy={worker && busyDays(busy)}
      />
      {errorOf("day") && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {errorOf("day")}
        </p>
      )}
    </div>
  );

  const startProblem = clash ? copy.errors.busyWorker : errorOf("start");
  const timeFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label id="request-start-label" htmlFor="request-start" className="mb-2 block text-base font-medium">
          {live || day === today ? copy.start : copy.time}
        </label>
        <Dropdown
          id="request-start"
          labelledBy="request-start-label request-start"
          describedBy="request-start-note"
          invalid={Boolean(startProblem)}
          value={chosenStart}
          onChange={setStart}
          options={starts.map((value) => ({
            value,
            label:
              (value === NOW ? copy.now : formatTime(new Date(value), lang)) + (isTaken(value) ? ` (${calendar.takenOption})` : ""),
            disabled: isTaken(value),
          }))}
        />
        <div id="request-start-note" className="text-sm leading-5">
          {startProblem && (
            <p role="alert" className="mt-2 text-red-700">
              {startProblem}
            </p>
          )}
          {takenThen.length > 0 && (
            <p className="mt-2 text-red-800">
              {calendar.taken}: {takenThen.map((time) => formatWhen(time.startAt, time.endAt, lang)).join("; ")}
            </p>
          )}
          {live && <p className="mt-2 text-ink-soft">{copy.todayOnly}</p>}
        </div>
      </div>
      <div>
        <label id="request-hours-label" htmlFor="request-hours" className="mb-2 block text-base font-medium">
          {copy.hours}
        </label>
        <Dropdown
          id="request-hours"
          labelledBy="request-hours-label request-hours"
          value={String(hours)}
          onChange={(value) => setHours(Number(value))}
          options={Array.from({ length: MAX_HOURS }, (_, i) => ({
            value: String(i + 1),
            label: `${formatNumber(i + 1, lang)} ${copy.hourUnit(i + 1)}`,
          }))}
        />
      </div>
    </div>
  );

  const [sendLabel, sendNote] = {
    live: [copy.send, copy.sendNote],
    job: [copy.sendPost, copy.postNote],
    direct: several
      ? [copy.sendDays(formatNumber(days.length, lang)), copy.advancePayNote(formatNumber(home.holdMinutes, lang))]
      : !atListedPrice
      ? [copy.sendOffer, copy.offerNote]
      : later
        ? [copy.sendAdvance(advanceMoney), copy.advancePayNote(formatNumber(home.holdMinutes, lang))]
        : [copy.sendBooking, copy.bookingNote],
  }[mode];

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-5xl items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
      <div className="flex min-w-0 flex-col gap-8">
        <div>
          <BackLink href={worker ? `/marketplace/workers/${worker.username}` : "/requests"} />
          <div className="flex items-center gap-4">
            {worker && <Avatar name={worker.fullName} src={worker.profileImageUrl} className="h-16 w-16 text-2xl" />}
            <h1 className="min-w-0 text-[30px] font-semibold leading-[1.3] [overflow-wrap:anywhere]">
              {worker ? copy.bookTitle(worker.fullName) : live ? nav.request : nav.post}
            </h1>
          </div>
          {!worker && <p className="mt-1 text-base leading-6 text-ink-soft">{live ? homeCopy.callNote : homeCopy.postNote}</p>}
        </div>

        <div
          role="radiogroup"
          aria-labelledby="request-work-label"
          aria-describedby={errorOf("work") && "request-work-error"}
        >
          <h2 id="request-work-label" className={HEADING}>
            {copy.work}
          </h2>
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
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {home.categories.map((item, i) => (
                <label
                  key={item.id}
                  className={`relative flex h-14 items-center gap-2.5 px-3 text-base leading-5 sm:h-24 sm:flex-col sm:justify-center sm:gap-2 sm:text-center ${CHOICE}`}
                >
                  <input
                    id={i === 0 ? "request-work" : undefined}
                    type="radio"
                    name="work"
                    checked={categoryId === item.id}
                    onChange={() => setCategoryId(item.id)}
                    className="sr-only"
                  />
                  <span style={{ color: tradeColor(item.icon) }}>
                    <TradeIcon trade={item.icon} className="h-6 w-6" />
                  </span>
                  {categoryName(item, lang)}
                </label>
              ))}
            </div>
          )}
          {errorOf("work") && (
            <p id="request-work-error" className="mt-2 text-sm text-red-700">
              {errorOf("work")}
            </p>
          )}
        </div>

        {mode === "job" && (
          <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_200px] sm:gap-4">
            <Field
              id="request-title"
              label={copy.title}
              hint={copy.titleHint}
              value={title}
              onChange={setTitle}
              maxLength={150}
            />
            <Field
              id="request-people"
              label={copy.people}
              error={Number(people) > MAX_WORKERS ? copy.errors.peopleMax(formatNumber(MAX_WORKERS, lang)) : errorOf("people")}
              inputMode="numeric"
              value={people}
              onChange={(value) => setPeople(toAsciiDigits(value).replace(/\D/g, ""))}
              maxLength={4}
            />
          </div>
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

        <section className={`${PART} flex flex-col gap-5`}>
          <h2 className={`${HEADING} -mb-1!`}>{copy.when}</h2>
        {worker ? (
          <>
            <div role="radiogroup" aria-label={copy.when} className="grid grid-cols-2 gap-2">
              {[false, true].map((other) => (
                <label key={String(other)} className={`relative flex h-14 items-center justify-center px-3 text-base font-medium ${CHOICE}`}>
                  <input
                    type="radio"
                    name="when"
                    checked={advance === other}
                    onChange={() => {
                      setAdvance(other);
                      setStart(null);
                    }}
                    className="sr-only"
                  />
                  {other ? copy.otherDay : copy.today}
                </label>
              ))}
            </div>
            {advance && dayField(today)}
            {timeFields}
            {later && (
              <div className="rounded-xl bg-amber-100 px-4 py-3 text-amber-950">
                <p className="flex items-baseline justify-between gap-4 text-base font-medium leading-6">
                  {copy.payTitle}
                  <span className="text-xl font-semibold tabular-nums">{advanceMoney}</span>
                </p>
                <p className="mt-1 text-sm leading-5">
                  {laterDays > 1 && `${copy.payOnce} `}
                  {atListedPrice ? copy.payHow : copy.payAfter}
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            {mode === "job" && dayField(hoursOf(today, openedAt).length > 0 ? today : tomorrow)}
            {timeFields}
          </>
        )}
        </section>

        <fieldset className={`${PART} flex min-w-0 flex-col gap-4`}>
          {/* Floats, since a legend would sit on the line above. */}
          <legend id="request-place" tabIndex={-1} className={`${HEADING} float-left mb-0! w-full outline-none`}>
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

        <div className={PART}>
          <label htmlFor="request-amount" className={`${HEADING} block`}>
            {several ? copy.daysAmount : copy.amount}
          </label>
          <div className="relative max-w-sm">
            <span aria-hidden="true" className="absolute inset-y-0 left-4 flex items-center text-[28px] font-semibold text-ink-soft">
              ৳
            </span>
            <input
              id="request-amount"
              inputMode="decimal"
              value={shownAmount}
              readOnly={several}
              onChange={(e) => setAmount(toAsciiDigits(e.target.value))}
              maxLength={9}
              aria-invalid={errorOf("amount") ? true : undefined}
              aria-describedby="request-amount-note"
              className={`h-16 w-full scroll-mt-28 rounded-xl border bg-white pl-11 pr-4 text-[28px] font-semibold tabular-nums outline-none transition-colors focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700 ${
                errorOf("amount") ? "border-red-600" : "border-ink/20"
              }`}
            />
          </div>
          <p id="request-amount-note" className={`mt-2 text-sm ${errorOf("amount") ? "text-red-700" : "text-ink-soft"}`}>
            {errorOf("amount") ?? (!worker ? copy.amountHint : several ? copy.daysPrice : atListedPrice ? copy.listed : copy.offered)}
          </p>
          {several && listed !== undefined && (
            <p className="mt-3 text-lg font-semibold tabular-nums">
              {copy.daysTotal(formatNumber(days.length, lang), formatMoney(listed, lang), formatMoney(listed * days.length, lang))}
            </p>
          )}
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
          when={
            days.length === 0
              ? copy.day
              : several
                ? `${days.map((date) => formatDay(new Date(`${date}T00:00`), lang)).join(", ")}: ${formatTime(new Date(startAt), lang)} – ${formatTime(new Date(endAt), lang)}`
                : undefined
          }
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
