import type { ReactNode } from "react";
import { Calligraphy } from "@/components/Calligraphy";

/** Covers the end of a banner or photo on phones, so the page seems to be a sheet on top of it. */
export function SheetEdge() {
  return <div aria-hidden="true" className="relative -mx-4 -mt-7 h-8 rounded-t-[28px] bg-canvas sm:-mx-8 lg:hidden" />;
}

interface BannerProps {
  className: string;
  /** Without lettering, for a banner with text to read. */
  plain?: boolean;
  children: ReactNode;
}

/** The teal top of a screen. It has to be the first thing on the page. */
export function Banner({ className, plain, children }: BannerProps) {
  return (
    <>
      <div className={`on-lagoon full-bleed relative isolate -mt-5 pb-14 lg:-mt-8 ${className}`}>
        {!plain && <Calligraphy className="-inset-x-4! sm:-inset-x-8!" />}
        {children}
      </div>
      <SheetEdge />
    </>
  );
}
