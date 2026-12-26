"use client";

import { useId, useState, type ChangeEvent, type ReactNode } from "react";
import { Field, FormError } from "@/components/auth/Field";
import { PRIMARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { LocationPickerMap } from "@/components/profile/LocationPickerMap";
import { Icon } from "@/components/worker/icons";
import { workerContent, type WorkerCopy } from "@/data/workerContent";
import { sendEmailVerificationLink, updateUserAvatar, verifyUserLocation, type UserProfileData } from "@/lib/api";
import { ALLOWED_IMAGE_TYPES, compressAvatarImage, MAX_IMAGE_FILE_BYTES } from "@/lib/image";
import { useLanguage } from "@/lib/language";
import type { GeoPoint } from "@/lib/location";

type ErrorKey = keyof WorkerCopy["profile"]["errors"];

interface AccountPhotoProps {
  profile: UserProfileData;
  onChange: (profile: UserProfileData) => void;
  /** What stands next to the photo, above the link that changes it. */
  children?: ReactNode;
}

export function AccountPhoto({ profile, onChange, children }: AccountPhotoProps) {
  const [lang] = useLanguage();
  const id = useId();
  const copy = workerContent[lang].profile;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type) || file.size > MAX_IMAGE_FILE_BYTES) {
      setError("photo");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      onChange(await updateUserAvatar(await compressAvatarImage(file)));
    } catch {
      setError("failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={children ? "" : "mb-6"}>
      <div className="flex items-center gap-4">
        <label className="relative shrink-0 cursor-pointer rounded-2xl has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-emerald-700">
          <span className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-emerald-100 text-emerald-800">
            {profile.profileImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- stored as a data URL
              <img src={profile.profileImageUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <Icon name="camera" className="h-8 w-8" />
            )}
          </span>
          <input id={id} type="file" accept="image/jpeg,image/png,image/webp" disabled={saving} onChange={upload} className="sr-only" />
        </label>
        <div className="min-w-0">
          {children}
          <label htmlFor={id} className={`flex h-11 w-fit cursor-pointer items-center ${TEXT_LINK}`}>
            {saving ? copy.saving : copy.photo}
          </label>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {copy.errors[error]}
        </p>
      )}
    </div>
  );
}

export function AccountArea({ profile, onChange }: { profile: UserProfileData; onChange: (profile: UserProfileData) => void }) {
  const [lang] = useLanguage();
  const copy = workerContent[lang].profile;
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<GeoPoint | null>(profile.location);
  const [address, setAddress] = useState(profile.address ?? "");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const save = async () => {
    if (!picked) return;
    setSaving(true);
    setFailed(false);
    try {
      const { latitude, longitude } = picked;
      // Without a street name the coordinates still make a usable label.
      const label = (address.trim() || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`).slice(0, 250);
      onChange(await verifyUserLocation({ address: label, latitude, longitude }));
      setOpen(false);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  // Map controls use high z-index values, "isolate" keeps them under the bottom navigation.
  return (
    <section className="py-4">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-base font-medium">{copy.area}</h3>
          <p className="line-clamp-2 text-base text-ink-soft">{profile.address ?? copy.areaEmpty}</p>
        </div>
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className={`h-12 shrink-0 ${TEXT_LINK}`}>
            {copy.areaEdit}
          </button>
        )}
      </div>
      {open && (
        <div className="isolate mt-4 flex flex-col gap-4">
          <LocationPickerMap
            lang={lang}
            initialLocation={profile.location}
            onSelectLocation={({ latitude, longitude, address: found }) => {
              setPicked({ latitude, longitude });
              setAddress(found ?? "");
            }}
          />
          <Field id="account-address" label={copy.address} value={address} onChange={setAddress} maxLength={250} />
          <FormError message={failed ? copy.errors.failed : null} />
          <button type="button" disabled={!picked || saving} onClick={() => void save()} className={PRIMARY_BUTTON}>
            {saving ? copy.saving : copy.areaSave}
          </button>
        </div>
      )}
    </section>
  );
}

export function AccountEmail({ profile }: { profile: UserProfileData }) {
  const [lang] = useLanguage();
  const copy = workerContent[lang].profile;
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  const send = async () => {
    setStatus("sending");
    try {
      await sendEmailVerificationLink();
      setStatus("sent");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <section className="flex items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <h3 className="text-base font-medium">{copy.email}</h3>
        <p className="truncate text-base text-ink-soft">{profile.email}</p>
        {status === "failed" && (
          <p role="alert" className="text-sm text-red-700">
            {workerContent[lang].notices.failed}
          </p>
        )}
      </div>
      {profile.emailVerified || status === "sent" ? (
        <p role="status" className="max-w-36 text-right text-base text-emerald-800">
          {profile.emailVerified ? copy.emailVerified : copy.emailSent}
        </p>
      ) : (
        <button
          type="button"
          disabled={status === "sending"}
          onClick={() => void send()}
          className={`h-12 shrink-0 disabled:opacity-60 ${TEXT_LINK}`}
        >
          {copy.emailSend}
        </button>
      )}
    </section>
  );
}
