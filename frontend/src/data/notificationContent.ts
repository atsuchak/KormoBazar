import type { Language } from "@/data/landingContent";
import type { AppNotification } from "@/lib/api";
import { formatMoney } from "@/lib/format";

const bn = {
  title: "নোটিফিকেশন",
  empty: "এখনও কোনো নোটিফিকেশন নেই",
  emptyNote: "কাজের খবর এলে এখানে জমা থাকবে",
  unread: "নতুন",
  close: "বন্ধ করুন",
  push: {
    label: "অ্যাপ বন্ধ থাকলেও খবর পাব",
    blocked: "ব্রাউজারে নোটিফিকেশন বন্ধ আছে। ব্রাউজারের সেটিংস থেকে এই সাইটের নোটিফিকেশন চালু করুন।",
    failed: "এখন বদলানো গেল না। আবার চেষ্টা করুন।",
    iphone: "আইফোনে আগে Share চেপে “Add to Home Screen” করুন। তারপর সেই আইকন থেকে খুলে এটি চালু করুন।",
  },
  workRequest: (area: string) => `${area} এলাকায় নতুন কাজ। ১ মিনিটের মধ্যে উত্তর দিন।`,
  text: {
    BOOKING_REQUESTED: (area) => `${area} এলাকার একজন কাস্টমার আপনাকে বুক করতে চান`,
    PRICE_OFFERED: (amount) => `একজন কাস্টমার ${formatMoney(Number(amount), "bn")} অফার করেছেন। রাজি কি না জানান।`,
    BOOKING_CONFIRMED: (area) => `কাজ পাকা হয়েছে: ${area}`,
    BOOKING_CANCELLED: (area) => `কাস্টমার বুকিং বাতিল করেছেন: ${area}`,
    BOOKING_EXPIRED: (area) => `কাস্টমার সময়মতো পাকা করেননি: ${area}`,
    APPLICATION_ACCEPTED: (job) => `আবেদন গ্রহণ হয়েছে: ${job}। কাস্টমার টাকা দিলে কাজ পাকা।`,
    APPLICATION_CONFIRMED: (job) => `আবেদন গ্রহণ হয়েছে, কাজ পাকা: ${job}`,
    APPLICATION_REJECTED: (job) => `এবার হয়নি: ${job}`,
    WORKER_ACCEPTED: (name) => `${name} রাজি হয়েছেন। এখন কাজ পাকা করুন।`,
    WORKER_BOOKED: (name) => `${name} রাজি হয়েছেন, কাজ পাকা`,
    PAYMENT_REVIEW: (amount) => `${formatMoney(Number(amount), "bn")} পেয়েছি, কিন্তু বুকিং পাকা হয়নি। আমরা দেখে জানাব।`,
    PAYMENT_NEEDED: (name) => `${name} রাজি হয়েছেন। বুকিংয়ের টাকা দিলে কাজ পাকা হবে।`,
    WORKER_DECLINED: (name) => `${name} এই কাজটি নিতে পারছেন না`,
    WORKER_SILENT: (name) => `${name} উত্তর দেননি, বুকিং শেষ হয়ে গেছে`,
    NOBODY_FOUND: (area) => `কর্মী পাওয়া যায়নি: ${area}`,
    HOLD_EXPIRED: (name) => `সময় শেষ, ${name} এর বুকিং পাকা হয়নি`,
    NEW_APPLICATION: (name) => `${name} আপনার কাজে আবেদন করেছেন`,
    COMPLETION_SUBMITTED: (name) => `${name} বলছেন কাজ শেষ। ঠিক থাকলে নিশ্চিত করুন।`,
    COMPLETION_REJECTED: (name) => `${name} বলছেন কাজ এখনও শেষ হয়নি`,
    WORKER_CANCELLED: (name) => `${name} আসতে পারছেন না, কাজ বাতিল করেছেন`,
    REPLACEMENT_SEARCH: (name) => `${name} আসতে পারছেন না। আপনার জন্য নতুন কর্মী খুঁজছি।`,
    WORK_STARTED: (name) => `${name} কাজ শুরু করেছেন`,
    PAYOUT_SENT: (amount) => `${formatMoney(Number(amount), "bn")} আপনার বিকাশ নম্বরে পাঠানো হয়েছে`,
    PAYOUT_WAITING: (amount) => `${formatMoney(Number(amount), "bn")} পাবেন। প্রোফাইলে বিকাশ নম্বর দিন।`,
    WORK_COMPLETED: (subject) => `কাজ শেষ হয়েছে: ${subject}`,
  } as Record<AppNotification["type"], (subject: string) => string>,
};

const en: typeof bn = {
  title: "Notifications",
  empty: "No notifications yet",
  emptyNote: "News about your work is kept here",
  unread: "new",
  close: "Close",
  push: {
    label: "Get news while the app is closed",
    blocked: "Notifications are blocked. Allow them for this site in the browser settings.",
    failed: "Could not change this. Please try again.",
    iphone: "On an iPhone, first tap Share and “Add to Home Screen”. Then open the app from that icon and turn this on.",
  },
  workRequest: (area) => `New work in ${area}. Answer within 1 minute.`,
  text: {
    BOOKING_REQUESTED: (area) => `A customer in ${area} wants to book you`,
    PRICE_OFFERED: (amount) => `A customer offers ${formatMoney(Number(amount), "en")}. Tell them if you agree.`,
    BOOKING_CONFIRMED: (area) => `Work confirmed: ${area}`,
    BOOKING_CANCELLED: (area) => `The customer cancelled the booking: ${area}`,
    BOOKING_EXPIRED: (area) => `The customer did not confirm in time: ${area}`,
    APPLICATION_ACCEPTED: (job) => `Application accepted: ${job}. The customer's payment confirms it.`,
    APPLICATION_CONFIRMED: (job) => `Application accepted, work confirmed: ${job}`,
    APPLICATION_REJECTED: (job) => `Not selected this time: ${job}`,
    WORKER_ACCEPTED: (name) => `${name} accepted. Confirm the work now.`,
    WORKER_BOOKED: (name) => `${name} agreed, the work is confirmed`,
    PAYMENT_REVIEW: (amount) =>
      `We received ${formatMoney(Number(amount), "en")}, but the booking was not confirmed. We are checking it.`,
    PAYMENT_NEEDED: (name) => `${name} accepted. The booking payment confirms the work.`,
    WORKER_DECLINED: (name) => `${name} cannot take this work`,
    WORKER_SILENT: (name) => `${name} did not answer, the booking has ended`,
    NOBODY_FOUND: (area) => `No worker found: ${area}`,
    HOLD_EXPIRED: (name) => `Time ran out, ${name} was not booked`,
    NEW_APPLICATION: (name) => `${name} applied for your work`,
    COMPLETION_SUBMITTED: (name) => `${name} says the work is done. Confirm it if that is right.`,
    COMPLETION_REJECTED: (name) => `${name} says the work is not done yet`,
    WORKER_CANCELLED: (name) => `${name} cannot come and cancelled the work`,
    REPLACEMENT_SEARCH: (name) => `${name} cannot come. We are looking for a new worker for you.`,
    WORK_STARTED: (name) => `${name} started the work`,
    PAYOUT_SENT: (amount) => `${formatMoney(Number(amount), "en")} was sent to your bKash number`,
    PAYOUT_WAITING: (amount) => `You get ${formatMoney(Number(amount), "en")}. Add your bKash number in your profile.`,
    WORK_COMPLETED: (subject) => `Work completed: ${subject}`,
  },
};

export const notificationContent: Record<Language, typeof bn> = { bn, en };

/** Where a notification leads. Only customers get NEW_APPLICATION. */
export function notificationHref({ type, linkId }: Pick<AppNotification, "type" | "linkId">, worker: boolean): string {
  if (type === "PAYOUT_WAITING") return worker ? "/worker/profile" : "/profile";
  if (worker) {
    return type === "BOOKING_REQUESTED" || type === "PRICE_OFFERED" ? `/worker/bookings/${linkId}` : "/worker/history";
  }
  return type === "NEW_APPLICATION" ? `/jobs/${linkId}` : `/requests/${linkId}`;
}
