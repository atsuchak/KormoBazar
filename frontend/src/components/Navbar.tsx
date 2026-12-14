"use client";

import Link from "next/link";
import type { Language, LandingCopy } from "@/data/landingContent";

interface NavbarProps {
  lang: Language;
  onToggleLang: () => void;
  copy: LandingCopy;
}

export function Navbar({ lang, onToggleLang, copy }: NavbarProps) {
  return (
    <header className="sticky top-0 z-50 border-b border-emerald-100 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <a href="#" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-base font-bold text-white shadow-xs">
            ক
          </span>
          <span className="text-lg font-bold tracking-tight text-slate-900">
            {copy.brand}
          </span>
        </a>

        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
          <a href="#services" className="transition-colors hover:text-emerald-700">
            {copy.nav.services}
          </a>
          <a href="#how-it-works" className="transition-colors hover:text-emerald-700">
            {copy.nav.howItWorks}
          </a>
          <a href="#why-us" className="transition-colors hover:text-emerald-700">
            {copy.nav.whyUs}
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleLang}
            aria-label={copy.nav.toggleLabel}
            title={copy.nav.toggleLabel}
            className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50/70 p-0.5 text-xs font-semibold transition-colors hover:border-emerald-300"
          >
            <span
              className={`rounded-full px-2.5 py-1 transition-colors ${
                lang === "bn"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 hover:text-emerald-800"
              }`}
            >
              বাংলা
            </span>
            <span
              className={`rounded-full px-2.5 py-1 transition-colors ${
                lang === "en"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 hover:text-emerald-800"
              }`}
            >
              EN
            </span>
          </button>

          <Link
            href="/login"
            className="inline-flex rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-800"
          >
            {copy.nav.login}
          </Link>

          <a
            href="#services"
            className="rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            {copy.nav.getStarted}
          </a>
        </div>
      </div>
    </header>
  );
}

