"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BookingForm } from "@/components/customer/BookingForm";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { LoadState } from "@/components/worker/WorkerShell";

export default function NewJobPage() {
  const params = useSearchParams();
  const { home, failed, reloadHome } = useCustomer();
  const [visit, setVisit] = useState(0);

  // Next.js keeps visited pages mounted, so the next visit must start with a fresh form.
  useEffect(() => () => setVisit((count) => count + 1), []);

  if (!home) return <LoadState failed={failed} onRetry={reloadHome} />;
  return (
    <BookingForm key={`${visit}-${params}`} mode="job" home={home} work={Number(params.get("work")) || undefined} />
  );
}
