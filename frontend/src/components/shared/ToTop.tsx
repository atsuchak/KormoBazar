"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/worker/icons";

/** About one phone screen, before that the top is close enough. */
const SHOW_AFTER_PX = 500;

/** An arrow back to the start of a long list. */
export function ToTop({ label }: { label: string }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const update = () => setShown(window.scrollY > SHOW_AFTER_PX);
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  if (!shown) return null;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => window.scrollTo({ top: 0 })}
      className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-20 flex h-12 w-12 items-center justify-center rounded-full border border-ink/15 bg-white text-emerald-800 shadow-md transition-[border-color,opacity] duration-150 hover:border-ink/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 starting:opacity-0 lg:bottom-8 lg:right-8"
    >
      <Icon name="next" className="h-6 w-6 -rotate-90" />
    </button>
  );
}
