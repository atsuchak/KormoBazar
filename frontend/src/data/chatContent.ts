import type { Language } from "@/data/landingContent";

const bn = {
  title: "মেসেজ",
  empty: "এখনও কোনো মেসেজ নেই",
  emptyNote: "কাজ বা ভাড়া পাকা হলে এখানে কথা বলতে পারবেন",
  start: "মেসেজ লিখুন",
  you: "আপনি:",
  unread: "নতুন",
  firstMessage: "এখনও কেউ কিছু লেখেননি",
  older: "আগের মেসেজ দেখুন",
  send: "পাঠান",
  failed: "মেসেজ যায়নি। আবার পাঠান।",
  tooMany: "অনেক মেসেজ পাঠিয়েছেন। এক মিনিট পরে পাঠান।",
  notFound: "এই মেসেজ খোলা যাচ্ছে না",
  reconnecting: "সংযোগ নেই, আবার চেষ্টা হচ্ছে",
  back: "ফিরে যান",
  loading: "লোড হচ্ছে",
  loadError: "তথ্য আনা যায়নি",
  retry: "আবার চেষ্টা করুন",
};

const en: typeof bn = {
  title: "Messages",
  empty: "No messages yet",
  emptyNote: "You can talk here once work or a rental is confirmed",
  start: "Write a message",
  you: "You:",
  unread: "new",
  firstMessage: "Nobody has written yet",
  older: "Show older messages",
  send: "Send",
  failed: "Not sent. Try again.",
  tooMany: "Too many messages. Wait a minute.",
  notFound: "These messages cannot be opened",
  reconnecting: "No connection, trying again",
  back: "Go back",
  loading: "Loading",
  loadError: "Could not load this",
  retry: "Try again",
};

export const chatContent: Record<Language, typeof bn> = { bn, en };
