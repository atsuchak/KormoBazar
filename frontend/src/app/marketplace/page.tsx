"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { TEXT_LINK } from "@/components/auth/styles";
import { CustomerFrame } from "@/components/customer/CustomerFrame";
import { WorkerCard } from "@/components/customer/WorkerCard";
import { Navbar } from "@/components/Navbar";
import { Icon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { fetchMarketplace, getUserSession, type MarketplaceData, type MarketplaceEquipmentItem } from "@/lib/api";
import { categoryName, formatMoney } from "@/lib/format";
import { useLanguage } from "@/lib/language";

const subscribeNever = () => () => {};
const CONTROL =
  "h-11 rounded-xl border border-ink/20 bg-white text-base outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700";

export default function MarketplacePage() {
  return (
    <Suspense>
      <Marketplace />
    </Suspense>
  );
}

/** Guests see the same lists as customers, without the customer navigation. */
function Marketplace() {
  const [lang, toggleLanguage] = useLanguage();
  const machines = useSearchParams().get("tab") === "equipment";
  // Null while the server renders, which cannot know who is signed in.
  const signedIn = useSyncExternalStore(subscribeNever, () => getUserSession() !== null, () => null);
  const copy = customerContent[lang].market;

  if (signedIn === null) return null;
  if (signedIn) {
    return (
      <CustomerFrame active={machines ? "machines" : "workers"}>
        <Listings machines={machines} />
      </CustomerFrame>
    );
  }
  return (
    <div className={`min-h-dvh bg-[#f8f9f8] text-ink ${lang === "bn" ? "font-bangla-mode" : "font-english-mode"}`}>
      <Navbar lang={lang} onToggleLang={toggleLanguage} />
      <main className="mx-auto max-w-6xl px-5 py-8">
        <p className="mb-6 text-base">
          {copy.guest}{" "}
          <Link href="/login" className={TEXT_LINK}>
            {copy.login}
          </Link>
        </p>
        <Listings machines={machines} />
      </main>
    </div>
  );
}

function Listings({ machines }: { machines: boolean }) {
  const [lang] = useLanguage();
  const { market: copy, home } = customerContent[lang];
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<number | null>(null);
  const [newestFirst, setNewestFirst] = useState(true);
  const [data, setData] = useState<MarketplaceData | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback((search: string) => {
    fetchMarketplace(search)
      .then((result) => {
        setData(result);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);
  useEffect(() => load(query), [load, query]);

  const search = (e: FormEvent) => {
    e.preventDefault();
    setKind(null);
    setQuery(text.trim());
  };
  const clear = () => {
    setText("");
    setQuery("");
    setKind(null);
  };

  const kinds = [...new Map(data?.labors.flatMap(({ skills }) => skills).map((skill) => [skill.id, skill])).values()].sort(
    (a, b) => a.id - b.id
  );
  // Ids grow with time, so they give the order in which people joined and machines were added.
  const order = (a: number, b: number) => (newestFirst ? b - a : a - b);
  const workers = data?.labors
    .filter(({ skills }) => kind === null || skills.some(({ id }) => id === kind))
    .sort((a, b) => order(a.workerId, b.workerId));
  const equipment = data?.equipment.toSorted((a, b) => order(a.id, b.id));
  const count = machines ? equipment?.length : workers?.length;

  return (
    <>
      <div className="flex max-w-xl items-center justify-between gap-3">
        <h1 className="text-[22px] font-semibold leading-8">{machines ? copy.findMachines : copy.findWorkers}</h1>
        <select
          aria-label={copy.sort}
          value={newestFirst ? "new" : "old"}
          onChange={(e) => setNewestFirst(e.target.value === "new")}
          className="h-11 rounded-lg bg-transparent text-right text-base text-emerald-800 outline-none focus-visible:ring-1 focus-visible:ring-emerald-700"
        >
          <option value="new">{copy.newest}</option>
          <option value="old">{copy.oldest}</option>
        </select>
      </div>
      <nav className="mt-1 grid max-w-xl grid-cols-2 gap-1 rounded-xl bg-ink/6 p-0.5">
        {([
          { href: "/marketplace?tab=labor", label: copy.title, icon: "profile", current: !machines },
          { href: "/marketplace?tab=equipment", label: copy.machines, icon: "machine", current: machines },
        ] as const).map(({ href, label, icon, current }) => (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={`flex h-10 items-center justify-center gap-2 rounded-[10px] text-base transition-colors focus-visible:outline-2 focus-visible:outline-emerald-700 ${
              current ? "bg-white font-medium shadow-sm" : "text-ink-soft hover:text-ink"
            }`}
          >
            <Icon name={icon} className="h-5 w-5" />
            {label}
          </Link>
        ))}
      </nav>

      <div className="mt-2 flex max-w-xl gap-2">
        <form role="search" onSubmit={search} className="relative min-w-0 flex-1">
          <input
            type="search"
            aria-label={copy.search}
            placeholder={copy.search}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={80}
            className={`${CONTROL} w-full pl-3 pr-11 placeholder:text-ink-soft`}
          />
          <button
            type="submit"
            aria-label={copy.searchAction}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-xl text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            <Icon name="jobs" className="h-5 w-5" />
          </button>
        </form>
        {!machines && (
          <select
            aria-label={home.kinds}
            value={kind ?? ""}
            onChange={(e) => setKind(Number(e.target.value) || null)}
            className={`${CONTROL} w-32 shrink-0 px-2 sm:w-44`}
          >
            <option value="">{home.allWork}</option>
            {kinds.map((item) => (
              <option key={item.id} value={item.id}>
                {categoryName(item, lang)}
              </option>
            ))}
          </select>
        )}
      </div>

      {!data || failed ? (
        <LoadState failed={failed} onRetry={() => load(query)} />
      ) : count === 0 ? (
        <div className="mt-6 rounded-2xl border border-ink/10 bg-white p-5">
          <p className="text-lg font-medium">{machines ? copy.noMachines : copy.noWorkers}</p>
          <p className="mt-1 text-base text-ink-soft">{machines && !query ? copy.machinesLater : copy.tryOther}</p>
          {(query || kind !== null) && (
            <button type="button" onClick={clear} className={`mt-3 h-11 text-base ${TEXT_LINK}`}>
              {copy.clear}
            </button>
          )}
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {machines
            ? equipment?.map((machine) => (
                <li key={machine.id}>
                  <MachineCard machine={machine} />
                </li>
              ))
            : workers?.map((worker) => (
                <li key={worker.workerId}>
                  <WorkerCard worker={worker} />
                </li>
              ))}
        </ul>
      )}
    </>
  );
}

/** Machines can only be looked at, renting comes in a later phase. */
function MachineCard({ machine }: { machine: MarketplaceEquipmentItem }) {
  const [lang] = useLanguage();
  const { market: copy, worker } = customerContent[lang];
  const rates = [
    [machine.hourlyRate, worker.units.HOURLY],
    [machine.dailyRate, worker.units.DAILY],
    [machine.weeklyRate, copy.week],
  ] as const;
  const extras = [machine.operatorIncluded && copy.operator, machine.deliveryAvailable && copy.delivery].filter(Boolean);
  return (
    <article className="flex h-full flex-col rounded-2xl border border-ink/10 bg-white p-5">
      <h2 className="text-lg font-medium leading-7 break-words">{machine.name}</h2>
      <p className="text-base leading-6 text-ink-soft">{[machine.categoryName, ...extras].join(" · ")}</p>
      {machine.description && <p className="mt-2 line-clamp-3 text-base leading-6">{machine.description}</p>}
      <p className="mt-2 text-base leading-6 text-ink-soft">
        {[machine.ownerName, machine.ownerArea].filter(Boolean).join(" · ")}
      </p>
      <ul className="mt-auto flex flex-wrap gap-x-5 pt-4 text-lg font-semibold tabular-nums">
        {rates.map(
          ([rate, unit]) =>
            rate !== null && (
              <li key={unit}>
                {formatMoney(rate, lang)}
                <span className="text-sm font-normal text-ink-soft">{unit}</span>
              </li>
            )
        )}
      </ul>
    </article>
  );
}
