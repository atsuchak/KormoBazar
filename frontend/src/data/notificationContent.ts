import type { Language } from "@/data/landingContent";
import type { AppNotification } from "@/lib/api";
import { formatMoney } from "@/lib/format";

const bn = {
  title: "নোটিফিকেশন",
  empty: "এখনও কোনো নোটিফিকেশন নেই",
  emptyNote: "কাজের খবর এলে এখানে জমা থাকবে",
  unread: "নতুন",
  close: "বন্ধ করুন",
  seeAll: "সব নোটিফিকেশন দেখুন",
  push: {
    label: "অ্যাপ বন্ধ থাকলেও খবর পাব",
    blocked: "ব্রাউজারে নোটিফিকেশন বন্ধ আছে। ব্রাউজারের সেটিংস থেকে এই সাইটের নোটিফিকেশন চালু করুন।",
    failed: "এখন বদলানো গেল না। আবার চেষ্টা করুন।",
    iphone: "আইফোনে আগে Share চেপে “Add to Home Screen” করুন। তারপর সেই আইকন থেকে খুলে এটি চালু করুন।",
  },
  workRequest: (area: string) => `${area} এলাকায় নতুন কাজ। এখনই উত্তর দিন।`,
  text: {
    BOOKING_REQUESTED: (area) => `${area} এলাকার একজন কাস্টমার আপনাকে বুক করতে চান`,
    PRICE_OFFERED: (amount) => `একজন কাস্টমার ${formatMoney(Number(amount), "bn")} অফার করেছেন। রাজি কি না জানান।`,
    BOOKING_CONFIRMED: (area) => `কাজ পাকা হয়েছে: ${area}`,
    BOOKING_CANCELLED: (area) => `কাস্টমার বুকিং বাতিল করেছেন: ${area}`,
    BOOKING_EXPIRED: (area) => `কাস্টমার সময়মতো পাকা করেননি: ${area}`,
    APPLICATION_ACCEPTED: (job) => `আবেদন গ্রহণ হয়েছে: ${job}। কাস্টমার টাকা দিলে কাজ পাকা।`,
    APPLICATION_CONFIRMED: (job) => `আবেদন গ্রহণ হয়েছে, কাজ পাকা: ${job}`,
    APPLICATION_REJECTED: (job) => `এবার হয়নি: ${job}`,
    JOB_TIME_CHANGED: (job) => `কাজের সময় বদলেছে: ${job}। নতুন সময় দেখে নিন।`,
    MARKED_NO_SHOW: (area) => `আপনি সময়মতো কাজ শুরু করেননি, তাই কাস্টমার কাজ বাতিল করেছেন: ${area}`,
    WORKER_NO_SHOW: (name) => `${name} আসেননি, তাই কাজ বাতিল হয়েছে। মার্কেটপ্লেস থেকে অন্য কর্মী বুক করুন।`,
    WORKER_ACCEPTED: (name) => `${name} রাজি হয়েছেন। এখন কাজ পাকা করুন।`,
    WORKER_BOOKED: (name) => `${name} রাজি হয়েছেন, কাজ পাকা`,
    PAYMENT_REVIEW: (amount) => `${formatMoney(Number(amount), "bn")} পেয়েছি, কিন্তু বুকিং পাকা হয়নি। আমরা দেখে জানাব।`,
    PAYMENT_CLOSED: (amount) => `আপনার ${formatMoney(Number(amount), "bn")} এর পেমেন্ট দেখা হয়েছে। এটি সঠিক ছিল না, তাই বুকিংয়ে ধরা হয়নি।`,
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
    RENT_REQUESTED: (machine) => `একজন কাস্টমার ভাড়া নিতে চান: ${machine}। দেখে উত্তর দিন।`,
    RENT_ACCEPTED: (machine) => `মালিক রাজি হয়েছেন: ${machine}। ২০ মিনিটের মধ্যে জামানত দিলে ভাড়া পাকা হবে।`,
    RENT_CONFIRMED: (machine) => `জামানত দেওয়া হয়েছে, ভাড়া পাকা: ${machine}`,
    RENT_UNPAID: (machine) => `সময়মতো জামানত দেওয়া হয়নি, তাই ভাড়া হয়নি: ${machine}`,
    RENT_DECLINED: (machine) => `মালিক এবার ভাড়া দিতে পারছেন না: ${machine}`,
    RENT_EXPIRED: (machine) => `মালিক সময়মতো উত্তর দেননি: ${machine}`,
    RENT_CANCELLED: (machine) => `যন্ত্র ভাড়া বাতিল হয়েছে: ${machine}`,
    RENT_HANDOVER: (machine) => `মালিক বলছেন যন্ত্র দিয়েছেন: ${machine}। পেয়ে থাকলে জানান।`,
    RENT_HANDOVER_REJECTED: (machine) => `যন্ত্র এখনও দেওয়া হয়নি: ${machine}`,
    RENT_STARTED: (machine) => `কাস্টমার যন্ত্র পেয়েছেন, ভাড়া শুরু: ${machine}`,
    RENT_RETURN: (machine) => `কাস্টমার বলছেন যন্ত্র ফেরত দিয়েছেন: ${machine}। দেখে জানান।`,
    RENT_RETURN_REJECTED: (machine) => `মালিক বলছেন যন্ত্র এখনও ফেরত পাননি: ${machine}`,
    RENT_RETURN_REMINDER: (text) => `কর্মবাজার থেকে: ভাড়ার যন্ত্রটি ফেরত দিন। ${text}`,
    RENT_COMPLETED: (machine) => `ভাড়া শেষ হয়েছে: ${machine}। রেটিং দিন।`,
    RENT_OVERDUE: (machine) => `ফেরত দেওয়ার সময় পার হয়েছে: ${machine}। দেরির খরচ যোগ হচ্ছে।`,
    RENT_NO_SHOW: (machine) => `আপনি আসেননি বলে ভাড়া বাতিল হয়েছে: ${machine}`,
    RENT_DAMAGE_REPORTED: (machine) => `মালিক বলছেন যন্ত্রের ক্ষতি হয়েছে: ${machine}। আপনার কথাও লিখুন।`,
    RENT_DAMAGE_DECIDED: (reason) => `কর্মবাজার যন্ত্রের ক্ষতির বিষয়ে সিদ্ধান্ত দিয়েছে। কারণ: ${reason}`,
    ACCOUNT_WARNING: (reason) => `কর্মবাজার থেকে সতর্কতা: ${reason}`,
    ACCOUNT_SUSPENDED: (reason) => `আপনার অ্যাকাউন্ট স্থগিত করা হয়েছে। কারণ: ${reason}`,
    SUSPENSION_ENDED: (reason) => `আপনার অ্যাকাউন্ট আবার চালু হয়েছে: ${reason}`,
    REPORT_CLOSED: () => "আপনার রিপোর্ট দেখা হয়েছে। জানানোর জন্য ধন্যবাদ।",
    CONTENT_HIDDEN: (subject) => `আপনার দেওয়া একটি বিষয় লুকানো হয়েছে। ${subject}`,
    CONTENT_SHOWN: (subject) => `লুকানো বিষয়টি আবার সবাই দেখতে পাবে। ${subject}`,
    DISPUTE_OPENED: (name) => `${name} কর্মবাজারের সাহায্য চেয়েছেন। আপনার কথাও লিখুন।`,
    DISPUTE_DECIDED: (reason) => `কর্মবাজার কাজের বিষয়ে সিদ্ধান্ত দিয়েছে। কারণ: ${reason}`,
    APPEAL_ACCEPTED: (reason) => `আপনার কথা মেনে নেওয়া হয়েছে, না আসার হিসাব বাদ গেছে। কারণ: ${reason}`,
    APPEAL_REJECTED: (reason) => `আপনার কথা মেনে নেওয়া হয়নি, না আসার হিসাব থাকছে। কারণ: ${reason}`,
    OWNER_APPEAL_ACCEPTED: (reason) => `আপনি আবার যন্ত্র ভাড়া দিতে পারবেন। কারণ: ${reason}`,
    OWNER_APPEAL_REJECTED: (reason) => `আপনার কথা মেনে নেওয়া হয়নি, যন্ত্র ভাড়া দেওয়া বন্ধ থাকছে। কারণ: ${reason}`,
    ANNOUNCEMENT: (text) => text,
  } as Record<AppNotification["type"], (subject: string) => string>,
};

const en: typeof bn = {
  title: "Notifications",
  empty: "No notifications yet",
  emptyNote: "News about your work is kept here",
  unread: "new",
  close: "Close",
  seeAll: "See all notifications",
  push: {
    label: "Get news while the app is closed",
    blocked: "Notifications are blocked. Allow them for this site in the browser settings.",
    failed: "Could not change this. Please try again.",
    iphone: "On an iPhone, first tap Share and “Add to Home Screen”. Then open the app from that icon and turn this on.",
  },
  workRequest: (area) => `New work in ${area}. Answer right away.`,
  text: {
    BOOKING_REQUESTED: (area) => `A customer in ${area} wants to book you`,
    PRICE_OFFERED: (amount) => `A customer offers ${formatMoney(Number(amount), "en")}. Tell them if you agree.`,
    BOOKING_CONFIRMED: (area) => `Work confirmed: ${area}`,
    BOOKING_CANCELLED: (area) => `The customer cancelled the booking: ${area}`,
    BOOKING_EXPIRED: (area) => `The customer did not confirm in time: ${area}`,
    APPLICATION_ACCEPTED: (job) => `Application accepted: ${job}. The customer's payment confirms it.`,
    APPLICATION_CONFIRMED: (job) => `Application accepted, work confirmed: ${job}`,
    APPLICATION_REJECTED: (job) => `Not selected this time: ${job}`,
    JOB_TIME_CHANGED: (job) => `The time of this work has changed: ${job}. Check the new time.`,
    MARKED_NO_SHOW: (area) => `You did not start in time, so the customer cancelled the work: ${area}`,
    WORKER_NO_SHOW: (name) => `${name} did not come, so the work is cancelled. Book another worker from the marketplace.`,
    WORKER_ACCEPTED: (name) => `${name} accepted. Confirm the work now.`,
    WORKER_BOOKED: (name) => `${name} agreed, the work is confirmed`,
    PAYMENT_REVIEW: (amount) =>
      `We received ${formatMoney(Number(amount), "en")}, but the booking was not confirmed. We are checking it.`,
    PAYMENT_CLOSED: (amount) =>
      `We checked your payment of ${formatMoney(Number(amount), "en")}. It was not valid and does not count for the booking.`,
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
    RENT_REQUESTED: (machine) => `A customer wants to rent: ${machine}. Please answer.`,
    RENT_ACCEPTED: (machine) => `The owner agreed: ${machine}. Pay the deposit within 20 minutes to confirm the rental.`,
    RENT_CONFIRMED: (machine) => `The deposit is paid, the rental is confirmed: ${machine}`,
    RENT_UNPAID: (machine) => `The deposit was not paid in time, so there is no rental: ${machine}`,
    RENT_DECLINED: (machine) => `The owner cannot rent it out this time: ${machine}`,
    RENT_EXPIRED: (machine) => `The owner did not answer in time: ${machine}`,
    RENT_CANCELLED: (machine) => `The machine rental was cancelled: ${machine}`,
    RENT_HANDOVER: (machine) => `The owner says you got the machine: ${machine}. Tell them if that is right.`,
    RENT_HANDOVER_REJECTED: (machine) => `The machine was not handed over yet: ${machine}`,
    RENT_STARTED: (machine) => `The customer has the machine, the rental started: ${machine}`,
    RENT_RETURN: (machine) => `The customer says the machine is back: ${machine}. Please check and answer.`,
    RENT_RETURN_REJECTED: (machine) => `The owner says the machine is not back yet: ${machine}`,
    RENT_RETURN_REMINDER: (text) => `From KormoBazar: please bring the rented machine back. ${text}`,
    RENT_COMPLETED: (machine) => `Rental completed: ${machine}. Please rate it.`,
    RENT_OVERDUE: (machine) => `The machine should be back by now: ${machine}. The late fee is growing.`,
    RENT_NO_SHOW: (machine) => `The rental was cancelled because you did not come: ${machine}`,
    RENT_DAMAGE_REPORTED: (machine) => `The owner says the machine is damaged: ${machine}. Write your side too.`,
    RENT_DAMAGE_DECIDED: (reason) => `KormoBazar has decided about the damage. Reason: ${reason}`,
    ACCOUNT_WARNING: (reason) => `Warning from KormoBazar: ${reason}`,
    ACCOUNT_SUSPENDED: (reason) => `Your account is suspended. Reason: ${reason}`,
    SUSPENSION_ENDED: (reason) => `Your account is active again: ${reason}`,
    REPORT_CLOSED: () => "We have looked at your report. Thank you for telling us.",
    CONTENT_HIDDEN: (subject) => `Something you posted was hidden. ${subject}`,
    CONTENT_SHOWN: (subject) => `Something you posted is visible again. ${subject}`,
    DISPUTE_OPENED: (name) => `${name} asked KormoBazar for help. Write your side too.`,
    DISPUTE_DECIDED: (reason) => `KormoBazar has decided about the work. Reason: ${reason}`,
    APPEAL_ACCEPTED: (reason) => `We agree with you, the no-show no longer counts. Reason: ${reason}`,
    APPEAL_REJECTED: (reason) => `We did not agree with you, the no-show still counts. Reason: ${reason}`,
    OWNER_APPEAL_ACCEPTED: (reason) => `You can rent out machines again. Reason: ${reason}`,
    OWNER_APPEAL_REJECTED: (reason) => `We did not agree with you, you still cannot rent out machines. Reason: ${reason}`,
    ANNOUNCEMENT: (text) => text,
  },
};

export const notificationContent: Record<Language, typeof bn> = { bn, en };

export function notificationText({ type, subject, subjectEn }: AppNotification, lang: Language): string {
  return notificationContent[lang].text[type](lang === "en" ? (subjectEn ?? subject) : subject);
}

/** Where a notification leads. Only customers get NEW_APPLICATION. */
export function notificationHref({ type, linkId }: Pick<AppNotification, "type" | "linkId">, worker: boolean): string {
  if (type === "PAYOUT_WAITING") return worker ? "/worker/profile" : "/profile";
  // A minus means a rental.
  if (linkId < 0) return `${worker ? "/worker" : ""}/rentals/${-linkId}`;
  if (type === "MARKED_NO_SHOW" || type.startsWith("APPEAL_")) return `/worker/appeals/${linkId}`;
  if (type.startsWith("OWNER_APPEAL_")) return `${worker ? "/worker" : ""}/machines`;
  if (type === "ANNOUNCEMENT" || /^(ACCOUNT|SUSPENSION|REPORT|CONTENT)_/.test(type)) {
    return worker ? "/worker/notifications" : "/notifications";
  }
  if (type.startsWith("RENT_")) return `${worker ? "/worker" : ""}/rentals/${linkId}`;
  if (worker) {
    if (type === "JOB_TIME_CHANGED") return "/worker/applications";
    if (type === "BOOKING_REQUESTED" || type === "PRICE_OFFERED" || type === "DISPUTE_OPENED") return `/worker/bookings/${linkId}`;
    const over = ["APPLICATION_REJECTED", "BOOKING_CANCELLED", "BOOKING_EXPIRED", "WORK_COMPLETED", "PAYOUT_SENT", "DISPUTE_DECIDED"].includes(type);
    return over ? "/worker/history" : "/worker/ongoing";
  }
  if (type === "WORKER_NO_SHOW") return "/marketplace?tab=labor";
  return type === "NEW_APPLICATION" ? `/jobs/${linkId}` : `/requests/${linkId}`;
}
