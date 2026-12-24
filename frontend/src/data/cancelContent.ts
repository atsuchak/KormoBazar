import type { Language } from "@/data/landingContent";
import type { CancelReason } from "@/lib/api";

const bn = {
  why: "কেন বাতিল করছেন?",
  other: "কারণটা লিখুন",
  reasons: {
    CHANGED_PLAN: "এখন আর কাজটা লাগবে না",
    WRONG_DETAILS: "ঠিকানা বা কাজের তথ্য ভুল দিয়েছি",
    TIME_CHANGED: "অন্য সময়ে করাতে চাই",
    FOUND_SOMEONE_ELSE: "অন্য কাউকে পেয়ে গেছি",
    TAKING_TOO_LONG: "অনেক সময় লাগছে",
    WORKER_LATE: "কর্মী আসতে দেরি করছেন",
    WORKER_UNREACHABLE: "কর্মীর সাথে যোগাযোগ করা যাচ্ছে না",
    WORKER_ASKED: "কর্মী বাতিল করতে বলেছেন",
    SICK_OR_EMERGENCY: "অসুস্থ বা জরুরি সমস্যা",
    TOO_FAR: "কাজের জায়গা অনেক দূরে",
    CANNOT_MAKE_TIME: "সময়মতো পৌঁছাতে পারব না",
    OTHER_WORK: "অন্য কাজ পড়ে গেছে",
    WORK_IS_DIFFERENT: "কাজটা যেমন বলা হয়েছিল তেমন না",
    CUSTOMER_UNREACHABLE: "কাস্টমারের সাথে যোগাযোগ করা যাচ্ছে না",
    CUSTOMER_ASKED: "কাস্টমার বাতিল করতে বলেছেন",
    OTHER: "অন্য কারণ",
  } as Record<CancelReason, string>,
};

const en: typeof bn = {
  why: "Why are you cancelling?",
  other: "Write the reason",
  reasons: {
    CHANGED_PLAN: "I no longer need this work",
    WRONG_DETAILS: "I gave a wrong address or wrong details",
    TIME_CHANGED: "I want it at another time",
    FOUND_SOMEONE_ELSE: "I found someone else",
    TAKING_TOO_LONG: "It is taking too long",
    WORKER_LATE: "The worker is late",
    WORKER_UNREACHABLE: "I cannot reach the worker",
    WORKER_ASKED: "The worker asked me to cancel",
    SICK_OR_EMERGENCY: "I am ill or have an emergency",
    TOO_FAR: "The place of work is too far",
    CANNOT_MAKE_TIME: "I cannot get there in time",
    OTHER_WORK: "I have other work now",
    WORK_IS_DIFFERENT: "The work is not as described",
    CUSTOMER_UNREACHABLE: "I cannot reach the customer",
    CUSTOMER_ASKED: "The customer asked me to cancel",
    OTHER: "Another reason",
  },
};

export const cancelContent: Record<Language, typeof bn> = { bn, en };
