"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { CustomerShell } from "@/components/dashboard/CustomerShell";
import type { SidebarItemKey } from "@/components/dashboard/CustomerSidebar";
import {
  LocationPickerMap,
  type SelectedGeoLocation,
} from "@/components/profile/LocationPickerMap";
import { customerDashboardContent } from "@/data/customerDashboardContent";
import type { Language } from "@/data/landingContent";
import { profileContent } from "@/data/profileContent";
import {
  clearUserSession,
  fetchUserProfile,
  getUserSession,
  saveUserSession,
  sendEmailVerificationLink,
  updateUserAvatar,
  updateUserProfile,
  verifyUserLocation,
  type UserProfileData,
} from "@/lib/api";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024;
const AVATAR_OUTPUT_PX = 256;

function compressAvatarImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const side = Math.min(img.width, img.height);
        const sx = Math.floor((img.width - side) / 2);
        const sy = Math.floor((img.height - side) / 2);
        const canvas = document.createElement("canvas");
        canvas.width = AVATAR_OUTPUT_PX;
        canvas.height = AVATAR_OUTPUT_PX;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_OUTPUT_PX, AVATAR_OUTPUT_PX);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read image"));
    };
    img.src = objectUrl;
  });
}

export default function ProfilePage() {
  const router = useRouter();
  const [lang, setLang] = useState<Language>("bn");
  const [searchQuery, setSearchQuery] = useState("");
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Personal info form state
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [savingPersonal, setSavingPersonal] = useState(false);
  const [personalFeedback, setPersonalFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Email verification state
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSentOnce, setEmailSentOnce] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Location verification state
  const [address, setAddress] = useState("");
  const [selectedCoords, setSelectedCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [savingLocation, setSavingLocation] = useState(false);
  const [locationFeedback, setLocationFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Gate toast when clicking locked sidebar items
  const [gateAlert, setGateAlert] = useState<string | null>(null);

  // Profile avatar upload state
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const dashCopy = customerDashboardContent[lang];
  const copy = profileContent[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const syncSessionFromProfile = (data: UserProfileData) => {
    const existing = getUserSession();
    if (!existing) return;
    saveUserSession({
      ...existing,
      fullName: data.fullName,
      profileCompleted: data.profileCompleted,
      profileCompletionPercentage: data.completionPercentage,
    });
  };

  const applyProfileState = useCallback((data: UserProfileData) => {
    setProfile(data);
    setFullName(data.fullName);
    setPhone(data.phone ?? "");
    setAddress(data.address ?? "");
    setSelectedCoords(data.location);
    syncSessionFromProfile(data);
  }, []);

  const loadProfile = useCallback(async () => {
    const session = getUserSession();
    if (!session) {
      router.replace("/login");
      return;
    }

    try {
      const data = await fetchUserProfile(session.id);
      applyProfileState(data);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : copy.errorTitle);
    } finally {
      setLoading(false);
    }
  }, [router, applyProfileState, copy.errorTitle]);

  useEffect(() => {
    let active = true;
    const session = getUserSession();
    if (!session) {
      router.replace("/login");
      return;
    }

    fetchUserProfile(session.id)
      .then((data) => {
        if (!active) return;
        applyProfileState(data);
        setLoadError(null);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : copy.errorTitle);
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router, applyProfileState, copy.errorTitle]);

  // Refresh automatically when user returns from email verification tab
  useEffect(() => {
    const onFocus = () => {
      const session = getUserSession();
      if (!session) return;
      void fetchUserProfile(session.id)
        .then((data) => {
          setProfile(data);
          syncSessionFromProfile(data);
        })
        .catch(() => undefined);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  const handleSelectNav = (key: SidebarItemKey) => {
    if (key === "profile") return;
    if ((key === "myPosts" || key === "bookings") && !(profile?.profileCompleted ?? false)) {
      setGateAlert(copy.gateNotice);
      return;
    }
    if (key === "labor" || key === "machinery" || key === "services") {
      router.push(`/dashboard?tab=${key}`);
      return;
    }
    router.push("/dashboard");
  };

  const handleAvatarFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !profile) return;

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setAvatarError(copy.avatar.invalidTypeError);
      return;
    }
    if (file.size > MAX_IMAGE_FILE_BYTES) {
      setAvatarError(copy.avatar.tooLargeError);
      return;
    }

    setSavingAvatar(true);
    setAvatarError(null);
    try {
      const dataUrl = await compressAvatarImage(file);
      const updated = await updateUserAvatar(profile.id, dataUrl);
      applyProfileState(updated);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : "Could not upload image.");
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!profile) return;
    setSavingAvatar(true);
    setAvatarError(null);
    try {
      const updated = await updateUserAvatar(profile.id, null);
      applyProfileState(updated);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : "Could not remove image.");
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleLogout = () => {
    clearUserSession();
    router.push("/login");
  };

  const handleSavePersonal = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    setSavingPersonal(true);
    setPersonalFeedback(null);
    try {
      const updated = await updateUserProfile(profile.id, {
        fullName: fullName.trim(),
        phone: phone.trim(),
      });
      applyProfileState(updated);
      setPersonalFeedback({ type: "success", text: copy.personal.savedMsg });
    } catch (err) {
      setPersonalFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update profile.",
      });
    } finally {
      setSavingPersonal(false);
    }
  };

  const handleSendEmailLink = async () => {
    if (!profile) return;

    setSendingEmail(true);
    setEmailFeedback(null);
    try {
      const res = await sendEmailVerificationLink(profile.id);
      setEmailSentOnce(true);
      setEmailFeedback({ type: "success", text: res.message });
    } catch (err) {
      setEmailFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not send verification email.",
      });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleMapSelect = useCallback((loc: SelectedGeoLocation) => {
    setSelectedCoords({ latitude: loc.latitude, longitude: loc.longitude });
    if (loc.address) {
      setAddress(loc.address);
    }
    setLocationFeedback(null);
  }, []);

  const handleVerifyLocation = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    if (!selectedCoords) {
      setLocationFeedback({ type: "error", text: copy.locationCard.pickPinError });
      return;
    }
    if (!address.trim()) {
      setLocationFeedback({ type: "error", text: copy.locationCard.enterAddressError });
      return;
    }

    setSavingLocation(true);
    setLocationFeedback(null);
    try {
      const updated = await verifyUserLocation(profile.id, {
        address: address.trim(),
        latitude: selectedCoords.latitude,
        longitude: selectedCoords.longitude,
      });
      applyProfileState(updated);
      setLocationFeedback({ type: "success", text: copy.locationCard.savedMsg });
    } catch (err) {
      setLocationFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not save location.",
      });
    } finally {
      setSavingLocation(false);
    }
  };

  if (loading) {
    return (
      <div
        className={`flex min-h-screen items-center justify-center bg-[#fafafa] text-slate-500 ${
          lang === "bn" ? "font-bangla-mode" : "font-english-mode"
        }`}
      >
        <div className="flex items-center gap-3 text-sm font-medium">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-900 border-t-transparent" />
          <span>{copy.loading}</span>
        </div>
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div
        className={`flex min-h-screen items-center justify-center bg-[#fafafa] px-4 ${
          lang === "bn" ? "font-bangla-mode" : "font-english-mode"
        }`}
      >
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
          <p className="text-base font-semibold text-slate-900">{copy.errorTitle}</p>
          <p className="mt-1.5 text-sm text-slate-500">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadProfile();
            }}
            className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            {copy.retry}
          </button>
        </div>
      </div>
    );
  }

  const initials = (profile.fullName || "KB")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const missingLabels = profile.checklist
    .filter((item) => !item.completed)
    .map((item) => dashCopy.gateStrip.checklistLabels[item.key]);

  return (
    <CustomerShell
      lang={lang}
      onToggleLang={() => setLang((prev) => (prev === "bn" ? "en" : "bn"))}
      copy={dashCopy}
      activeItem="profile"
      fullName={profile.fullName}
      username={profile.username}
      profileImageUrl={profile.profileImageUrl}
      completionPercentage={profile.completionPercentage}
      unreadNotifications={0}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onSelectNav={handleSelectNav}
      onLogout={handleLogout}
    >
      <div className="space-y-6">
        {/* Minimal Page Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              {copy.pageTitle}
            </h1>
            <span className="text-xs text-slate-400">· {copy.roleNames[profile.role]}</span>
          </div>

          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
          >
            ← {copy.backToDashboard}
          </button>
        </div>

        {gateAlert && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900">
            <span>{gateAlert}</span>
            <button
              type="button"
              onClick={() => setGateAlert(null)}
              className="font-semibold underline"
            >
              OK
            </button>
          </div>
        )}

        {/* Minimal Identity & Progress Bar */}
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200/80 bg-white px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleAvatarFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={savingAvatar}
              title={profile.profileImageUrl ? copy.avatar.changeBtn : copy.avatar.uploadBtn}
              className="group relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 transition-colors hover:ring-slate-400 disabled:opacity-60"
            >
              {profile.profileImageUrl ? (
                <img
                  src={profile.profileImageUrl}
                  alt={profile.fullName}
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <span>{initials}</span>
              )}
              <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-white bg-slate-800 text-white">
                <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                  />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </span>
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h2 className="truncate text-sm font-semibold text-slate-900">{profile.fullName}</h2>
                <span className="text-xs text-slate-400">@{profile.username}</span>
              </div>
              <div className="mt-1 flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={savingAvatar}
                  className="font-medium text-emerald-700 hover:underline disabled:opacity-60"
                >
                  {savingAvatar
                    ? copy.avatar.uploadingBtn
                    : profile.profileImageUrl
                      ? copy.avatar.changeBtn
                      : copy.avatar.uploadBtn}
                </button>
                {profile.profileImageUrl && (
                  <button
                    type="button"
                    onClick={() => void handleRemoveAvatar()}
                    disabled={savingAvatar}
                    className="text-slate-400 hover:text-rose-600 disabled:opacity-60"
                  >
                    {copy.avatar.removeBtn}
                  </button>
                )}
              </div>
              {avatarError && <p className="mt-1 text-xs text-rose-600">{avatarError}</p>}
            </div>
          </div>

          <div className="sm:text-right">
            <div className="flex items-center gap-3 sm:justify-end">
              <div className="h-1.5 w-36 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${profile.completionPercentage}%` }}
                />
              </div>
              <span className="text-xs font-semibold text-slate-700">
                {profile.completionPercentage}%
              </span>
            </div>
            {missingLabels.length > 0 ? (
              <p className="mt-1 text-[11.5px] text-slate-400">
                {dashCopy.gateStrip.remainingPrefix} {missingLabels.join(", ")}
              </p>
            ) : (
              <p className="mt-1 text-[11.5px] font-medium text-emerald-700">
                {copy.completedBadge}
              </p>
            )}
          </div>
        </section>

        {/* Main Two-Column Settings Layout */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Unified Account Settings Card */}
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-white lg:col-span-5 2xl:col-span-4">
            {/* Personal Info */}
            <form onSubmit={handleSavePersonal} className="p-5">
              <h3 className="text-sm font-semibold text-slate-900">{copy.personal.title}</h3>

              <div className="mt-3.5 space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    {copy.personal.fullNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={copy.personal.fullNamePlaceholder}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    {copy.personal.usernameLabel}
                  </label>
                  <input
                    type="text"
                    readOnly
                    disabled
                    value={`@${profile.username}`}
                    className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-400 outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    {copy.personal.phoneLabel}
                  </label>
                  <input
                    type="tel"
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={copy.personal.phonePlaceholder}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400"
                  />
                </div>
              </div>

              {personalFeedback && (
                <p
                  className={`mt-3 text-xs font-medium ${
                    personalFeedback.type === "success" ? "text-emerald-700" : "text-rose-600"
                  }`}
                >
                  {personalFeedback.text}
                </p>
              )}

              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={savingPersonal}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
                >
                  {savingPersonal ? copy.personal.savingBtn : copy.personal.saveBtn}
                </button>
              </div>
            </form>

            {/* Email Verification */}
            <section className="p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900">{copy.emailCard.title}</h3>
                <span
                  className={`text-xs font-medium ${
                    profile.emailVerified ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {profile.emailVerified
                    ? `✓ ${copy.emailCard.verifiedBadge}`
                    : copy.emailCard.unverifiedBadge}
                </span>
              </div>

              <div className="mt-3">
                <input
                  type="email"
                  readOnly
                  disabled
                  value={profile.email}
                  className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-400 outline-none"
                />
              </div>

              {!profile.emailVerified && (
                <>
                  <p className="mt-2.5 text-xs text-slate-500">{copy.emailCard.hint}</p>

                  {emailFeedback && (
                    <p
                      className={`mt-2.5 text-xs font-medium ${
                        emailFeedback.type === "success" ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {emailFeedback.text}
                    </p>
                  )}

                  <div className="mt-3.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSendEmailLink()}
                      disabled={sendingEmail}
                      className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {sendingEmail
                        ? copy.emailCard.sendingBtn
                        : emailSentOnce
                          ? copy.emailCard.resendLinkBtn
                          : copy.emailCard.sendLinkBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => void loadProfile()}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      {copy.emailCard.refreshBtn}
                    </button>
                  </div>
                </>
              )}
            </section>

            {/* NID Verification */}
            <section className="p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900">{copy.nidCard.title}</h3>
                <span
                  className={`text-xs font-medium ${
                    profile.nidVerified ? "text-emerald-700" : "text-slate-400"
                  }`}
                >
                  {profile.nidVerified ? `✓ ${copy.nidCard.verifiedBadge}` : copy.nidCard.pendingBadge}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">{copy.nidCard.desc}</p>
            </section>
          </div>

          {/* Right Column: Map & Address */}
          <form
            onSubmit={handleVerifyLocation}
            className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-5 lg:col-span-7 2xl:col-span-8"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{copy.locationCard.title}</h3>
                <p className="mt-0.5 text-xs text-slate-500">{copy.locationCard.subtitle}</p>
              </div>
              <span
                className={`shrink-0 text-xs font-medium ${
                  profile.addressVerified ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                {profile.addressVerified
                  ? `✓ ${copy.locationCard.verifiedBadge}`
                  : copy.locationCard.unverifiedBadge}
              </span>
            </div>

            <div className="mt-4">
              <LocationPickerMap
                lang={lang}
                initialLocation={profile.location}
                onSelectLocation={handleMapSelect}
              />
            </div>

            <div className="mt-4">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                {copy.locationCard.addressLabel}
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={copy.locationCard.addressPlaceholder}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400"
              />
            </div>

            {locationFeedback && (
              <p
                className={`mt-3 text-xs font-medium ${
                  locationFeedback.type === "success" ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                {locationFeedback.text}
              </p>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                disabled={savingLocation}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
              >
                {savingLocation ? copy.locationCard.verifyingBtn : copy.locationCard.verifyBtn}
              </button>
            </div>
          </form>
        </div>
      </div>
    </CustomerShell>
  );
}
