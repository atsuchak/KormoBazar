"use client";

import { useState, type InputHTMLAttributes } from "react";
import { authContent } from "@/data/authContent";
import { useLanguage } from "@/lib/language";

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  onChange: (value: string) => void;
}

/** Labelled input with its own error line. Password fields get a show/hide button. */
export function Field({ id, label, hint, error, type = "text", onChange, ...inputProps }: FieldProps) {
  const [lang] = useLanguage();
  const [visible, setVisible] = useState(false);
  const { show, hide } = authContent[lang].fields;
  const isPassword = type === "password";
  const note = error ?? hint;

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-base font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          {...inputProps}
          id={id}
          type={isPassword && visible ? "text" : type}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          className={`scroll-mt-28 h-13 w-full rounded-xl border bg-white px-4 text-base text-ink outline-none transition-colors focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700 ${
            isPassword ? "pr-20" : ""
          } ${error ? "border-red-600" : "border-ink/20"}`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((prev) => !prev)}
            aria-label={`${label}: ${visible ? hide : show}`}
            className="absolute inset-y-0 right-0 rounded-r-xl px-4 text-sm font-medium text-ink-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            {visible ? hide : show}
          </button>
        )}
      </div>
      {note && (
        <p id={`${id}-note`} className={`mt-2 text-sm ${error ? "text-red-700" : "text-ink-soft"}`}>
          {note}
        </p>
      )}
    </div>
  );
}

/** Error for the whole form, such as a rejected sign in. */
export function FormError({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-base text-red-800">
      {message}
    </p>
  ) : null;
}
