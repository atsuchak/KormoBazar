"use client";

import { useEffect, useRef } from "react";
import { INPUT } from "@/components/admin/styles";

const TYPING_MS = 300;

interface TextFilterProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  digits?: boolean;
  className?: string;
}

/** Applies itself shortly after the last key. */
export function TextFilter({ label, value, onChange, digits, className = "" }: TextFilterProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The back button changes the value from outside.
  useEffect(() => {
    if (inputRef.current && document.activeElement !== inputRef.current) inputRef.current.value = value;
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <input
      ref={inputRef}
      type="search"
      aria-label={label}
      placeholder={label}
      defaultValue={value}
      maxLength={digits ? 18 : 100}
      inputMode={digits ? "numeric" : undefined}
      onChange={(e) => {
        const text = digits ? e.target.value.replace(/\D/g, "") : e.target.value.trim();
        clearTimeout(timer.current);
        timer.current = setTimeout(() => onChange(text), TYPING_MS);
      }}
      className={`h-9 ${INPUT} ${className}`}
    />
  );
}

interface SelectFilterProps {
  label: string;
  value: string;
  options: Record<string, string>;
  /** Text of the choice that filters nothing. */
  all: string;
  onChange: (value: string) => void;
}

export function SelectFilter({ label, value, options, all, onChange }: SelectFilterProps) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={`h-9 ${INPUT}`}>
      <option value="">{all}</option>
      {Object.entries(options).map(([key, text]) => (
        <option key={key} value={key}>
          {text}
        </option>
      ))}
    </select>
  );
}

export function DateFilter({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-ink-soft">
      {label}
      <input type="date" value={value} onChange={(e) => onChange(e.target.value)} className={`h-9 ${INPUT}`} />
    </label>
  );
}
