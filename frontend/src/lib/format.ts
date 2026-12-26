import type { Language } from "@/data/landingContent";
import type { WorkCategory, WorkItem } from "@/lib/api";

const locale = (lang: Language) => (lang === "bn" ? "bn-BD" : "en-GB");

export function formatNumber(value: number, lang: Language, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat(locale(lang), { maximumFractionDigits }).format(value);
}

/** Accepts Bangla digits, since a Bangla keyboard types them. */
export function toAsciiDigits(value: string): string {
  return value.replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6));
}

/** Without spaces and country code, as the backend wants it. */
export function toBkashNumber(value: string): string {
  return toAsciiDigits(value).replace(/[\s-]/g, "").replace(/^\+?88(?=01)/, "");
}

/** Empty is fine, the number is optional. */
export function isBkashNumber(value: string): boolean {
  return /^(01[3-9]\d{8})?$/.test(value);
}

export function formatMoney(value: number, lang: Language): string {
  return `৳${formatNumber(value, lang)}`;
}

/** 272 becomes 4:32. */
export function formatCountdown(seconds: number, lang: Language): string {
  const pad = new Intl.NumberFormat(locale(lang), { minimumIntegerDigits: 2 });
  return `${formatNumber(Math.floor(seconds / 60), lang)}:${pad.format(seconds % 60)}`;
}

export function formatDistance(km: number, lang: Language): string {
  return `${formatNumber(km, lang, km < 10 ? 1 : 0)} ${lang === "bn" ? "কিমি" : "km"}`;
}

export function categoryName(category: WorkCategory, lang: Language): string {
  return (lang === "bn" && category.nameBn) || category.name;
}

/** The name from the job post, otherwise the kind of work. */
export const workName = (item: WorkItem, lang: Language) => item.jobTitle ?? categoryName(item.category, lang);

/** "2026-12-24" in the user's own time zone, as date inputs use it. */
export function toDateInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Every full hour of a day that is still ahead. */
export function hoursOf(day: string, after: string): string[] {
  const midnight = new Date(`${day}T00:00`);
  return Array.from({ length: 24 }, (_, hour) =>
    new Date(midnight.getFullYear(), midnight.getMonth(), midnight.getDate(), hour).toISOString()
  ).filter((iso) => iso > after);
}

export function dayAfter(day: string): string {
  const date = new Date(`${day}T00:00`);
  date.setDate(date.getDate() + 1);
  return toDateInput(date);
}

/** The backend takes this many bookings in an hour, and every day is a booking. */
export const MAX_BOOKING_DAYS = 10;

/** Bookings can be made this far ahead. */
export function lastBookingDay(): string {
  const date = new Date();
  date.setDate(date.getDate() + 60);
  return toDateInput(date);
}

export function isPast(iso: string): boolean {
  return new Date(iso).getTime() < Date.now();
}

/** Bangla speech names the part of the day, like "বিকাল ৫টা". */
function banglaDayPart(hour: number): string {
  if (hour < 4 || hour >= 20) return "রাত";
  if (hour < 6) return "ভোর";
  if (hour < 12) return "সকাল";
  if (hour < 15) return "দুপুর";
  return hour < 18 ? "বিকাল" : "সন্ধ্যা";
}

export function formatTime(date: Date, lang: Language): string {
  if (lang === "en") {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: date.getMinutes() ? "2-digit" : undefined,
    }).format(date);
  }
  const hour = formatNumber(date.getHours() % 12 || 12, lang);
  const pad = new Intl.NumberFormat("bn-BD", { minimumIntegerDigits: 2 });
  const minutes = date.getMinutes();
  return `${banglaDayPart(date.getHours())} ${hour}${minutes ? `:${pad.format(minutes)}` : "টা"}`;
}

export function formatDay(date: Date, lang: Language): string {
  const today = new Date();
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  if (date.toDateString() === today.toDateString()) return lang === "bn" ? "আজ" : "Today";
  if (date.toDateString() === tomorrow.toDateString()) return lang === "bn" ? "আগামীকাল" : "Tomorrow";
  return new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "long" }).format(date);
}

/** "ডিসেম্বর ২০২৬" */
export function formatMonth(iso: string, lang: Language): string {
  return new Intl.DateTimeFormat(locale(lang), { month: "long", year: "numeric" }).format(new Date(iso));
}

/** "আজ, সকাল ৯টা" */
export function formatMoment(iso: string, lang: Language): string {
  const date = new Date(iso);
  return `${formatDay(date, lang)}, ${formatTime(date, lang)}`;
}

/** "আজ, সকাল ৯টা থেকে বিকাল ৫টা". The end day is added when it is a different one. */
export function formatWhen(startIso: string, endIso: string, lang: Language): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const sameDay = start.toDateString() === end.toDateString();
  const endText = `${sameDay ? "" : `${formatDay(end, lang)}, `}${formatTime(end, lang)}`;
  return `${formatDay(start, lang)}, ${formatTime(start, lang)} ${lang === "bn" ? "থেকে" : "to"} ${endText}`;
}

/** "আজ থেকে ২৮ ডিসেম্বর" for whole days. The end is the midnight after the last day. */
export function formatDays(startIso: string, endIso: string, lang: Language): string {
  const start = formatDay(new Date(startIso), lang);
  const last = formatDay(new Date(Date.parse(endIso) - 1), lang);
  return start === last ? start : `${start} ${lang === "bn" ? "থেকে" : "to"} ${last}`;
}

/** The same rule as in the backend. */
export const isUsername = (value: string) => /^(?=.*[a-z])[a-z0-9][a-z0-9._]{2,29}$/.test(value);
