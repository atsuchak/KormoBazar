"use client";

import type { ReactNode } from "react";
import { useKeyboardOpen } from "@/lib/keyboard";

/** The main action of a list. On phones it floats above the navigation, on computers it is a part of the page. */
export function Dock({ children, className = "" }: { children: ReactNode; className?: string }) {
  const typing = useKeyboardOpen();
  return (
    <div
      className={`${typing ? "max-md:hidden" : ""} max-md:fixed max-md:inset-x-3 max-md:bottom-[calc(6.25rem+env(safe-area-inset-bottom))] max-md:z-30 max-md:*:shadow-lg max-md:*:shadow-ink/20 ${className}`}
    >
      {children}
    </div>
  );
}

/** The next step of one piece of work, with what belongs to it. The page leaves room at its end, see `data-dock`. */
export function DockPanel({ children }: { children: ReactNode }) {
  return (
    <Dock className="md:not-first:mt-3">
      <div data-dock className="rounded-[22px] border border-ink/10 bg-white p-3 *:first:mt-0!">
        {children}
      </div>
    </Dock>
  );
}
