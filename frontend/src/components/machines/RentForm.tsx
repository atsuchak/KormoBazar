"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Field, FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { Calendar } from "@/components/customer/Calendar";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { Dropdown } from "@/components/shared/Dropdown";
import { CARD } from "@/components/machines/MachineParts";
import { machineContent } from "@/data/machineContent";
import { ApiError, fetchMachineBusyTimes, rentMachine, type Machine } from "@/lib/api";
import { busyBetween, busyDays, useBusyTimes } from "@/lib/busy";
import { dayAfter, formatMoney, formatNumber, formatTime, hoursOf, lastBookingDay, toAsciiDigits, toDateInput } from "@/lib/format";
import { useLanguage } from "@/lib/language";

const HOUR_MS = 3_600_000;
const MAX_UNITS = { DAILY: 30, HOURLY: 24 };
const INPUT =
  "w-full rounded-xl border border-ink/20 bg-white px-4 text-base text-ink outline-none transition-colors focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700";

/** Chooses the time, the operator and the price, and asks the owner. */
export function RentForm({ machine, onChanged }: { machine: Machine; onChanged: () => void }) {
  const router = useRouter();
  const [lang] = useLanguage();
  const { rent: copy, count } = machineContent[lang];
  const { home } = useCustomer();
  const busy = useBusyTimes(machine.id, fetchMachineBusyTimes);
  const [now, setNow] = useState(() => new Date().toISOString());
  // The offered start hours follow the clock while the form is open.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date().toISOString()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const [last] = useState(lastBookingDay);
  const [chosenDay, setChosenDay] = useState<string | null>(null);
  const [chosenStart, setChosenStart] = useState<string | null>(null);
  const [units, setUnits] = useState(1);
  const [withOperator, setWithOperator] = useState(false);
  // Null follows the full price.
  const [offer, setOffer] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const daily = machine.rentUnit === "DAILY";
  const today = toDateInput(new Date(now));
  const taken = busyDays(busy);
  const firstFree = () => {
    let day = today;
    while (day < last && (taken.has(day) || (!daily && hoursOf(day, now).length === 0))) day = dayAfter(day);
    return day;
  };
  const day = chosenDay && chosenDay >= today ? chosenDay : firstFree();
  const isTaken = (iso: string) => busyBetween(busy, Date.parse(iso), Date.parse(iso) + 1).length > 0;
  const starts = daily ? [] : hoursOf(day, now);
  // A rented day is a day in Bangladesh, wherever the phone is.
  const start = daily
    ? `${day}T00:00:00+06:00`
    : ((chosenStart && starts.includes(chosenStart) ? chosenStart : starts.find((iso) => !isTaken(iso))) ?? starts[0]);
  const from = start ? Date.parse(start) : null;
  const clash = from !== null && busyBetween(busy, from, from + units * (daily ? 24 : 1) * HOUR_MS).length > 0;

  const operatorFee = withOperator && machine.operatorFee !== null ? machine.operatorFee : 0;
  // Money has two decimals, sums of floating point numbers can have more.
  const full = Math.round((machine.rate + operatorFee) * units * 100) / 100;
  const price = offer === null ? full : Number(offer);
  const priceWrong = !(price >= 1 && price <= full);
  const fullText = formatMoney(full, lang);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (from === null || clash) {
      document.getElementById("rent-day")?.focus();
      return;
    }
    if (priceWrong) {
      document.getElementById("rent-price")?.focus();
      return;
    }
    setSending(true);
    setError(null);
    try {
      const { id } = await rentMachine(machine.id, {
        startAt: new Date(from).toISOString(),
        units,
        withOperator: operatorFee > 0,
        price,
        note: note.trim() || null,
      });
      router.push(`/rentals/${id}`);
    } catch (err) {
      const { errors } = copy;
      const reasons: Record<number, string> = {
        400: errors.changed,
        404: errors.changed,
        409: errors.taken,
        410: errors.waiting,
        422: errors.changed,
        429: errors.tooMany,
      };
      const status = err instanceof ApiError ? err.status : 0;
      if (reasons[status] === errors.changed) onChanged();
      setError(reasons[status] ?? errors.failed);
      setSending(false);
    }
  };

  const costs: [string, number][] = [[copy.machineCost, machine.rate]];
  if (operatorFee > 0) costs.push([copy.operatorCost, operatorFee]);

  return (
    <form onSubmit={send} noValidate className="flex flex-col gap-6">
      <h2 className="text-[22px] font-semibold leading-8">{copy.title}</h2>
      <div role="group" aria-label={daily ? copy.startDay : copy.day}>
        <p className="mb-2 text-base font-medium">{daily ? copy.startDay : copy.day}</p>
        <Calendar
          id="rent-day"
          value={[day]}
          onChange={([picked]) => setChosenDay(picked)}
          min={today}
          max={last}
          busy={taken}
          busyText={daily ? copy.busy : undefined}
        />
      </div>
      <div className="flex gap-4">
        {!daily && starts.length > 0 && (
          <div className="min-w-0 flex-1">
            <label id="rent-start-label" htmlFor="rent-start" className="mb-2 block text-base font-medium">
              {copy.start}
            </label>
            <Dropdown
              id="rent-start"
              labelledBy="rent-start-label rent-start"
              value={start}
              onChange={setChosenStart}
              options={starts.map((iso) => ({
                value: iso,
                label: formatTime(new Date(iso), lang) + (isTaken(iso) ? ` (${copy.busy.day})` : ""),
                disabled: isTaken(iso),
              }))}
            />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <label id="rent-units-label" htmlFor="rent-units" className="mb-2 block text-base font-medium">
            {copy.length[machine.rentUnit]}
          </label>
          <Dropdown
            id="rent-units"
            labelledBy="rent-units-label rent-units"
            value={String(units)}
            onChange={(value) => setUnits(Number(value))}
            options={Array.from({ length: MAX_UNITS[machine.rentUnit] }, (_, i) => ({
              value: String(i + 1),
              label: count[machine.rentUnit](formatNumber(i + 1, lang)),
            }))}
          />
        </div>
      </div>
      {(clash || from === null) && (
        <p role="alert" className="-mt-3 text-base text-red-700">
          {clash ? copy.errors.taken : copy.noStarts}
        </p>
      )}

      <label
        className={`flex items-center gap-3 rounded-xl border border-ink/20 bg-white p-4 ${
          machine.operatorFee === null ? "cursor-not-allowed bg-ink/3! text-ink-soft" : "cursor-pointer"
        }`}
      >
        <input
          type="checkbox"
          checked={withOperator && machine.operatorFee !== null}
          disabled={machine.operatorFee === null}
          onChange={(e) => {
            setWithOperator(e.target.checked);
            setOffer(null);
          }}
          className="h-6 w-6 shrink-0 accent-emerald-700 disabled:opacity-50"
        />
        <span>
          <span className="block text-base font-medium leading-6">{copy.operator}</span>
          <span className="block text-sm leading-5 text-ink-soft">
            {machine.operatorFee === null
              ? copy.noOperator
              : copy.operatorFee(`${formatMoney(machine.operatorFee, lang)}${machineContent[lang].per[machine.rentUnit]}`)}
          </span>
        </span>
      </label>

      <div>
        <Field
          id="rent-price"
          label={copy.price}
          hint={price < full ? copy.offered(fullText) : copy.priceHint}
          error={priceWrong ? copy.errors.price(fullText) : undefined}
          inputMode="decimal"
          value={offer ?? String(full)}
          onChange={(value) => setOffer(toAsciiDigits(value))}
          maxLength={12}
        />
        {offer !== null && price !== full && (
          <button type="button" onClick={() => setOffer(null)} className={`mt-1 h-11 text-base ${TEXT_LINK}`}>
            {copy.useFull(fullText)}
          </button>
        )}
      </div>

      <div>
        <label htmlFor="rent-note" className="mb-2 block text-base font-medium">
          {copy.note}
        </label>
        <textarea
          id="rent-note"
          rows={2}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={`${INPUT} py-3 leading-6`}
        />
      </div>

      <div className={`${CARD} p-5 tabular-nums`}>
        <p className="text-base leading-6 text-ink-soft">{copy.total}</p>
        <p className="text-[36px] font-semibold leading-[1.25]">{formatMoney(priceWrong ? full : price, lang)}</p>
        <dl className="mt-3 border-t border-ink/10 pt-3 text-base leading-7">
          {costs.map(([label, rate]) => (
            <div key={label} className="flex justify-between gap-4 text-ink-soft">
              <dt>
                {label}, {formatMoney(rate, lang)} × {count[machine.rentUnit](formatNumber(units, lang))}
              </dt>
              <dd>{formatMoney(rate * units, lang)}</dd>
            </div>
          ))}
        </dl>
      </div>
      {home && !home.profile.phone && (
        <p className="text-base leading-6 text-ink-soft">
          {copy.noPhone}{" "}
          <Link href="/profile" className={TEXT_LINK}>
            {machineContent[lang].form.addPhone}
          </Link>
        </p>
      )}
      <FormError message={error} />
      <div>
        <button type="submit" disabled={sending} className={PRIMARY_BUTTON}>
          {sending ? copy.sending : price < full && !priceWrong ? copy.sendOffer : copy.send}
        </button>
        <p className="mt-2 text-sm leading-5 text-ink-soft">{copy.after}</p>
      </div>
    </form>
  );
}
