"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { PRIMARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { BookingForm } from "@/components/customer/BookingForm";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { ApiError, fetchWorkerProfile, type WorkerProfileData } from "@/lib/api";
import { useLanguage } from "@/lib/language";

/** Asks workers nearby for today, or books the worker in the address on any day. */
export default function NewRequestPage() {
  const [lang] = useLanguage();
  const copy = customerContent[lang];
  const params = useSearchParams();
  const username = params.get("worker");
  const { home, requests, active, failed, refresh, reloadHome } = useCustomer();
  const [visit, setVisit] = useState(0);

  // Next.js keeps visited pages mounted, so the next visit must start with a fresh form.
  useEffect(() => () => setVisit((count) => count + 1), []);

  if (!home || !requests) {
    const retry = () => {
      reloadHome();
      void refresh();
    };
    return <LoadState failed={failed} onRetry={retry} />;
  }
  if (active && !username) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-ink/10 bg-white p-6">
        <h1 className="text-2xl font-semibold leading-9">{copy.form.busy}</h1>
        <p className="mt-1 text-base text-ink-soft">{copy.form.busyNote}</p>
        <Link href={`/requests/${active.id}`} className={`${PRIMARY_BUTTON} mt-5`}>
          {copy.form.busyOpen}
        </Link>
      </div>
    );
  }
  const shared = {
    home,
    again: requests.find(({ id }) => String(id) === params.get("again")),
    work: Number(params.get("work")) || undefined,
  };
  const key = `${visit}-${params}`;
  if (!username) return <BookingForm key={key} mode="live" {...shared} />;
  return (
    <WithWorker key={key} username={username}>
      {(worker) => (
        <BookingForm
          mode="direct"
          worker={worker}
          gigId={Number(params.get("gig")) || undefined}
          days={params.get("day")?.split(",")}
          {...shared}
        />
      )}
    </WithWorker>
  );
}

function WithWorker({ username, children }: { username: string; children: (worker: WorkerProfileData) => ReactNode }) {
  const [lang] = useLanguage();
  const { worker: copy, nav } = customerContent[lang];
  const [worker, setWorker] = useState<WorkerProfileData | null>(null);
  const [error, setError] = useState<"notFound" | "failed" | null>(null);

  const load = useCallback(() => {
    fetchWorkerProfile(username)
      .then(setWorker)
      .catch((err) =>
        setError(err instanceof ApiError && (err.status === 404 || err.status === 400) ? "notFound" : "failed")
      );
  }, [username]);
  useEffect(() => load(), [load]);

  if (worker) return children(worker);
  if (error !== "notFound") return <LoadState failed={error !== null} onRetry={load} />;
  return (
    <div className="py-12 text-center">
      <p className="text-lg">{copy.notFound}</p>
      <Link href="/marketplace?tab=labor" className={`mx-auto mt-1 flex h-11 w-fit items-center ${TEXT_LINK}`}>
        {nav.workers}
      </Link>
    </div>
  );
}
