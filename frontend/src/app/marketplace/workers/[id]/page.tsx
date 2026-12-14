"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { CustomerShell } from "@/components/dashboard/CustomerShell";
import type { SidebarItemKey } from "@/components/dashboard/CustomerSidebar";
import { WorkerCoverageMap } from "@/components/marketplace/WorkerCoverageMap";
import { customerDashboardContent } from "@/data/customerDashboardContent";
import type { Language } from "@/data/landingContent";
import { getDemoLaborFallback, marketplaceContent } from "@/data/marketplaceContent";
import {
  getDemoWorkerProfileFallback,
  resolveFallbackCoordinates,
  workerProfileContent,
} from "@/data/workerProfileContent";
import {
  clearUserSession,
  fetchMarketplace,
  fetchUserProfile,
  fetchWorkerProfile,
  getUserSession,
  type AuthResponse,
  type MarketplaceLaborItem,
  type UserProfileData,
  type WorkerProfileData,
} from "@/lib/api";

type ModalState =
  | { type: "none" }
  | { type: "login_required" }
  | { type: "profile_gate" }
  | { type: "booking_soon" };

function StarRow({ rating, size = "sm" }: { rating: number; size?: "sm" | "md" }) {
  const cls = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          className={`${cls} ${star <= Math.round(rating) ? "text-amber-600" : "text-stone-200"}`}
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
    </span>
  );
}

function formatDateLabel(iso: string | null, lang: Language): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatMemberYear(iso: string | null, lang: Language): string {
  if (!iso) return lang === "bn" ? "২০২৫" : "2025";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return lang === "bn" ? "২০২৫" : "2025";
  return date.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-US", {
    year: "numeric",
  });
}

export default function WorkerProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const workerId = Number(params?.id);

  const [lang, setLang] = useState<Language>("bn");
  const [searchQuery, setSearchQuery] = useState("");
  const [session, setSession] = useState<AuthResponse | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);

  const [resolvedWorker, setResolvedWorker] = useState<{
    workerId: number;
    live: WorkerProfileData | null;
  } | null>(null);
  const [nearbyWorkers, setNearbyWorkers] = useState<MarketplaceLaborItem[]>([]);

  const [estimatedDays, setEstimatedDays] = useState(1);
  const [copied, setCopied] = useState(false);
  const [modal, setModal] = useState<ModalState>({ type: "none" });

  const copy = workerProfileContent[lang];
  const marketCopy = marketplaceContent[lang];
  const dashboardCopy = customerDashboardContent[lang];

  const isValidWorkerId = Number.isFinite(workerId) && workerId > 0;
  const loading = isValidWorkerId && resolvedWorker?.workerId !== workerId;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    let active = true;
    const loadSession = async () => {
      const stored = getUserSession();
      if (!active) return;
      setSession(stored);

      if (stored) {
        try {
          const res = await fetchUserProfile(stored.id);
          if (active) setUserProfile(res);
        } catch {
          // Keep basic session info if profile endpoint is unavailable.
        }
      }
    };

    void loadSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isValidWorkerId) {
      return;
    }

    let active = true;

    fetchWorkerProfile(workerId)
      .then((res) => {
        if (!active) return;
        setResolvedWorker({ workerId, live: res });
      })
      .catch(() => {
        if (!active) return;
        setResolvedWorker({ workerId, live: null });
      });

    fetchMarketplace()
      .then((res) => {
        if (!active) return;
        const list = res.labors.length > 0 ? res.labors : getDemoLaborFallback(lang);
        setNearbyWorkers(list.filter((w) => w.workerId !== workerId).slice(0, 3));
      })
      .catch(() => {
        if (!active) return;
        setNearbyWorkers(
          getDemoLaborFallback(lang)
            .filter((w) => w.workerId !== workerId)
            .slice(0, 3)
        );
      });

    return () => {
      active = false;
    };
  }, [workerId, isValidWorkerId, lang]);

  const worker = useMemo(() => {
    if (!isValidWorkerId) return null;
    if (resolvedWorker?.workerId === workerId && resolvedWorker.live) {
      return resolvedWorker.live;
    }
    return getDemoWorkerProfileFallback(workerId, lang);
  }, [isValidWorkerId, resolvedWorker, workerId, lang]);

  const notFound = !isValidWorkerId || (!loading && !worker);

  const resolvedCoords = useMemo(() => {
    if (!worker) return { latitude: 23.8103, longitude: 90.4125 };
    if (worker.latitude != null && worker.longitude != null) {
      return { latitude: worker.latitude, longitude: worker.longitude };
    }
    return resolveFallbackCoordinates(worker.address);
  }, [worker]);

  const ratingBreakdown = useMemo(() => {
    const counts = [5, 4, 3, 2, 1].map((star) => {
      const count = worker?.reviews.filter((r) => r.rating === star).length ?? 0;
      const pct = worker && worker.totalReviews > 0 ? (count / worker.totalReviews) * 100 : 0;
      return { star, count, pct };
    });
    return counts;
  }, [worker]);

  const handleToggleLang = () => {
    setLang((prev) => (prev === "bn" ? "en" : "bn"));
  };

  const handleBookClick = () => {
    if (!session) {
      setModal({ type: "login_required" });
      return;
    }
    const isCompleted = userProfile?.profileCompleted ?? session.profileCompleted;
    if (!isCompleted) {
      setModal({ type: "profile_gate" });
      return;
    }
    setModal({ type: "booking_soon" });
  };

  const handleCopyLink = async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleSelectNav = (key: SidebarItemKey) => {
    if (key === "dashboard") {
      router.push("/dashboard");
      return;
    }
    if (key === "labor") {
      router.push("/marketplace?tab=labor");
      return;
    }
    if (key === "machinery") {
      router.push("/marketplace?tab=equipment");
      return;
    }
    if (key === "services") {
      router.push("/dashboard?tab=services");
      return;
    }
    if (key === "profile") {
      router.push("/profile");
      return;
    }
    router.push("/dashboard");
  };

  const handleLogout = () => {
    clearUserSession();
    setSession(null);
    setUserProfile(null);
  };

  const pageContent = loading ? (
    <div className="flex min-h-[55vh] items-center justify-center text-sm font-medium text-slate-500">
      <span className="mr-3 h-4 w-4 animate-spin rounded-full border-2 border-emerald-700 border-t-transparent" />
      <span>{copy.loading}</span>
    </div>
  ) : notFound || !worker ? (
    <div className="mx-auto my-12 max-w-md rounded-xl border border-stone-200 bg-white p-8 text-center">
      <p className="font-mono text-xs uppercase tracking-widest text-stone-400">404</p>
      <h1 className="mt-2 text-lg font-bold text-slate-900">{copy.notFoundTitle}</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-500">{copy.notFoundDesc}</p>
      <Link
        href="/marketplace?tab=labor"
        className="mt-6 inline-flex items-center rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
      >
        ← {copy.backButton}
      </Link>
    </div>
  ) : (
    (() => {
      const initials = worker.fullName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("");

      const isAvailable = worker.availabilityStatus === "AVAILABLE";
      const isBooked = worker.availabilityStatus === "BOOKED";
      const statusText = isAvailable
        ? copy.status.available
        : isBooked
          ? copy.status.booked
          : copy.status.unavailable;
      const statusDotClass = isAvailable
        ? "bg-emerald-600"
        : isBooked
          ? "bg-amber-500"
          : "bg-stone-400";

      const dailyWage = Number(worker.expectedDailyWage);
      const estimatedTotal = dailyWage * estimatedDays;
      const memberYear = formatMemberYear(worker.memberSince, lang);

      return (
        <div className="pb-24 lg:pb-10">
          {/* Top Breadcrumb & Dossier Reference Strip */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-stone-200/90 pb-3.5">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-xs font-medium text-slate-500"
            >
              <Link
                href="/marketplace?tab=labor"
                className="inline-flex items-center gap-1.5 text-slate-700 transition-colors hover:text-emerald-700"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
                <span>{copy.backToMarketplace}</span>
              </Link>
              <span className="text-stone-300">/</span>
              <span>{copy.breadcrumbLabor}</span>
              <span className="text-stone-300">/</span>
              <span className="truncate font-semibold text-slate-900">{worker.fullName}</span>
            </nav>

            <div className="flex items-center gap-3">
              <span className="font-mono text-[11.5px] tracking-wide text-stone-500">
                {copy.dossierLabel} #KB-{worker.workerId}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex items-center gap-1.5 rounded-md border border-stone-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-600 transition-colors hover:border-stone-300 hover:text-slate-900"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                <span>{copied ? copy.linkCopied : copy.shareProfile}</span>
              </button>
            </div>
          </div>

          {/* Main Asymmetric 12-Column Dossier Layout */}
          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
            {/* LEFT / MAIN COLUMN */}
            <div className="space-y-6 lg:col-span-8">
              {/* 1. Craftsman Masthead Sheet */}
              <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-7">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                  <div className="shrink-0">
                    {worker.profileImageUrl ? (
                      <img
                        src={worker.profileImageUrl}
                        alt={worker.fullName}
                        className="h-22 w-22 rounded-xl border border-stone-200 object-cover sm:h-24 sm:w-24"
                      />
                    ) : (
                      <div className="flex h-22 w-22 items-center justify-center rounded-xl border border-stone-800 bg-slate-900 text-xl font-bold tracking-wider text-stone-50 sm:h-24 sm:w-24">
                        {initials}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-[0.07em] text-emerald-800">
                        {worker.occupation}
                      </p>

                      <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                        <span className={`h-2 w-2 rounded-full ${statusDotClass}`} />
                        <span>{statusText}</span>
                      </span>
                    </div>

                    <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-[30px] sm:leading-tight">
                      {worker.fullName}
                    </h1>

                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <svg className="h-4 w-4 text-stone-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span>{worker.address || "Bangladesh"}</span>
                      </span>
                      <span className="text-stone-300">·</span>
                      <span className="font-mono text-xs text-stone-500">@{worker.username}</span>
                    </p>
                  </div>
                </div>

                {/* Verification Ledger Strip */}
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-stone-200/80 pt-4 text-xs">
                  <span
                    className={`inline-flex items-center gap-1.5 font-medium ${
                      worker.nidVerified ? "text-emerald-800" : "text-stone-400"
                    }`}
                  >
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    <span>
                      {worker.nidVerified
                        ? copy.verification.nidVerified
                        : copy.verification.nidPending}
                    </span>
                  </span>

                  {worker.addressVerified && (
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <svg className="h-3.5 w-3.5 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      <span>{copy.verification.addressVerified}</span>
                    </span>
                  )}

                  {worker.phoneVerified && (
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <svg className="h-3.5 w-3.5 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      <span>{copy.verification.phoneVerified}</span>
                    </span>
                  )}

                  <span className="text-stone-500 sm:ml-auto">
                    {copy.verification.memberSincePrefix} {memberYear}
                  </span>
                </div>

                {/* 4-Cell Printed Fact Grid */}
                <div className="mt-4 grid grid-cols-2 divide-y divide-stone-200 border-t border-stone-200/80 pt-4 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                  <div className="pb-3 sm:pb-0 sm:pr-4">
                    <p className="text-[11.5px] font-medium text-stone-500">
                      {copy.metrics.experienceLabel}
                    </p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
                      {worker.experienceYears}{" "}
                      <span className="text-xs font-normal text-stone-500">
                        {copy.metrics.experienceUnit}
                      </span>
                    </p>
                  </div>

                  <div className="pb-3 pl-4 sm:px-4 sm:pb-0">
                    <p className="text-[11.5px] font-medium text-stone-500">
                      {copy.metrics.completedLabel}
                    </p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
                      {worker.completedJobsCount}{" "}
                      <span className="text-xs font-normal text-stone-500">
                        {copy.metrics.completedUnit}
                      </span>
                    </p>
                  </div>

                  <div className="pt-3 sm:px-4 sm:pt-0">
                    <p className="text-[11.5px] font-medium text-stone-500">
                      {copy.metrics.ratingLabel}
                    </p>
                    <p className="mt-1 flex items-baseline gap-1.5 text-lg font-bold tabular-nums text-slate-900">
                      {worker.totalReviews > 0 ? (
                        <>
                          <span>{worker.averageRating.toFixed(1)}</span>
                          <span className="text-xs font-medium text-amber-600">★</span>
                        </>
                      ) : (
                        <span className="text-sm font-semibold text-emerald-800">
                          {copy.metrics.ratingNoReviews}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="pl-4 pt-3 sm:pl-4 sm:pt-0">
                    <p className="text-[11.5px] font-medium text-stone-500">
                      {copy.metrics.radiusLabel}
                    </p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
                      {Number(worker.serviceRadiusKm)}{" "}
                      <span className="text-xs font-normal text-stone-500">
                        {copy.metrics.kmUnit}
                      </span>
                    </p>
                  </div>
                </div>
              </section>

              {/* 2. Craftsman's Note / Bio */}
              <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-7">
                <h2 className="text-sm font-bold uppercase tracking-[0.05em] text-slate-900">
                  {copy.sections.bioTitle}
                </h2>
                <blockquote className="mt-3.5 max-w-[65ch] border-l-2 border-emerald-700 pl-4 text-[15px] leading-relaxed text-slate-700">
                  {worker.bio?.trim() ? worker.bio : copy.sections.bioFallback}
                </blockquote>
              </section>

              {/* 3. Trades & Transparent Rate Sheet */}
              <section className="overflow-hidden rounded-xl border border-stone-200 bg-white">
                <div className="border-b border-stone-200 px-5 py-4 sm:px-7">
                  <h2 className="text-sm font-bold uppercase tracking-[0.05em] text-slate-900">
                    {copy.sections.skillsTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-stone-500">{copy.sections.skillsSubtitle}</p>
                </div>

                <div className="flex items-center justify-between bg-stone-50/80 px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-stone-500 sm:px-7">
                  <span>{worker.occupation}</span>
                  <span>{copy.sections.rateColumn}</span>
                </div>

                <div className="divide-y divide-stone-200/80">
                  {(worker.skills.length > 0
                    ? worker.skills
                    : [{ name: worker.occupation, description: null }]
                  ).map((skill) => (
                    <div
                      key={skill.name}
                      className="flex items-start justify-between gap-4 px-5 py-4 sm:px-7"
                    >
                      <div className="min-w-0">
                        <p className="text-[14.5px] font-semibold text-slate-900">{skill.name}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-stone-500">
                          {skill.description?.trim()
                            ? skill.description
                            : copy.sections.defaultSkillDesc}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="text-sm font-bold tabular-nums text-slate-900">
                          ৳{dailyWage.toLocaleString()}
                        </span>
                        <span className="block text-[11px] text-stone-400">{copy.slip.perDay}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 4. Service Territory & Coverage Map */}
              <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-7">
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-[0.05em] text-slate-900">
                      {copy.sections.territoryTitle}
                    </h2>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {copy.sections.territorySubtitle}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-medium text-emerald-800">
                    {worker.address || "Dhaka"} · {Number(worker.serviceRadiusKm)}{" "}
                    {copy.metrics.kmUnit}
                  </span>
                </div>

                <WorkerCoverageMap
                  latitude={resolvedCoords.latitude}
                  longitude={resolvedCoords.longitude}
                  radiusKm={Number(worker.serviceRadiusKm)}
                  addressLabel={worker.address || "Bangladesh"}
                  streetLabel={copy.sections.mapStreet}
                  satelliteLabel={copy.sections.mapSatellite}
                />
              </section>

              {/* 5. Verified Client Reviews */}
              <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-7">
                <h2 className="text-sm font-bold uppercase tracking-[0.05em] text-slate-900">
                  {copy.sections.reviewsTitle}
                </h2>

                {worker.totalReviews === 0 ? (
                  <div className="mt-4 rounded-lg border border-dashed border-stone-200 bg-stone-50/60 px-5 py-8 text-center">
                    <p className="text-sm font-semibold text-slate-800">
                      {copy.sections.reviewsEmptyTitle}
                    </p>
                    <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-stone-500">
                      {copy.sections.reviewsEmptyDesc}
                    </p>
                  </div>
                ) : (
                  <div className="mt-5 space-y-6">
                    {/* Rating Summary & Histogram */}
                    <div className="grid grid-cols-1 gap-5 border-b border-stone-200/80 pb-6 sm:grid-cols-12 sm:items-center">
                      <div className="sm:col-span-4">
                        <div className="flex items-baseline gap-2">
                          <span className="text-4xl font-extrabold tracking-tight tabular-nums text-slate-900">
                            {worker.averageRating.toFixed(1)}
                          </span>
                          <span className="text-xs text-stone-500">{copy.sections.outOfFive}</span>
                        </div>
                        <div className="mt-1.5">
                          <StarRow rating={worker.averageRating} size="md" />
                        </div>
                        <p className="mt-1.5 text-xs text-stone-500">
                          {worker.totalReviews} {copy.sections.reviewsCountSuffix}
                        </p>
                      </div>

                      <div className="space-y-1.5 sm:col-span-8">
                        {ratingBreakdown.map((row) => (
                          <div key={row.star} className="flex items-center gap-3 text-xs">
                            <span className="w-7 shrink-0 font-mono text-stone-600">
                              {row.star}★
                            </span>
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100">
                              <div
                                className="h-full rounded-full bg-amber-600"
                                style={{ width: `${row.pct}%` }}
                              />
                            </div>
                            <span className="w-6 shrink-0 text-right tabular-nums text-stone-500">
                              {row.count}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Individual Reviews */}
                    <div className="divide-y divide-stone-200/80">
                      {worker.reviews.map((rev) => (
                        <article key={rev.id} className="py-4 first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="text-sm font-semibold text-slate-900">
                                {rev.reviewerName}
                              </span>
                              <StarRow rating={rev.rating} />
                            </div>
                            <span className="text-xs text-stone-400">
                              {formatDateLabel(rev.createdAt, lang)}
                            </span>
                          </div>
                          {rev.comment && (
                            <p className="mt-2 text-[13.5px] leading-relaxed text-slate-700">
                              {rev.comment}
                            </p>
                          )}
                        </article>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            </div>

            {/* RIGHT / STICKY WORK ORDER & WAGE SLIP */}
            <aside className="lg:sticky lg:top-24 lg:col-span-4">
              <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
                <div className="h-[3px] bg-emerald-700" />

                <div className="p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-bold uppercase tracking-[0.07em] text-stone-500">
                      {copy.slip.title}
                    </h2>
                    <span className="font-mono text-[11px] text-stone-400">
                      #KB-{worker.workerId}
                    </span>
                  </div>

                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="text-3xl font-extrabold tracking-tight tabular-nums text-slate-900">
                      ৳{dailyWage.toLocaleString()}
                    </span>
                    <span className="text-sm font-medium text-stone-500">{copy.slip.perDay}</span>
                  </div>
                  <p className="mt-1 text-xs text-stone-500">{copy.slip.dailyRateLabel}</p>

                  {/* Interactive Duration Estimator */}
                  <div className="mt-5 rounded-lg border border-stone-200 bg-stone-50/70 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-700">
                        {copy.slip.durationLabel}
                      </span>
                      <div className="inline-flex items-center rounded-md border border-stone-200 bg-white">
                        <button
                          type="button"
                          onClick={() => setEstimatedDays((d) => Math.max(1, d - 1))}
                          className="px-2.5 py-1 text-sm font-semibold text-slate-600 hover:bg-stone-50 hover:text-slate-900"
                          aria-label="Decrease days"
                        >
                          -
                        </button>
                        <span className="min-w-[54px] px-2 text-center text-xs font-bold tabular-nums text-slate-900">
                          {estimatedDays}{" "}
                          {estimatedDays === 1 ? copy.slip.daySingular : copy.slip.dayPlural}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEstimatedDays((d) => Math.min(30, d + 1))}
                          className="px-2.5 py-1 text-sm font-semibold text-slate-600 hover:bg-stone-50 hover:text-slate-900"
                          aria-label="Increase days"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-stone-200/80 pt-2.5">
                      <span className="text-xs text-stone-500">
                        {copy.slip.estimatedTotalLabel}
                      </span>
                      <span className="text-base font-extrabold tabular-nums text-slate-900">
                        ৳{estimatedTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleBookClick}
                    className="mt-5 w-full rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
                  >
                    {copy.slip.bookAction}
                  </button>

                  <p className="mt-2.5 text-center text-[11.5px] text-stone-500">
                    {isAvailable
                      ? copy.slip.availabilityNoteAvailable
                      : copy.slip.availabilityNoteBooked}
                  </p>

                  {/* Printed Receipt Guarantees */}
                  <ul className="mt-5 space-y-2.5 border-t border-dashed border-stone-200 pt-4 text-xs text-slate-600">
                    {copy.slip.guarantees.map((line) => (
                      <li key={line} className="flex items-start gap-2">
                        <svg
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2.4}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </aside>
          </div>

          {/* Nearby Sibling Workers */}
          {nearbyWorkers.length > 0 && (
            <section className="mt-10 border-t border-stone-200/90 pt-8">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-[0.05em] text-slate-900">
                  {copy.sections.nearbyTitle}
                </h2>
                <Link
                  href="/marketplace?tab=labor"
                  className="text-xs font-semibold text-emerald-800 hover:underline"
                >
                  {copy.sections.nearbyViewAll} →
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {nearbyWorkers.map((sib) => (
                  <Link
                    key={sib.workerId}
                    href={`/marketplace/workers/${sib.workerId}`}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-4 transition-colors hover:border-emerald-600/60"
                  >
                    <div className="min-w-0">
                      <p className="text-[11.5px] font-semibold text-emerald-800">
                        {sib.occupation}
                      </p>
                      <p className="truncate text-sm font-bold text-slate-900 group-hover:text-emerald-800">
                        {sib.fullName}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-stone-500">
                        {sib.address || "Bangladesh"} · {sib.experienceYears}{" "}
                        {copy.metrics.experienceUnit}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-extrabold tabular-nums text-slate-900">
                        ৳{Number(sib.expectedDailyWage).toLocaleString()}
                      </p>
                      <p className="text-[11px] text-stone-400">{copy.slip.perDay}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Mobile Sticky Booking Bar */}
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 px-4 py-3 backdrop-blur-xs lg:hidden">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
              <div>
                <span className="text-lg font-extrabold tabular-nums text-slate-900">
                  ৳{dailyWage.toLocaleString()}
                </span>
                <span className="ml-1 text-xs text-stone-500">{copy.slip.perDay}</span>
                <p className="text-[11px] text-stone-500">{copy.slip.directWageNote}</p>
              </div>

              <button
                type="button"
                onClick={handleBookClick}
                className="shrink-0 rounded-lg bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                {copy.slip.bookAction}
              </button>
            </div>
          </div>
        </div>
      );
    })()
  );

  const modalDialog = modal.type !== "none" && (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-xs"
      onClick={() => setModal({ type: "none" })}
    >
      <div
        className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {modal.type === "login_required" && (
          <>
            <h3 className="text-lg font-bold text-slate-900">{marketCopy.modals.loginTitle}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {marketCopy.modals.loginDesc}
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setModal({ type: "none" })}
                className="rounded-lg border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-stone-50"
              >
                {marketCopy.modals.close}
              </button>
              <Link
                href="/signup"
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                {marketCopy.modals.signupAction}
              </Link>
              <Link
                href="/login"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                {marketCopy.modals.loginAction}
              </Link>
            </div>
          </>
        )}

        {modal.type === "profile_gate" && (
          <>
            <h3 className="text-lg font-bold text-slate-900">
              {marketCopy.modals.profileGateTitle}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {marketCopy.modals.profileGateDesc}
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setModal({ type: "none" })}
                className="rounded-lg border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-stone-50"
              >
                {marketCopy.modals.close}
              </button>
              <button
                type="button"
                onClick={() => router.push("/profile")}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {marketCopy.modals.profileGateAction}
              </button>
            </div>
          </>
        )}

        {modal.type === "booking_soon" && (
          <>
            <h3 className="text-lg font-bold text-slate-900">
              {marketCopy.modals.bookingSoonTitle}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {marketCopy.modals.bookingSoonDesc}
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setModal({ type: "none" })}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {marketCopy.modals.close}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );

  if (session) {
    return (
      <CustomerShell
        lang={lang}
        onToggleLang={handleToggleLang}
        copy={dashboardCopy}
        activeItem="labor"
        fullName={userProfile?.fullName ?? session.fullName}
        username={userProfile?.username ?? session.username}
        profileImageUrl={userProfile?.profileImageUrl}
        completionPercentage={
          userProfile?.completionPercentage ?? session.profileCompletionPercentage
        }
        unreadNotifications={0}
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
        }}
        onSelectNav={handleSelectNav}
        onLogout={handleLogout}
      >
        {pageContent}
        {modalDialog}
      </CustomerShell>
    );
  }

  return (
    <div
      className={`flex min-h-screen flex-col bg-[#f7f6f2] text-slate-900 ${
        lang === "bn" ? "font-bangla-mode" : "font-english-mode"
      }`}
    >
      <Navbar lang={lang} onToggleLang={handleToggleLang} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {pageContent}
      </main>

      {modalDialog}
    </div>
  );
}
