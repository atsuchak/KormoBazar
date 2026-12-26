"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { authContent } from "@/data/authContent";
import { useLanguage } from "@/lib/language";

interface InstallEvent extends Event {
  prompt: () => Promise<unknown>;
}

declare global {
  interface Window {
    /** Kept by the script in the root layout. */
    installEvent?: InstallEvent;
  }
}

const DISMISSED_KEY = "kormobazar_install_dismissed";
const ASK_AGAIN_MS = 7 * 24 * 60 * 60 * 1000;
/** Only here, so it never covers a ringing work request, a form or a payment. */
const SCREENS = ["/", "/welcome"];

function subscribe(listener: () => void) {
  window.addEventListener("beforeinstallprompt", listener);
  return () => window.removeEventListener("beforeinstallprompt", listener);
}

/** An iPhone has no install button for sites, so it gets the steps instead. */
function installWay(): "button" | "steps" | null {
  if (matchMedia("(display-mode: standalone)").matches) return null;
  if (Date.now() - Number(localStorage.getItem(DISMISSED_KEY)) < ASK_AGAIN_MS) return null;
  if (/iPhone|iPad/.test(navigator.userAgent)) return "steps";
  return /Android/.test(navigator.userAgent) && window.installEvent ? "button" : null;
}

/** Offers phones to install the app. */
export function InstallPrompt() {
  const pathname = usePathname();
  const way = useSyncExternalStore(subscribe, installWay, () => null);
  const [closed, setClosed] = useState(false);

  if (!way || closed || !SCREENS.includes(pathname)) return null;
  return <InstallDialog way={way} onClose={() => setClosed(true)} />;
}

function InstallDialog({ way, onClose }: { way: "button" | "steps"; onClose: () => void }) {
  const [lang] = useLanguage();
  const copy = authContent[lang].install;
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => dialogRef.current?.showModal(), []);

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    onClose();
  };

  const install = () => {
    // The browser asks once more itself. Whatever the answer is, the event works only once.
    window.installEvent?.prompt().catch(() => undefined);
    window.installEvent = undefined;
    dismiss();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="install-title"
      onCancel={dismiss}
      className={`fresh-look mx-0 mb-0 mt-auto w-full max-w-none rounded-t-[28px] bg-white text-ink backdrop:bg-ink/50 sm:m-auto sm:max-w-md sm:rounded-2xl ${
        lang === "bn" ? "font-bangla-mode" : "font-english-mode"
      }`}
    >
      <div className="px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6">
        <div className="flex items-center gap-4">
          <Image src="/icon-192.png" alt="" width={56} height={56} unoptimized className="shrink-0 rounded-xl" />
          <div>
            <h2 id="install-title" className="text-xl font-semibold leading-8">
              {copy.title}
            </h2>
            <p className="text-base leading-6 text-ink-soft">{copy.subtitle}</p>
          </div>
        </div>
        {way === "steps" && (
          <ol className="mt-5 list-decimal space-y-2 pl-6 text-base leading-6">
            {copy.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        )}
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={dismiss} className={SECONDARY_BUTTON}>
            {way === "steps" ? copy.ok : copy.later}
          </button>
          {way === "button" && (
            <button type="button" onClick={install} className={PRIMARY_BUTTON}>
              {copy.install}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
