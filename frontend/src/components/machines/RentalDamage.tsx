"use client";

import { useState } from "react";
import { Field } from "@/components/auth/Field";
import { SECONDARY_BUTTON } from "@/components/auth/styles";
import { CARD } from "@/components/machines/MachineParts";
import { StatementForm } from "@/components/shared/StatementForm";
import { handoverContent } from "@/data/handoverContent";
import { answerDamage, reportDamage, type Rental } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useLanguage } from "@/lib/language";

interface DamageFormProps {
  rentalId: number;
  open: boolean;
  onOpen: (open: boolean) => void;
  onSent: (rental: Rental) => void;
}

/** For the owner, instead of confirming the return. */
export function DamageForm({ rentalId, open, onOpen, onSent }: DamageFormProps) {
  const [lang] = useLanguage();
  const copy = handoverContent[lang].damage;
  const [amount, setAmount] = useState("");
  const [wrong, setWrong] = useState(false);

  if (!open) {
    return (
      <button type="button" onClick={() => onOpen(true)} className={`${SECONDARY_BUTTON} text-red-800!`}>
        {copy.button}
      </button>
    );
  }
  return (
    <section className={`${CARD} p-5`}>
      <h2 className="text-lg font-semibold leading-7">{copy.title}</h2>
      <p className="mb-4 text-base leading-6 text-ink-soft">{copy.note}</p>
      <Field
        id="damage-amount"
        label={copy.amount}
        type="number"
        inputMode="decimal"
        min={1}
        step="0.01"
        value={amount}
        error={wrong ? copy.amountError : undefined}
        onChange={(value) => {
          setAmount(value);
          setWrong(false);
        }}
      />
      <StatementForm
        label={copy.text}
        send={copy.send}
        failed={copy.failed}
        onSend={async (text) => {
          if (!(Number(amount) >= 1)) return setWrong(true);
          onSent(await reportDamage(rentalId, text, Number(amount)));
        }}
      >
        <button type="button" onClick={() => onOpen(false)} className={SECONDARY_BUTTON}>
          {copy.back}
        </button>
      </StatementForm>
    </section>
  );
}

/** The claim of the owner for both sides, until and after an admin has decided. */
export function DamageCase({ rental, onChange }: { rental: Rental; onChange: (rental: Rental) => void }) {
  const [lang] = useLanguage();
  const copy = handoverContent[lang].damage;
  const { damage } = rental;
  if (!damage) return null;
  return (
    <section className={`${CARD} p-5 text-base leading-6`}>
      <h2 className="text-lg font-semibold leading-7">{copy.heading}</h2>
      {damage.text && <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{damage.text}</p>}
      <dl className="mt-2 tabular-nums">
        <div className="flex justify-between gap-4 text-ink-soft">
          <dt>{copy.claimed}</dt>
          <dd>{formatMoney(damage.claimed, lang)}</dd>
        </div>
        {damage.approved !== null && (
          <div className="flex justify-between gap-4 font-semibold">
            <dt>{copy.approved}</dt>
            <dd>{formatMoney(damage.approved, lang)}</dd>
          </div>
        )}
      </dl>
      {damage.status === "OPEN" && <p className="mt-3 rounded-xl bg-amber-100 px-4 py-3 text-amber-950">{copy.waiting}</p>}
      {damage.status === "REJECTED" && <p className="mt-2 font-semibold">{copy.rejected}</p>}
      {damage.decisionReason && <p className="mt-1 text-ink-soft [overflow-wrap:anywhere]">{copy.reason(damage.decisionReason)}</p>}
      {damage.canAnswer ? (
        <div className="mt-4 border-t border-ink/10 pt-4">
          <p className="text-ink-soft">{copy.answerNote}</p>
          <StatementForm
            label={copy.answer}
            send={copy.answerSend}
            failed={copy.failed}
            onSend={async (text) => onChange(await answerDamage(rental.id, text))}
          />
        </div>
      ) : (
        damage.status === "OPEN" && !rental.mine && <p className="mt-3 text-ink-soft">{copy.answered}</p>
      )}
    </section>
  );
}
