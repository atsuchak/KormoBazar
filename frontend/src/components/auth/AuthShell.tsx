"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { authContent } from "@/data/authContent";
import { useLanguage } from "@/lib/language";

interface AuthShellProps {
  title: string;
  children: ReactNode;
}

/** The page the sheet leads back to. */
const START = "/";
/** Pulling the sheet further than this leaves the screen. */
const LEAVE_PX = 90;
/** Less than this is a tap on the bar, not a drag. */
const TAP_PX = 6;
/** Same as duration-250 below. */
const SLIDE_MS = 250;

/** Account screens. On phones, the bar of the sheet leads back when it is pulled down or tapped. A photo is above the form, on large screens beside it. */
export function AuthShell({ title, children }: AuthShellProps) {
  const [lang] = useLanguage();
  const copy = authContent[lang];
  const router = useRouter();
  const [pulled, setPulled] = useState(0);
  const [step, setStep] = useState<"rest" | "pulling" | "leaving">("rest");
  const drag = useRef({ from: 0, moved: false });

  useEffect(() => {
    if (step !== "leaving") return;
    const timer = setTimeout(() => router.push(START), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [step, router]);

  // Next.js keeps this page mounted after leaving it, so the sheet must be back up for the next visit.
  useEffect(
    () => () => {
      setPulled(0);
      setStep("rest");
    },
    []
  );

  const start = (e: PointerEvent) => {
    drag.current = { from: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (step === "leaving" || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const by = e.clientY - drag.current.from;
    if (Math.abs(by) > TAP_PX) drag.current.moved = true;
    if (!drag.current.moved) return;
    setStep("pulling");
    setPulled(Math.max(0, by));
  };
  const letGo = (leave: boolean) => {
    if (step !== "pulling") return;
    setStep(leave ? "leaving" : "rest");
    setPulled(leave ? window.innerHeight : 0);
  };

  return (
    <div
      className={`fresh-look min-h-dvh bg-lagoon-deep text-ink lg:grid lg:grid-cols-[2fr_3fr] lg:bg-white ${
        lang === "bn" ? "font-bangla-mode" : "font-english-mode"
      }`}
    >
      <aside className="relative hidden overflow-hidden text-white lg:block">
        <div className="sticky top-0 flex h-dvh flex-col justify-end px-10 pb-14">
          <Image src="/photos/carpenter.jpg" alt="" fill sizes="40vw" className="-z-10 object-cover object-[50%_20%]" />
          <div className="absolute inset-0 -z-10 bg-linear-to-t from-lagoon-deep to-transparent to-65%" />
          <p className="text-[36px] font-semibold leading-[1.3] text-balance">{copy.home.title}</p>
          <p className="mt-3 max-w-sm text-base leading-7">{copy.home.subtitle}</p>
        </div>
      </aside>

      <div className="relative flex min-h-dvh flex-col max-lg:overflow-clip">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-60 overflow-hidden bg-lagoon-deep lg:hidden">
          <Image src="/photos/carpenter.jpg" alt="" fill sizes="70vw" className="left-auto! w-[68%]! object-cover object-[50%_20%]" />
          <div className="absolute inset-y-0 right-0 w-[68%] bg-linear-to-r from-lagoon-deep to-transparent" />
          <div className="absolute inset-x-0 top-0 h-20 bg-linear-to-b from-lagoon-deep/90 to-transparent" />
        </div>
        <header className="relative flex h-16 shrink-0 items-center justify-between px-5 max-lg:text-white max-lg:[--color-ink:#fff] lg:h-20 lg:px-10">
          <Link
            href={START}
            aria-label={copy.back}
            className="flex h-11 items-center gap-1 rounded-lg pr-2 focus-visible:outline-2 focus-visible:outline-current"
          >
            <svg aria-hidden="true" className="-ml-2 hidden h-6 w-6 lg:block" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 6l-6 6 6 6" />
            </svg>
            <BrandLogo size="sm" onTeal className="lg:hidden" />
            <BrandLogo size="sm" className="max-lg:hidden" />
          </Link>
          <LanguageSwitch />
        </header>

        <p className="relative h-36 w-[56%] shrink-0 pl-5 pt-3 text-2xl font-semibold leading-[1.35] text-white lg:hidden">{copy.home.title}</p>

        <main
          className={`relative -mt-6 flex-1 rounded-t-[32px] bg-white px-6 pb-10 pt-11 lg:mt-0 lg:flex lg:flex-col lg:justify-center lg:rounded-none lg:bg-transparent lg:pt-0 ${
            step === "pulling" ? "" : "transition-transform duration-250 ease-out motion-reduce:transition-none"
          }`}
          style={pulled ? { transform: `translateY(${pulled}px)` } : undefined}
        >
          <Link
            href={START}
            aria-label={copy.back}
            draggable={false}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={() => letGo(pulled > LEAVE_PX)}
            onPointerCancel={() => letGo(false)}
            // A drag ends with a click too. Clicks from the keyboard have no detail.
            onClick={(e) => e.detail !== 0 && drag.current.moved && e.preventDefault()}
            className="group absolute inset-x-0 top-0 flex h-11 cursor-grab touch-none select-none items-center justify-center outline-none active:cursor-grabbing lg:hidden"
          >
            <span className="h-1.5 w-14 rounded-full bg-ink/30 transition-colors group-hover:bg-ink/50 group-focus-visible:outline-2 group-focus-visible:outline-offset-4 group-focus-visible:outline-emerald-700" />
          </Link>
          <div className="mx-auto w-full max-w-[420px]">
            <h1 className="mb-6 text-center text-[28px] font-semibold leading-[1.3]">{title}</h1>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
