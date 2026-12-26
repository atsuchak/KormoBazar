"use client";

import { useState, type FormEvent } from "react";
import { Field, FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { TEXT_AREA } from "@/components/shared/StatementForm";
import { landingContent } from "@/data/landingContent";
import { ApiError, askForCall } from "@/lib/api";
import { isBkashNumber, toBkashNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";

/** Visitors leave a number, and an admin calls them. */
export function CallForm() {
  const [lang] = useLanguage();
  const copy = landingContent[lang].contact;
  const [phone, setPhone] = useState("");
  const [question, setQuestion] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "invalid" | "tooMany" | "failed">("idle");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // Mobile numbers have the same form as bKash numbers.
    const number = toBkashNumber(phone);
    if (!number || !isBkashNumber(number)) {
      setState("invalid");
      document.getElementById("call-phone")?.focus();
      return;
    }
    setState("sending");
    try {
      await askForCall(number, question.trim());
      setPhone(number);
      setState("sent");
    } catch (error) {
      setState(error instanceof ApiError && error.status === 429 ? "tooMany" : "failed");
    }
  };

  if (state === "sent") {
    return (
      <div role="status">
        <p className="text-2xl font-semibold leading-9">{copy.sent}</p>
        <p className="mt-2 text-base leading-7 text-ink-soft">{copy.sentText(phone)}</p>
        <button
          type="button"
          onClick={() => {
            setPhone("");
            setQuestion("");
            setState("idle");
          }}
          className={`mt-4 py-2 ${TEXT_LINK}`}
        >
          {copy.again}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <Field
        id="call-phone"
        label={copy.phone}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        maxLength={20}
        required
        value={phone}
        onChange={(value) => {
          setPhone(value);
          if (state === "invalid") setState("idle");
        }}
        error={state === "invalid" ? copy.invalid : undefined}
      />
      <div>
        <label htmlFor="call-question" className="mb-2 block text-base font-medium">
          {copy.question}
        </label>
        <textarea id="call-question" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={500} rows={3} className={TEXT_AREA} />
      </div>
      {(state === "tooMany" || state === "failed") && <FormError message={copy[state]} />}
      <button type="submit" disabled={state === "sending"} className={PRIMARY_BUTTON}>
        {state === "sending" ? copy.sending : copy.send}
      </button>
    </form>
  );
}
