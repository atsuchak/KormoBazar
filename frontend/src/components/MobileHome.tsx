"use client";

import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { PRIMARY_BUTTON, QUIET_BUTTON } from "@/components/auth/styles";
import { authContent } from "@/data/authContent";
import { getUserSession } from "@/lib/api";
import { useLanguage } from "@/lib/language";

const subscribeNever = () => () => {};
const FOOTER_LINK =
  "flex h-11 items-center text-sm font-medium text-ink-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-emerald-700";

/** App-style first screen for phones. Larger screens get the landing page. */
export function MobileHome() {
  const [lang] = useLanguage();
  const signedIn = useSyncExternalStore(subscribeNever, () => getUserSession() !== null, () => false);
  const { home } = authContent[lang];

  return (
    <div
      className={`fresh-look flex min-h-dvh flex-col bg-lagoon text-ink ${lang === "bn" ? "font-bangla-mode" : "font-english-mode"}`}
    >
      {/* Reaches under the rounded corners of the sheet. */}
      <div className="relative -mb-8 min-h-72 flex-1 overflow-hidden">
        <Image src="/photos/worker-smiling.jpg" alt="" fill sizes="100vw" fetchPriority="high" className="object-cover object-[50%_35%]" />
        <div className="absolute inset-x-0 top-0 h-36 bg-linear-to-b from-lagoon-deep/90 to-transparent" />
        <header className="relative flex h-16 items-center justify-between px-5 text-white [--color-ink:#fff]">
          <BrandLogo onTeal />
          <LanguageSwitch />
        </header>
      </div>

      <main className="relative flex shrink-0 flex-col rounded-t-[32px] bg-white px-6 pt-8 text-center">
        <h1 className="text-[28px] font-semibold leading-[1.35] text-balance">{home.title}</h1>
        <p className="mx-auto mt-2 max-w-xs text-base leading-6 text-balance text-ink-soft">{home.subtitle}</p>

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
              <Link href="/login" className={QUIET_BUTTON}>
                {home.signIn}
              </Link>
            </>
          )}
        </div>
        <div className="flex items-center justify-between py-3">
          <Link href="/help" className={FOOTER_LINK}>
            {home.help}
          </Link>
          <Link href="/welcome" className={FOOTER_LINK}>
            {home.browse}
          </Link>
        </div>
      </main>
    </div>
  );
}
