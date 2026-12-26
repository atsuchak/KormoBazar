"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/worker/icons";
import { landingContent } from "@/data/landingContent";
import { useLanguage } from "@/lib/language";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";
const QUICK_QUESTIONS = 4;

/** A question from the list, by its place in the FAQ, or a written one. */
type Asked = number | string;

function BotFace({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 3v2.5M6.5 5.5h11a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H12L7.5 21v-3.5h-1a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3ZM9 10v1.2M15 10v1.2M9.5 14c1.5 1 3.5 1 5 0" />
    </svg>
  );
}

/**
 * Chatbot in the corner of the landing page.
 * shortcut: it only knows the texts of the FAQ. Ask the backend in `ask` when Gemini is added there, the key never comes here.
 */
export function ChatBot() {
  const [lang] = useLanguage();
  const { chat, faq } = landingContent[lang];
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState<Asked[]>([]);
  const [text, setText] = useState("");
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const lastRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (open) panelRef.current?.focus();
  }, [open]);
  useEffect(() => {
    lastRef.current?.scrollIntoView({ block: "nearest" });
  }, [asked]);

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  const ask = (question: Asked) => setAsked((before) => [...before, question]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    ask(text.trim());
    setText("");
  };

  const left = faq.items.slice(0, QUICK_QUESTIONS).map((item, i) => ({ ...item, i })).filter(({ i }) => !asked.includes(i));
  const bubble = "w-fit max-w-[88%] rounded-2xl px-4 py-2.5 [overflow-wrap:anywhere]";

  return (
    <>
      {open && (
        <div
          ref={panelRef}
          id="chatbot"
          role="dialog"
          aria-label={chat.title}
          tabIndex={-1}
          onKeyDown={(e) => e.key === "Escape" && close()}
          className="fixed bottom-24 right-4 z-50 flex h-[min(520px,calc(100dvh-7.5rem))] w-[min(360px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-ink/10 bg-white text-base leading-6 shadow-xl outline-none lg:right-6"
        >
          <div className="on-lagoon flex shrink-0 items-center gap-3 py-2 pl-4 pr-2">
            <BotFace className="h-7 w-7 shrink-0" />
            <p className="flex-1 text-lg font-semibold">{chat.title}</p>
            <button type="button" onClick={close} aria-label={chat.close} className={`flex h-12 w-12 items-center justify-center rounded-xl ${FOCUS}`}>
              <Icon name="close" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
            <ul aria-live="polite" className="flex flex-col gap-3">
              <li className={`${bubble} bg-lagoon-tint`}>{chat.hello}</li>
              {asked.map((question, i) => (
                <li key={i} ref={i === asked.length - 1 ? lastRef : undefined} className="flex flex-col gap-3">
                  <p className={`${bubble} self-end bg-lagoon text-white`}>
                    <span className="sr-only">{chat.you}: </span>
                    {typeof question === "number" ? faq.items[question].question : question}
                  </p>
                  <div className={`${bubble} bg-lagoon-tint`}>
                    {typeof question === "number" ? (
                      faq.items[question].answer
                    ) : (
                      <>
                        {chat.notYet}
                        <a
                          href="#contact"
                          onClick={() => setOpen(false)}
                          className={`mt-1 block w-fit rounded py-1.5 font-semibold text-emerald-900 underline underline-offset-4 ${FOCUS}`}
                        >
                          {chat.leaveNumber}
                        </a>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-col gap-2">
              {left.map(({ question, i }) => (
                <button
                  key={question}
                  type="button"
                  onClick={() => {
                    ask(i);
                    // The pressed button goes away, so the keyboard stays in the panel.
                    panelRef.current?.focus();
                  }}
                  className={`min-h-12 rounded-xl border border-ink/15 px-4 py-2.5 text-left font-medium text-emerald-900 transition-colors hover:border-emerald-700 ${FOCUS}`}
                >
                  {question}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={submit} className="flex shrink-0 gap-2 border-t border-ink/10 p-3">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              aria-label={chat.input}
              placeholder={chat.input}
              className="h-12 min-w-0 flex-1 rounded-xl border border-ink/20 px-4 outline-none placeholder:text-ink-soft focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700"
            />
            <button type="submit" aria-label={chat.send} className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-action text-on-action transition-colors hover:bg-action-press ${FOCUS}`}>
              <Icon name="sent" />
            </button>
          </form>
        </div>
      )}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-controls={open ? "chatbot" : undefined}
        aria-label={open ? chat.close : chat.open}
        className={`fixed bottom-5 right-4 z-50 flex h-16 w-16 items-center justify-center rounded-full border-2 border-white bg-lagoon text-white shadow-lg transition-colors hover:bg-lagoon-deep lg:right-6 ${FOCUS}`}
      >
        {open ? <Icon name="close" className="h-7 w-7" /> : <BotFace className="h-8 w-8" />}
      </button>
    </>
  );
}
