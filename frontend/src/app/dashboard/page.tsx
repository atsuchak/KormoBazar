"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CustomerShell } from "@/components/dashboard/CustomerShell";
import type { SidebarItemKey } from "@/components/dashboard/CustomerSidebar";
import {
  SAMPLE_MARKETPLACE_ITEMS,
  customerDashboardContent,
} from "@/data/customerDashboardContent";
import type { Language } from "@/data/landingContent";
import {
  clearUserSession,
  fetchCustomerDashboard,
  getUserSession,
  type CustomerDashboardData,
} from "@/lib/api";

type MarketplaceFilter = "ALL" | "LABOR" | "MACHINERY" | "SERVICE";

interface UnifiedListingCard {
  id: string;
  kind: "LABOR" | "MACHINERY" | "SERVICE";
  title: string;
  roleOrCategory: string;
  meta: string;
  location: string;
  priceAmount: string;
  priceUnit: string;
  specs: string[];
  available: boolean;
  verified: boolean;
  isSample: boolean;
}

type ModalState =
  | { type: "none" }
  | { type: "gate" }
  | { type: "profile_next" }
  | { type: "subpage_soon" }
  | { type: "details"; item: UnifiedListingCard };

function CustomerDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [lang, setLang] = useState<Language>("bn");
  const [searchQuery, setSearchQuery] = useState("");
  const [data, setData] = useState<CustomerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>({ type: "none" });

  const tabParam = searchParams.get("tab");
  const activeNav: SidebarItemKey =
    tabParam === "labor" || tabParam === "machinery" || tabParam === "services"
      ? tabParam
      : "dashboard";
  const filter: MarketplaceFilter =
    tabParam === "labor"
      ? "LABOR"
      : tabParam === "machinery"
        ? "MACHINERY"
        : tabParam === "services"
          ? "SERVICE"
          : "ALL";

  const copy = customerDashboardContent[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const loadDashboard = useCallback(async () => {
    const session = getUserSession();
    if (!session) {
      router.replace("/login");
      return;
    }

    try {
      const res = await fetchCustomerDashboard(session.id);
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.errorTitle);
    } finally {
      setLoading(false);
    }
  }, [router, copy.errorTitle]);

  useEffect(() => {
    let active = true;
    const session = getUserSession();
    if (!session) {
      router.replace("/login");
      return;
    }

    fetchCustomerDashboard(session.id)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : copy.errorTitle);
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router, copy.errorTitle]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    void loadDashboard();
  };

  const handleToggleLang = () => {
    setLang((prev) => (prev === "bn" ? "en" : "bn"));
  };

  const handleLogout = () => {
    clearUserSession();
    router.push("/login");
  };

  const profile = data?.profile;
  const stats = data?.stats;
  const profileCompleted = profile?.profileCompleted ?? false;
  const completionPercentage = profile?.completionPercentage ?? 0;
  const hasVerifiedLocation =
    profile?.checklist.find((item) => item.key === "address_verified")?.completed ?? false;

  const handleSelectNav = (key: SidebarItemKey) => {
    if (key === "dashboard") {
      router.replace("/dashboard", { scroll: false });
      return;
    }
    if (key === "labor" || key === "machinery" || key === "services") {
      router.replace(`/dashboard?tab=${key}`, { scroll: false });
      return;
    }
    if (key === "profile") {
      router.push("/profile");
      return;
    }
    if (!profileCompleted) {
      setModal({ type: "gate" });
      return;
    }
    setModal({ type: "subpage_soon" });
  };

  const handleSelectFilter = (nextFilter: MarketplaceFilter) => {
    if (nextFilter === "ALL") {
      router.replace("/dashboard", { scroll: false });
      return;
    }
    const tabMap: Record<Exclude<MarketplaceFilter, "ALL">, string> = {
      LABOR: "labor",
      MACHINERY: "machinery",
      SERVICE: "services",
    };
    router.replace(`/dashboard?tab=${tabMap[nextFilter]}`, { scroll: false });
  };

  const handleGatedAction = () => {
    if (!profileCompleted) {
      setModal({ type: "gate" });
      return;
    }
    setModal({ type: "subpage_soon" });
  };

  const listings = useMemo<UnifiedListingCard[]>(() => {
    const liveWorkers = data?.marketplacePreview.workers ?? [];
    const liveMachines = data?.marketplacePreview.machines ?? [];
    const liveServices = data?.marketplacePreview.services ?? [];
    const hasLiveListings =
      liveWorkers.length > 0 || liveMachines.length > 0 || liveServices.length > 0;

    if (!hasLiveListings) {
      return SAMPLE_MARKETPLACE_ITEMS.map((item) => ({
        id: item.id,
        kind: item.kind,
        title: lang === "bn" ? item.titleBn : item.titleEn,
        roleOrCategory: lang === "bn" ? item.roleOrCategoryBn : item.roleOrCategoryEn,
        meta: lang === "bn" ? item.metaBn : item.metaEn,
        location: lang === "bn" ? item.locationBn : item.locationEn,
        priceAmount: item.priceAmount,
        priceUnit: lang === "bn" ? item.priceUnitBn : item.priceUnitEn,
        specs: lang === "bn" ? item.specsBn : item.specsEn,
        available: true,
        verified: item.verified,
        isSample: true,
      }));
    }

    const mappedWorkers: UnifiedListingCard[] = liveWorkers.map((w) => ({
      id: `worker-${w.workerId}`,
      kind: "LABOR",
      title: w.fullName,
      roleOrCategory: w.skills || copy.marketplace.kindBadges.LABOR,
      meta: `${w.experienceYears} ${copy.marketplace.experienceYears}`,
      location: w.address || (lang === "bn" ? "বাংলাদেশ" : "Bangladesh"),
      priceAmount: `৳${Number(w.expectedDailyWage).toLocaleString()}`,
      priceUnit: copy.marketplace.perDay,
      specs: w.skills
        ? w.skills.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 2)
        : [],
      available: w.availabilityStatus === "AVAILABLE",
      verified: w.nidVerified,
      isSample: false,
    }));

    const mappedMachines: UnifiedListingCard[] = liveMachines.map((m) => {
      const priceAmount = m.hourlyRate
        ? `৳${Number(m.hourlyRate).toLocaleString()}`
        : m.dailyRate
          ? `৳${Number(m.dailyRate).toLocaleString()}`
          : m.weeklyRate
            ? `৳${Number(m.weeklyRate).toLocaleString()}`
            : copy.marketplace.fixedRate;
      const priceUnit = m.hourlyRate
        ? copy.marketplace.perHour
        : m.dailyRate
          ? copy.marketplace.perDay
          : m.weeklyRate
            ? copy.marketplace.perWeek
            : "";
      const specs: string[] = [];
      if (m.operatorIncluded) specs.push(copy.marketplace.operatorIncluded);
      if (m.deliveryAvailable) specs.push(copy.marketplace.deliveryAvailable);

      return {
        id: `machine-${m.id}`,
        kind: "MACHINERY",
        title: m.name,
        roleOrCategory: m.categoryName,
        meta: m.ownerName,
        location: m.deliveryAvailable
          ? copy.marketplace.deliveryAvailable
          : lang === "bn"
            ? "পিকআপ"
            : "Pickup",
        priceAmount,
        priceUnit,
        specs,
        available: m.status === "AVAILABLE",
        verified: true,
        isSample: false,
      };
    });

    const mappedServices: UnifiedListingCard[] = liveServices.map((s) => {
      const unitSuffix =
        s.priceUnit === "HOURLY"
          ? copy.marketplace.perHour
          : s.priceUnit === "DAILY"
            ? copy.marketplace.perDay
            : copy.marketplace.fromPrice;
      return {
        id: `service-${s.id}`,
        kind: "SERVICE",
        title: s.title,
        roleOrCategory: s.categoryName,
        meta: s.providerName,
        location: lang === "bn" ? "হোম ভিজিট" : "Home Visit",
        priceAmount: `৳${Number(s.basePrice).toLocaleString()}`,
        priceUnit: unitSuffix,
        specs: [s.categoryName],
        available: s.availabilityStatus === "AVAILABLE",
        verified: true,
        isSample: false,
      };
    });

    return [...mappedWorkers, ...mappedMachines, ...mappedServices];
  }, [data, lang, copy]);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return listings.filter((item) => {
      if (filter !== "ALL" && item.kind !== filter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.roleOrCategory.toLowerCase().includes(q) ||
        item.meta.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      );
    });
  }, [listings, filter, searchQuery]);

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

  if (error || !data || !profile || !stats) {
    return (
      <div
        className={`flex min-h-screen items-center justify-center bg-[#fafafa] px-4 ${
          lang === "bn" ? "font-bangla-mode" : "font-english-mode"
        }`}
      >
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
          <p className="text-base font-semibold text-slate-900">{copy.errorTitle}</p>
          <p className="mt-1.5 text-sm text-slate-500">{error}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            {copy.retry}
          </button>
        </div>
      </div>
    );
  }

  const missingChecklist = profile.checklist.filter((item) => !item.completed);
  const remainingNames = missingChecklist
    .map((item) => copy.gateStrip.checklistLabels[item.key])
    .join(", ");

  return (
    <CustomerShell
      lang={lang}
      onToggleLang={handleToggleLang}
      copy={copy}
      activeItem={activeNav}
      fullName={profile.fullName}
      username={profile.username}
      profileImageUrl={profile.profileImageUrl}
      completionPercentage={completionPercentage}
      unreadNotifications={stats.unreadNotificationsCount}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onSelectNav={handleSelectNav}
      onLogout={handleLogout}
    >
      <div className="space-y-6">
        {/* Header Row */}
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              {copy.roleLabel}
            </p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
              {copy.topbar.greeting}, {profile.fullName}
            </h1>
          </div>

          <button
            type="button"
            onClick={handleGatedAction}
            title={!profileCompleted ? copy.quickActions.lockedHint : undefined}
            className={`inline-flex items-center gap-2 self-start rounded-xl px-4 py-2.5 text-sm font-semibold shadow-xs transition-all sm:self-auto ${
              profileCompleted
                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                : "border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100"
            }`}
          >
            {!profileCompleted && (
              <svg className="h-4 w-4 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            )}
            <span>+ {copy.quickActions.postJob}</span>
          </button>
        </section>

        {/* Sleek Single-Line Profile Completion Strip */}
        {completionPercentage < 100 && (
          <section className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200/80 bg-white px-5 py-4 shadow-2xs sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-100 sm:w-44">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                    style={{ width: `${completionPercentage}%` }}
                  />
                </div>
                <span className="text-sm font-bold text-slate-900">
                  {completionPercentage}% {copy.gateStrip.completedSuffix}
                </span>
              </div>
              {remainingNames && (
                <p className="text-[13.5px] text-slate-500">
                  <span className="font-semibold text-slate-700">{copy.gateStrip.remainingPrefix}</span>{" "}
                  {remainingNames}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setModal({ type: "gate" })}
              className="shrink-0 self-start rounded-xl bg-slate-900 px-4 py-2 text-[13.5px] font-semibold text-white shadow-xs transition-colors hover:bg-slate-800 sm:self-center"
            >
              {copy.gateStrip.ctaButton} →
            </button>
          </section>
        )}

        {/* Unified Metric Bar with Distinct Accents */}
        <section className="grid grid-cols-2 divide-y divide-slate-200/80 rounded-2xl border border-slate-200/90 bg-white shadow-2xs sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="px-6 py-4">
            <div className="flex items-center gap-2 text-[13px] font-medium text-slate-500">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>{copy.stats.activeBookings}</span>
            </div>
            <p className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900">
              {stats.activeBookingsCount}
            </p>
          </div>
          <div className="px-6 py-4">
            <div className="flex items-center gap-2 text-[13px] font-medium text-slate-500">
              <span className="h-2 w-2 rounded-full bg-sky-500" />
              <span>{copy.stats.completedJobs}</span>
            </div>
            <p className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900">
              {stats.completedJobsCount}
            </p>
          </div>
          <div className="px-6 py-4">
            <div className="flex items-center gap-2 text-[13px] font-medium text-slate-500">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              <span>{copy.stats.totalPosts}</span>
            </div>
            <p className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900">
              {stats.totalPostsCount}
            </p>
          </div>
          <div className="px-6 py-4">
            <div className="flex items-center gap-2 text-[13px] font-medium text-slate-500">
              <span className="h-2 w-2 rounded-full bg-slate-800" />
              <span>{copy.stats.escrowHeld}</span>
            </div>
            <p className="mt-1.5 text-3xl font-extrabold tracking-tight text-slate-900">
              ৳{Number(stats.escrowHeldAmount).toLocaleString()}
            </p>
          </div>
        </section>

        {/* Fluid Asymmetric Workspace (Scales cleanly on 14" to 22"+ displays) */}
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
          {/* Marketplace Feed */}
          <section className="space-y-5 lg:col-span-8 xl:col-span-9">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <h2 className="text-lg font-bold text-slate-900">
                {hasVerifiedLocation
                  ? copy.marketplace.nearbyTitle
                  : copy.marketplace.generalTitle}
              </h2>

              <div className="inline-flex rounded-xl bg-slate-200/70 p-1 text-[13.5px]">
                {(
                  [
                    ["ALL", copy.marketplace.tabs.all],
                    ["LABOR", copy.marketplace.tabs.labor],
                    ["MACHINERY", copy.marketplace.tabs.machinery],
                    ["SERVICE", copy.marketplace.tabs.services],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectFilter(key)}
                    className={`rounded-lg px-3.5 py-1.5 whitespace-nowrap transition-all ${
                      filter === key
                        ? "bg-white font-semibold text-slate-900 shadow-xs"
                        : "font-medium text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Logical Nearby Location Prompt when location is not set */}
            {!hasVerifiedLocation && (
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-sky-200/80 bg-sky-50/70 px-4 py-3.5 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </span>
                  <div>
                    <p className="text-[13.5px] font-bold text-slate-900">
                      {copy.marketplace.locationNoticeTitle}
                    </p>
                    <p className="mt-0.5 text-[13px] text-slate-600">
                      {copy.marketplace.locationNoticeDesc}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => router.push("/profile")}
                  className="shrink-0 self-start rounded-lg border border-sky-300 bg-white px-3.5 py-1.5 text-[13px] font-semibold text-sky-800 shadow-2xs transition-colors hover:bg-sky-100/60 sm:self-center"
                >
                  {copy.marketplace.locationNoticeCta}
                </button>
              </div>
            )}

            {filteredListings.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
                {copy.marketplace.emptySearch}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
                {filteredListings.map((item) => {
                  const initials = item.title
                    .split(" ")
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((p) => p[0])
                    .join("");

                  return (
                    <article
                      key={item.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition-all hover:border-slate-300 hover:shadow-sm"
                    >
                      {/* Distinct Top Identity Row per Domain */}
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            {item.kind === "LABOR" && (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-800">
                                {initials}
                              </div>
                            )}
                            {item.kind === "MACHINERY" && (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
                                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                              </div>
                            )}
                            {item.kind === "SERVICE" && (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700">
                                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                                </svg>
                              </div>
                            )}

                            <div>
                              <span
                                className={`inline-block text-[11px] font-semibold uppercase tracking-wide ${
                                  item.kind === "LABOR"
                                    ? "text-emerald-700"
                                    : item.kind === "MACHINERY"
                                      ? "text-amber-700"
                                      : "text-sky-700"
                                }`}
                              >
                                {copy.marketplace.kindBadges[item.kind]}
                              </span>
                              <h3 className="text-base font-bold leading-snug text-slate-900">
                                {item.title}
                              </h3>
                            </div>
                          </div>

                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                              item.available
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {item.available ? copy.marketplace.available : copy.marketplace.booked}
                          </span>
                        </div>

                        {/* Scannable Primary Sub-info */}
                        <p className="mt-3 text-[13.5px] font-semibold text-slate-700">
                          {item.roleOrCategory}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.meta} · {item.location}
                        </p>

                        {/* Domain-specific visual cue: Machinery gets crisp spec chips; Labor shows verified check */}
                        {item.kind === "MACHINERY" && item.specs.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {item.specs.map((spec) => (
                              <span
                                key={spec}
                                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700"
                              >
                                {spec}
                              </span>
                            ))}
                          </div>
                        )}

                        {item.kind !== "MACHINERY" && item.verified && (
                          <p className="mt-2.5 text-xs font-medium text-slate-500">
                            ✓ {copy.marketplace.nidVerified}
                            {item.isSample ? ` · ${copy.marketplace.previewTag}` : ""}
                          </p>
                        )}
                      </div>

                      {/* Price Highlight + Unmistakable Action Buttons */}
                      <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                        <div className="flex items-baseline gap-1">
                          <span className="text-lg font-extrabold tracking-tight text-slate-900">
                            {item.priceAmount}
                          </span>
                          <span className="text-xs font-medium text-slate-500">
                            {item.priceUnit}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setModal({ type: "details", item })}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-semibold text-slate-700 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50"
                          >
                            {copy.marketplace.viewDetails}
                          </button>

                          <button
                            type="button"
                            onClick={handleGatedAction}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                              profileCompleted
                                ? "bg-emerald-600 text-white shadow-xs hover:bg-emerald-700"
                                : "border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100"
                            }`}
                          >
                            {!profileCompleted && (
                              <svg className="h-3.5 w-3.5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                              </svg>
                            )}
                            <span>
                              {profileCompleted
                                ? copy.marketplace.bookNow
                                : copy.marketplace.bookLocked}
                            </span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recent Activity Panel */}
          <section className="space-y-4 lg:col-span-4 xl:col-span-3">
            <h2 className="text-lg font-bold text-slate-900">
              {copy.recentBookings.title}
            </h2>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
              {data.recentBookings.length === 0 ? (
                <div className="py-6">
                  <p className="text-sm font-semibold text-slate-800">
                    {copy.recentBookings.emptyTitle}
                  </p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">
                    {copy.recentBookings.emptyDesc}
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {data.recentBookings.map((booking) => (
                    <li key={booking.id} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-emerald-700">
                          {copy.recentBookings.types[booking.bookingType]}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                          {booking.status}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-slate-900">
                        {booking.jobAddress}
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-700">
                        ৳{Number(booking.totalAmount).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Modal System */}
      {modal.type !== "none" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-xs"
          onClick={() => setModal({ type: "none" })}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {modal.type === "gate" && (
              <>
                <h3 className="text-lg font-bold text-slate-900">{copy.modals.gateTitle}</h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">
                  {copy.modals.gateDesc}
                </p>

                {missingChecklist.length > 0 && (
                  <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-1">
                    {missingChecklist.map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between py-2.5 text-[13px]"
                      >
                        <span className="font-medium text-slate-700">
                          {copy.gateStrip.checklistLabels[item.key]}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          +{item.weight}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-5 flex justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModal({ type: "none" })}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copy.modals.close}
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push("/profile")}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-[13px] font-semibold text-white hover:bg-slate-800"
                  >
                    {copy.modals.gateAction}
                  </button>
                </div>
              </>
            )}

            {modal.type === "profile_next" && (
              <>
                <h3 className="text-lg font-bold text-slate-900">{copy.modals.profileNextTitle}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600">
                  {copy.modals.profileNextDesc}
                </p>
                <div className="mt-5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setModal({ type: "none" })}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-[13px] font-semibold text-white hover:bg-slate-800"
                  >
                    {copy.modals.close}
                  </button>
                </div>
              </>
            )}

            {modal.type === "subpage_soon" && (
              <>
                <h3 className="text-lg font-bold text-slate-900">{copy.modals.subpageSoonTitle}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600">
                  {copy.modals.subpageSoonDesc}
                </p>
                <div className="mt-5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setModal({ type: "none" })}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-[13px] font-semibold text-white hover:bg-slate-800"
                  >
                    {copy.modals.close}
                  </button>
                </div>
              </>
            )}

            {modal.type === "details" && (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                      {copy.marketplace.kindBadges[modal.item.kind]}
                    </span>
                    <h3 className="mt-0.5 text-lg font-bold text-slate-900">{modal.item.title}</h3>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-extrabold text-slate-900">
                      {modal.item.priceAmount}
                    </span>
                    <span className="ml-1 text-xs text-slate-500">{modal.item.priceUnit}</span>
                  </div>
                </div>
                <p className="mt-2 text-sm font-medium text-slate-700">{modal.item.roleOrCategory}</p>
                <p className="mt-1 text-[13px] text-slate-500">
                  {modal.item.meta} · {modal.item.location}
                </p>

                {!profileCompleted && (
                  <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] font-medium text-amber-900">
                    {copy.modals.detailsBookLocked}
                  </p>
                )}

                <div className="mt-5 flex justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModal({ type: "none" })}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copy.modals.close}
                  </button>
                  <button
                    type="button"
                    onClick={handleGatedAction}
                    className={`rounded-lg px-4 py-2 text-[13px] font-semibold ${
                      profileCompleted
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100"
                    }`}
                  >
                    {profileCompleted ? copy.marketplace.bookNow : copy.marketplace.bookLocked}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </CustomerShell>
  );
}

export default function CustomerDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#fafafa] text-sm text-slate-500">
          Loading...
        </div>
      }
    >
      <CustomerDashboardContent />
    </Suspense>
  );
}
