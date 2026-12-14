"use client";

import { useEffect, useState } from "react";
import type { Language } from "@/data/landingContent";

interface LandingFloatingActionsProps {
  lang: Language;
}

const CHAT_COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    greeting: string;
    faqLabel: string;
    prompts: string[];
    placeholder: string;
    scrollTopLabel: string;
    openChatLabel: string;
    closeChatLabel: string;
    sendLabel: string;
  }
> = {
  bn: {
    title: "KormoBazar সহায়তা",
    subtitle: "শ্রমিক, যন্ত্রপাতি ও হোম সার্ভিস গাইড",
    greeting:
      "স্বাগতম! কাজ খোঁজা, ৫০% অ্যাডভান্স বা বুকিং সম্পর্কে নিচের প্রশ্নগুলো দেখতে পারেন।",
    faqLabel: "সাধারণ প্রশ্ন (FAQ)",
    prompts: [
      "দিনমজুররা কীভাবে কাজ খুঁজে আবেদন করবেন?",
      "৫০% অ্যাডভান্স ও অটো পে-আউট কীভাবে কাজ করে?",
      "কাজে কি কোনো দালাল বা কমিশন কাটা হয়?",
      "যন্ত্রপাতি ভাড়ার সাথে অপারেটর পাওয়া যায় কি?",
      "প্রোফাইল ও এনআইডি যাচাই কীভাবে হয়?",
    ],
    placeholder: "আপনার প্রশ্ন লিখুন...",
    scrollTopLabel: "উপরে যান",
    openChatLabel: "চ্যাটবট খুলুন",
    closeChatLabel: "চ্যাটবট বন্ধ করুন",
    sendLabel: "পাঠান",
  },
  en: {
    title: "KormoBazar Assistant",
    subtitle: "Labor, machinery & home service guide",
    greeting:
      "Hi there! Pick a common question below or type anything about jobs, 50% advance, or rentals.",
    faqLabel: "Common Questions (FAQ)",
    prompts: [
      "How do daily workers find and apply for jobs?",
      "How does the 50% advance & auto-payout work?",
      "Are there any middleman or broker fees?",
      "Can I rent machinery with an operator?",
      "How are NID and profiles verified?",
    ],
    placeholder: "Type your message...",
    scrollTopLabel: "Back to top",
    openChatLabel: "Open chatbot",
    closeChatLabel: "Close chatbot",
    sendLabel: "Send",
  },
};

export function LandingFloatingActions({ lang }: LandingFloatingActionsProps) {
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const copy = CHAT_COPY[lang];

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 360);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {chatOpen && (
        <div
          role="dialog"
          aria-label={copy.title}
          className="w-[calc(100vw-2.5rem)] max-w-[350px] overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-2xl shadow-emerald-950/15"
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-gradient-to-r from-emerald-600 to-emerald-700 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
                <svg
                  className="h-4 w-4 text-amber-300"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 2a9 9 0 00-7.94 13.23L2.6 20.4a1 1 0 001.24 1.24l5.17-1.46A9 9 0 1012 2zm-3 8.5a1.25 1.25 0 112.5 0 1.25 1.25 0 01-2.5 0zm4.75 0a1.25 1.25 0 112.5 0 1.25 1.25 0 01-2.5 0z" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-semibold leading-tight">{copy.title}</p>
                <p className="text-[11px] text-emerald-100">{copy.subtitle}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label={copy.closeChatLabel}
              className="rounded-lg p-1.5 text-emerald-100 transition-colors hover:bg-white/15 hover:text-white"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Body (Design Preview) */}
          <div className="space-y-3 bg-slate-50/70 p-4">
            <div className="rounded-2xl rounded-tl-sm border border-emerald-100 bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-slate-700 shadow-xs">
              {copy.greeting}
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {copy.faqLabel}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {copy.prompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setDraft(prompt)}
                    className="rounded-full border border-emerald-200 bg-white px-3 py-1 text-left text-xs font-medium text-emerald-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => e.preventDefault()}
            className="flex items-center gap-2 border-t border-slate-100 bg-white p-3"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={copy.placeholder}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-emerald-400 focus:bg-white"
            />
            <button
              type="submit"
              aria-label={copy.sendLabel}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white transition-colors hover:bg-emerald-700"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </button>
          </form>
        </div>
      )}

      {/* Floating Buttons Stack */}
      <div className="flex flex-col items-center gap-2.5">
        <button
          type="button"
          onClick={scrollToTop}
          aria-label={copy.scrollTopLabel}
          title={copy.scrollTopLabel}
          className={`flex h-10 w-10 items-center justify-center rounded-full border border-emerald-200 bg-white/95 text-emerald-700 shadow-md shadow-emerald-950/10 backdrop-blur transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50 ${
            showScrollTop && !chatOpen
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none translate-y-2 opacity-0"
          }`}
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.3}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => setChatOpen((prev) => !prev)}
          aria-label={chatOpen ? copy.closeChatLabel : copy.openChatLabel}
          title={chatOpen ? copy.closeChatLabel : copy.openChatLabel}
          className="relative flex h-13 w-13 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-lg shadow-emerald-900/25 ring-4 ring-white/85 transition-all duration-200 hover:scale-105 hover:shadow-xl"
        >
          {chatOpen ? (
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <>
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                />
              </svg>
              <span
                aria-hidden="true"
                className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-emerald-700"
              />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
