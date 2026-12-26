import type { Language } from "@/data/landingContent";

const bn = {
  title: "আপনার অ্যাকাউন্ট স্থগিত আছে",
  reason: (reason: string) => `কারণ: ${reason}`,
  rule: "চলমান কাজ ও ভাড়া শেষ করতে পারবেন, কিন্তু নতুন কিছু শুরু করতে পারবেন না।",
  blocked: "এখন এটি করা যাবে না",
  ok: "ঠিক আছে",
};

const en: typeof bn = {
  title: "Your account is suspended",
  reason: (reason) => `Reason: ${reason}`,
  rule: "You can finish running work and rentals, but you cannot start anything new.",
  blocked: "This is not possible now",
  ok: "OK",
};

export const suspensionContent: Record<Language, typeof bn> = { bn, en };
