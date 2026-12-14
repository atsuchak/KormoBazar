"use client";

import { useEffect, useState } from "react";
import { HeroCarousel, type HeroSlide } from "@/components/HeroCarousel";
import { Navbar } from "@/components/Navbar";
import { landingContent, type Language } from "@/data/landingContent";

function CategoryIcon({ id }: { id: string }) {
  if (id === "labor") {
    return (
      <svg className="h-5 w-5 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    );
  }
  if (id === "machinery") {
    return (
      <svg className="h-5 w-5 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    );
  }
  return (
    <svg className="h-5 w-5 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
  );
}

export function LandingPage() {
  const [lang, setLang] = useState<Language>("bn");
  const [serviceQuery, setServiceQuery] = useState("");
  const [locationQuery, setLocationQuery] = useState("");

  const copy = landingContent[lang];

  const heroSlides: HeroSlide[] = [
    { src: "/images/hero-slide-1.jpg", alt: copy.hero.imageAlt },
    { src: "/images/hero-slide-2.jpg", alt: copy.categories.items[1].title },
    { src: "/images/hero-slide-3.jpg", alt: copy.categories.items[2].title },
  ];

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const toggleLanguage = () => {
    setLang((prev) => (prev === "bn" ? "en" : "bn"));
  };

  return (
    <div
      className={`flex min-h-screen flex-col bg-white text-slate-900 ${
        lang === "bn" ? "font-bangla-mode" : "font-english-mode"
      }`}
    >
      <Navbar lang={lang} onToggleLang={toggleLanguage} copy={copy} />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative flex min-h-[calc(100vh-4rem)] flex-col justify-center overflow-hidden bg-gradient-to-b from-emerald-50/70 via-white to-white py-12 sm:py-16">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              {/* Left: Title, Subtitle, Supporting Buttons */}
              <div className="text-center lg:col-span-6 lg:text-left">
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-medium text-emerald-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {copy.hero.badge}
                </span>

                <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.18]">
                  {copy.hero.titleStart}{" "}
                  <span className="text-emerald-600">{copy.hero.titleHighlight}</span>
                </h1>

                <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg lg:mx-0">
                  {copy.hero.subtitle}
                </p>

                <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
                  <a
                    href="#services"
                    className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                  >
                    {copy.hero.primaryButton}
                  </a>
                  <a
                    href="#cta"
                    className="rounded-xl border border-emerald-200 bg-white px-6 py-3 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-50"
                  >
                    {copy.hero.secondaryButton}
                  </a>
                </div>
              </div>

              {/* Right: Hero Image Carousel */}
              <div className="lg:col-span-6">
                <HeroCarousel slides={heroSlides} intervalMs={2800} />
              </div>
            </div>

            {/* Bottom Search Box */}
            <div className="mx-auto mt-12 max-w-4xl">
              <form
                onSubmit={(e) => e.preventDefault()}
                className="flex flex-col gap-2.5 rounded-2xl border border-emerald-100 bg-white p-2 shadow-sm sm:flex-row sm:items-center"
              >
                <input
                  type="text"
                  value={serviceQuery}
                  onChange={(e) => setServiceQuery(e.target.value)}
                  placeholder={copy.hero.servicePlaceholder}
                  className="w-full rounded-xl px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-emerald-50/30 focus:outline-none"
                />
                <div className="hidden h-6 w-px bg-emerald-100 sm:block" />
                <input
                  type="text"
                  value={locationQuery}
                  onChange={(e) => setLocationQuery(e.target.value)}
                  placeholder={copy.hero.locationPlaceholder}
                  className="w-full rounded-xl px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-emerald-50/30 focus:outline-none sm:max-w-[200px]"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                >
                  {copy.hero.searchButton}
                </button>
              </form>

              {/* Popular Tags */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500">
                <span>{copy.hero.popularLabel}</span>
                {copy.hero.popularTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setServiceQuery(tag)}
                    className="rounded-full border border-emerald-100 bg-emerald-50/50 px-3 py-1 text-emerald-800 transition-colors hover:border-emerald-200 hover:bg-emerald-100/70"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Core Services */}
        <section id="services" className="scroll-mt-16 border-t border-emerald-100/80 bg-white py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {copy.categories.heading}
              </h2>
              <p className="mt-2.5 text-sm text-slate-600 sm:text-base">
                {copy.categories.subheading}
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {copy.categories.items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-emerald-100 bg-white p-6 transition-all hover:border-emerald-200 hover:shadow-sm"
                >
                  <div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50">
                      <CategoryIcon id={item.id} />
                    </div>
                    <h3 className="mt-5 text-lg font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {item.examples.map((ex) => (
                        <span
                          key={ex}
                          className="rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800"
                        >
                          {ex}
                        </span>
                      ))}
                    </div>
                  </div>

                  <a
                    href="#cta"
                    className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 transition-colors hover:text-emerald-800"
                  >
                    {item.cta}
                    <span aria-hidden="true">-&gt;</span>
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-y border-emerald-100 bg-emerald-50/40 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {copy.howItWorks.heading}
              </h2>
              <p className="mt-2.5 text-sm text-slate-600 sm:text-base">
                {copy.howItWorks.subheading}
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {copy.howItWorks.steps.map((s) => (
                <div
                  key={s.step}
                  className="rounded-2xl border border-emerald-100 bg-white p-6"
                >
                  <span className="inline-block rounded-lg bg-emerald-100/80 px-2.5 py-1 text-xs font-bold text-emerald-800">
                    {s.step}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-slate-900">
                    {s.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {s.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Why KormoBazar */}
        <section id="why-us" className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {copy.whyUs.heading}
              </h2>
              <p className="mt-2.5 text-sm text-slate-600 sm:text-base">
                {copy.whyUs.subheading}
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2">
              {copy.whyUs.features.map((feat) => (
                <div
                  key={feat.title}
                  className="flex gap-4 rounded-2xl border border-emerald-100 bg-white p-6"
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {feat.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {feat.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Banner */}
        <section id="cta" className="pb-20 pt-4">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="rounded-3xl border border-emerald-200 bg-emerald-50/80 px-6 py-12 text-center sm:px-12">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {copy.cta.heading}
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                {copy.cta.subheading}
              </p>
              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <a
                  href="#services"
                  className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                >
                  {copy.cta.hireButton}
                </a>
                <a
                  href="#services"
                  className="rounded-xl border border-emerald-300 bg-white px-6 py-3 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-50"
                >
                  {copy.cta.joinButton}
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-emerald-100 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-center sm:flex-row sm:px-6 sm:text-left">
          <div>
            <span className="text-base font-bold text-slate-900">{copy.brand}</span>
            <p className="mt-1 text-xs text-slate-500">{copy.footer.tagline}</p>
          </div>
          <p className="text-xs text-slate-500">{copy.footer.rights}</p>
        </div>
      </footer>
    </div>
  );
}

