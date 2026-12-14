import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Reset password"
      subtitle="Password recovery via email and OTP is coming soon."
    >
      <div className="space-y-4 text-center">
        <p className="rounded-xl border border-emerald-100 bg-emerald-50/70 px-4 py-3 text-sm text-slate-700">
          This feature is currently a placeholder while email/OTP verification is being configured.
        </p>

        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
        >
          Back to Log in
        </Link>
      </div>
    </AuthShell>
  );
}
