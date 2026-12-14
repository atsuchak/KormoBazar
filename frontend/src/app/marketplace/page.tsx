"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { CustomerShell } from "@/components/dashboard/CustomerShell";
import type { SidebarItemKey } from "@/components/dashboard/CustomerSidebar";
import { customerDashboardContent } from "@/data/customerDashboardContent";
import type { Language } from "@/data/landingContent";
import {
  getDemoEquipmentFallback,
  getDemoLaborFallback,
  marketplaceContent,
} from "@/data/marketplaceContent";
import {
  clearUserSession,
  fetchMarketplace,
  fetchUserProfile,
  getUserSession,
  type AuthResponse,
  type MarketplaceEquipmentItem,
  type MarketplaceLaborItem,
  type UserProfileData,
} from "@/lib/api";

type MarketplaceTab = "labor" | "equipment";

type ModalState =
  | { type: "none" }
  | { type: "login_required" }
  | { type: "profile_gate" }
  | { type: "booking_soon" }
  | { type: "equipment_details"; item: MarketplaceEquipmentItem };

function MarketplaceContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab: MarketplaceTab =
    searchParams.get("tab") === "equipment" ? "equipment" : "labor";

  const [lang, setLang] = useState<Language>("bn");
  const [searchQuery, setSearchQuery] = useState("");
  const [session, setSession] = useState<AuthResponse | null>(null);
  const [profile, setProfile] = useState<UserProfileData | null>(null);

  const [liveLabors, setLiveLabors] = useState<MarketplaceLaborItem[] | null>(null);
  const [liveEquipment, setLiveEquipment] = useState<MarketplaceEquipmentItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<ModalState>({ type: "none" });

  const copy = marketplaceContent[lang];
  const dashboardCopy = customerDashboardContent[lang];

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
          if (active) setProfile(res);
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
    let active = true;

    fetchMarketplace()
      .then((res) => {
        if (!active) return;
        setLiveLabors(res.labors.length > 0 ? res.labors : null);
        setLiveEquipment(res.equipment.length > 0 ? res.equipment : null);
      })
      .catch(() => {
        if (!active) return;
        setLiveLabors(null);
        setLiveEquipment(null);
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const labors = useMemo(
    () => liveLabors ?? getDemoLaborFallback(lang),
    [liveLabors, lang]
  );

  const equipment = useMemo(
    () => liveEquipment ?? getDemoEquipmentFallback(lang),
    [liveEquipment, lang]
  );

  const handleToggleLang = () => {
    setLang((prev) => (prev === "bn" ? "en" : "bn"));
  };

  const handleSwitchTab = (tab: MarketplaceTab) => {
    router.replace(`/marketplace?tab=${tab}`, { scroll: false });
  };

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
  };

  const handleBookClick = () => {
    if (!session) {
      setModal({ type: "login_required" });
      return;
    }
    const isCompleted = profile?.profileCompleted ?? session.profileCompleted;
    if (!isCompleted) {
      setModal({ type: "profile_gate" });
      return;
    }
    setModal({ type: "booking_soon" });
  };

  const handleSelectNav = (key: SidebarItemKey) => {
    if (key === "dashboard") {
      router.push("/dashboard");
      return;
    }
    if (key === "labor") {
      handleSwitchTab("labor");
      return;
    }
    if (key === "machinery") {
      handleSwitchTab("equipment");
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
    setProfile(null);
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredLabors = useMemo(() => {
    if (!normalizedQuery) return labors;
    return labors.filter((worker) => {
      const skillsText = worker.skills.join(" ").toLowerCase();
      return (
        worker.fullName.toLowerCase().includes(normalizedQuery) ||
        worker.occupation.toLowerCase().includes(normalizedQuery) ||
        skillsText.includes(normalizedQuery) ||
        (worker.bio ?? "").toLowerCase().includes(normalizedQuery) ||
        (worker.address ?? "").toLowerCase().includes(normalizedQuery)
      );
    });
  }, [labors, normalizedQuery]);

  const filteredEquipment = useMemo(() => {
    if (!normalizedQuery) return equipment;
    return equipment.filter((item) => {
      return (
        item.name.toLowerCase().includes(normalizedQuery) ||
        item.categoryName.toLowerCase().includes(normalizedQuery) ||
        (item.description ?? "").toLowerCase().includes(normalizedQuery) ||
        item.ownerName.toLowerCase().includes(normalizedQuery) ||
        (item.ownerAddress ?? "").toLowerCase().includes(normalizedQuery)
      );
    });
  }, [equipment, normalizedQuery]);

  const formatEquipmentRate = (item: MarketplaceEquipmentItem) => {
    if (item.hourlyRate != null) {
      return {
        amount: `৳${Number(item.hourlyRate).toLocaleString()}`,
        unit: copy.card.perHour,
      };
    }
    if (item.dailyRate != null) {
      return {
        amount: `৳${Number(item.dailyRate).toLocaleString()}`,
        unit: copy.card.perDay,
      };
    }
    if (item.weeklyRate != null) {
      return {
        amount: `৳${Number(item.weeklyRate).toLocaleString()}`,
        unit: copy.card.perWeek,
      };
    }
    return { amount: copy.card.fixedRate, unit: "" };
  };

  const activeCount =
    activeTab === "labor" ? filteredLabors.length : filteredEquipment.length;

  const marketplaceBody = (
    <div className="space-y-8">
      {/* Centered Hero Discovery Area: Separate Sliding Toggle + Highlighted Floating Search Bar */}
      <section className="relative rounded-3xl bg-gradient-to-b from-[#eef8f2] via-[#f7fbf9] to-transparent px-4 pb-6 pt-7 sm:px-8 sm:pt-9">
        {/* Centered 2-Option Sliding Toggle */}
        <div className="flex justify-center">
          <div
            role="tablist"
            aria-label="Marketplace category"
            className="relative grid w-full max-w-[300px] grid-cols-2 rounded-full bg-white/90 p-1 shadow-[0_2px_10px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/80 backdrop-blur-xs"
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-slate-900 shadow-sm transition-transform duration-300 ease-out ${
                activeTab === "equipment" ? "translate-x-full" : "translate-x-0"
              }`}
            />
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "labor"}
              onClick={() => handleSwitchTab("labor")}
              className={`relative z-10 flex items-center justify-center gap-2 rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors ${
                activeTab === "labor"
                  ? "text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <span>{copy.tabs.labor}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "equipment"}
              onClick={() => handleSwitchTab("equipment")}
              className={`relative z-10 flex items-center justify-center gap-2 rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors ${
                activeTab === "equipment"
                  ? "text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span>{copy.tabs.equipment}</span>
            </button>
          </div>
        </div>

        {/* Clean Centered Editorial Headline */}
        <div className="mx-auto mt-6 max-w-2xl text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[32px] sm:leading-tight">
            {copy.title}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 sm:text-[15px]">
            {copy.subtitle}
          </p>
        </div>

        {/* Highlighted Floating Pill Search Bar (Centerpiece for Nearby Service Discovery) */}
        <form
          onSubmit={handleSearchSubmit}
          className="mx-auto mt-6 flex max-w-2xl items-center gap-2 rounded-full bg-white p-1.5 shadow-[0_14px_38px_-12px_rgba(15,23,42,0.14),0_0_0_1px_rgba(15,23,42,0.07)] transition-all focus-within:shadow-[0_18px_44px_-12px_rgba(5,150,105,0.24),0_0_0_1.5px_rgba(5,150,105,0.45)]"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3 pl-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full bg-transparent py-2.5 pr-2 text-[14.5px] text-slate-900 outline-none placeholder:text-slate-400"
            />
          </div>

          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 sm:px-6"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <span>{copy.searchButton}</span>
          </button>
        </form>
      </section>

      {/* Results Header Line */}
      <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
        <p className="text-sm font-medium text-slate-600">
          <span className="font-bold text-slate-900">{activeCount}</span>{" "}
          {activeTab === "labor" ? copy.resultsCount.labor : copy.resultsCount.equipment}
        </p>
      </div>

      {/* Listings Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm font-medium text-slate-500">
          <span className="mr-3 h-4 w-4 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          <span>{copy.loading}</span>
        </div>
      ) : activeTab === "labor" ? (
        filteredLabors.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center text-sm text-slate-500">
            {copy.empty.labor}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredLabors.map((worker) => {
              const initials = worker.fullName
                .split(" ")
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase())
                .join("");
              const isAvailable = worker.availabilityStatus === "AVAILABLE";

              return (
                <article
                  key={worker.workerId}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-emerald-300/80 hover:shadow-[0_12px_30px_-14px_rgba(15,23,42,0.12)]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/marketplace/workers/${worker.workerId}`}
                        className="flex min-w-0 items-center gap-3.5"
                      >
                        <div className="relative shrink-0">
                          {worker.profileImageUrl ? (
                            <img
                              src={worker.profileImageUrl}
                              alt={worker.fullName}
                              className="h-14 w-14 rounded-full object-cover ring-2 ring-emerald-100"
                            />
                          ) : (
                            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white">
                              {initials}
                            </div>
                          )}
                          {worker.nidVerified && (
                            <span
                              title={copy.card.nidVerified}
                              className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white ring-2 ring-white"
                            >
                              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                            </span>
                          )}
                        </div>

                        <div className="min-w-0">
                          <h2 className="truncate text-[16px] font-bold leading-snug text-slate-900 transition-colors group-hover:text-emerald-700">
                            {worker.fullName}
                          </h2>
                          <p className="text-[13.5px] font-semibold text-emerald-700">
                            {worker.occupation}
                          </p>
                        </div>
                      </Link>

                      <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-600">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isAvailable ? "bg-emerald-500" : "bg-slate-300"
                          }`}
                        />
                        <span>
                          {isAvailable ? copy.card.available : copy.card.booked}
                        </span>
                      </span>
                    </div>

                    <div className="mt-4 space-y-1.5 text-[13px] text-slate-600">
                      <p className="flex items-center gap-2">
                        <svg className="h-4 w-4 shrink-0 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span className="truncate">{worker.address || "Bangladesh"}</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <svg className="h-4 w-4 shrink-0 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>
                          {worker.experienceYears} {copy.card.experienceSuffix} ·{" "}
                          {copy.card.radiusPrefix} {Number(worker.serviceRadiusKm)}{" "}
                          {copy.card.kmUnit}
                        </span>
                      </p>
                    </div>

                    {worker.skills.length > 0 && (
                      <p className="mt-3.5 truncate text-xs text-slate-500">
                        {worker.skills.join(" · ")}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <div className="flex items-baseline gap-1">
                      <span className="text-xl font-extrabold tracking-tight text-slate-900">
                        ৳{Number(worker.expectedDailyWage).toLocaleString()}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {copy.card.perDay}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/marketplace/workers/${worker.workerId}`}
                        className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                      >
                        {copy.card.viewDetails}
                      </Link>

                      <button
                        type="button"
                        onClick={handleBookClick}
                        className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-600"
                      >
                        {copy.card.bookNow}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : filteredEquipment.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center text-sm text-slate-500">
          {copy.empty.equipment}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredEquipment.map((item) => {
            const isAvailable = item.status === "AVAILABLE";
            const rate = formatEquipmentRate(item);
            const highlights: string[] = [];
            if (item.operatorIncluded) highlights.push(copy.card.operatorIncluded);
            if (item.deliveryAvailable) highlights.push(copy.card.deliveryAvailable);

            return (
              <article
                key={item.id}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-amber-300/90 hover:shadow-[0_12px_30px_-14px_rgba(15,23,42,0.12)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 ring-1 ring-amber-200/70">
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                          {item.categoryName}
                        </p>
                        <h2 className="text-[16px] font-bold leading-snug text-slate-900">
                          {item.name}
                        </h2>
                      </div>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-600">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isAvailable ? "bg-emerald-500" : "bg-slate-300"
                        }`}
                      />
                      <span>
                        {isAvailable ? copy.card.available : copy.card.booked}
                      </span>
                    </span>
                  </div>

                  <div className="mt-4 space-y-1.5 text-[13px] text-slate-600">
                    <p className="flex items-center gap-2">
                      <svg className="h-4 w-4 shrink-0 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <span className="truncate">
                        {item.ownerName}
                        {item.ownerAddress ? ` · ${item.ownerAddress}` : ""}
                      </span>
                    </p>
                    {highlights.length > 0 && (
                      <p className="flex items-center gap-2 text-xs text-slate-500">
                        <svg className="h-4 w-4 shrink-0 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                        <span>{highlights.join(" · ")}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-extrabold tracking-tight text-slate-900">
                      {rate.amount}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      {rate.unit}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setModal({ type: "equipment_details", item })}
                      className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    >
                      {copy.card.viewDetails}
                    </button>

                    <button
                      type="button"
                      onClick={handleBookClick}
                      className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-600"
                    >
                      {copy.card.bookNow}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );

  const modalDialog = modal.type !== "none" && (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-xs"
      onClick={() => setModal({ type: "none" })}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {modal.type === "login_required" && (
          <>
            <h3 className="text-lg font-bold text-slate-900">{copy.modals.loginTitle}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {copy.modals.loginDesc}
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setModal({ type: "none" })}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copy.modals.close}
              </button>
              <Link
                href="/signup"
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                {copy.modals.signupAction}
              </Link>
              <Link
                href="/login"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                {copy.modals.loginAction}
              </Link>
            </div>
          </>
        )}

        {modal.type === "profile_gate" && (
          <>
            <h3 className="text-lg font-bold text-slate-900">
              {copy.modals.profileGateTitle}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {copy.modals.profileGateDesc}
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setModal({ type: "none" })}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copy.modals.close}
              </button>
              <button
                type="button"
                onClick={() => router.push("/profile")}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {copy.modals.profileGateAction}
              </button>
            </div>
          </>
        )}

        {modal.type === "booking_soon" && (
          <>
            <h3 className="text-lg font-bold text-slate-900">
              {copy.modals.bookingSoonTitle}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {copy.modals.bookingSoonDesc}
            </p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setModal({ type: "none" })}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {copy.modals.close}
              </button>
            </div>
          </>
        )}

        {modal.type === "equipment_details" && (
          <>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                {modal.item.categoryName}
              </p>
              <h3 className="mt-0.5 text-lg font-bold text-slate-900">
                {modal.item.name}
              </h3>
            </div>

            {modal.item.description && (
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {modal.item.description}
              </p>
            )}

            <p className="mt-3 text-xs text-slate-600">
              {copy.card.ownerPrefix} {modal.item.ownerName}
              {modal.item.ownerAddress ? ` · ${modal.item.ownerAddress}` : ""}
            </p>

            <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center text-xs">
              <div>
                <p className="text-slate-500">{copy.modals.hourlyLabel}</p>
                <p className="mt-0.5 font-bold text-slate-900">
                  {modal.item.hourlyRate != null
                    ? `৳${Number(modal.item.hourlyRate).toLocaleString()}`
                    : "-"}
                </p>
              </div>
              <div>
                <p className="text-slate-500">{copy.modals.dailyLabel}</p>
                <p className="mt-0.5 font-bold text-slate-900">
                  {modal.item.dailyRate != null
                    ? `৳${Number(modal.item.dailyRate).toLocaleString()}`
                    : "-"}
                </p>
              </div>
              <div>
                <p className="text-slate-500">{copy.modals.weeklyLabel}</p>
                <p className="mt-0.5 font-bold text-slate-900">
                  {modal.item.weeklyRate != null
                    ? `৳${Number(modal.item.weeklyRate).toLocaleString()}`
                    : "-"}
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setModal({ type: "none" })}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copy.modals.close}
              </button>
              <button
                type="button"
                onClick={handleBookClick}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600"
              >
                {copy.card.bookNow}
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
        activeItem={activeTab === "equipment" ? "machinery" : "labor"}
        fullName={profile?.fullName ?? session.fullName}
        username={profile?.username ?? session.username}
        profileImageUrl={profile?.profileImageUrl}
        completionPercentage={
          profile?.completionPercentage ?? session.profileCompletionPercentage
        }
        unreadNotifications={0}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectNav={handleSelectNav}
        onLogout={handleLogout}
      >
        {marketplaceBody}
        {modalDialog}
      </CustomerShell>
    );
  }

  return (
    <div
      className={`flex min-h-screen flex-col bg-[#fafafa] text-slate-900 ${
        lang === "bn" ? "font-bangla-mode" : "font-english-mode"
      }`}
    >
      <Navbar lang={lang} onToggleLang={handleToggleLang} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {marketplaceBody}
      </main>

      {modalDialog}
    </div>
  );
}

export default function MarketplacePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#fafafa]" />}>
      <MarketplaceContent />
    </Suspense>
  );
}
