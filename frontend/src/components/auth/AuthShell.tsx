"use client";

import Link from "next/link";
import type { ReactNode } from "react";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="font-english-mode relative flex min-h-screen flex-col overflow-hidden bg-gradient-to-b from-emerald-50/75 via-white to-emerald-50/40 text-slate-900">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 h-80 w-[36rem] -translate-x-1/2 rounded-full bg-emerald-200/25 blur-3xl"
      />

      <header className="relative z-10 border-b border-emerald-100/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-base font-bold text-white shadow-xs">
              ক
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              KormoBazar
            </span>
          </Link>

          <Link
            href="/"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-emerald-50 hover:text-emerald-700"
          >
            Back to Home
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-[440px] rounded-3xl border border-emerald-100 bg-white/95 p-6 shadow-xl shadow-emerald-950/5 sm:p-8">
          <div className="mb-6 text-center">
            <span className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-lg font-bold text-emerald-700 ring-1 ring-emerald-100">
              ক
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
