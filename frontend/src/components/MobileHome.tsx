"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { MarketStall } from "@/components/MarketStall";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { authContent } from "@/data/authContent";
import { getUserSession } from "@/lib/api";
import { useLanguage } from "@/lib/language";

const subscribeNever = () => () => {};
const FOOTER_LINK =
  "flex h-11 items-center text-sm font-medium text-ink-soft underline decoration-ink/25 underline-offset-4 transition-colors hover:text-ink";

/** App-style first screen for phones. Larger screens get the landing page. */
export function MobileHome() {
  const [lang] = useLanguage();
  const signedIn = useSyncExternalStore(subscribeNever, () => getUserSession() !== null, () => false);
  const { home, stall } = authContent[lang];

  return (
    <div
      className={`flex min-h-dvh flex-col bg-canvas px-5 text-ink ${
        lang === "bn" ? "font-bangla-mode" : "font-english-mode"
      }`}
    >
      <header className="flex h-16 shrink-0 items-center justify-between">
        <BrandLogo />
        <LanguageSwitch />
      </header>

      <main className="flex flex-1 flex-col">
        <MarketStall copy={stall} className="-mx-5 min-h-[84vw] flex-1" />

        <h1 className="mt-6 text-[28px] font-semibold leading-9 text-balance">{home.title}</h1>
        <p className="mt-2 text-base leading-6 text-ink-soft">{home.subtitle}</p>

        <div className="mt-6 flex flex-col gap-3">
          {signedIn ? (
            <Link href="/dashboard" className={PRIMARY_BUTTON}>
              {home.dashboard}
            </Link>
          ) : (
            <>
              <Link href="/signup" className={PRIMARY_BUTTON}>
                {home.signUp}
              </Link>
              <Link href="/login" className={SECONDARY_BUTTON}>
                {home.signIn}
              </Link>
            </>
          )}
        </div>
      </main>

      <footer className="flex shrink-0 items-center justify-between py-3">
        <Link href="/help" className={FOOTER_LINK}>
          {home.help}
        </Link>
        <Link href="/welcome" className={FOOTER_LINK}>
          {home.browse}
        </Link>
      </footer>
    </div>
  );
}
