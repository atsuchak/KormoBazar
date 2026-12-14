export type Language = "bn" | "en";

export interface CategoryItem {
  id: string;
  title: string;
  description: string;
  examples: string[];
  cta: string;
}

export interface StepItem {
  step: string;
  title: string;
  description: string;
}

export interface FeatureItem {
  title: string;
  description: string;
}

export interface LandingCopy {
  brand: string;
  nav: {
    services: string;
    howItWorks: string;
    whyUs: string;
    login: string;
    getStarted: string;
    toggleLabel: string;
  };
  hero: {
    badge: string;
    titleStart: string;
    titleHighlight: string;
    subtitle: string;
    primaryButton: string;
    secondaryButton: string;
    imageAlt: string;
    servicePlaceholder: string;
    locationPlaceholder: string;
    searchButton: string;
    popularLabel: string;
    popularTags: string[];
  };
  categories: {
    heading: string;
    subheading: string;
    items: CategoryItem[];
  };
  howItWorks: {
    heading: string;
    subheading: string;
    steps: StepItem[];
  };
  whyUs: {
    heading: string;
    subheading: string;
    features: FeatureItem[];
  };
  cta: {
    heading: string;
    subheading: string;
    hireButton: string;
    joinButton: string;
  };
  footer: {
    tagline: string;
    rights: string;
  };
}

export const landingContent: Record<Language, LandingCopy> = {
  bn: {
    brand: "কর্মবাজার",
    nav: {
      services: "সেবাসমূহ",
      howItWorks: "কীভাবে কাজ করে",
      whyUs: "কেন কর্মবাজার",
      login: "লগইন",
      getStarted: "শুরু করুন",
      toggleLabel: "ভাষা ও ফন্ট পরিবর্তন",
    },
    hero: {
      badge: "মধ্যস্থতাকারী ছাড়াই সরাসরি সংযোগ",
      titleStart: "দক্ষ শ্রমিক, যন্ত্রপাতি ও হোম সার্ভিস",
      titleHighlight: "একই প্ল্যাটফর্মে",
      subtitle:
        "আপনার এলাকার যাচাইকৃত শ্রমিক নিয়োগ করুন, কৃষি বা নির্মাণ যন্ত্রপাতি ভাড়া নিন এবং ঘরের যেকোনো কাজের জন্য বিশ্বস্ত টেকনিশিয়ান খুঁজুন সহজেই।",
      primaryButton: "সেবা খুঁজুন",
      secondaryButton: "প্রোভাইডার হিসেবে যুক্ত হোন",
      imageAlt: "কর্মবাজার শ্রম, যন্ত্রপাতি ও হোম সার্ভিস প্ল্যাটফর্ম",
      servicePlaceholder: "কী খুঁজছেন? (যেমন: ইলেকট্রিশিয়ান, ট্রাক্টর)",
      locationPlaceholder: "এলাকা / লোকেশন",
      searchButton: "খুঁজুন",
      popularLabel: "জনপ্রিয়:",
      popularTags: ["ইলেকট্রিশিয়ান", "প্লাম্বার", "ট্রাক্টর", "রাজমিস্ত্রি", "এসি সার্ভিস"],
    },
    categories: {
      heading: "আমাদের প্রধান সেবাসমূহ",
      subheading: "প্রয়োজন অনুযায়ী ক্যাটাগরি বেছে নিন এবং কাছাকাছি সেবা প্রদানকারীর সাথে যুক্ত হোন।",
      items: [
        {
          id: "labor",
          title: "শ্রমিক নিয়োগ",
          description:
            "দক্ষতা, মজুরি ও অবস্থান দেখে সরাসরি শ্রমিক নিয়োগ দিন। একসাথে একাধিক শ্রমিক বুকিংয়ের সুবিধা।",
          examples: ["রাজমিস্ত্রি", "কৃষি শ্রমিক", "লোডিং কর্মী"],
          cta: "শ্রমিক খুঁজুন",
        },
        {
          id: "machinery",
          title: "যন্ত্রপাতি ভাড়া",
          description:
            "ঘণ্টা, দিন বা সপ্তাহের হিসাবে প্রয়োজনীয় যন্ত্রপাতি ভাড়া নিন। অপারেটর ও ডেলিভারি অপশনসহ।",
          examples: ["ট্রাক্টর", "হার্ভেস্টার", "এক্সকাভেটর"],
          cta: "যন্ত্রপাতি দেখুন",
        },
        {
          id: "home",
          title: "হোম সার্ভিস",
          description:
            "ঘরের জরুরি মেরামত বা রক্ষণাবেক্ষণের জন্য কাছের যাচাইকৃত টেকনিশিয়ান ও কর্মী খুঁজে নিন।",
          examples: ["ইলেকট্রিশিয়ান", "প্লাম্বার", "এসি মেকানিক"],
          cta: "সার্ভিস বুক করুন",
        },
      ],
    },
    howItWorks: {
      heading: "কীভাবে কাজ করে",
      subheading: "মাত্র তিনটি সহজ ধাপে আপনার প্রয়োজনীয় সেবা নিশ্চিত করুন।",
      steps: [
        {
          step: "০১",
          title: "খুঁজুন ও তুলনা করুন",
          description: "লোকেশন ও ক্যাটাগরি দিয়ে কাছাকাছি কর্মী বা যন্ত্রপাতির রেটিং ও মূল্য দেখুন।",
        },
        {
          step: "০২",
          title: "সরাসরি কথা ও বুকিং",
          description: "মধ্যস্থতাকারী ছাড়াই সরাসরি দাম আলোচনা করে বুকিং রিকোয়েস্ট পাঠান।",
        },
        {
          step: "০৩",
          title: "নিরাপদ পেমেন্ট ও রিভিউ",
          description: "কাজ শেষে অনলাইনে নিরাপদ পেমেন্ট করুন এবং আপনার অভিজ্ঞতা অনুযায়ী রিভিউ দিন।",
        },
      ],
    },
    whyUs: {
      heading: "কেন কর্মবাজার ব্যবহার করবেন",
      subheading: "স্বচ্ছতা, নিরাপত্তা ও দ্রুত সেবার নিশ্চয়তা।",
      features: [
        {
          title: "এনআইডি ও ওটিপি যাচাইকৃত প্রোফাইল",
          description: "প্রতিটি কর্মী ও সেবা প্রদানকারীর পরিচয় যাচাই করা, যাতে আপনি নিশ্চিন্তে কাজ করাতে পারেন।",
        },
        {
          title: "জিপিএস ভিত্তিক নিকটস্থ সার্চ",
          description: "আপনার সবচেয়ে কাছের সহজলভ্য কর্মী ও যন্ত্রপাতি দ্রুত খুঁজে পাওয়ার স্মার্ট সুবিধা।",
        },
        {
          title: "কোনো অতিরিক্ত দালাল খরচ নেই",
          description: "গ্রাহক ও কর্মী সরাসরি যোগাযোগ করায় ন্যায্য মজুরি ও সঠিক মূল্য নিশ্চিত হয়।",
        },
        {
          title: "নিরাপদ অনলাইন পেমেন্ট",
          description: "SSLCommerz-এর মাধ্যমে ঝামেলামুক্ত ও নির্ভরযোগ্য লেনদেনের ব্যবস্থা।",
        },
      ],
    },
    cta: {
      heading: "আজই আপনার কাজ শুরু করুন",
      subheading:
        "দক্ষ কর্মী খুঁজছেন অথবা নিজের সেবা ও যন্ত্রপাতি ভাড়া দিতে চান? এখনই কর্মবাজারে যুক্ত হোন।",
      hireButton: "সেবা খুঁজুন",
      joinButton: "প্রোভাইডার হিসেবে যুক্ত হোন",
    },
    footer: {
      tagline: "শ্রম, যন্ত্রপাতি ও হোম সার্ভিসের বিশ্বস্ত ডিজিটাল মার্কেটপ্লেস।",
      rights: "© ২০২৬ কর্মবাজার (KormoBazar)। সর্বস্বত্ব সংরক্ষিত।",
    },
  },
  en: {
    brand: "KormoBazar",
    nav: {
      services: "Services",
      howItWorks: "How it works",
      whyUs: "Why KormoBazar",
      login: "Log in",
      getStarted: "Get Started",
      toggleLabel: "Switch language and font",
    },
    hero: {
      badge: "Direct connection without middlemen",
      titleStart: "Skilled workers, machinery & home services",
      titleHighlight: "in one place",
      subtitle:
        "Hire verified local workers, rent agricultural or construction machinery, and book trusted home service technicians effortlessly.",
      primaryButton: "Find Services",
      secondaryButton: "Join as a Provider",
      imageAlt: "KormoBazar labor, machinery, and home service illustration",
      servicePlaceholder: "What do you need? (e.g. Electrician, Tractor)",
      locationPlaceholder: "Area / Location",
      searchButton: "Search",
      popularLabel: "Popular:",
      popularTags: ["Electrician", "Plumber", "Tractor", "Mason", "AC Repair"],
    },
    categories: {
      heading: "Core Services",
      subheading: "Pick a category and connect directly with verified providers near you.",
      items: [
        {
          id: "labor",
          title: "Labor Marketplace",
          description:
            "Browse worker profiles by skill, expected wage, and location. Hire one or multiple workers together.",
          examples: ["Masons", "Farm Workers", "Loaders"],
          cta: "Find Workers",
        },
        {
          id: "machinery",
          title: "Machinery Rental",
          description:
            "Rent heavy or farm equipment hourly, daily, or weekly with optional operator and delivery support.",
          examples: ["Tractors", "Harvesters", "Excavators"],
          cta: "Browse Machinery",
        },
        {
          id: "home",
          title: "Home Services",
          description:
            "Find nearby technicians for everyday repairs, installation, and home maintenance with transparent ratings.",
          examples: ["Electricians", "Plumbers", "AC Mechanics"],
          cta: "Book a Service",
        },
      ],
    },
    howItWorks: {
      heading: "How It Works",
      subheading: "Get your job done in three simple steps.",
      steps: [
        {
          step: "01",
          title: "Search & Compare",
          description: "Filter nearby workers or machinery by location, availability, wage, and ratings.",
        },
        {
          step: "02",
          title: "Negotiate & Book",
          description: "Connect directly without middlemen, agree on pricing, and send a booking request.",
        },
        {
          step: "03",
          title: "Pay Safely & Review",
          description: "Complete payment online securely after the job and leave a verified rating.",
        },
      ],
    },
    whyUs: {
      heading: "Why KormoBazar",
      subheading: "Built for transparency, speed, and trust.",
      features: [
        {
          title: "NID & OTP Verified Profiles",
          description: "Every worker and service provider goes through identity checks for peace of mind.",
        },
        {
          title: "GPS Nearby Discovery",
          description: "Quickly locate available workers and equipment closest to your job site.",
        },
        {
          title: "Zero Middleman Fees",
          description: "Direct communication ensures fair wages for workers and lower costs for customers.",
        },
        {
          title: "Secure Online Payments",
          description: "Reliable and hassle-free digital transactions powered by SSLCommerz.",
        },
      ],
    },
    cta: {
      heading: "Ready to get started?",
      subheading:
        "Whether you need to hire help or list your skills and machinery, join KormoBazar today.",
      hireButton: "Find Services",
      joinButton: "Join as a Provider",
    },
    footer: {
      tagline: "Direct digital marketplace for labor, machinery rental, and home services.",
      rights: "© 2026 KormoBazar. All rights reserved.",
    },
  },
};

