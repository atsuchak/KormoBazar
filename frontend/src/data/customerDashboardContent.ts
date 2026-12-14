import type { Language } from "@/data/landingContent";
import type { ProfileChecklistItem } from "@/lib/api";

export interface DashboardCopy {
  brand: string;
  roleLabel: string;
  nav: {
    dashboard: string;
    labor: string;
    machinery: string;
    services: string;
    myPosts: string;
    bookings: string;
    profile: string;
    logout: string;
  };
  topbar: {
    greeting: string;
    searchPlaceholder: string;
    toggleLabel: string;
    notificationsLabel: string;
    profileCompleteLabel: string;
  };
  gateStrip: {
    completedSuffix: string;
    remainingPrefix: string;
    ctaButton: string;
    checklistLabels: Record<ProfileChecklistItem["key"], string>;
  };
  stats: {
    activeBookings: string;
    completedJobs: string;
    totalPosts: string;
    escrowHeld: string;
  };
  quickActions: {
    postJob: string;
    lockedHint: string;
  };
  marketplace: {
    nearbyTitle: string;
    generalTitle: string;
    locationNoticeTitle: string;
    locationNoticeDesc: string;
    locationNoticeCta: string;
    tabs: {
      all: string;
      labor: string;
      machinery: string;
      services: string;
    };
    kindBadges: {
      LABOR: string;
      MACHINERY: string;
      SERVICE: string;
    };
    previewTag: string;
    available: string;
    booked: string;
    nidVerified: string;
    operatorIncluded: string;
    deliveryAvailable: string;
    viewDetails: string;
    bookNow: string;
    bookLocked: string;
    perDay: string;
    perHour: string;
    perWeek: string;
    fixedRate: string;
    fromPrice: string;
    experienceYears: string;
    emptySearch: string;
  };
  recentBookings: {
    title: string;
    emptyTitle: string;
    emptyDesc: string;
    types: Record<"LABOR" | "MACHINERY" | "SERVICE", string>;
  };
  modals: {
    gateTitle: string;
    gateDesc: string;
    gateMissingTitle: string;
    gateAction: string;
    close: string;
    profileNextTitle: string;
    profileNextDesc: string;
    subpageSoonTitle: string;
    subpageSoonDesc: string;
    detailsBookLocked: string;
  };
  loading: string;
  errorTitle: string;
  retry: string;
}

export const customerDashboardContent: Record<Language, DashboardCopy> = {
  bn: {
    brand: "কর্মবাজার",
    roleLabel: "গ্রাহক ড্যাশবোর্ড",
    nav: {
      dashboard: "ড্যাশবোর্ড",
      labor: "শ্রমিক খুঁজুন",
      machinery: "যন্ত্রপাতি ভাড়া",
      services: "হোম সার্ভিস",
      myPosts: "আমার কাজের পোস্ট",
      bookings: "বুকিং ও পেমেন্ট",
      profile: "প্রোফাইল ও যাচাই",
      logout: "লগআউট",
    },
    topbar: {
      greeting: "স্বাগতম",
      searchPlaceholder: "শ্রমিক, ট্র্যাক্টর বা সেবা খুঁজুন...",
      toggleLabel: "ভাষা পরিবর্তন করুন",
      notificationsLabel: "নোটিফিকেশন",
      profileCompleteLabel: "প্রোফাইল সম্পন্ন",
    },
    gateStrip: {
      completedSuffix: "প্রোফাইল সম্পন্ন",
      remainingPrefix: "বাকি আছে:",
      ctaButton: "প্রোফাইল সম্পন্ন করুন",
      checklistLabels: {
        full_name: "পুরো নাম",
        email: "ইমেইল",
        email_verified: "ইমেইল OTP",
        phone: "মোবাইল নম্বর",
        address_verified: "ঠিকানা ও ম্যাপ",
        nid_verified: "এনআইডি",
      },
    },
    stats: {
      activeBookings: "চলমান বুকিং",
      completedJobs: "সম্পন্ন কাজ",
      totalPosts: "কাজের পোস্ট",
      escrowHeld: "জমা টাকা (এসক্রো)",
    },
    quickActions: {
      postJob: "কাজ পোস্ট করুন",
      lockedHint: "কাজ পোস্ট ও বুকিং করতে প্রোফাইল ১০০% সম্পন্ন করুন",
    },
    marketplace: {
      nearbyTitle: "আপনার কাছাকাছি পাওয়া যাচ্ছে",
      generalTitle: "মার্কেটপ্লেস তালিকা",
      locationNoticeTitle: "কাছাকাছি সেবা দেখতে ঠিকানা যাচাই করুন",
      locationNoticeDesc:
        "আপনার প্রোফাইলে এখনো ম্যাপ লোকেশন সেট করা হয়নি। প্রোফাইল থেকে ঠিকানা যাচাই করলে আপনার এলাকার কাছাকাছি শ্রমিক ও যন্ত্রপাতি দেখতে পারবেন।",
      locationNoticeCta: "লোকেশন সেট করুন",
      tabs: {
        all: "সবগুলো",
        labor: "শ্রমিক",
        machinery: "যন্ত্রপাতি",
        services: "হোম সার্ভিস",
      },
      kindBadges: {
        LABOR: "শ্রমিক",
        MACHINERY: "যন্ত্রপাতি ভাড়া",
        SERVICE: "হোম সার্ভিস",
      },
      previewTag: "নমুনা",
      available: "পাওয়া যাচ্ছে",
      booked: "বুক করা",
      nidVerified: "এনআইডি যাচাইকৃত",
      operatorIncluded: "অপারেটর সহ",
      deliveryAvailable: "ডেলিভারি সুবিধা",
      viewDetails: "বিস্তারিত",
      bookNow: "বুকিং করুন",
      bookLocked: "বুকিং (লকড)",
      perDay: "/দিন",
      perHour: "/ঘণ্টা",
      perWeek: "/সপ্তাহ",
      fixedRate: "নির্ধারিত",
      fromPrice: "থেকে",
      experienceYears: "বছর অভিজ্ঞতা",
      emptySearch: "এই নামে কিছু পাওয়া যায়নি।",
    },
    recentBookings: {
      title: "সাম্প্রতিক কাজ ও বুকিং",
      emptyTitle: "এখনো কোনো বুকিং বা পোস্ট নেই",
      emptyDesc: "প্রোফাইল ১০০% সম্পন্ন হলে আপনার কাজের পোস্ট ও বুকিং এখানে দেখাবে।",
      types: {
        LABOR: "শ্রমিক",
        MACHINERY: "যন্ত্রপাতি",
        SERVICE: "হোম সার্ভিস",
      },
    },
    modals: {
      gateTitle: "আগে প্রোফাইল ১০০% সম্পন্ন করুন",
      gateDesc:
        "আপনি সব তালিকা দেখতে ও তুলনা করতে পারবেন। তবে কাজ পোস্ট বা বুকিং দেওয়ার আগে প্রোফাইল যাচাই সম্পন্ন করতে হবে।",
      gateMissingTitle: "বাকি থাকা ধাপসমূহ:",
      gateAction: "প্রোফাইল সেটআপ দেখুন",
      close: "বন্ধ করুন",
      profileNextTitle: "প্রোফাইল সেটআপ পেজ পরের ধাপে আসছে",
      profileNextDesc:
        "পরবর্তী ধাপে প্রোফাইল পেজে মোবাইল নম্বর, ইমেইল OTP যাচাই, Leaflet ম্যাপ ঠিকানা যাচাই এবং এনআইডি যুক্ত করা হবে।",
      subpageSoonTitle: "সাব-পেজ পরের ধাপে যুক্ত হবে",
      subpageSoonDesc:
        "এখন শুধু ড্যাশবোর্ড ডিজাইন করা হয়েছে। পরের ধাপে প্রতিটি সেকশনের আলাদা পেজ তৈরি করা হবে।",
      detailsBookLocked: "বুকিং অনুরোধ পাঠাতে প্রোফাইল ১০০% সম্পন্ন করতে হবে।",
    },
    loading: "ড্যাশবোর্ড লোড হচ্ছে...",
    errorTitle: "ড্যাশবোর্ড লোড করা যায়নি",
    retry: "আবার চেষ্টা করুন",
  },
  en: {
    brand: "KormoBazar",
    roleLabel: "Customer Dashboard",
    nav: {
      dashboard: "Dashboard",
      labor: "Find Workers",
      machinery: "Machinery Rental",
      services: "Home Services",
      myPosts: "My Job Posts",
      bookings: "Bookings & Escrow",
      profile: "Profile & Verify",
      logout: "Log out",
    },
    topbar: {
      greeting: "Welcome",
      searchPlaceholder: "Search workers, tractors, or services...",
      toggleLabel: "Switch language",
      notificationsLabel: "Notifications",
      profileCompleteLabel: "Profile complete",
    },
    gateStrip: {
      completedSuffix: "profile complete",
      remainingPrefix: "Remaining:",
      ctaButton: "Complete Profile",
      checklistLabels: {
        full_name: "Full Name",
        email: "Email",
        email_verified: "Email OTP",
        phone: "Phone",
        address_verified: "Address & Map",
        nid_verified: "NID",
      },
    },
    stats: {
      activeBookings: "Active Bookings",
      completedJobs: "Completed Jobs",
      totalPosts: "Job Posts",
      escrowHeld: "Escrow Held",
    },
    quickActions: {
      postJob: "Post a Job",
      lockedHint: "Complete 100% profile to post jobs and book",
    },
    marketplace: {
      nearbyTitle: "Available Near You",
      generalTitle: "Marketplace Listings",
      locationNoticeTitle: "Set your location to unlock nearby matching",
      locationNoticeDesc:
        "Your map address is not verified yet. Set and verify your location in Profile to filter workers and machinery near your area.",
      locationNoticeCta: "Set Location",
      tabs: {
        all: "All",
        labor: "Workers",
        machinery: "Machinery",
        services: "Home Services",
      },
      kindBadges: {
        LABOR: "Worker",
        MACHINERY: "Machinery",
        SERVICE: "Home Service",
      },
      previewTag: "Preview",
      available: "Available",
      booked: "Booked",
      nidVerified: "NID Verified",
      operatorIncluded: "Operator Included",
      deliveryAvailable: "Delivery Ready",
      viewDetails: "Details",
      bookNow: "Book Now",
      bookLocked: "Book (Locked)",
      perDay: "/day",
      perHour: "/hr",
      perWeek: "/wk",
      fixedRate: "Fixed",
      fromPrice: "from",
      experienceYears: "yrs exp",
      emptySearch: "No matching listings found.",
    },
    recentBookings: {
      title: "Recent Posts & Bookings",
      emptyTitle: "No bookings or posts yet",
      emptyDesc: "Once your profile is 100% verified, your posts and bookings will appear here.",
      types: {
        LABOR: "Workers",
        MACHINERY: "Machinery",
        SERVICE: "Service",
      },
    },
    modals: {
      gateTitle: "Complete Your Profile First",
      gateDesc:
        "You can browse all listings freely. Posting jobs and booking require 100% profile verification.",
      gateMissingTitle: "Remaining steps:",
      gateAction: "Profile Setup Info",
      close: "Close",
      profileNextTitle: "Profile Setup Page Comes Next",
      profileNextDesc:
        "Next we will build the dedicated profile page with Phone, Email OTP confirmation, Leaflet map address verification, and NID verification.",
      subpageSoonTitle: "Feature Page Coming Next",
      subpageSoonDesc:
        "Only the customer dashboard is built right now. Dedicated feature pages will be added next using this same sidebar layout.",
      detailsBookLocked: "Complete your profile to 100% to send a booking request.",
    },
    loading: "Loading dashboard...",
    errorTitle: "Could not load dashboard",
    retry: "Retry",
  },
};

export interface SampleMarketplaceCard {
  id: string;
  kind: "LABOR" | "MACHINERY" | "SERVICE";
  titleBn: string;
  titleEn: string;
  roleOrCategoryBn: string;
  roleOrCategoryEn: string;
  metaBn: string;
  metaEn: string;
  locationBn: string;
  locationEn: string;
  priceAmount: string;
  priceUnitBn: string;
  priceUnitEn: string;
  specsBn: string[];
  specsEn: string[];
  verified: boolean;
}

export const SAMPLE_MARKETPLACE_ITEMS: SampleMarketplaceCard[] = [
  {
    id: "sample-labor-1",
    kind: "LABOR",
    titleBn: "মোঃ করিম মিয়া",
    titleEn: "Md. Karim Mia",
    roleOrCategoryBn: "রাজমিস্ত্রি ও নির্মাণ শ্রমিক",
    roleOrCategoryEn: "Mason & Construction Worker",
    metaBn: "৬ বছর অভিজ্ঞতা",
    metaEn: "6 yrs experience",
    locationBn: "মিরপুর ১০, ঢাকা",
    locationEn: "Mirpur 10, Dhaka",
    priceAmount: "৳৮৫০",
    priceUnitBn: "/দিন",
    priceUnitEn: "/day",
    specsBn: ["রড বাইন্ডিং", "প্লাস্টার"],
    specsEn: ["Rebar", "Plastering"],
    verified: true,
  },
  {
    id: "sample-machine-1",
    kind: "MACHINERY",
    titleBn: "মাহিন্দ্রা ৫৭৫ ট্র্যাক্টর",
    titleEn: "Mahindra 575 Tractor",
    roleOrCategoryBn: "কৃষি যন্ত্রপাতি · ৪৫ এইচপি",
    roleOrCategoryEn: "Agricultural Tractor · 45 HP",
    metaBn: "মালিক: রফিক এন্টারপ্রাইজ",
    metaEn: "Owner: Rafiq Enterprise",
    locationBn: "সাভার, ঢাকা",
    locationEn: "Savar, Dhaka",
    priceAmount: "৳১,২০০",
    priceUnitBn: "/ঘণ্টা",
    priceUnitEn: "/hr",
    specsBn: ["অপারেটর সহ", "ডেলিভারি সুবিধা"],
    specsEn: ["Operator Included", "Delivery Ready"],
    verified: true,
  },
  {
    id: "sample-service-1",
    kind: "SERVICE",
    titleBn: "এসি সার্ভিসিং ও ওয়্যারিং",
    titleEn: "AC Servicing & Wiring",
    roleOrCategoryBn: "হোম সার্ভিস · সাব্বির ইলেকট্রিক",
    roleOrCategoryEn: "Home Service · Sabbir Electric",
    metaBn: "একই দিনে হোম ভিজিট",
    metaEn: "Same-day home visit",
    locationBn: "ধানমন্ডি, ঢাকা",
    locationEn: "Dhanmondi, Dhaka",
    priceAmount: "৳৬০০",
    priceUnitBn: "থেকে",
    priceUnitEn: "from",
    specsBn: ["এসি ক্লিনিং", "ওয়্যারিং চেক"],
    specsEn: ["AC Cleaning", "Wiring Check"],
    verified: true,
  },
  {
    id: "sample-labor-2",
    kind: "LABOR",
    titleBn: "আব্দুল জলিল",
    titleEn: "Abdul Jalil",
    roleOrCategoryBn: "ধান কাটা ও কৃষি শ্রমিক",
    roleOrCategoryEn: "Harvesting & Farm Worker",
    metaBn: "৪ বছর অভিজ্ঞতা",
    metaEn: "4 yrs experience",
    locationBn: "গাজীপুর সদর",
    locationEn: "Gazipur Sadar",
    priceAmount: "৳৭০০",
    priceUnitBn: "/দিন",
    priceUnitEn: "/day",
    specsBn: ["ধান কাটা", "মাটি কাটা"],
    specsEn: ["Harvesting", "Earthwork"],
    verified: true,
  },
];
