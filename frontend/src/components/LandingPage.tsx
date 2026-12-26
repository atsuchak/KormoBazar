"use client";

import Image from "next/image";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Calligraphy } from "@/components/Calligraphy";
import { PRIMARY_BUTTON, SECONDARY_BUTTON, SECONDARY_BUTTON_ON_LAGOON, TEXT_LINK } from "@/components/auth/styles";
import { BrandLogo } from "@/components/BrandLogo";
import { CallForm } from "@/components/landing/CallForm";
import { ChatBot } from "@/components/landing/ChatBot";
import { TapeBar } from "@/components/Tape";
import { Icon, TradeIcon } from "@/components/worker/icons";
import { CONTACT, landingContent } from "@/data/landingContent";
import { workerContent } from "@/data/workerContent";
import { formatCountdown } from "@/lib/format";
import { useLanguage } from "@/lib/language";

const SECTION = "mx-auto max-w-6xl px-5";
const HEADING = "text-[28px] font-semibold leading-[1.35] text-balance lg:text-4xl lg:leading-[1.35]";

/** Stops below the bar that stays on top. */
const ANCHOR = "scroll-mt-16";
const FOOTER_LINK = "flex min-h-11 items-center text-base text-ink-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-white";

export function LandingPage() {
  const [lang, toggleLanguage] = useLanguage();
  const { nav, hero, trades, machines, workers, steps, promises, faq, contact, footer } = landingContent[lang];
  const sections = [
    { href: "#trades", label: nav.trades },
    { href: "#machines", label: nav.machines },
    { href: "#steps", label: nav.steps },
    { href: "#faq", label: nav.faq },
    { href: "#contact", label: nav.contact },
  ];
  const footerLinks = [
    {
      title: footer.services,
      links: [
        { href: "/marketplace", label: footer.hire },
        { href: "/marketplace?tab=equipment", label: machines.rent },
        { href: "#workers", label: footer.workers },
      ],
    },
    { title: footer.page, links: [...sections.slice(2), { href: "/help", label: footer.help }] },
    {
      title: footer.account,
      links: [
        { href: "/login", label: nav.login },
        { href: "/signup", label: nav.signup },
      ],
    },
  ];

  return (
    <div className={`fresh-look min-h-dvh bg-canvas text-ink ${lang === "bn" ? "font-bangla-mode" : "font-english-mode"}`}>
      <Navbar lang={lang} onToggleLang={toggleLanguage} sections={sections} />

      <main>
        <section className="on-lagoon relative isolate overflow-hidden">
          <Calligraphy className="md:hidden" />
          <div className={`${SECTION} md:flex md:min-h-[520px] md:items-center lg:min-h-[640px]`}>
            <div className="py-10 md:w-1/2 md:pb-24 md:pr-8">
              <h1 className="text-[40px] font-semibold leading-[1.25] text-balance lg:text-[60px] lg:leading-[1.2]">{hero.title}</h1>
              <p className="mt-5 max-w-md text-lg leading-8 text-ink-soft">{hero.subtitle}</p>
              <div className="mt-8 flex flex-col gap-3 lg:flex-row">
                <Link href="/marketplace" className={`${PRIMARY_BUTTON} lg:w-auto`}>
                  {hero.browse}
                </Link>
                <Link href="/signup" className={`${SECONDARY_BUTTON_ON_LAGOON} lg:w-auto`}>
                  {hero.join}
                </Link>
              </div>
            </div>
          </div>
          <div className="relative h-80 md:absolute md:inset-y-0 md:right-0 md:-z-10 md:h-auto md:w-[54%]">
            <Image src="/photos/worker-gamcha.jpg" alt="" fill sizes="(min-width: 768px) 54vw, 100vw" fetchPriority="high" className="object-cover object-[60%_40%]" />
            <div className="absolute inset-0 bg-linear-to-b from-lagoon to-transparent to-30% md:bg-linear-to-r md:to-45%" />
          </div>
        </section>

        <div className="relative -mt-8 rounded-t-[32px] bg-canvas lg:-mt-12 lg:rounded-t-[48px]">
          <section id="trades" className={`${SECTION} ${ANCHOR} pb-16 pt-10 lg:pb-24 lg:pt-16`}>
            <h2 className={HEADING}>{trades.heading}</h2>
            <ul className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 lg:mt-10 lg:gap-4">
              {trades.items.map(({ query, name }) => (
                <li key={query}>
                  <Link
                    href={`/marketplace?tab=labor&q=${encodeURIComponent(query)}`}
                    className="flex h-full flex-col gap-4 rounded-2xl bg-white p-4 text-base font-medium leading-6 transition-colors hover:bg-lagoon-tint focus-visible:outline-2 focus-visible:outline-emerald-700 lg:flex-row lg:items-center lg:p-5 lg:text-lg"
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-lagoon-tint text-lagoon">
                      <TradeIcon trade={query} className="h-6 w-6" />
                    </span>
                    {name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section id="machines" className={`bg-lagoon-tint ${ANCHOR}`}>
            <div className={`${SECTION} grid gap-10 py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-20 lg:py-24`}>
              <div>
                <h2 className={HEADING}>{machines.heading}</h2>
                <p className="mt-3 text-lg leading-8 text-ink-soft">{machines.subtitle}</p>
                <dl className="mt-8 flex flex-col gap-6">
                  {machines.facts.map(({ title, description }) => (
                    <div key={title}>
                      <dt className="text-lg font-semibold leading-7">{title}</dt>
                      <dd className="mt-1 text-base leading-7 text-ink-soft">{description}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div>
                <ul className="divide-y divide-ink/10 rounded-3xl bg-white px-5 lg:px-6">
                  {machines.groups.map(({ title, description }) => (
                    <li key={title} className="py-4">
                      <h3 className="text-lg font-semibold leading-7">{title}</h3>
                      <p className="text-base leading-7 text-ink-soft">{description}</p>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <Link href="/marketplace?tab=equipment" className={PRIMARY_BUTTON}>
                    {machines.rent}
                  </Link>
                  <Link href="/signup" className={SECONDARY_BUTTON}>
                    {machines.own}
                  </Link>
                </div>
              </div>
            </div>
          </section>

          <section id="steps" className={`${SECTION} ${ANCHOR} grid gap-12 py-16 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-center lg:gap-24 lg:py-24`}>
            <div>
              <h2 className={HEADING}>{steps.heading}</h2>
              <ol className="mt-8">
                {steps.items.map(({ title, description }, i) => (
                  <li key={title} className="grid grid-cols-[56px_1fr] border-t border-ink/10 py-5 lg:grid-cols-[80px_1fr]">
                    <span aria-hidden="true" className="text-[40px] font-semibold leading-none tabular-nums text-lagoon">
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
            <RequestPreview />
          </section>

          <section id="workers" className={`${SECTION} ${ANCHOR} grid gap-10 pb-16 md:grid-cols-2 md:items-center lg:gap-20 lg:pb-24`}>
            <div className="relative h-72 overflow-hidden rounded-3xl md:h-full md:min-h-[440px]">
              <Image src="/photos/carpenter.jpg" alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover object-[50%_20%]" />
            </div>
            <div className="lg:py-6">
              <h2 className={HEADING}>{workers.heading}</h2>
              <dl className="mt-6 flex flex-col gap-6">
                {workers.items.map(({ title, description }) => (
                  <div key={title}>
                    <dt className="text-lg font-semibold leading-7">{title}</dt>
                    <dd className="mt-1 text-base leading-7 text-ink-soft">{description}</dd>
                  </div>
                ))}
              </dl>
              <Link href="/signup" className={`mt-8 lg:w-fit! lg:px-8! ${PRIMARY_BUTTON}`}>
                {workers.join}
              </Link>
            </div>
          </section>
        </div>

        <section className="bg-clay-tint">
          <div className={`${SECTION} py-16 lg:py-24`}>
            <h2 className={`${HEADING} max-w-xl`}>{promises.heading}</h2>
            <dl className="mt-8 grid gap-x-16 md:grid-cols-[3fr_2fr] lg:mt-12">
              {promises.items.map(({ title, description }) => (
                <div key={title} className="border-t border-ink/10 py-6">
                  <dt className="text-lg font-semibold leading-7">{title}</dt>
                  <dd className="mt-1 text-base leading-7 text-ink-soft">{description}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="faq" className={`${SECTION} ${ANCHOR} py-16 lg:py-24`}>
          <h2 className={HEADING}>{faq.heading}</h2>
          <div className="mt-8 divide-y divide-ink/10 border-y border-ink/10 lg:mt-12">
            {faq.items.map(({ question, answer }) => (
              <details key={question} className="group py-1">
                <summary className="flex cursor-pointer list-none items-center gap-3 py-3 text-lg font-medium leading-7 [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-emerald-700">
                  <span className="flex-1">{question}</span>
                  <Icon name="next" className="h-5 w-5 rotate-90 text-ink-soft transition-transform group-open:-rotate-90" />
                </summary>
                <p className="max-w-2xl pb-4 text-base leading-7 text-ink-soft">{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="contact" className={`bg-white ${ANCHOR}`}>
          <div className={`${SECTION} grid gap-10 py-16 md:grid-cols-2 lg:gap-20 lg:py-24`}>
            <div>
              <h2 className={HEADING}>{contact.heading}</h2>
              <p className="mt-3 max-w-md text-lg leading-8 text-ink-soft">{contact.subtitle}</p>
              <h3 className="mt-8 text-base font-medium text-ink-soft">{contact.direct}</h3>
              <ContactLinks className={`w-fit text-lg ${TEXT_LINK}`} />
            </div>
            <CallForm />
          </div>
        </section>
      </main>

      <footer className="on-lagoon">
        <div className={`${SECTION} pb-6 pt-12 lg:pt-20`}>
          <div className="lg:flex lg:items-center lg:justify-between lg:gap-16">
            <h2 className={HEADING}>{footer.heading}</h2>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row lg:mt-0">
              <Link href="/marketplace" className={`${PRIMARY_BUTTON} sm:w-auto`}>
                {footer.hire}
              </Link>
              <Link href="/signup" className={`${SECONDARY_BUTTON_ON_LAGOON} sm:w-auto`}>
                {footer.work}
              </Link>
            </div>
          </div>
          <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-10 border-t border-ink/15 pt-10 md:grid-cols-[2fr_1fr_1fr_1fr]">
            <div className="col-span-2 md:col-span-1">
              <BrandLogo />
              <p className="mt-3 max-w-64 text-base leading-7 text-ink-soft">{footer.about}</p>
              <ContactLinks className={FOOTER_LINK} />
            </div>
            {footerLinks.map(({ title, links }) => (
              <nav key={title} aria-label={title}>
                <h3 className="mb-1 text-base font-semibold">{title}</h3>
                {links.map(({ href, label }) => (
                  <Link key={label} href={href} className={FOOTER_LINK}>
                    {label}
                  </Link>
                ))}
              </nav>
            ))}
          </div>
          {/* The chatbot button covers the right corner. */}
          <div className="mt-8 flex flex-wrap items-center gap-x-6 border-t border-ink/15 pr-20 pt-3 text-sm text-ink-soft">
            <p className="py-3">{footer.rights}</p>
            {/* These pages do not exist yet. */}
            <a href="#" className="py-3 hover:text-ink focus-visible:outline-2 focus-visible:outline-white">
              {footer.privacy}
            </a>
            <a href="#" className="py-3 hover:text-ink focus-visible:outline-2 focus-visible:outline-white">
              {footer.terms}
            </a>
          </div>
        </div>
      </footer>
      <ChatBot />
    </div>
  );
}

function ContactLinks({ className }: { className: string }) {
  return (
    <address className="mt-2 flex flex-col not-italic">
      <a href={`tel:${CONTACT.phone}`} className={`py-1.5 ${className}`}>
        {CONTACT.phone}
      </a>
      <a href={`mailto:${CONTACT.email}`} className={`py-1.5 ${className}`}>
        {CONTACT.email}
      </a>
    </address>
  );
}

/** Still picture of the worker's RequestSheet. */
function RequestPreview() {
  const [lang] = useLanguage();
  const { preview } = landingContent[lang].steps;
  const copy = workerContent[lang].request;
  return (
    <figure className="mx-auto w-full max-w-[360px]">
      <div aria-hidden="true" className="on-lagoon overflow-hidden rounded-[28px]">
        <div className="px-5 pb-5 pt-4">
          <p className="flex items-baseline justify-between text-sm font-medium text-ink-soft">
            {copy.title}
            <span className="text-2xl font-semibold tabular-nums text-ink">{formatCountdown(48, lang)}</span>
          </p>
          <TapeBar share={0.8} />
          <p className="mt-4 text-[56px] font-semibold leading-[1.2] tabular-nums">{preview.amount}</p>
          <p className="mt-1 flex items-center gap-2 text-[22px] font-semibold leading-8">
            <TradeIcon trade="Electrician" className="h-6 w-6" />
            {preview.trade}
          </p>
          <div className="mt-4 divide-y divide-white/25 border-y border-white/25 text-base">
            <p className="flex justify-between gap-4 py-3">
              <span>{preview.area}</span>
              <span className="shrink-0 font-semibold">
                {preview.distance} {copy.away}
              </span>
            </p>
            <p className="py-3">{preview.when}</p>
          </div>
          <p className="mt-5 flex h-18 items-center justify-center rounded-[20px] rounded-tr-[44px] bg-action text-lg font-semibold text-on-action">{copy.accept}</p>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-sm text-ink-soft">{preview.caption}</figcaption>
    </figure>
  );
}
