"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { verifyEmailByToken } from "@/lib/api";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = (searchParams.get("token") ?? "").trim();

  const [status, setStatus] = useState<"loading" | "success" | "error">(
    token ? "loading" : "error"
  );
  const [message, setMessage] = useState(
    token
      ? "Verifying your email link..."
      : "Verification token is missing from this link."
  );
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;

    let active = true;
    verifyEmailByToken(token)
      .then((res) => {
        if (!active) return;
        setStatus("success");
        setVerifiedEmail(res.email);
        setMessage(res.message || "Email verified! Go back to your site.");
      })
      .catch((err) => {
        if (!active) return;
        setStatus("error");
        setMessage(
          err instanceof Error
            ? err.message
            : "Verification link is invalid or has expired."
        );
      });

    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fafafa] px-4 py-12 font-english-mode">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-2xl font-bold text-white">
          {status === "loading" ? "..." : status === "success" ? "✓" : "!"}
        </div>

        <h1 className="text-xl font-bold text-slate-900">
          {status === "loading"
            ? "Verifying your email"
            : status === "success"
              ? "Email Verified!"
              : "Verification Failed"}
        </h1>

        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{message}</p>

        {verifiedEmail && (
          <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
            {verifiedEmail}
          </p>
        )}

        {status !== "loading" && (
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              href="/profile"
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              Go Back to Profile
            </Link>
            <Link
              href="/dashboard"
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Go to Dashboard
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#fafafa] text-sm text-slate-500">
          Verifying your email...
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
