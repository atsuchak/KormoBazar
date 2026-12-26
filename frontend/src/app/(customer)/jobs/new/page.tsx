"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PRIMARY_BUTTON } from "@/components/auth/styles";
import { BackLink } from "@/components/customer/BackLink";
import { BookingForm } from "@/components/customer/BookingForm";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { useLanguage } from "@/lib/language";

export default function NewJobPage() {
  const [lang] = useLanguage();
  const { form: copy, nav } = customerContent[lang];
  const params = useSearchParams();
  const { home, failed, reloadHome } = useCustomer();
  const [visit, setVisit] = useState(0);

  // Next.js keeps visited pages mounted, so the next visit must start with a fresh form.
  useEffect(() => () => setVisit((count) => count + 1), []);

  if (!home) return <LoadState failed={failed} onRetry={reloadHome} />;
  // The backend refuses the post too. Asked before the form, so nobody fills it in for nothing.
  if (!home.profile.phone) {
    return (
      <div className="mx-auto max-w-2xl">
        <BackLink href="/requests/posts" />
        <h1 className="text-[30px] font-semibold leading-[1.3]">{nav.post}</h1>
        <p className="mt-4 text-lg leading-7">{copy.postPhone}</p>
        <p className="mt-1 text-base leading-6 text-ink-soft">{copy.postPhoneNote}</p>
        <Link href="/profile" className={`${PRIMARY_BUTTON} mt-6 sm:w-fit! sm:px-8!`}>
          {copy.addPhone}
        </Link>
      </div>
    );
  }
  return (
    <BookingForm key={`${visit}-${params}`} mode="job" home={home} work={Number(params.get("work")) || undefined} />
  );
}
