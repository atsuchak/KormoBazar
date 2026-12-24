"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { MarketStall } from "@/components/MarketStall";
import { authContent } from "@/data/authContent";
import { useLanguage } from "@/lib/language";

interface AuthShellProps {
  title: string;
  children: ReactNode;
}

/** Account screens. Large screens show the stall and text of the mobile home beside the form. */
export function AuthShell({ title, children }: AuthShellProps) {
  const [lang] = useLanguage();
  const copy = authContent[lang];

  return (
    <div
      className={`min-h-dvh bg-canvas text-ink ${lang === "bn" ? "font-bangla-mode" : "font-english-mode"}`}
    >
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 lg:px-10">
        <header className="flex h-16 shrink-0 items-center justify-between lg:h-20">
          <Link
            href="/"
            aria-label={copy.back}
            className="-ml-2 flex h-11 items-center gap-1 rounded-lg pr-2 focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            <svg
              aria-hidden="true"
              className="h-6 w-6 text-ink-soft"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.75}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 6l-6 6 6 6" />
            </svg>
            <BrandLogo size="sm" />
          </Link>
          <LanguageSwitch />
        </header>

        <div className="flex-1 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16 lg:pb-10">
          <aside className="hidden lg:block">
            <MarketStall copy={copy.stall} className="aspect-[6/5] rounded-xl" />
            <p className="mt-6 text-[28px] font-semibold leading-9 text-balance">{copy.home.title}</p>
            <p className="mt-2 text-base leading-6 text-ink-soft">{copy.home.subtitle}</p>
          </aside>

          <main className="mx-auto w-full max-w-[420px] pb-10 pt-6 lg:py-0">
            <h1 className="mb-6 text-[28px] font-semibold leading-9">{title}</h1>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
