"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { Field, FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { authContent, type AuthCopy } from "@/data/authContent";
import {
  ApiError,
  homePath,
  isValidEmail,
  loginUser,
  saveUserSession,
  signupUser,
  type SignupPayload,
} from "@/lib/api";
import { useLanguage } from "@/lib/language";

type ErrorKey = keyof AuthCopy["errors"];

export default function SignupPage() {
  const router = useRouter();
  const [lang] = useLanguage();
  const { fields, signUp, errors } = authContent[lang];
  const [role, setRole] = useState<SignupPayload["role"]>("CUSTOMER");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [invalid, setInvalid] = useState<{ name?: ErrorKey; email?: ErrorKey; password?: ErrorKey }>({});
  const [formError, setFormError] = useState<ErrorKey | null>(null);

  const roles = [
    { value: "CUSTOMER", title: signUp.customer, note: signUp.customerNote },
    { value: "WORKER", title: signUp.worker, note: signUp.workerNote },
  ] as const;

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
    if (!name.trim()) found.name = "name";
    if (!isValidEmail(email)) found.email = "email";
    if (!password.trim() || password.length < 6) found.password = "passwordShort";
    setInvalid(found);
    setFormError(null);
    const firstInvalid = Object.keys(found)[0];
    if (firstInvalid) {
      document.getElementById(`signup-${firstInvalid}`)?.focus();
      return;
    }

    setLoading(true);
    const credentials = { email: email.trim(), password };
    try {
      await signupUser({ ...credentials, fullName: name.trim(), role });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 409 || err.fieldErrors.email)) {
        setInvalid({ email: err.status === 409 ? "emailTaken" : "email" });
        document.getElementById("signup-email")?.focus();
      } else {
        setFormError("server");
      }
      setLoading(false);
      return;
    }

    try {
      const user = await loginUser(credentials);
      saveUserSession(user);
      router.push(homePath(user.role));
    } catch {
      // The account exists now, so the person can still sign in by hand.
      router.push("/login");
    }
  }

  return (
    <AuthShell title={signUp.title}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <fieldset>
          <legend className="mb-2 text-base font-medium">{signUp.roleLegend}</legend>
          <div className="relative grid grid-cols-2 rounded-xl border border-ink/20 bg-white p-1">
            <span
              aria-hidden="true"
              className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-emerald-700 transition-transform duration-200 ease-out motion-reduce:transition-none ${
                role === "WORKER" ? "translate-x-full" : ""
              }`}
            />
            {roles.map((option) => (
              <label
                key={option.value}
                className="relative flex h-11 cursor-pointer items-center justify-center rounded-lg px-2 text-center text-base font-medium leading-5 transition-colors duration-200 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-emerald-700"
              >
                <input
                  type="radio"
                  name="role"
                  value={option.value}
                  checked={role === option.value}
                  onChange={() => setRole(option.value)}
                  aria-describedby="signup-role-note"
                  className="sr-only"
                />
                {option.title}
              </label>
            ))}
          </div>
          <p id="signup-role-note" className="mt-2 text-sm text-ink-soft">
            {roles.find(({ value }) => value === role)?.note}
          </p>
        </fieldset>
        <Field
          id="signup-name"
          label={fields.name}
          value={name}
          onChange={setName}
          error={invalid.name && errors[invalid.name]}
          autoComplete="name"
          maxLength={120}
        />
        <Field
          id="signup-email"
          label={fields.email}
          type="email"
          value={email}
          onChange={setEmail}
          error={invalid.email && errors[invalid.email]}
          autoComplete="email"
          maxLength={150}
        />
        <Field
          id="signup-password"
          label={fields.password}
          type="password"
          value={password}
          onChange={setPassword}
          hint={fields.passwordHint}
          error={invalid.password && errors[invalid.password]}
          autoComplete="new-password"
          maxLength={100}
        />
        <FormError message={formError && errors[formError]} />
        <button type="submit" disabled={loading} className={PRIMARY_BUTTON}>
          {loading ? signUp.submitting : signUp.submit}
        </button>
      </form>

      <p className="mt-8 border-t border-ink/10 pt-6 text-center text-ink-soft">
        {signUp.hasAccount}{" "}
        <Link href="/login" className={TEXT_LINK}>
          {signUp.signInLink}
        </Link>
      </p>
    </AuthShell>
  );
}
