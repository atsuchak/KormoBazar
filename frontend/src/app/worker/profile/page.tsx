"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Field, FormError } from "@/components/auth/Field";
import { CHOICE, PRIMARY_BUTTON } from "@/components/auth/styles";
import { AccountArea, AccountEmail, AccountPhoto } from "@/components/profile/AccountParts";
import { TradeIcon } from "@/components/worker/icons";
import { useWorker } from "@/components/worker/WorkerProvider";
import { LoadState, PageTitle } from "@/components/worker/WorkerShell";
import { workerContent, type WorkerCopy } from "@/data/workerContent";
import {
  ApiError,
  fetchWorkerAccount,
  updateWorkerAccount,
  type UserProfileData,
  type WorkerAccount,
} from "@/lib/api";
import { categoryName, formatDistance, isBkashNumber, isUsername, toAsciiDigits, toBkashNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";

type ErrorKey = keyof WorkerCopy["profile"]["errors"];
type FieldKey = "name" | "username" | "phone" | "bkash" | "skills" | "wage" | "years";

const RADIUS_OPTIONS = [5, 10, 20];

export default function WorkerProfilePage() {
  const [lang] = useLanguage();
  const copy = workerContent[lang].profile;
  const [account, setAccount] = useState<WorkerAccount | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    fetchWorkerAccount()
      .then((data) => {
        setAccount(data);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);
  useEffect(() => load(), [load]);

  const setProfile = (profile: UserProfileData) => setAccount((prev) => prev && { ...prev, profile });

  return (
    <>
      <PageTitle back="/worker/more">{copy.title}</PageTitle>
      {account ? (
        <div className="px-5 pb-6">
          <AccountPhoto profile={account.profile} onChange={setProfile} />
          <WorkerForm account={account} onSaved={setAccount} />
          <div className="mt-8 divide-y divide-ink/10 border-y border-ink/10">
            <AccountArea profile={account.profile} onChange={setProfile} />
            <AccountEmail profile={account.profile} />
          </div>
        </div>
      ) : (
        <LoadState failed={failed} onRetry={load} />
      )}
    </>
  );
}

function WorkerForm({ account, onSaved }: { account: WorkerAccount; onSaved: (account: WorkerAccount) => void }) {
  const [lang] = useLanguage();
  const copy = workerContent[lang].profile;
  const { refresh } = useWorker();
  const { profile, details } = account;
  const [name, setName] = useState(profile.fullName);
  const [username, setUsername] = useState(profile.username);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [bkash, setBkash] = useState(profile.bkashNumber ?? "");
  const [skillIds, setSkillIds] = useState(account.skillIds);
  const [wage, setWage] = useState(details ? String(details.expectedDailyWage) : "");
  const [years, setYears] = useState(details ? String(details.experienceYears) : "");
  const [radius, setRadius] = useState(details?.serviceRadiusKm ?? 10);
  const [invalid, setInvalid] = useState<Partial<Record<FieldKey, ErrorKey>>>({});
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");

  // Keeps a radius that was saved with another value.
  const radiusOptions = RADIUS_OPTIONS.includes(radius) ? RADIUS_OPTIONS : [...RADIUS_OPTIONS, radius].sort((a, b) => a - b);

  const showInvalid = (found: typeof invalid) => {
    setInvalid(found);
    const first = Object.keys(found)[0];
    if (first) document.getElementById(`worker-${first}`)?.focus();
    return Boolean(first);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const found: typeof invalid = {};
    const wageValue = Number(wage);
    const yearsValue = Number(years);
    if (!name.trim()) found.name = "name";
    if (username !== profile.username && !isUsername(username)) found.username = "username";
    if (!/^\+?[0-9\s-]{7,20}$/.test(phone.trim())) found.phone = "phone";
    if (!isBkashNumber(toBkashNumber(bkash))) found.bkash = "bkash";
    if (skillIds.length === 0) found.skills = "skills";
    if (!(wageValue >= 1 && wageValue <= 99_999)) found.wage = "wage";
    if (!years || !Number.isInteger(yearsValue) || yearsValue < 0 || yearsValue > 70) found.years = "years";
    setStatus("idle");
    if (showInvalid(found)) return;

    setStatus("saving");
    try {
      const saved = await updateWorkerAccount({
        personal: {
          fullName: name.trim(),
          phone: phone.trim(),
          bkashNumber: toBkashNumber(bkash),
          username: username === profile.username ? undefined : username,
        },
        skillIds,
        expectedDailyWage: wageValue,
        experienceYears: yearsValue,
        serviceRadiusKm: radius,
      });
      onSaved(saved);
      setStatus("saved");
      refresh();
    } catch (err) {
      const code = err instanceof ApiError ? err.status : 0;
      if (code === 409 || code === 422) {
        setStatus("idle");
        showInvalid(code === 409 ? { phone: "phoneTaken" } : { username: "usernameTaken" });
      } else {
        setStatus("failed");
      }
    }
  };

  const errorOf = (key: FieldKey) => invalid[key] && copy.errors[invalid[key]];

  return (
    <form onSubmit={save} onChange={() => setStatus("idle")} noValidate className="flex flex-col gap-6">
      <Field id="worker-name" label={copy.name} value={name} onChange={setName} error={errorOf("name")} autoComplete="name" maxLength={120} />
      <Field
        id="worker-username"
        label={copy.username}
        hint={copy.usernameHint}
        value={username}
        onChange={(value) => setUsername(toAsciiDigits(value).trim().toLowerCase())}
        error={errorOf("username")}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={30}
      />
      <Field
        id="worker-phone"
        label={copy.phone}
        hint={copy.phoneHint}
        type="tel"
        value={phone}
        onChange={(value) => setPhone(toAsciiDigits(value))}
        error={errorOf("phone")}
        autoComplete="tel"
        maxLength={20}
      />
      <Field
        id="worker-bkash"
        label={copy.bkash}
        hint={copy.bkashHint}
        type="tel"
        value={bkash}
        onChange={(value) => setBkash(toAsciiDigits(value))}
        error={errorOf("bkash")}
        maxLength={20}
      />

      <fieldset id="worker-skills" tabIndex={-1} aria-describedby={invalid.skills ? "worker-skills-note" : undefined} className="outline-none">
        <legend className="mb-2 text-base font-medium">{copy.skills}</legend>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {account.categories.map((category) => (
            <label key={category.id} className={`${CHOICE} relative flex min-h-24 flex-col justify-between gap-2 p-3`}>
              <input
                type="checkbox"
                checked={skillIds.includes(category.id)}
                onChange={(e) =>
                  setSkillIds((prev) => (e.target.checked ? [...prev, category.id] : prev.filter((id) => id !== category.id)))
                }
                className="absolute right-3 top-3 h-5 w-5 accent-emerald-700"
              />
              <TradeIcon trade={category.icon} className="h-8 w-8 text-emerald-800" />
              <span className="text-base font-medium leading-6">{categoryName(category, lang)}</span>
            </label>
          ))}
        </div>
        {invalid.skills && (
          <p id="worker-skills-note" className="mt-2 text-sm text-red-700">
            {errorOf("skills")}
          </p>
        )}
      </fieldset>

      <Field
        id="worker-wage"
        label={copy.wage}
        inputMode="numeric"
        value={wage}
        onChange={(value) => setWage(toAsciiDigits(value))}
        error={errorOf("wage")}
        maxLength={8}
      />
      <Field
        id="worker-years"
        label={copy.years}
        inputMode="numeric"
        value={years}
        onChange={(value) => setYears(toAsciiDigits(value))}
        error={errorOf("years")}
        maxLength={2}
      />

      <fieldset>
        <legend className="mb-2 text-base font-medium">{copy.radius}</legend>
        <div className="flex gap-3">
          {radiusOptions.map((km) => (
            <label key={km} className={`${CHOICE} flex h-13 flex-1 items-center justify-center text-base font-medium`}>
              <input type="radio" name="radius" checked={radius === km} onChange={() => setRadius(km)} className="sr-only" />
              {formatDistance(km, lang)}
            </label>
          ))}
        </div>
      </fieldset>

      <FormError message={status === "failed" ? copy.errors.failed : null} />
      <button type="submit" disabled={status === "saving"} className={PRIMARY_BUTTON}>
        <span role="status">{status === "saving" ? copy.saving : status === "saved" ? copy.saved : copy.save}</span>
      </button>
    </form>
  );
}
