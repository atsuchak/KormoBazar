"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { Calligraphy } from "@/components/Calligraphy";
import { CustomerFrame } from "@/components/customer/CustomerFrame";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { WorkerCard } from "@/components/customer/WorkerCard";
import { MachineCard } from "@/components/machines/MachineParts";
import { useMachines } from "@/components/machines/useMachines";
import { Navbar } from "@/components/Navbar";
import { Dropdown } from "@/components/shared/Dropdown";
import { ToTop } from "@/components/shared/ToTop";
import { Icon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { landingContent } from "@/data/landingContent";
import { machineContent } from "@/data/machineContent";
import { fetchMarketplace, getUserSession, type MarketplaceData, type WorkCategory } from "@/lib/api";
import { categoryName } from "@/lib/format";
import { useLanguage } from "@/lib/language";

const subscribeNever = () => () => {};
/**
 * Every kind of work, for guests. Negative ids match no worker.
 * shortcut: a fixed list, guests miss a kind that an admin adds until a worker has it. Needs a public endpoint.
 */
const GUEST_KINDS: WorkCategory[] = landingContent.bn.trades.items.map(({ query, name }, i) => ({
  id: -1 - i,
  name: query,
  nameBn: name,
  icon: query,
}));
type Sort = "near" | "new" | "old";
/** Scrolled further than this, the sheet covers a part of the search. */
const COVERED_PX = 40;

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
        <CustomerListings key={String(machines)} machines={machines} />
      </CustomerFrame>
    );
  }
  return (
    <div className={`fresh-look min-h-dvh bg-canvas text-ink ${lang === "bn" ? "font-bangla-mode" : "font-english-mode"}`}>
      <Navbar lang={lang} onToggleLang={toggleLanguage} />
      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-8 lg:py-8">
        <Listings key={String(machines)} machines={machines} allKinds={GUEST_KINDS} />
        <p className="mt-8 text-base">
          {copy.guest}{" "}
          <Link href="/login" className={TEXT_LINK}>
            {copy.login}
          </Link>
        </p>
      </main>
    </div>
  );
}

function CustomerListings({ machines }: { machines: boolean }) {
  const { home } = useCustomer();
  return <Listings machines={machines} allKinds={home?.categories ?? []} signedIn />;
}

interface ListingsProps {
  machines: boolean;
  /** Every kind of work, also those without a worker. */
  allKinds: WorkCategory[];
  signedIn?: boolean;
}

function Listings({ machines, allKinds, signedIn }: ListingsProps) {
  const [lang] = useLanguage();
  const { market: copy, home } = customerContent[lang];
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<number | null>(null);
  // Guests have no place, they get the newest machines first.
  const nearestFirst = machines && signedIn;
  const [sort, setSort] = useState<Sort>(nearestFirst ? "near" : "new");
  const [data, setData] = useState<MarketplaceData | null>(null);
  const [workersFailed, setFailed] = useState(false);
  const machineCopy = machineContent[lang];
  const searchHint = machines ? copy.searchMachines : copy.search;
  const equipment = useMachines(machines, query, kind, sort === "old" || (sort === "new" && nearestFirst));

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

  // The kinds of the workers come last, they have the real ids.
  const workerKinds = [
    ...new Map([...allKinds, ...(data?.labors.flatMap(({ skills }) => skills) ?? [])].map((item) => [item.name, item])).values(),
  ];
  const kinds = machines ? equipment.categories : workerKinds;
  // Ids grow with time, so they give the order in which people joined and machines were added.
  const order = (a: number, b: number) => (sort === "old" ? a - b : b - a);
  const items = sort === "near" ? equipment.items : equipment.items && [...equipment.items].sort((a, b) => order(a.id, b.id));
  const workers = data?.labors
    .filter(({ skills }) => kind === null || skills.some(({ id }) => id === kind))
    .sort((a, b) => order(a.workerId, b.workerId));
  const count = machines ? items?.length : workers?.length;
  const failed = machines ? equipment.failed : workersFailed;

  return (
    <>
      {/* Stays in place while the sheet below moves over it. */}
      <div
        onFocus={(e) => {
          // The keyboard can reach what the sheet has covered.
          if (window.scrollY > COVERED_PX && e.target.matches(":focus-visible")) window.scrollTo({ top: 0 });
        }}
        className={`on-lagoon full-bleed sticky isolate -mt-5 flex flex-col pb-8 lg:-mt-8 lg:flex-row lg:items-center lg:gap-8 lg:py-4 ${
          signedIn ? "top-14 lg:top-0" : "top-16"
        }`}
      >
        <Calligraphy className="-inset-x-4! sm:-inset-x-8!" />
        <h1 className="sr-only">{machines ? copy.findMachines : copy.findWorkers}</h1>
        <nav className="mb-3 grid grid-cols-2 gap-6 lg:mb-0 lg:w-72">
          {([
            { href: "/marketplace?tab=labor", label: copy.title, icon: "profile", current: !machines },
            { href: "/marketplace?tab=equipment", label: copy.machines, icon: "machine", current: machines },
          ] as const).map(({ href, label, icon, current }) => (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className={`flex h-12 items-center justify-center gap-2 border-b-3 text-lg transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white ${
                current ? "border-white font-semibold text-white" : "border-transparent font-medium text-lagoon-mist hover:text-white"
              }`}
            >
              <Icon name={icon} className="h-6 w-6" />
              {label}
            </Link>
          ))}
        </nav>
        <form role="search" onSubmit={search} className="relative lg:min-w-0 lg:flex-1">
          <input
            type="search"
            aria-label={searchHint}
            placeholder={searchHint}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={80}
            className="h-12 w-full rounded-[10px] bg-white pl-4 pr-12 text-base font-medium text-lagoon-deep placeholder:font-normal placeholder:text-lagoon-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          />
          <button
            type="submit"
            aria-label={copy.searchAction}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-[10px] text-lagoon-deep focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-lagoon-deep"
          >
            <Icon name="jobs" className="h-5 w-5" />
          </button>
        </form>
        <div className="flex justify-between gap-6">
          <Dropdown
            onLagoon
            label={machines ? machineCopy.kinds : home.kinds}
            value={String(kind ?? "")}
            onChange={(id) => setKind(Number(id) || null)}
            options={[
              { value: "", label: machines ? machineCopy.allKinds : home.allWork },
              ...kinds.map((item) => ({ value: String(item.id), label: categoryName(item, lang) })),
            ]}
          />
          <Dropdown<Sort>
            onLagoon
            label={copy.sort}
            value={sort}
            onChange={setSort}
            options={[
              ...(nearestFirst ? [{ value: "near" as const, label: copy.nearest }] : []),
              { value: "new", label: copy.newest },
              { value: "old", label: copy.oldest },
            ]}
          />
        </div>
      </div>

      <div className="relative -mx-4 -mt-7 min-h-[60dvh] rounded-t-[28px] bg-canvas px-4 pt-3 sm:-mx-8 sm:px-8 lg:mt-0 lg:rounded-none lg:pt-6 lg:shadow-[0_0_0_100vmax_var(--color-canvas)] lg:[clip-path:inset(0_-100vmax)]">
        {count === undefined || (failed && !machines) ? (
          <LoadState failed={failed} onRetry={machines ? equipment.loadMore : () => load(query)} />
        ) : count === 0 ? (
          <div className="mt-6 rounded-2xl border border-ink/10 bg-white p-5 text-center">
            <p className="text-lg font-medium">{machines ? copy.noMachines : copy.noWorkers}</p>
            <p className="mt-1 text-base text-ink-soft">{machines && !query && kind === null ? copy.machinesLater : copy.tryOther}</p>
            {(query || kind !== null) && (
              <button type="button" onClick={clear} className={`mt-3 h-11 text-base ${TEXT_LINK}`}>
                {copy.clear}
              </button>
            )}
          </div>
        ) : (
          <ul className={machines ? "grid grid-cols-1 gap-3 pt-3 lg:grid-cols-2 lg:pt-0" : "grid grid-cols-1 gap-x-10 sm:grid-cols-2 xl:grid-cols-3"}>
            {machines
              ? items?.map((machine) => (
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
        {items && equipment.hasMore && (
          <button type="button" onClick={equipment.loadMore} className={`${SECONDARY_BUTTON} mt-5 sm:w-fit!`}>
            {home.more}
          </button>
        )}
      </div>
      <ToTop label={copy.toTop} />
    </>
  );
}
