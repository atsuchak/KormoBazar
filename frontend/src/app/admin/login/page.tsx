"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { errorText } from "@/components/admin/format";
import { INPUT, LINK, PRIMARY } from "@/components/admin/styles";
import { BrandLogo } from "@/components/BrandLogo";
import { homePath, isValidEmail, loginAdmin, requestAdminCode, saveUserSession } from "@/lib/api";

/** Admins have no password. They sign in with a code from their mailbox. */
export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setSent(false);
    setCode("");
    setBusy(false);
    setError(null);
  };
  // Next.js keeps this page mounted after leaving it, so it must not come back with an old code.
  useEffect(() => reset, []);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorText(err));
    }
    setBusy(false);
  };

  const sendCode = () =>
    run(async () => {
      await requestAdminCode(email.trim());
      setCode("");
      setSent(true);
    });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!sent) {
      if (isValidEmail(email)) void sendCode();
      else setError("Please write a valid email address");
      return;
    }
    if (!/^\d{8}$/.test(code)) {
      setError("The code has 8 digits");
      return;
    }
    void run(async () => {
      const user = await loginAdmin(email.trim(), code);
      saveUserSession(user);
      router.push(homePath(user.role));
    });
  };

  return (
    <div lang="en" className="font-english-mode flex min-h-dvh flex-col bg-[#f8f9f8] px-6 text-sm text-ink">
      <main className="mx-auto mt-[22dvh] w-full max-w-[360px]">
        <BrandLogo size="sm" />
        <h1 className="mt-8 text-xl font-medium leading-7">Admin sign-in</h1>
        <form onSubmit={submit} noValidate className="mt-4">
          {sent ? (
            <>
              <p className="mb-4 leading-5 text-ink-soft [overflow-wrap:anywhere]">
                If {email.trim()} belongs to an admin, a code is on its way. It works for 10 minutes.
              </p>
              <label htmlFor="admin-code" className="mb-2 block font-medium">
                Code from the email
              </label>
              <input
                id="admin-code"
                key="code"
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "admin-login-error" : undefined}
                className={`h-10 w-full text-base tabular-nums ${INPUT}`}
              />
            </>
          ) : (
            <>
              <label htmlFor="admin-email" className="mb-2 block font-medium">
                Email
              </label>
              <input
                id="admin-email"
                key="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                maxLength={150}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "admin-login-error" : undefined}
                className={`h-10 w-full ${INPUT}`}
              />
            </>
          )}
          {error && (
            <p id="admin-login-error" role="alert" className="mt-2 leading-5 text-red-700">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className={`mt-4 w-full ${PRIMARY}`}>
            {sent ? "Sign in" : "Send code"}
          </button>
        </form>
        {sent && (
          <div className="mt-4 flex justify-between">
            <button type="button" disabled={busy} onClick={() => void sendCode()} className={LINK}>
              Send a new code
            </button>
            <button type="button" disabled={busy} onClick={reset} className={LINK}>
              Use another email
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
