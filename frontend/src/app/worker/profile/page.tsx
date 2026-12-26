"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Field, FormError } from "@/components/auth/Field";
import { CHOICE, PRIMARY_BUTTON } from "@/components/auth/styles";
import { RatingMark } from "@/components/customer/WorkerCard";
import { AccountArea, AccountEmail, AccountPhoto } from "@/components/profile/AccountParts";
import { Dock } from "@/components/worker/Dock";
import { Icon } from "@/components/worker/icons";
import { TradeTile } from "@/components/worker/TradeTile";
import { useWorker } from "@/components/worker/WorkerProvider";
import { LoadState, PageTitle } from "@/components/worker/WorkerShell";
import { workerContent, type WorkerCopy } from "@/data/workerContent";
import {
  ApiError,
  fetchWorkerAccount,
  fetchWorkerProfile,
  updateWorkerAccount,
  type UserProfileData,
  type WorkerAccount,
  type WorkerProfileData,
} from "@/lib/api";
import { categoryName, formatDistance, formatMoney, isBkashNumber, isUsername, toAsciiDigits, toBkashNumber } from "@/lib/format";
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

  // The frame shows the same name and photo.
  const { setProfile: setFrameProfile } = useWorker();
  useEffect(() => {
    if (account) setFrameProfile(account.profile);
  }, [account, setFrameProfile]);

  const setProfile = (profile: UserProfileData) => setAccount((prev) => prev && { ...prev, profile });

  return (
    <>
      <PageTitle back="/worker/more">{copy.title}</PageTitle>
      {account ? (
        <div className="px-5 pb-20 md:pb-6">
          <Preview account={account} onChange={setProfile} />
          <WorkerForm account={account} onSaved={setAccount} onProfile={setProfile} />
        </div>
      ) : (
        <LoadState failed={failed} onRetry={load} />
      )}
    </>
  );
}

/** The worker as customers see them, with what is saved now. */
function Preview({ account, onChange }: { account: WorkerAccount; onChange: (profile: UserProfileData) => void }) {
  const [lang] = useLanguage();
  const copy = workerContent[lang].profile;
  const { profile, details } = account;
  const [rating, setRating] = useState<WorkerProfileData | null>(null);

  useEffect(() => {
    let active = true;
    // Only an extra on this screen, so it stays away when it cannot be loaded.
    fetchWorkerProfile(profile.username)
      .then((found) => active && setRating(found))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [profile.username]);

  const skills = account.categories.filter(({ id }) => account.skillIds.includes(id));
  return (
    <section className="mb-8">
      <h2 className="mb-2 text-base leading-6 text-ink-soft">{copy.preview}</h2>
      <div className="rounded-[28px] rounded-tr-[64px] bg-white px-5 pb-3 pt-5 shadow-sm shadow-ink/10">
        <AccountPhoto profile={profile} onChange={onChange}>
          <p className="pr-5 text-xl font-semibold leading-7 [overflow-wrap:anywhere]">{profile.fullName}</p>
          {skills.length > 0 && (
            <p className="text-base leading-6 text-ink-soft">{skills.map((category) => categoryName(category, lang)).join(", ")}</p>
          )}
          <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
            {details && (
              <span className="text-lg font-semibold leading-7 tabular-nums">
                {formatMoney(details.expectedDailyWage, lang)}{" "}
                <span className="text-sm font-normal text-ink-soft">{copy.perDay}</span>
              </span>
            )}
            {rating && <RatingMark averageRating={rating.averageRating} totalReviews={rating.totalReviews} />}
          </p>
        </AccountPhoto>
      </div>
    </section>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5">
      <h2 className="border-t border-ink/10 pt-6 text-[22px] font-semibold leading-8">{title}</h2>
      {children}
    </section>
  );
}

interface WorkerFormProps {
  account: WorkerAccount;
  onSaved: (account: WorkerAccount) => void;
  /** The area is saved on its own. */
  onProfile: (profile: UserProfileData) => void;
}

function WorkerForm({ account, onSaved, onProfile }: WorkerFormProps) {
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
    if (skillIds.length === 0) found.skills = "skills";
    if (!(wageValue >= 1 && wageValue <= 99_999)) found.wage = "wage";
    if (!years || !Number.isInteger(yearsValue) || yearsValue < 0 || yearsValue > 70) found.years = "years";
    if (!isBkashNumber(toBkashNumber(bkash))) found.bkash = "bkash";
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

  const missing = [
    { key: "phone", label: copy.phone, done: Boolean(profile.phone) },
    { key: "skills", label: copy.skills, done: account.skillIds.length > 0 },
  ].filter(({ done }) => !done);

  return (
    <form onSubmit={save} onChange={() => setStatus("idle")} noValidate className="flex flex-col gap-9">
      {missing.length > 0 && (
        <section className="rounded-[22px] bg-amber-100 px-5 pb-1 pt-4 text-amber-950">
          <h2 className="text-lg font-semibold leading-7">{copy.missing}</h2>
          <ul className="mt-1 divide-y divide-amber-950/15">
            {missing.map(({ key, label }) => (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => document.getElementById(`worker-${key}`)?.focus()}
                  className="flex h-13 w-full items-center justify-between gap-3 rounded-lg text-left text-base font-medium focus-visible:outline-2 focus-visible:outline-emerald-700"
                >
                  {label}
                  <Icon name="next" className="h-5 w-5 shrink-0" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Group title={copy.person}>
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
        <div className="-mb-5 border-t border-ink/10">
          <AccountEmail profile={profile} />
        </div>
      </Group>

      <Group title={copy.work}>
        <fieldset
          id="worker-skills"
          tabIndex={-1}
          aria-describedby={invalid.skills ? "worker-skills-note" : undefined}
          className="scroll-mt-28 outline-none"
        >
          <legend className="mb-2 text-base font-medium">{copy.skills}</legend>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            {account.categories.map((category) => (
              <TradeTile
                key={category.id}
                type="checkbox"
                category={category}
                checked={skillIds.includes(category.id)}
                onChange={(checked) =>
                  setSkillIds((prev) => (checked ? [...prev, category.id] : prev.filter((id) => id !== category.id)))
                }
              />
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
      </Group>

      <Group title={copy.areaTitle}>
        {/* The area has its own save button, so Enter in its address must not send this form. */}
        <div
          onKeyDown={(e) => e.key === "Enter" && e.target instanceof HTMLInputElement && e.preventDefault()}
          className="border-y border-ink/10"
        >
          <AccountArea profile={profile} onChange={onProfile} />
        </div>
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
      </Group>

      <Group title={copy.payment}>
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
      </Group>

      <Dock className="flex flex-col gap-2">
        <FormError message={status === "failed" ? copy.errors.failed : null} />
        <button type="submit" disabled={status === "saving"} className={`${PRIMARY_BUTTON} rounded-[20px]!`}>
          <span aria-live="polite">{status === "saving" ? copy.saving : status === "saved" ? copy.saved : copy.save}</span>
        </button>
      </Dock>
    </form>
  );
}
