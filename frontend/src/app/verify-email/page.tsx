"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON, QUIET_BUTTON } from "@/components/auth/styles";
import { authContent } from "@/data/authContent";
import { ApiError, getUserSession, homePath, verifyEmailByToken } from "@/lib/api";
import { useLanguage } from "@/lib/language";

const subscribeNever = () => () => {};

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmail />
    </Suspense>
  );
}

function VerifyEmail() {
  const token = (useSearchParams().get("token") ?? "").trim();
  return <Check key={token} token={token} />;
}

/** Opened from the link in the email, maybe in a browser where nobody is signed in. */
function Check({ token }: { token: string }) {
  const [lang] = useLanguage();
  const { verify: copy, home, signIn } = authContent[lang];
  const role = useSyncExternalStore(subscribeNever, () => getUserSession()?.role ?? null, () => null);
  const [state, setState] = useState<"checking" | "done" | "expired" | "failed">(token ? "checking" : "expired");
  const [attempt, setAttempt] = useState(0);
  // A link works once, so an effect that runs twice must not send it twice.
  const request = useRef<ReturnType<typeof verifyEmailByToken> | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    request.current ??= verifyEmailByToken(token);
    request.current.then(
      () => active && setState("done"),
      (err) => active && setState(err instanceof ApiError && err.status === 400 ? "expired" : "failed")
    );
    return () => {
      active = false;
    };
  }, [token, attempt]);

  const retry = () => {
    request.current = null;
    setState("checking");
    setAttempt(attempt + 1);
  };

  return (
    <AuthShell title={copy.title[state]}>
      <div role="status" className="mb-6 text-center text-base leading-7">
        {(state === "checking" || state === "done") && <p>{copy[state]}</p>}
      </div>
      {(state === "expired" || state === "failed") && (
        <div className="mb-6">
          <FormError message={copy[state]} />
        </div>
      )}
      {state !== "checking" && (
        <div className="flex flex-col gap-3">
          {state === "failed" && (
            <button type="button" onClick={retry} className={PRIMARY_BUTTON}>
              {copy.retry}
            </button>
          )}
          {role ? (
            <>
              <Link href={role === "WORKER" ? "/worker/profile" : "/profile"} className={state === "failed" ? QUIET_BUTTON : PRIMARY_BUTTON}>
                {copy.profile}
              </Link>
              <Link href={homePath(role)} className={QUIET_BUTTON}>
                {home.dashboard}
              </Link>
            </>
          ) : (
            <Link href="/login" className={state === "failed" ? QUIET_BUTTON : PRIMARY_BUTTON}>
              {signIn.submit}
            </Link>
          )}
        </div>
      )}
    </AuthShell>
  );
}
