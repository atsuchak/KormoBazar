"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { CustomerFrame } from "@/components/customer/CustomerFrame";
import { WorkerCard } from "@/components/customer/WorkerCard";
import { MachineCard } from "@/components/machines/MachineParts";
import { useMachines } from "@/components/machines/useMachines";
import { Navbar } from "@/components/Navbar";
import { Icon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { machineContent } from "@/data/machineContent";
import { fetchMarketplace, getUserSession, type MarketplaceData } from "@/lib/api";
import { categoryName } from "@/lib/format";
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
        <Listings key={String(machines)} machines={machines} signedIn />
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
        <Listings key={String(machines)} machines={machines} />
      </main>
    </div>
  );
}

function Listings({ machines, signedIn }: { machines: boolean; signedIn?: boolean }) {
  const [lang] = useLanguage();
  const { market: copy, home } = customerContent[lang];
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<number | null>(null);
  const [newestFirst, setNewestFirst] = useState(true);
  const [data, setData] = useState<MarketplaceData | null>(null);
  const [workersFailed, setFailed] = useState(false);
  const machineCopy = machineContent[lang];
  const equipment = useMachines(machines, query, kind);

  const load = useCallback((search: string) => {
    fetchMarketplace(search)
      .then((result) => {
        setData(result);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);
  useEffect(() => {
    if (!machines) load(query);
  }, [machines, load, query]);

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

  const workerKinds = [...new Map(data?.labors.flatMap(({ skills }) => skills).map((skill) => [skill.id, skill])).values()].sort(
    (a, b) => a.id - b.id
  );
  const kinds = machines ? equipment.categories : workerKinds;
  // Ids grow with time, so they give the order in which people joined.
  const order = (a: number, b: number) => (newestFirst ? b - a : a - b);
  const workers = data?.labors
    .filter(({ skills }) => kind === null || skills.some(({ id }) => id === kind))
    .sort((a, b) => order(a.workerId, b.workerId));
  const count = machines ? equipment.items?.length : workers?.length;
  const failed = machines ? equipment.failed : workersFailed;

  return (
    <>
      <div className="flex max-w-xl items-center justify-between gap-3">
        <h1 className="text-[22px] font-semibold leading-8">{machines ? copy.findMachines : copy.findWorkers}</h1>
        {/* Machines come nearest first. */}
        {!machines && (
          <select
            aria-label={copy.sort}
            value={newestFirst ? "new" : "old"}
            onChange={(e) => setNewestFirst(e.target.value === "new")}
            className="h-11 rounded-lg bg-transparent text-right text-base text-emerald-800 outline-none focus-visible:ring-1 focus-visible:ring-emerald-700"
          >
            <option value="new">{copy.newest}</option>
            <option value="old">{copy.oldest}</option>
          </select>
        )}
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
        <select
          aria-label={machines ? machineCopy.kinds : home.kinds}
          value={kind ?? ""}
          onChange={(e) => setKind(Number(e.target.value) || null)}
          className={`${CONTROL} w-32 shrink-0 px-2 sm:w-44`}
        >
          <option value="">{machines ? machineCopy.allKinds : home.allWork}</option>
          {kinds.map((item) => (
            <option key={item.id} value={item.id}>
              {categoryName(item, lang)}
            </option>
          ))}
        </select>
      </div>

      {machines && signedIn && (
        <p className="mt-2 flex flex-wrap gap-x-6 text-base">
          <Link href="/rentals" className={`flex h-11 items-center ${TEXT_LINK}`}>
            {machineCopy.myRentals}
          </Link>
          <Link href="/machines" className={`flex h-11 items-center ${TEXT_LINK}`}>
            {machineCopy.myMachines}
          </Link>
        </p>
      )}

      {count === undefined || (failed && !machines) ? (
        <LoadState failed={failed} onRetry={machines ? equipment.loadMore : () => load(query)} />
      ) : count === 0 ? (
        <div className="mt-6 rounded-2xl border border-ink/10 bg-white p-5">
          <p className="text-lg font-medium">{machines ? copy.noMachines : copy.noWorkers}</p>
          <p className="mt-1 text-base text-ink-soft">{machines && !query && kind === null ? copy.machinesLater : copy.tryOther}</p>
          {(query || kind !== null) && (
            <button type="button" onClick={clear} className={`mt-3 h-11 text-base ${TEXT_LINK}`}>
              {copy.clear}
            </button>
          )}
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {machines
            ? equipment.items?.map((machine) => (
                <li key={machine.id}>
                  <MachineCard machine={machine} href={`/marketplace/machines/${machine.id}`} />
                </li>
              ))
            : workers?.map((worker) => (
                <li key={worker.workerId}>
                  <WorkerCard worker={worker} />
                </li>
              ))}
        </ul>
      )}
      {machines && equipment.hasMore && (
        <button type="button" onClick={equipment.loadMore} className={`${SECONDARY_BUTTON} mt-5 sm:w-fit!`}>
          {home.more}
        </button>
      )}
    </>
  );
}
