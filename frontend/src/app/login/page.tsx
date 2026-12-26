"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { Field, FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { authContent, type AuthCopy } from "@/data/authContent";
import { ApiError, homePath, isValidEmail, loginUser, saveUserSession } from "@/lib/api";
import { useLanguage } from "@/lib/language";

type ErrorKey = keyof AuthCopy["errors"];

const LOGIN_ERRORS: Record<number, ErrorKey> = {
  401: "wrongLogin",
  403: "inactive",
  429: "tooMany",
};

export default function LoginPage() {
  const router = useRouter();
  const [lang] = useLanguage();
  const { fields, signIn, errors } = authContent[lang];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [invalid, setInvalid] = useState<{ email?: ErrorKey; password?: ErrorKey }>({});
  const [formError, setFormError] = useState<ErrorKey | null>(null);

  // Next.js keeps this page mounted after leaving it, so it must not come back busy or with the old password.
  useEffect(
    () => () => {
      setLoading(false);
      setPassword("");
    },
    []
  );

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found: typeof invalid = {};
    if (!isValidEmail(email)) found.email = "email";
    if (!password) found.password = "password";
    setInvalid(found);
    setFormError(null);
    const firstInvalid = Object.keys(found)[0];
    if (firstInvalid) {
      document.getElementById(`login-${firstInvalid}`)?.focus();
      return;
    }

    setLoading(true);
    try {
      const user = await loginUser({ email: email.trim(), password });
      saveUserSession(user);
      router.push(homePath(user.role));
    } catch (err) {
      setFormError((err instanceof ApiError && LOGIN_ERRORS[err.status]) || "server");
      setLoading(false);
    }
  }

  return (
    <AuthShell title={signIn.title}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <Field
          id="login-email"
          label={fields.email}
          type="email"
          value={email}
          onChange={setEmail}
          error={invalid.email && errors[invalid.email]}
          autoComplete="email"
          maxLength={150}
        />
        <Field
          id="login-password"
          label={fields.password}
          type="password"
          value={password}
          onChange={setPassword}
          error={invalid.password && errors[invalid.password]}
          autoComplete="current-password"
        />
        <Link
          href="/forgot-password"
          className={`-my-3 flex h-11 w-fit items-center self-end rounded-lg text-base focus-visible:outline-2 focus-visible:outline-emerald-700 ${TEXT_LINK}`}
        >
          {signIn.forgot}
        </Link>
        <FormError message={formError && errors[formError]} />
        <button type="submit" disabled={loading} className={PRIMARY_BUTTON}>
          {loading ? signIn.submitting : signIn.submit}
        </button>
      </form>

      <p className="mt-8 border-t border-ink/10 pt-6 text-center text-ink-soft">
        {signIn.noAccount}{" "}
        <Link href="/signup" className={TEXT_LINK}>
          {signIn.signUpLink}
        </Link>
      </p>
    </AuthShell>
  );
}
