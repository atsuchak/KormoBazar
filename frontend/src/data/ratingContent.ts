import type { Language } from "@/data/landingContent";

const bn = {
  title: (name: string) => `${name} এর সাথে কাজ কেমন হলো?`,
  stars: "রেটিং",
  comment: "কিছু বলতে চান? (না দিলেও হবে)",
  send: "রেটিং দিন",
  skip: "এখন না",
  confirm: {
    title: (name: string) => `${name} বলছেন কাজ শেষ। সত্যিই শেষ হয়েছে?`,
    note: "উত্তর না দিলে ১২ ঘণ্টা পর কাজ শেষ ধরা হবে",
    yes: "হ্যাঁ, শেষ",
    no: "শেষ হয়নি",
    failed: "উত্তর পাঠানো যায়নি। আবার চেষ্টা করুন।",
  },
  failed: "রেটিং পাঠানো যায়নি। আবার চেষ্টা করুন।",
};

const en: typeof bn = {
  title: (name) => `How was the work with ${name}?`,
  stars: "Rating",
  comment: "Anything to say? (optional)",
  send: "Send rating",
  skip: "Not now",
  confirm: {
    title: (name) => `${name} says the work is done. Is it really done?`,
    note: "Without an answer it counts as done after 12 hours",
    yes: "Yes, done",
    no: "Not done",
    failed: "Your answer was not sent. Try again.",
  },
  failed: "The rating was not sent. Try again.",
};

export const ratingContent: Record<Language, typeof bn> = { bn, en };
