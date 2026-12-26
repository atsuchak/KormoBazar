"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Field, FormError } from "@/components/auth/Field";
import { CHOICE, PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/auth/styles";
import { TEXT_AREA } from "@/components/shared/StatementForm";
import { Dock } from "@/components/worker/Dock";
import { Icon } from "@/components/worker/icons";
import { TradeTile } from "@/components/worker/TradeTile";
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
import { categoryName, formatNumber, toAsciiDigits } from "@/lib/format";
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
    <form onSubmit={save} noValidate className="flex flex-col gap-9 px-5 pb-20 md:pb-6">
      <fieldset>
        <Question number={1} as="legend">{copy.category}</Question>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
          {account.categories.map((category) => (
            <TradeTile
              key={category.id}
              type="radio"
              category={category}
              checked={categoryId === category.id}
              onChange={() => setCategoryId(category.id)}
            />
          ))}
        </div>
      </fieldset>

      <section>
        <Question number={2}>{copy.about}</Question>
        <Field id="gig-title" label={copy.name} hint={copy.nameHint} value={title} onChange={setTitle} maxLength={150} />
        <div className="mt-5">
          <label htmlFor="gig-description" className="mb-2 block text-base font-medium">
            {copy.description}
          </label>
          <textarea
            id="gig-description"
            rows={3}
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={TEXT_AREA}
          />
        </div>
      </section>

      <section>
        <Question number={3}>{copy.price}</Question>
        <div className="flex items-baseline gap-2 rounded-[22px] rounded-tr-[48px] border border-ink/15 bg-white px-5 py-3 has-focus:border-emerald-700 has-aria-invalid:border-red-600">
          <span aria-hidden="true" className="text-[34px] font-semibold leading-[1.3]">
            ৳
          </span>
          <input
            id="gig-price"
            aria-label={copy.price}
            aria-invalid={priceInvalid ? true : undefined}
            aria-describedby={priceInvalid ? "gig-price-note" : undefined}
            inputMode="decimal"
            maxLength={8}
            placeholder="0"
            value={price}
            onChange={(e) => setPrice(toAsciiDigits(e.target.value))}
            className="w-full min-w-0 scroll-mt-28 bg-transparent text-[34px] font-semibold leading-[1.3] tabular-nums outline-none placeholder:text-ink/30"
          />
        </div>
        {priceInvalid && (
          <p id="gig-price-note" className="mt-2 text-sm text-red-700">
            {profile.errors.wage}
          </p>
        )}
        <fieldset className="mt-5">
          <legend className="mb-2 text-base font-medium">{copy.unit}</legend>
          <div className="flex gap-2">
            {PRICE_UNITS.map((unit) => (
              <label key={unit} className={`${CHOICE} flex h-13 flex-1 items-center justify-center px-1 text-base font-medium`}>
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
      </section>

      <Dock className="flex flex-col gap-2">
        <FormError message={status === "failed" ? profile.errors.failed : null} />
        <button type="submit" disabled={status === "saving"} className={`${PRIMARY_BUTTON} rounded-[20px]!`}>
          {status === "saving" ? profile.saving : gig ? profile.save : copy.post}
        </button>
      </Dock>
      {gig && <DeleteGig id={gig.id} onDeleted={goBack} />}
    </form>
  );
}

function Question({ number, as: Tag = "h2", children }: { number: number; as?: "h2" | "legend"; children: string }) {
  const [lang] = useLanguage();
  return (
    <Tag className="mb-4 flex items-center gap-3 text-[22px] font-semibold leading-8">
      <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[14px] bg-lagoon-tint text-lg text-lagoon-deep tabular-nums">
        {formatNumber(number, lang)}
      </span>
      {children}
    </Tag>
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
        <button type="button" autoFocus disabled={busy} onClick={() => setAsking(false)} className={`${SECONDARY_BUTTON} px-2! max-md:scroll-mb-48`}>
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
