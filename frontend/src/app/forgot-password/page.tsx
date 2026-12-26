"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { Field, FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON, QUIET_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { authContent, type AuthCopy } from "@/data/authContent";
import { ApiError, isValidEmail, requestPasswordReset, resetPassword } from "@/lib/api";
import { useLanguage } from "@/lib/language";

type ErrorKey = keyof AuthCopy["errors"];

const RESET_ERRORS: Record<number, ErrorKey> = {
  410: "linkExpired",
  429: "tooMany",
};

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}

/** Asks for the email first. The emailed link opens this page again with a token to set the new password. */
function ResetForm() {
  const token = useSearchParams().get("token");
  // A new key, so the state of one step does not carry over to the other.
  return <Step key={token} token={token} />;
}

function Step({ token }: { token: string | null }) {
  const [lang] = useLanguage();
  const { forgot, fields, errors } = authContent[lang];
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [formError, setFormError] = useState<ErrorKey | null>(null);

  // Next.js keeps this page mounted after leaving it, so it must not come back finished or with the password.
  useEffect(
    () => () => {
      setValue("");
      setDone(false);
      setFormError(null);
    },
    []
  );

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const wrong = token ? value.length < 6 : !isValidEmail(value);
    setInvalid(wrong);
    setFormError(null);
    if (wrong) {
      document.getElementById("reset-value")?.focus();
      return;
    }
    setLoading(true);
    try {
      await (token ? resetPassword(token, value) : requestPasswordReset(value.trim()));
      setDone(true);
    } catch (err) {
      setFormError((err instanceof ApiError && RESET_ERRORS[err.status]) || "server");
    }
    setLoading(false);
  }

  return (
    <AuthShell title={token ? forgot.newTitle : forgot.title}>
      {done ? (
        <p role="status" className="mb-6 text-base leading-7">
          {token ? forgot.saved : forgot.sent}
        </p>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="mb-3 flex flex-col gap-5">
          {!token && <p className="text-base leading-7 text-ink-soft">{forgot.body}</p>}
          <Field
            id="reset-value"
            label={token ? forgot.newPassword : fields.email}
            type={token ? "password" : "email"}
            hint={token ? fields.passwordHint : undefined}
            value={value}
            onChange={setValue}
            error={invalid ? errors[token ? "passwordShort" : "email"] : undefined}
            autoComplete={token ? "new-password" : "email"}
            maxLength={token ? 100 : 150}
          />
          <FormError message={formError && errors[formError]} />
          {formError === "linkExpired" && (
            <Link href="/forgot-password" className={TEXT_LINK}>
              {forgot.again}
            </Link>
          )}
          <button type="submit" disabled={loading} className={PRIMARY_BUTTON}>
            {loading ? forgot.wait : token ? forgot.save : forgot.submit}
          </button>
        </form>
      )}
      <Link href="/login" className={done ? PRIMARY_BUTTON : QUIET_BUTTON}>
        {forgot.back}
      </Link>
    </AuthShell>
  );
}
