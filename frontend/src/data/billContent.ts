import type { Language } from "@/data/landingContent";

const bn = {
  due: "কর্মীকে দিতে হবে",
  dueWorker: "কাস্টমার থেকে পাবেন",
  price: "কাজের দাম",
  extra: (minutes: string) => `বাড়তি ${minutes} মিনিট`,
  credit: "অগ্রিম থেকে বাদ",
  creditWorker: "বিকাশে পাবেন",
};

const en: typeof bn = {
  due: "To pay the worker",
  dueWorker: "You get from the customer",
  price: "Price of the work",
  extra: (minutes) => `${minutes} extra minutes`,
  credit: "Paid with the advance",
  creditWorker: "You get by bKash",
};

export const billContent: Record<Language, typeof bn> = { bn, en };
