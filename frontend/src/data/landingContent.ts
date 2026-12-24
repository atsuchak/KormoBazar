export type Language = "bn" | "en";

interface TextItem {
  title: string;
  description: string;
}

export interface LandingCopy {
  nav: { marketplace: string; login: string; signup: string };
  hero: { title: string; subtitle: string; browse: string; join: string };
  /** Category names come from the database. `query` is the English name the marketplace search matches. */
  trades: { heading: string; items: { query: string; name: string }[]; machinery: TextItem };
  steps: {
    heading: string;
    items: TextItem[];
    preview: { caption: string; trade: string; amount: string; area: string; distance: string; when: string };
  };
  promises: { heading: string; items: TextItem[] };
  footer: { heading: string; hire: string; work: string; help: string; rights: string };
}

export const landingContent: Record<Language, LandingCopy> = {
  bn: {
    nav: { marketplace: "মার্কেটপ্লেস", login: "লগইন", signup: "অ্যাকাউন্ট খুলুন" },
    hero: {
      title: "কাছের মিস্ত্রি ডাকুন, কাছের কাজ ধরুন",
      subtitle: "কী কাজ, কখন আর কত টাকা, আগে থেকেই জানা থাকে। কথা হয় সরাসরি, মাঝে কেউ নেই।",
      browse: "মার্কেটপ্লেস দেখুন",
      join: "কাজ করতে চাই",
    },
    trades: {
      heading: "কোন কাজের মানুষ লাগবে?",
      items: [
        { query: "Mason", name: "রাজমিস্ত্রি" },
        { query: "Electrician", name: "ইলেকট্রিশিয়ান" },
        { query: "Plumber", name: "প্লাম্বার" },
        { query: "Painter", name: "রংমিস্ত্রি" },
        { query: "Carpenter", name: "কাঠমিস্ত্রি" },
        { query: "Mason helper", name: "জোগালি" },
        { query: "Day labourer", name: "দিনমজুর" },
        { query: "Farm worker", name: "কৃষিশ্রমিক" },
      ],
      machinery: { title: "যন্ত্রপাতি ভাড়া", description: "ট্রাক্টর, ক্রেন, পানির পাম্প" },
    },
    steps: {
      heading: "অনুরোধ থেকে কাজ, চার ধাপে",
      items: [
        { title: "কাজের কথা জানান", description: "কী কাজ, কোথায়, কখন, আর কত টাকা দেবেন" },
        { title: "কাছের কর্মীর ফোনে যায়", description: "যাঁরা অনলাইনে আছেন আর কাজটি পারেন, তাঁরাই অনুরোধ পান" },
        { title: "একজন কাজটি নেন", description: "তাঁর ওই সময়টুকু আপনার জন্য ধরা থাকে" },
        { title: "আপনি নিশ্চিত করেন", description: "এরপর কর্মী আপনার ঠিকানা ও ফোন নম্বর দেখতে পান" },
      ],
      preview: {
        caption: "কর্মীর ফোনে অনুরোধ যেভাবে আসে",
        trade: "ইলেকট্রিশিয়ান",
        amount: "৳৮০০",
        area: "মিরপুর ১০, ঢাকা",
        distance: "১.২ কিমি",
        when: "আজ, বিকাল ৪টা থেকে সন্ধ্যা ৬টা",
      },
    },
    promises: {
      heading: "কাজের আগেই সব কথা পরিষ্কার",
      items: [
        { title: "টাকার অঙ্ক আগে", description: "কত টাকা পাবেন, কর্মী সেটা দেখেই কাজ নেন" },
        { title: "নম্বর থাকে গোপন", description: "কাজ নিশ্চিত হওয়ার আগে আপনার ঠিকানা বা ফোন নম্বর কেউ দেখেন না" },
        { title: "কাছের মানুষ আগে", description: "কাছের কর্মীরা আগে অনুরোধ পান, দূরের কর্মীরা পরে" },
        { title: "এক সময়ে এক কাজ", description: "একই সময়ে একজন কর্মী দুই জায়গায় কাজ নিতে পারেন না" },
      ],
    },
    footer: {
      heading: "আজ কোন কাজটা সারবেন?",
      hire: "মিস্ত্রি খুঁজুন",
      work: "কাজ খুঁজুন",
      help: "সাহায্য",
      rights: "© ২০২৬ কর্মবাজার",
    },
  },
  en: {
    nav: { marketplace: "Marketplace", login: "Log in", signup: "Create account" },
    hero: {
      title: "Hire workers nearby, find work nearby",
      subtitle: "The job, the time and the pay are clear from the start. You deal directly, with no one in between.",
      browse: "Visit marketplace",
      join: "I want to work",
    },
    trades: {
      heading: "Who do you need?",
      items: [
        { query: "Mason", name: "Mason" },
        { query: "Electrician", name: "Electrician" },
        { query: "Plumber", name: "Plumber" },
        { query: "Painter", name: "Painter" },
        { query: "Carpenter", name: "Carpenter" },
        { query: "Mason helper", name: "Mason helper" },
        { query: "Day labourer", name: "Day labourer" },
        { query: "Farm worker", name: "Farm worker" },
      ],
      machinery: { title: "Rent machinery", description: "Tractors, cranes, water pumps" },
    },
    steps: {
      heading: "From request to work in four steps",
      items: [
        { title: "Describe the job", description: "What, where, when, and how much you will pay" },
        { title: "Nearby workers get it", description: "Only those who are online and know the trade" },
        { title: "One of them takes it", description: "That time slot is held for you" },
        { title: "You confirm", description: "The worker can then see your address and phone number" },
      ],
      preview: {
        caption: "How a request looks on the worker’s phone",
        trade: "Electrician",
        amount: "৳800",
        area: "Mirpur 10, Dhaka",
        distance: "1.2 km",
        when: "Today, 4 PM to 6 PM",
      },
    },
    promises: {
      heading: "Everything is clear before work starts",
      items: [
        { title: "Pay comes first", description: "Workers see the amount before they take a job" },
        { title: "Your number stays private", description: "No one sees your address or phone until you confirm" },
        { title: "Closest people first", description: "Nearby workers get the request before those further away" },
        { title: "One job at a time", description: "A worker cannot take two jobs for the same hours" },
      ],
    },
    footer: {
      heading: "What needs doing today?",
      hire: "Find a worker",
      work: "Find work",
      help: "Help",
      rights: "© 2026 KormoBazar",
    },
  },
};
