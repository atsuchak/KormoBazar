"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Field, FormError } from "@/components/auth/Field";
import { CHOICE, PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { Icon, TradeIcon } from "@/components/worker/icons";
import { LoadState, PageTitle } from "@/components/worker/WorkerShell";
import { workerContent } from "@/data/workerContent";
import {
  ApiError,
  deleteGig,
  fetchGigs,
  fetchWorkerAccount,
  PRICE_UNITS,
  saveGig,
  type Gig,
  type WorkerAccount,
} from "@/lib/api";
import { categoryName, toAsciiDigits } from "@/lib/format";
import { useGoBack } from "@/lib/back";
import { useLanguage } from "@/lib/language";

/** Posts a new service at /worker/work/new and edits one at /worker/work/{id}. */
export default function WorkerGigFormPage() {
  const { gig: gigParam } = useParams<{ gig: string }>();
  const isNew = gigParam === "new";
  const [lang] = useLanguage();
  const { gigs: copy, notices, common } = workerContent[lang];
  const [data, setData] = useState<{ account: WorkerAccount; gig?: Gig } | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    Promise.all([fetchWorkerAccount(), isNew ? [] : fetchGigs()])
      .then(([account, gigs]) => {
        const gig = gigs.find((item) => String(item.id) === gigParam);
        setFailed(!isNew && !gig);
        if (isNew || gig) setData({ account, gig });
      })
      .catch(() => setFailed(true));
  }, [gigParam, isNew]);

  useEffect(() => {
    load();
    // Next.js keeps visited pages mounted, so the next visit must start with a fresh form.
    return () => setData(null);
  }, [load]);

  const ready = data && data.account.profile.phone && data.account.skillIds.length > 0;

  return (
    <>
      <PageTitle back="/worker/work">{isNew ? copy.add : copy.edit}</PageTitle>
      {!data ? (
        <LoadState failed={failed} onRetry={load} />
      ) : isNew && !ready ? (
        <div className="px-5">
          <p className="mb-4 text-lg leading-7">{notices.notReady}</p>
          <Link href="/worker/profile" className={PRIMARY_BUTTON}>
            {common.fillProfile}
          </Link>
        </div>
      ) : (
        <GigForm account={data.account} gig={data.gig} />
      )}
    </>
  );
}

function GigForm({ account, gig }: { account: WorkerAccount; gig?: Gig }) {
  const [lang] = useLanguage();
  const { gigs: copy, profile } = workerContent[lang];
  const goBack = useGoBack("/worker/work");
  const [categoryId, setCategoryId] = useState(gig?.category.id ?? account.skillIds[0]);
  const [price, setPrice] = useState(gig ? String(gig.price) : "");
  const [priceUnit, setPriceUnit] = useState(gig?.priceUnit ?? "DAILY");
  const [title, setTitle] = useState(gig?.title ?? "");
  const [description, setDescription] = useState(gig?.description ?? "");
  const [priceInvalid, setPriceInvalid] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "failed">("idle");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const priceValue = Number(price);
    const invalid = !(priceValue >= 1 && priceValue <= 99_999);
    setPriceInvalid(invalid);
    if (invalid) {
      document.getElementById("gig-price")?.focus();
      return;
    }
    const category = account.categories.find((item) => item.id === categoryId);
    setStatus("saving");
    try {
      await saveGig(
        {
          categoryId,
          title: title.trim() || (category ? categoryName(category, lang) : ""),
          description: description.trim() || null,
          price: priceValue,
          priceUnit,
          active: gig?.active ?? true,
        },
        gig?.id
      );
      goBack();
    } catch {
      setStatus("failed");
    }
  };

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-6 px-5 pb-6">
      <fieldset>
        <legend className="mb-2 text-base font-medium">{copy.category}</legend>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {account.categories.map((category) => (
            <label key={category.id} className={`${CHOICE} flex min-h-24 flex-col justify-between gap-2 p-3`}>
              <input
                type="radio"
                name="category"
                checked={categoryId === category.id}
                onChange={() => setCategoryId(category.id)}
                className="sr-only"
              />
              <TradeIcon trade={category.name} className="h-8 w-8 text-emerald-800" />
              <span className="text-base font-medium leading-6">{categoryName(category, lang)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <Field
        id="gig-price"
        label={copy.price}
        inputMode="decimal"
        value={price}
        onChange={(value) => setPrice(toAsciiDigits(value))}
        error={priceInvalid ? profile.errors.wage : undefined}
        maxLength={8}
      />
      <fieldset>
        <legend className="mb-2 text-base font-medium">{copy.unit}</legend>
        <div className="flex gap-3">
          {PRICE_UNITS.map((unit) => (
            <label key={unit} className={`${CHOICE} flex h-13 flex-1 items-center justify-center text-base font-medium`}>
              <input
                type="radio"
                name="unit"
                checked={priceUnit === unit}
                onChange={() => setPriceUnit(unit)}
                className="sr-only"
              />
              {copy.units[unit]}
            </label>
          ))}
        </div>
      </fieldset>

      <Field id="gig-title" label={copy.name} hint={copy.nameHint} value={title} onChange={setTitle} maxLength={150} />
      <div>
        <label htmlFor="gig-description" className="mb-2 block text-base font-medium">
          {copy.description}
        </label>
        <textarea
          id="gig-description"
          rows={3}
          maxLength={500}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-xl border border-ink/20 bg-white px-4 py-3 text-base text-ink outline-none transition-colors focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700"
        />
      </div>

      <FormError message={status === "failed" ? profile.errors.failed : null} />
      <button type="submit" disabled={status === "saving"} className={`${PRIMARY_BUTTON} h-16 text-lg`}>
        {status === "saving" ? profile.saving : gig ? profile.save : copy.post}
      </button>
      {gig && <DeleteGig id={gig.id} onDeleted={goBack} />}
    </form>
  );
}

/** Asks once more, because a deleted service cannot come back. */
function DeleteGig({ id, onDeleted }: { id: number; onDeleted: () => void }) {
  const [lang] = useLanguage();
  const copy = workerContent[lang].gigs;
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const remove = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await deleteGig(id);
      onDeleted();
    } catch (err) {
      // Already deleted on another phone, which is what the worker wanted.
      if (err instanceof ApiError && err.status === 404) return onDeleted();
      setFailed(true);
      setBusy(false);
    }
  };

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="flex h-13 items-center justify-center gap-2 rounded-xl text-base font-semibold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-700"
      >
        <Icon name="trash" className="h-5 w-5" />
        {copy.remove}
      </button>
    );
  }
  return (
    <section aria-labelledby="remove-title" className="rounded-2xl border border-red-700/30 bg-white p-4">
      <h2 id="remove-title" className="text-lg font-semibold leading-7">
        {copy.removeAsk}
      </h2>
      <p className="mb-4 mt-1 text-base leading-6 text-ink-soft">{copy.removeNote}</p>
      <FormError message={failed ? copy.removeFailed : null} />
      <div className="mt-3 flex gap-3">
        <button type="button" autoFocus disabled={busy} onClick={() => setAsking(false)} className={`${SECONDARY_BUTTON} px-2!`}>
          {copy.removeNo}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void remove()}
          className="flex h-13 w-full items-center justify-center rounded-xl bg-red-700 px-2 text-base font-semibold text-white transition-colors hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? copy.removing : copy.removeYes}
        </button>
      </div>
    </section>
  );
}
