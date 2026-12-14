import type { Language } from "@/data/landingContent";
import { getDemoLaborFallback } from "@/data/marketplaceContent";
import type { WorkerProfileData } from "@/lib/api";

export interface WorkerProfileCopy {
  backToMarketplace: string;
  breadcrumbLabor: string;
  dossierLabel: string;
  shareProfile: string;
  linkCopied: string;
  status: {
    available: string;
    booked: string;
    unavailable: string;
  };
  verification: {
    nidVerified: string;
    nidPending: string;
    addressVerified: string;
    phoneVerified: string;
    memberSincePrefix: string;
  };
  metrics: {
    experienceLabel: string;
    experienceUnit: string;
    completedLabel: string;
    completedUnit: string;
    ratingLabel: string;
    ratingNoReviews: string;
    radiusLabel: string;
    kmUnit: string;
  };
  sections: {
    bioTitle: string;
    bioFallback: string;
    skillsTitle: string;
    skillsSubtitle: string;
    rateColumn: string;
    defaultSkillDesc: string;
    territoryTitle: string;
    territorySubtitle: string;
    mapStreet: string;
    mapSatellite: string;
    reviewsTitle: string;
    reviewsEmptyTitle: string;
    reviewsEmptyDesc: string;
    outOfFive: string;
    reviewsCountSuffix: string;
    nearbyTitle: string;
    nearbyViewAll: string;
    viewProfile: string;
  };
  slip: {
    title: string;
    dailyRateLabel: string;
    perDay: string;
    durationLabel: string;
    daySingular: string;
    dayPlural: string;
    estimatedTotalLabel: string;
    directWageNote: string;
    bookAction: string;
    availabilityNoteAvailable: string;
    availabilityNoteBooked: string;
    guarantees: string[];
  };
  loading: string;
  notFoundTitle: string;
  notFoundDesc: string;
  backButton: string;
}

export const workerProfileContent: Record<Language, WorkerProfileCopy> = {
  bn: {
    backToMarketplace: "মার্কেটপ্লেস",
    breadcrumbLabor: "শ্রমিক",
    dossierLabel: "কর্মী নথি",
    shareProfile: "লিংক কপি",
    linkCopied: "কপি হয়েছে",
    status: {
      available: "কাজের জন্য প্রস্তুত",
      booked: "বর্তমানে কাজে ব্যস্ত",
      unavailable: "সাময়িক বিরতিতে",
    },
    verification: {
      nidVerified: "এনআইডি যাচাইকৃত",
      nidPending: "এনআইডি যাচাই প্রক্রিয়াধীন",
      addressVerified: "ঠিকানা যাচাইকৃত",
      phoneVerified: "ফোন যাচাইকৃত",
      memberSincePrefix: "সদস্য",
    },
    metrics: {
      experienceLabel: "অভিজ্ঞতা",
      experienceUnit: "বছর",
      completedLabel: "সম্পন্ন কাজ",
      completedUnit: "টি কাজ",
      ratingLabel: "গড় রেটিং",
      ratingNoReviews: "নতুন",
      radiusLabel: "কাজের সীমা",
      kmUnit: "কিমি",
    },
    sections: {
      bioTitle: "কাজের ধরন ও অভিজ্ঞতা",
      bioFallback:
        "দক্ষ ও সময়নিষ্ঠ কর্মী। কাজের সরঞ্জাম সাথে নিয়ে নির্ধারিত সময়ে কাজ শুরু ও সম্পন্ন করেন।",
      skillsTitle: "দক্ষতা ও কাজের তালিকা",
      skillsSubtitle: "প্রতিটি কাজের মজুরি সরাসরি কর্মীর নির্ধারিত দৈনিক হারের ওপর ভিত্তি করে",
      rateColumn: "দৈনিক মজুরি",
      defaultSkillDesc: "সরাসরি সাইট ভিজিট, সমস্যা নির্ণয় ও মানসম্মত মেরামত কাজ।",
      territoryTitle: "কাজের এলাকা ও সীমানা",
      territorySubtitle: "এই এলাকার আশেপাশে সরাসরি যাতায়াত করে কাজ করেন",
      mapStreet: "ম্যাপ",
      mapSatellite: "স্যাটেলাইট",
      reviewsTitle: "গ্রাহকদের মূল্যায়ন",
      reviewsEmptyTitle: "এখনো কোনো রিভিউ নেই",
      reviewsEmptyDesc:
        "এই কর্মীর কাজ শেষে প্রথম গ্রাহক হিসেবে আপনার অভিজ্ঞতা ও রেটিং শেয়ার করতে পারবেন।",
      outOfFive: "৫ এর মধ্যে",
      reviewsCountSuffix: "টি মূল্যায়ন",
      nearbyTitle: "একই এলাকার আরও কর্মী",
      nearbyViewAll: "সব শ্রমিক দেখুন",
      viewProfile: "প্রোফাইল দেখুন",
    },
    slip: {
      title: "মজুরি ও বুকিং স্লিপ",
      dailyRateLabel: "দৈনিক নির্ধারিত মজুরি",
      perDay: "/দিন",
      durationLabel: "আনুমানিক কাজের সময়",
      daySingular: "দিন",
      dayPlural: "দিন",
      estimatedTotalLabel: "মোট আনুমানিক খরচ",
      directWageNote: "দালাল বা মধ্যস্থতাকারী ছাড়া সরাসরি মজুরি",
      bookAction: "বুকিং অনুরোধ পাঠান",
      availabilityNoteAvailable: "আজ বা আগামীকালের কাজের জন্য অনুরোধ পাঠানো যাবে।",
      availabilityNoteBooked: "বর্তমানে অন্য কাজে ব্যস্ত, পরবর্তী তারিখের জন্য অনুরোধ দিন।",
      guarantees: [
        "মালিক-কর্মী সরাসরি আলোচনা, শূন্য কমিশন",
        "কাজ শুরুর আগে সরঞ্জাম ও কাজের পরিধি নিশ্চিতকরণ",
        "কাজ সম্পন্ন হওয়ার পর নিরাপদ পেমেন্ট নিষ্পত্তি",
      ],
    },
    loading: "কর্মীর প্রোফাইল লোড হচ্ছে...",
    notFoundTitle: "কর্মীর প্রোফাইল পাওয়া যায়নি",
    notFoundDesc:
      "এই নথির কর্মীটি বর্তমানে মার্কেটপ্লেসে সক্রিয় নেই অথবা লিংকটি সঠিক নয়।",
    backButton: "মার্কেটপ্লেসে ফিরে যান",
  },
  en: {
    backToMarketplace: "Marketplace",
    breadcrumbLabor: "Workers",
    dossierLabel: "Worker Record",
    shareProfile: "Copy Link",
    linkCopied: "Copied",
    status: {
      available: "Available for Hire",
      booked: "Currently Booked",
      unavailable: "Temporarily Unavailable",
    },
    verification: {
      nidVerified: "NID Verified",
      nidPending: "NID Pending",
      addressVerified: "Address Verified",
      phoneVerified: "Phone Verified",
      memberSincePrefix: "Member since",
    },
    metrics: {
      experienceLabel: "Experience",
      experienceUnit: "yrs",
      completedLabel: "Jobs Done",
      completedUnit: "jobs",
      ratingLabel: "Avg. Rating",
      ratingNoReviews: "New",
      radiusLabel: "Service Radius",
      kmUnit: "km",
    },
    sections: {
      bioTitle: "Trade Overview & Approach",
      bioFallback:
        "Punctual local tradesperson bringing standard hand tools and completing work within the agreed timeline.",
      skillsTitle: "Trades & Rate Sheet",
      skillsSubtitle: "Transparent daily wage with no broker commission added",
      rateColumn: "Daily Rate",
      defaultSkillDesc: "On-site inspection, troubleshooting, and clean execution.",
      territoryTitle: "Service Territory",
      territorySubtitle: "Covers jobs within the highlighted neighborhood radius",
      mapStreet: "Map",
      mapSatellite: "Satellite",
      reviewsTitle: "Client Reviews",
      reviewsEmptyTitle: "No reviews recorded yet",
      reviewsEmptyDesc:
        "Book this worker and leave the first verified client review once the job is completed.",
      outOfFive: "out of 5",
      reviewsCountSuffix: "reviews",
      nearbyTitle: "Other Workers Nearby",
      nearbyViewAll: "Browse all workers",
      viewProfile: "View Profile",
    },
    slip: {
      title: "Work Order & Wage Slip",
      dailyRateLabel: "Standard Daily Wage",
      perDay: "/day",
      durationLabel: "Estimated Duration",
      daySingular: "day",
      dayPlural: "days",
      estimatedTotalLabel: "Estimated Total",
      directWageNote: "Direct hire rate, zero middleman cut",
      bookAction: "Request Booking",
      availabilityNoteAvailable: "Open for same-week or next-day scheduling.",
      availabilityNoteBooked: "Currently on another job; request for upcoming dates.",
      guarantees: [
        "Direct negotiation between client and worker",
        "Tools and job scope confirmed before starting",
        "Escrow-backed payment released after completion",
      ],
    },
    loading: "Loading worker dossier...",
    notFoundTitle: "Worker profile not found",
    notFoundDesc:
      "This worker listing is no longer active or the profile link is invalid.",
    backButton: "Return to Marketplace",
  },
};

const AREA_COORDINATES: Array<{ keywords: string[]; coords: [number, number] }> = [
  { keywords: ["mirpur", "মিরপুর"], coords: [23.8069, 90.3687] },
  { keywords: ["dhanmondi", "ধানমন্ডি"], coords: [23.7461, 90.3742] },
  { keywords: ["savar", "সাভার"], coords: [23.8583, 90.2667] },
  { keywords: ["uttara", "উত্তরা"], coords: [23.8759, 90.3795] },
  { keywords: ["gulshan", "গুলশান"], coords: [23.7925, 90.4078] },
  { keywords: ["gazipur", "গাজীপুর"], coords: [23.9999, 90.4203] },
  { keywords: ["mohammadpur", "মোহাম্মদপুর"], coords: [23.7662, 90.3589] },
  { keywords: ["banani", "বনানী"], coords: [23.7937, 90.4066] },
];

export function resolveFallbackCoordinates(address: string | null): {
  latitude: number;
  longitude: number;
} {
  const normalized = (address ?? "").toLowerCase();
  for (const entry of AREA_COORDINATES) {
    if (entry.keywords.some((kw) => normalized.includes(kw))) {
      return { latitude: entry.coords[0], longitude: entry.coords[1] };
    }
  }
  return { latitude: 23.8103, longitude: 90.4125 };
}

const DEMO_SKILL_DESCRIPTIONS: Record<Language, Record<string, string>> = {
  bn: {
    "ওয়্যারিং": "বাসা, ফ্ল্যাট ও দোকানের নতুন কনসিলড ও সারফেস ওয়্যারিং।",
    "আইপিএস সেটআপ": "আইপিএস, ইনভার্টার ও অটো-চেঞ্জওভার সার্কিট সংযোগ।",
    "সার্কিট মেরামত": "ডিবি বোর্ড, এমসিবি ও শর্ট সার্কিট ত্রুটি নির্ণয়।",
    "পাইপ ফিটিং": "বাথরুম ও রান্নাঘরের গরম-ঠান্ডা পানির লাইন ফিটিং।",
    "ট্যাংক মেরামত": "ছাদের পানির ট্যাংক পরিষ্কার, ফ্লোট ভালভ ও লিক বন্ধ।",
    "মোটর লাইন": "সাবমার্সিবল ও সেন্ট্রিফুগাল পানির পাম্প পাইপ সংযোগ।",
    "প্লাস্টার": "ভেতরের ও বাইরের দেয়ালের সমান ও মজবুত প্লাস্টারিং।",
    "ইটের গাঁথুনি": "বাড়ি, সীমানা প্রাচীর ও পার্টিশন দেয়ালের গাঁথুনি।",
    "টাইলস বেস": "ফ্লোর লেভেলিং, স্ক্রিড ও টাইলস বসানোর আগে বেস তৈরি।",
  },
  en: {
    "House Wiring": "Complete concealed and surface wiring for apartments and shops.",
    "IPS Setup": "Inverter, IPS battery line, and auto-changeover breaker wiring.",
    "Breaker Faults": "Main DB board inspection, MCB replacement, and load balancing.",
    "Pipe Fitting": "Bathroom, kitchen, and sanitary cold/hot water line fitting.",
    "Tank Repair": "Overhead tank cleaning, float valve setup, and joint sealing.",
    "Motor Line": "Water motor intake, non-return valve, and riser pipe installation.",
    Brickwork: "Load-bearing walls, boundary masonry, and room partitions.",
    Plastering: "Smooth interior and weather-resistant exterior wall plastering.",
    "Tile Base": "Floor screeding, slope leveling, and surface preparation for tiling.",
  },
};

const DEMO_EXTRA_META: Record<
  number,
  {
    username: string;
    completedJobs: number;
    memberSince: string;
    reviews: Record<
      Language,
      Array<{
        id: number;
        reviewerName: string;
        rating: number;
        comment: string;
        createdAt: string;
      }>
    >;
  }
> = {
  1001: {
    username: "tariq_electric",
    completedJobs: 42,
    memberSince: "2024-03-14T00:00:00Z",
    reviews: {
      bn: [
        {
          id: 1,
          reviewerName: "রাকিবুল হাসান",
          rating: 5,
          comment: "মিরপুর ১১-তে বাসার মেইন ডিবি বোর্ড আর আইপিএস লাইন ঠিক করে দিয়েছেন। কাজ খুব পরিষ্কার, বাড়তি কোনো টাকা চাননি।",
          createdAt: "2026-11-18T10:00:00Z",
        },
        {
          id: 2,
          reviewerName: "ফারহানা আক্তার",
          rating: 5,
          comment: "সকাল ৯টায় আসার কথা ছিল, ঠিক সময়েই চলে এসেছেন। ৩টি রুমের ফ্যান ও সকেটের কাজ একদিনেই শেষ করেছেন।",
          createdAt: "2026-10-04T14:30:00Z",
        },
      ],
      en: [
        {
          id: 1,
          reviewerName: "Rakibul Hasan",
          rating: 5,
          comment: "Fixed our main DB board and IPS changeover line in Mirpur 11. Neat wiring work and kept to the exact daily rate.",
          createdAt: "2026-11-18T10:00:00Z",
        },
        {
          id: 2,
          reviewerName: "Farhana Akter",
          rating: 5,
          comment: "Arrived right at 9 AM as agreed and finished ceiling fan and socket rewiring across three rooms in one day.",
          createdAt: "2026-10-04T14:30:00Z",
        },
      ],
    },
  },
  1002: {
    username: "shafiq_plumber",
    completedJobs: 58,
    memberSince: "2023-11-08T00:00:00Z",
    reviews: {
      bn: [
        {
          id: 3,
          reviewerName: "কামরুল ইসলাম",
          rating: 5,
          comment: "পানির মোটরের চেক ভালভ আর বাথরুমের পুরনো পাইপ পরিবর্তন করেছেন। কাজের পর জায়গা পরিষ্কার করে দিয়ে গেছেন।",
          createdAt: "2026-11-22T09:15:00Z",
        },
        {
          id: 4,
          reviewerName: "নুসরাত জাহান",
          rating: 4,
          comment: "কাজ ভালো হয়েছে, তবে বাড়তি পার্টস আনতে দোকান পর্যন্ত যেতে হয়েছিল। ব্যবহার খুব ভদ্র।",
          createdAt: "2026-09-29T16:45:00Z",
        },
      ],
      en: [
        {
          id: 3,
          reviewerName: "Kamrul Islam",
          rating: 5,
          comment: "Replaced our water motor check-valve and leaky bathroom joints. Tested pressure thoroughly before leaving.",
          createdAt: "2026-11-22T09:15:00Z",
        },
        {
          id: 4,
          reviewerName: "Nusrat Jahan",
          rating: 4,
          comment: "Solid repair work and polite communication. Needed one trip to pick up a connector, everything held up well.",
          createdAt: "2026-09-29T16:45:00Z",
        },
      ],
    },
  },
  1003: {
    username: "karim_mason",
    completedJobs: 36,
    memberSince: "2024-06-02T00:00:00Z",
    reviews: {
      bn: [
        {
          id: 5,
          reviewerName: "মাহমুদুল হক",
          rating: 5,
          comment: "ছাদের প্যারাপেট ওয়াল আর স্যাঁতসেঁতে দেয়ালের প্লাস্টার নতুন করে করিয়েছি। মাপমতো মজুরি, কোনো ঝামেলা হয়নি।",
          createdAt: "2026-11-10T11:20:00Z",
        },
      ],
      en: [
        {
          id: 5,
          reviewerName: "Mahmudul Haque",
          rating: 5,
          comment: "Re-plastered our damp rooftop parapet wall cleanly. Straight edges and fair daily rate.",
          createdAt: "2026-11-10T11:20:00Z",
        },
      ],
    },
  },
};

export function getDemoWorkerProfileFallback(
  workerId: number,
  lang: Language
): WorkerProfileData | null {
  const base = getDemoLaborFallback(lang).find((w) => w.workerId === workerId);
  if (!base) return null;

  const extra = DEMO_EXTRA_META[workerId];
  const coords = resolveFallbackCoordinates(base.address);
  const reviews = extra?.reviews[lang] ?? [];
  const averageRating =
    reviews.length > 0
      ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
      : 0;

  return {
    workerId: base.workerId,
    fullName: base.fullName,
    username: extra?.username ?? `worker_${base.workerId}`,
    occupation: base.occupation,
    skills: base.skills.map((skillName) => ({
      name: skillName,
      description: DEMO_SKILL_DESCRIPTIONS[lang][skillName] ?? null,
    })),
    bio: base.bio,
    address: base.address,
    latitude: coords.latitude,
    longitude: coords.longitude,
    expectedDailyWage: base.expectedDailyWage,
    experienceYears: base.experienceYears,
    serviceRadiusKm: base.serviceRadiusKm,
    availabilityStatus: base.availabilityStatus,
    nidVerified: base.nidVerified,
    addressVerified: true,
    phoneVerified: true,
    profileImageUrl: base.profileImageUrl,
    memberSince: extra?.memberSince ?? "2025-01-01T00:00:00Z",
    completedJobsCount: extra?.completedJobs ?? 12,
    averageRating,
    totalReviews: reviews.length,
    reviews,
  };
}
