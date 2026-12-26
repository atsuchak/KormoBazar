"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/worker/icons";

const MAX_HEIGHT = 340;
/** With less room than this below, the list opens upwards if there is more above. */
const LOW_ROOM = 240;
const GAP = 8;

export interface DropdownOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

interface DropdownProps<T extends string> {
  id?: string;
  /** Its name for screen readers, or the id of a visible label. */
  label?: string;
  labelledBy?: string;
  describedBy?: string;
  invalid?: boolean;
  /** Undefined shows the placeholder. */
  value: T | undefined;
  placeholder?: string;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  /** For a teal surface: only text and an arrow, no box. */
  onLagoon?: boolean;
}

interface Place {
  /** The new look only exists inside this element, and an open dialog covers everything outside it. */
  root: Element;
  style: React.CSSProperties;
}

/** Chooses one of several, like a select, but its list has the look of the app. */
export function Dropdown<T extends string>({
  id,
  label,
  labelledBy,
  describedBy,
  invalid,
  value,
  placeholder = "",
  options,
  onChange,
  onLagoon,
}: DropdownProps<T>) {
  const listId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [active, setActive] = useState(-1);
  const typed = useRef({ text: "", at: 0 });
  const open = place !== null;
  const chosen = options.findIndex((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    const close = () => setPlace(null);
    // Also when a dialog around it scrolls, but not for the list itself.
    const onScroll = (e: Event) => {
      if (!(e.target instanceof Element && e.target.id === listId)) close();
    };
    document.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open, listId]);

  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [open, active, listId]);

  const show = () => {
    const button = buttonRef.current;
    if (!button) return;
    // Safari does not focus a tapped button, and the list closes on blur.
    button.focus({ preventScroll: true });
    const { left, right, top, bottom, width } = button.getBoundingClientRect();
    const pageWidth = document.documentElement.clientWidth;
    const below = window.innerHeight - bottom - 2 * GAP;
    const above = top - 2 * GAP;
    const upwards = below < LOW_ROOM && above > below;
    const onRight = left + right > pageWidth;
    setPlace({
      root: button.closest("dialog, .fresh-look") ?? document.body,
      style: {
        minWidth: width,
        maxWidth: (onRight ? right : pageWidth - left) - GAP,
        maxHeight: Math.min(MAX_HEIGHT, upwards ? above : below),
        ...(onRight ? { right: pageWidth - right } : { left }),
        ...(upwards ? { bottom: window.innerHeight - top + GAP } : { top: bottom + GAP }),
      },
    });
    setActive(chosen >= 0 ? chosen : options.findIndex((option) => !option.disabled));
  };
  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.disabled) return;
    setPlace(null);
    if (option.value !== value) onChange(option.value);
  };
  /** The next one that can be chosen, or the same when there is none. */
  const step = (from: number, by: 1 | -1) => {
    for (let i = from + by; i >= 0 && i < options.length; i += by) if (!options[i].disabled) return i;
    return from;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!open) {
      // Enter and Space already click the button.
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        show();
      }
      return;
    }
    const moves: Record<string, () => void> = {
      ArrowDown: () => setActive(step(active, 1)),
      ArrowUp: () => setActive(step(active, -1)),
      Home: () => setActive(step(-1, 1)),
      End: () => setActive(step(options.length, -1)),
      Enter: () => choose(active),
      Escape: () => setPlace(null),
    };
    const searching = Date.now() - typed.current.at < 700;
    if (moves[e.key]) {
      e.preventDefault();
      moves[e.key]();
    } else if (e.key === " " && !searching) {
      e.preventDefault();
      choose(active);
    } else if (e.key.length === 1) {
      e.preventDefault();
      typed.current = { text: (searching ? typed.current.text : "") + e.key.toLowerCase(), at: Date.now() };
      const found = options.findIndex((option) => !option.disabled && option.label.toLowerCase().startsWith(typed.current.text));
      if (found >= 0) setActive(found);
    }
  };

  return (
    <>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        aria-label={label}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        onClick={() => (open ? setPlace(null) : show())}
        onKeyDown={onKeyDown}
        onBlur={() => setPlace(null)}
        className={`flex min-w-0 items-center text-left text-base transition-colors ${
          onLagoon
            ? "h-11 gap-1 rounded-md font-medium text-white focus-visible:outline-2 focus-visible:outline-white"
            : `h-13 w-full justify-between gap-2 rounded-xl border bg-white pl-4 pr-3 text-ink outline-none focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700 ${
                invalid ? "border-red-600" : "border-ink/20 hover:border-ink/40"
              }`
        }`}
      >
        <span className={`truncate ${chosen < 0 ? "text-ink-soft" : ""}`}>
          {options[chosen]?.label ?? placeholder}
        </span>
        <Icon name="next" className={`h-5 w-5 shrink-0 transition-transform duration-150 ${open ? "-rotate-90" : "rotate-90"}`} />
      </button>
      {place &&
        createPortal(
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            aria-labelledby={labelledBy}
            // Keeps the focus on the button.
            onMouseDown={(e) => e.preventDefault()}
            style={place.style}
            className="fixed z-50 w-max overflow-y-auto overscroll-contain rounded-2xl border border-ink/10 bg-white p-1.5 text-ink shadow-xl shadow-ink/15 transition-[opacity,translate] duration-150 ease-out motion-reduce:transition-none starting:-translate-y-1 starting:opacity-0"
          >
            {options.map((option, i) => (
              <li
                key={option.value}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === chosen}
                aria-disabled={option.disabled || undefined}
                onPointerMove={() => !option.disabled && setActive(i)}
                onClick={() => choose(i)}
                className={`flex min-h-12 items-center justify-between gap-6 rounded-[10px] px-3 py-2 text-base leading-6 ${
                  option.disabled
                    ? "text-ink-soft/70"
                    : i === chosen
                      ? `cursor-pointer font-semibold text-emerald-900 ${i === active ? "bg-emerald-100" : "bg-emerald-50"}`
                      : `cursor-pointer ${i === active ? "bg-ink/5" : ""}`
                }`}
              >
                {option.label}
                <Icon name="check" className={`h-5 w-5 shrink-0 ${i === chosen ? "" : "invisible"}`} />
              </li>
            ))}
          </ul>,
          place.root
        )}
    </>
  );
}
