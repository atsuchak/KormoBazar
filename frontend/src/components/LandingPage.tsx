"use client";

import Link from "next/link";
import { useId } from "react";
import { MarketStall } from "@/components/MarketStall";
import { Navbar } from "@/components/Navbar";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { TradeIcon } from "@/components/worker/icons";
import { authContent } from "@/data/authContent";
import { landingContent } from "@/data/landingContent";
import { workerContent } from "@/data/workerContent";
import { useLanguage } from "@/lib/language";

const SECTION = "mx-auto max-w-6xl px-5";
const HEADING = "text-[28px] font-semibold leading-10 text-balance lg:text-4xl lg:leading-[1.35]";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

/** Shop awning edge, as on the market stall. */
function Awning() {
  const id = useId();
  return (
    <svg aria-hidden="true" className="block h-11 w-full">
      <defs>
        <pattern id={id} width="72" height="44" patternUnits="userSpaceOnUse">
          <path d="M0 0H36V26A18 18 0 0 1 0 26Z" fill="#fbbf24" />
          <path d="M36 0H72V26A18 18 0 0 1 36 26Z" fill="#ffffff" />
        </pattern>
      </defs>
      <rect width="100%" height="44" fill={`url(#${id})`} />
    </svg>
  );
}

export function LandingPage() {
  const [lang, toggleLanguage] = useLanguage();
  const { hero, trades, steps, promises, footer } = landingContent[lang];
  const requestCopy = workerContent[lang].request;

  return (
    <div className={`min-h-dvh bg-canvas text-ink ${lang === "bn" ? "font-bangla-mode" : "font-english-mode"}`}>
      <Navbar lang={lang} onToggleLang={toggleLanguage} />

      <main>
        <section className="overflow-hidden bg-[#cfe8d6]">
          <div className={`${SECTION} lg:grid lg:h-[calc(100dvh-4rem)] lg:max-h-[760px] lg:min-h-[540px] lg:grid-cols-2 lg:gap-16`}>
            <div className="relative z-10 pb-6 pt-10 lg:self-center lg:pb-36 lg:pt-0">
              <h1 className="text-[36px] font-semibold leading-[1.3] text-balance lg:text-[52px]">{hero.title}</h1>
              <p className="mt-4 max-w-md text-lg leading-7 text-ink-soft">{hero.subtitle}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/marketplace" className={`${PRIMARY_BUTTON} sm:w-auto`}>
                  {hero.browse}
                </Link>
                <Link href="/signup" className={`${SECONDARY_BUTTON} sm:w-auto`}>
                  {hero.join}
                </Link>
              </div>
            </div>
            <MarketStall wide copy={authContent[lang].stall} className="mx-auto aspect-[9/10] max-w-lg lg:mx-0 lg:aspect-auto lg:max-w-none" />
          </div>
        </section>

        <section className={`${SECTION} py-16 lg:py-24`}>
          <h2 className={HEADING}>{trades.heading}</h2>
          <ul className="mt-8 grid grid-cols-2 gap-x-6 border-t border-ink/10 lg:mt-12 lg:grid-cols-4 lg:gap-x-12">
            {trades.items.map(({ query, name }) => (
              <li key={query} className="border-b border-ink/10">
                <Link
                  href={`/marketplace?tab=labor&q=${encodeURIComponent(query)}`}
                  className={`group flex h-28 flex-col justify-center gap-3 text-lg font-medium transition-colors hover:text-emerald-800 lg:h-36 lg:text-xl ${FOCUS}`}
                >
                  <TradeIcon trade={query} className="h-8 w-8 text-emerald-700" />
                  {name}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-base text-ink-soft">
            <Link
              href="/marketplace?tab=equipment"
              className={`font-semibold text-emerald-800 underline decoration-emerald-800/30 underline-offset-4 transition-colors hover:decoration-emerald-800 ${FOCUS}`}
            >
              {trades.machinery.title}
            </Link>
            <span className="ml-3">{trades.machinery.description}</span>
          </p>
        </section>

        <section className="bg-white">
          <div className={`${SECTION} grid gap-12 py-16 lg:grid-cols-[1fr_360px] lg:items-center lg:gap-24 lg:py-24`}>
            <div>
              <h2 className={HEADING}>{steps.heading}</h2>
              <ol className="mt-8 lg:mt-12">
                {steps.items.map(({ title, description }, i) => (
                  <li key={title} className="flex gap-6 border-t border-ink/10 py-5">
                    <span aria-hidden="true" className="w-6 shrink-0 text-2xl font-semibold leading-8 tabular-nums text-emerald-700">
                      {(i + 1).toLocaleString(lang === "bn" ? "bn-BD" : "en-US")}
                    </span>
                    <div>
                      <h3 className="text-xl font-semibold leading-8">{title}</h3>
                      <p className="mt-1 text-base leading-7 text-ink-soft">{description}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Still picture of the worker's RequestSheet */}
            <figure className="mx-auto w-full max-w-[360px]">
              <div aria-hidden="true" className="overflow-hidden rounded-2xl border border-ink/10 bg-canvas">
                <div className="bg-[#006045] pb-4 text-center text-lg font-semibold text-white">
                  <Awning />
                  <p className="mt-3 tabular-nums">
                    {(48).toLocaleString(lang === "bn" ? "bn-BD" : "en-US")} {requestCopy.seconds}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-sm text-ink-soft">{requestCopy.title}</p>
                  <p className="mt-1 flex items-center gap-2 text-2xl font-semibold leading-9">
                    <TradeIcon trade="Electrician" className="h-7 w-7 text-emerald-700" />
                    {steps.preview.trade}
                  </p>
                  <p className="mt-3 text-[40px] font-semibold leading-12 tabular-nums">{steps.preview.amount}</p>
                  <div className="mt-4 divide-y divide-ink/10 border-y border-ink/10 text-base">
                    <p className="flex justify-between gap-4 py-3">
                      <span>{steps.preview.area}</span>
                      <span className="shrink-0 font-semibold">
                        {steps.preview.distance} {requestCopy.away}
                      </span>
                    </p>
                    <p className="py-3">{steps.preview.when}</p>
                  </div>
                  <p className="mt-5 flex h-13 items-center justify-center rounded-xl bg-emerald-700 text-lg font-semibold text-white">
                    {requestCopy.accept}
                  </p>
                  <p className="mt-3 flex h-12 items-center justify-center rounded-xl border border-ink/15 bg-white text-base font-semibold">
                    {requestCopy.decline}
                  </p>
                </div>
              </div>
              <figcaption className="mt-4 text-center text-sm text-ink-soft">{steps.preview.caption}</figcaption>
            </figure>
          </div>
        </section>

        <section className={`${SECTION} grid gap-8 py-16 lg:grid-cols-[2fr_3fr] lg:gap-24 lg:py-24`}>
          <h2 className={HEADING}>{promises.heading}</h2>
          <dl>
            {promises.items.map(({ title, description }) => (
              <div key={title} className="border-t border-ink/10 py-5 sm:grid sm:grid-cols-[200px_1fr] sm:gap-6">
                <dt className="text-lg font-semibold leading-7">{title}</dt>
                <dd className="mt-1 text-base leading-7 text-ink-soft sm:mt-0">{description}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="bg-[#006045] text-white">
        <Awning />
        <div className={`${SECTION} pb-8 pt-12 lg:pt-16`}>
          <div className="lg:flex lg:items-center lg:justify-between lg:gap-16">
            <h2 className={HEADING}>{footer.heading}</h2>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row lg:mt-0">
              <Link
                href="/marketplace"
                className="flex h-13 items-center justify-center rounded-xl bg-amber-400 px-6 text-base font-semibold text-ink transition-colors hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {footer.hire}
              </Link>
              <Link
                href="/signup"
                className="flex h-13 items-center justify-center rounded-xl border border-white/40 px-6 text-base font-semibold transition-colors hover:border-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {footer.work}
              </Link>
            </div>
          </div>
          <div className="mt-16 flex items-center justify-between border-t border-white/20 pt-4 text-sm text-white/80">
            <p>{footer.rights}</p>
            <Link
              href="/help"
              className="flex h-11 items-center font-medium underline decoration-white/40 underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
            >
              {footer.help}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
