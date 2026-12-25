"use client";

import { BackLink } from "@/components/customer/BackLink";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Field, FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON } from "@/components/auth/styles";
import { useCustomer } from "@/components/customer/CustomerProvider";
import { AccountArea, AccountEmail, AccountPhoto } from "@/components/profile/AccountParts";
import { LoadState } from "@/components/worker/WorkerShell";
import { customerContent } from "@/data/customerContent";
import { workerContent } from "@/data/workerContent";
import { ApiError, fetchUserProfile, updateUserProfile, type UserProfileData } from "@/lib/api";
import { isBkashNumber, isUsername, toAsciiDigits, toBkashNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";

export default function CustomerProfilePage() {
  const [lang] = useLanguage();
  const copy = workerContent[lang].profile;
  const { reloadHome } = useCustomer();
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    fetchUserProfile()
      .then((data) => {
        setProfile(data);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    load();
    // The email link opens in another tab.
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);

  if (!profile) return <LoadState failed={failed} onRetry={load} />;

  const save = (saved: UserProfileData) => {
    setProfile(saved);
    // The name and photo also show in the navigation.
    reloadHome();
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="lg:hidden">
        <BackLink href="/more" />
      </div>
      <h1 className="text-[28px] font-semibold leading-10">{copy.title}</h1>
      <div className="mt-4 grid items-start gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-ink/10 bg-white p-5 sm:p-6">
          <AccountPhoto profile={profile} onChange={save} />
          <PersonalForm profile={profile} onSaved={save} />
        </section>
        <section className="divide-y divide-ink/8 rounded-2xl border border-ink/10 bg-white px-5 py-1 sm:px-6">
          <AccountArea profile={profile} onChange={save} />
          <AccountEmail profile={profile} />
        </section>
      </div>
    </div>
  );
}

function PersonalForm({ profile, onSaved }: { profile: UserProfileData; onSaved: (profile: UserProfileData) => void }) {
  const [lang] = useLanguage();
  const copy = workerContent[lang].profile;
  const [name, setName] = useState(profile.fullName);
  const [username, setUsername] = useState(profile.username);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [bkash, setBkash] = useState(profile.bkashNumber ?? "");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [invalid, setInvalid] = useState<{ name?: string; username?: string; phone?: string; bkash?: string }>({});

  const showInvalid = (found: typeof invalid) => {
    setInvalid(found);
    const first = Object.keys(found)[0];
    if (first) document.getElementById(`profile-${first}`)?.focus();
    return Boolean(first);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const found: typeof invalid = {};
    if (!name.trim()) found.name = copy.errors.name;
    if (username !== profile.username && !isUsername(username)) found.username = copy.errors.username;
    // The number is optional for customers.
    if (phone.trim() && !/^\+?[0-9\s-]{7,20}$/.test(phone.trim())) found.phone = copy.errors.phone;
    if (!isBkashNumber(toBkashNumber(bkash))) found.bkash = copy.errors.bkash;
    if (showInvalid(found)) return;
    setStatus("saving");
    try {
      onSaved(
        await updateUserProfile({
          fullName: name.trim(),
          phone: phone.trim(),
          bkashNumber: toBkashNumber(bkash),
          username: username === profile.username ? undefined : username,
        })
      );
      setStatus("saved");
    } catch (err) {
      const code = err instanceof ApiError ? err.status : 0;
      if (code === 409) showInvalid({ phone: copy.errors.phoneTaken });
      if (code === 422) showInvalid({ username: copy.errors.usernameTaken });
      setStatus(code === 409 || code === 422 ? "idle" : "failed");
    }
  };

  return (
    <form onSubmit={save} onChange={() => setStatus("idle")} noValidate className="flex flex-col gap-5">
      <Field
        id="profile-name"
        label={copy.name}
        value={name}
        onChange={setName}
        error={invalid.name}
        autoComplete="name"
        maxLength={120}
      />
      <Field
        id="profile-username"
        label={copy.username}
        hint={copy.usernameHint}
        value={username}
        onChange={(value) => setUsername(toAsciiDigits(value).trim().toLowerCase())}
        error={invalid.username}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={30}
      />
      <Field
        id="profile-phone"
        label={copy.phone}
        hint={customerContent[lang].profile.phoneHint}
        type="tel"
        value={phone}
        onChange={(value) => setPhone(toAsciiDigits(value))}
        error={invalid.phone}
        autoComplete="tel"
        maxLength={20}
      />
      <Field
        id="profile-bkash"
        label={copy.bkash}
        hint={copy.bkashHint}
        type="tel"
        value={bkash}
        onChange={(value) => setBkash(toAsciiDigits(value))}
        error={invalid.bkash}
        maxLength={20}
      />
      <FormError message={status === "failed" ? copy.errors.failed : null} />
      <button type="submit" disabled={status === "saving"} className={PRIMARY_BUTTON}>
        <span role="status">{status === "saving" ? copy.saving : status === "saved" ? copy.saved : copy.save}</span>
      </button>
    </form>
  );
}
