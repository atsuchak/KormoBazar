"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { authContent } from "@/data/authContent";
import { landingContent, type Language } from "@/data/landingContent";

interface NavbarProps {
  lang: Language;
  onToggleLang: () => void;
  /** Parts of the page for the middle of the bar. They take the place of the marketplace link. */
  sections?: { href: string; label: string }[];
}

const NAV_LINK =
  "flex h-11 items-center rounded-lg px-3 text-[15px] font-medium text-ink-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-emerald-700";

/** Top bar of the landing page and the public marketplace. */
export function Navbar({ lang, onToggleLang, sections }: NavbarProps) {
  const { nav } = landingContent[lang];

  return (
    <header className="on-lagoon sticky top-0 z-40 border-b border-ink/15">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" aria-label="KormoBazar" className="rounded-lg focus-visible:outline-2 focus-visible:outline-emerald-700">
          <BrandLogo />
        </Link>

        {sections && (
          <nav aria-label={nav.sections} className="hidden lg:flex">
            {sections.map(({ href, label }) => (
              <a key={href} href={href} className={NAV_LINK}>
                {label}
              </a>
            ))}
          </nav>
        )}

        <nav className="-mr-3 flex items-center sm:mr-0">
          {!sections && (
            <Link href="/marketplace" className={`${NAV_LINK} hidden md:flex`}>
              {nav.marketplace}
            </Link>
          )}
          <button type="button" onClick={onToggleLang} lang={lang === "bn" ? "en" : "bn"} className={NAV_LINK}>
            {authContent[lang].switchLanguage}
          </button>
          <Link href="/login" className={NAV_LINK}>
            {nav.login}
          </Link>
          <Link
            href="/signup"
            className="ml-3 hidden h-10 items-center rounded-lg border border-white/40 px-4 text-[15px] font-semibold transition-colors hover:border-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:flex"
          >
            {nav.signup}
          </Link>
        </nav>
      </div>
    </header>
  );
}
