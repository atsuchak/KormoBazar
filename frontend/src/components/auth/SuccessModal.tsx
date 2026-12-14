"use client";

import Link from "next/link";
import { useEffect } from "react";
import type { AuthResponse } from "@/lib/api";

interface SuccessModalProps {
  account: AuthResponse | null;
  onClose: () => void;
}

export function SuccessModal({ account, onClose }: SuccessModalProps) {
  useEffect(() => {
    if (!account) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [account, onClose]);

  if (!account) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="signup-success-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-3xl border border-emerald-100 bg-white p-6 text-center shadow-2xl shadow-slate-900/15 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <svg
            className="h-6 w-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M5 13l4 4L19 7"
            />
          </svg>
        </div>

        <h2
          id="signup-success-title"
          className="mt-4 text-xl font-bold text-slate-900"
        >
          Account created!
        </h2>

        <p className="mt-2 text-sm text-slate-600">
          Welcome, <span className="font-semibold text-slate-800">{account.fullName}</span>{" "}
          (@{account.username}).
        </p>

        <p className="mt-2 rounded-xl border border-emerald-100 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
          Log in and complete your profile (phone, address, NID) to unlock all marketplace features.
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Close
          </button>
          <Link
            href="/login"
            className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition-colors hover:bg-emerald-700"
          >
            Log in now
          </Link>
        </div>
      </div>
    </div>
  );
}
