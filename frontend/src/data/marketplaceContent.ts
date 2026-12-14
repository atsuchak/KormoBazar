import type { Language } from "@/data/landingContent";
import type { MarketplaceEquipmentItem, MarketplaceLaborItem } from "@/lib/api";

export interface MarketplaceCopy {
  title: string;
  subtitle: string;
  tabs: {
    labor: string;
    equipment: string;
  };
  searchPlaceholder: string;
  searchButton: string;
  resultsCount: {
    labor: string;
    equipment: string;
  };
  nav: {
    login: string;
    signup: string;
  };
  card: {
    available: string;
    booked: string;
    nidVerified: string;
    operatorIncluded: string;
    deliveryAvailable: string;
    perDay: string;
    perHour: string;
    perWeek: string;
    fixedRate: string;
    experienceSuffix: string;
    radiusPrefix: string;
    kmUnit: string;
    ownerPrefix: string;
    viewDetails: string;
    bookNow: string;
  };
  empty: {
    labor: string;
    equipment: string;
  };
  modals: {
    loginTitle: string;
    loginDesc: string;
    loginAction: string;
    signupAction: string;
    profileGateTitle: string;
    profileGateDesc: string;
    profileGateAction: string;
    bookingSoonTitle: string;
    bookingSoonDesc: string;
    close: string;
    hourlyLabel: string;
    dailyLabel: string;
    weeklyLabel: string;
  };
  loading: string;
}

export const marketplaceContent: Record<Language, MarketplaceCopy> = {
  bn: {
    title: "প্রয়োজনীয় শ্রমিক বা যন্ত্রপাতি খুঁজুন",
    subtitle: "দালাল ছাড়াই সরাসরি আপনার এলাকার দক্ষ কর্মী ও সরঞ্জাম",
    tabs: {
      labor: "শ্রমিক",
      equipment: "যন্ত্রপাতি",
    },
    searchPlaceholder: "কাছাকাছি সেবা খুঁজুন..",
    searchButton: "খুঁজুন",
    resultsCount: {
      labor: "জন শ্রমিক পাওয়া গেছে",
      equipment: "টি যন্ত্রপাতি পাওয়া গেছে",
    },
    nav: {
      login: "লগইন",
      signup: "সাইন আপ",
    },
    card: {
      available: "ফ্রি আছেন",
      booked: "ব্যস্ত",
      nidVerified: "এনআইডি যাচাইকৃত",
      operatorIncluded: "অপারেটর সহ",
      deliveryAvailable: "ডেলিভারি সুবিধা",
      perDay: "/দিন",
      perHour: "/ঘণ্টা",
      perWeek: "/সপ্তাহ",
      fixedRate: "নির্ধারিত",
      experienceSuffix: "বছরের অভিজ্ঞতা",
      radiusPrefix: "এলাকা সীমা",
      kmUnit: "কিমি",
      ownerPrefix: "মালিক:",
      viewDetails: "বিস্তারিত",
      bookNow: "বুক করুন",
    },
    empty: {
      labor: "এই পেশার কোনো শ্রমিক পাওয়া যায়নি।",
      equipment: "এই নামে কোনো যন্ত্রপাতি পাওয়া যায়নি।",
    },
    modals: {
      loginTitle: "বুকিং করতে লগইন করুন",
      loginDesc:
        "আপনি লগইন ছাড়াই সব শ্রমিক ও যন্ত্রপাতি দেখতে পারবেন। বুকিং অনুরোধ পাঠাতে লগইন প্রয়োজন।",
      loginAction: "লগইন করুন",
      signupAction: "অ্যাকাউন্ট খুলুন",
      profileGateTitle: "আগে প্রোফাইল সম্পন্ন করুন",
      profileGateDesc:
        "নিরাপদ বুকিং ও পেমেন্টের জন্য আপনার প্রোফাইল ১০০% যাচাই সম্পন্ন করতে হবে।",
      profileGateAction: "প্রোফাইল পেজে যান",
      bookingSoonTitle: "বুকিং সুবিধা শীঘ্রই আসছে",
      bookingSoonDesc:
        "আপনার প্রোফাইল প্রস্তুত। সরাসরি বুকিং ও পেমেন্ট ফ্লো পরবর্তী ধাপে যুক্ত হবে।",
      close: "বন্ধ করুন",
      hourlyLabel: "ঘণ্টা প্রতি",
      dailyLabel: "দিন প্রতি",
      weeklyLabel: "সপ্তাহ প্রতি",
    },
    loading: "মার্কেটপ্লেস লোড হচ্ছে...",
  },
  en: {
    title: "Find trusted workers & rental gear nearby",
    subtitle: "Hire verified local labor or rent heavy equipment with zero middlemen",
    tabs: {
      labor: "Workers",
      equipment: "Equipment",
    },
    searchPlaceholder: "search for nearby services..",
    searchButton: "Search",
    resultsCount: {
      labor: "workers available",
      equipment: "equipment listed",
    },
    nav: {
      login: "Log in",
      signup: "Sign up",
    },
    card: {
      available: "Available",
      booked: "Booked",
      nidVerified: "NID Verified",
      operatorIncluded: "Operator included",
      deliveryAvailable: "Delivery available",
      perDay: "/day",
      perHour: "/hr",
      perWeek: "/wk",
      fixedRate: "Fixed",
      experienceSuffix: "yrs experience",
      radiusPrefix: "Within",
      kmUnit: "km",
      ownerPrefix: "Owner:",
      viewDetails: "Details",
      bookNow: "Book",
    },
    empty: {
      labor: "No workers matched that occupation or area.",
      equipment: "No equipment matched that search.",
    },
    modals: {
      loginTitle: "Log in to book",
      loginDesc:
        "Browsing is open to everyone. Log in to your KormoBazar account to send a booking request.",
      loginAction: "Go to Login",
      signupAction: "Create Account",
      profileGateTitle: "Complete your profile first",
      profileGateDesc:
        "Complete 100% profile verification before sending a booking request.",
      profileGateAction: "Complete Profile",
      bookingSoonTitle: "Booking flow coming next",
      bookingSoonDesc:
        "Your account is verified and ready. Direct booking and escrow payment will be enabled next.",
      close: "Close",
      hourlyLabel: "Hourly",
      dailyLabel: "Daily",
      weeklyLabel: "Weekly",
    },
    loading: "Loading marketplace...",
  },
};

export function getDemoLaborFallback(lang: Language): MarketplaceLaborItem[] {
  if (lang === "bn") {
    return [
      {
        workerId: 1001,
        fullName: "মোঃ তারিকুল ইসলাম",
        occupation: "ইলেকট্রিশিয়ান (Electrician)",
        skills: ["ওয়্যারিং", "আইপিএস সেটআপ", "সার্কিট মেরামত"],
        bio: "বাসা ও দোকানের সম্পূর্ণ ওয়্যারিং, আইপিএস ও ডিবি বোর্ডের কাজ।",
        address: "মিরপুর ১০, ঢাকা",
        expectedDailyWage: 950,
        experienceYears: 5,
        serviceRadiusKm: 12,
        availabilityStatus: "AVAILABLE",
        nidVerified: true,
        profileImageUrl: "/images/worker-electrician.jpg",
      },
      {
        workerId: 1002,
        fullName: "মোঃ শফিকুল আলম",
        occupation: "প্লাম্বার (Plumber)",
        skills: ["পাইপ ফিটিং", "ট্যাংক মেরামত", "মোটর লাইন"],
        bio: "বাথরুম ফিটিং, পানির মোটর লাইন ও লিক মেরামতের দক্ষ টেকনিশিয়ান।",
        address: "ধানমন্ডি, ঢাকা",
        expectedDailyWage: 900,
        experienceYears: 7,
        serviceRadiusKm: 10,
        availabilityStatus: "AVAILABLE",
        nidVerified: true,
        profileImageUrl: "/images/worker-plumber.jpg",
      },
      {
        workerId: 1003,
        fullName: "মোঃ করিম মিয়া",
        occupation: "রাজমিস্ত্রি (Mason)",
        skills: ["প্লাস্টার", "ইটের গাঁথুনি", "টাইলস বেস"],
        bio: "ইটের গাঁথুনি, দেয়াল প্লাস্টার ও বাড়ি সংস্কারের অভিজ্ঞ কারিগর।",
        address: "সাভার, ঢাকা",
        expectedDailyWage: 850,
        experienceYears: 6,
        serviceRadiusKm: 15,
        availabilityStatus: "AVAILABLE",
        nidVerified: true,
        profileImageUrl: "/images/worker-mason.jpg",
      },
    ];
  }

  return [
    {
      workerId: 1001,
      fullName: "Md. Tariqul Islam",
      occupation: "Electrician",
      skills: ["House Wiring", "IPS Setup", "Breaker Faults"],
      bio: "House wiring, IPS/inverter setup, DB board and fault troubleshooting.",
      address: "Mirpur 10, Dhaka",
      expectedDailyWage: 950,
      experienceYears: 5,
      serviceRadiusKm: 12,
      availabilityStatus: "AVAILABLE",
      nidVerified: true,
      profileImageUrl: "/images/worker-electrician.jpg",
    },
    {
      workerId: 1002,
      fullName: "Md. Shafiqul Alam",
      occupation: "Plumber",
      skills: ["Pipe Fitting", "Tank Repair", "Motor Line"],
      bio: "Bathroom fittings, motor pipe line, water tank cleaning and leak repair.",
      address: "Dhanmondi, Dhaka",
      expectedDailyWage: 900,
      experienceYears: 7,
      serviceRadiusKm: 10,
      availabilityStatus: "AVAILABLE",
      nidVerified: true,
      profileImageUrl: "/images/worker-plumber.jpg",
    },
    {
      workerId: 1003,
      fullName: "Md. Karim Mia",
      occupation: "Mason",
      skills: ["Brickwork", "Plastering", "Tile Base"],
      bio: "Brickwork, wall plastering, tile base preparation and renovation work.",
      address: "Savar, Dhaka",
      expectedDailyWage: 850,
      experienceYears: 6,
      serviceRadiusKm: 15,
      availabilityStatus: "AVAILABLE",
      nidVerified: true,
      profileImageUrl: "/images/worker-mason.jpg",
    },
  ];
}

export function getDemoEquipmentFallback(lang: Language): MarketplaceEquipmentItem[] {
  if (lang === "bn") {
    return [
      {
        id: 2001,
        name: "মাহিন্দ্রা ৫৭৫ ডিআই ট্র্যাক্টর",
        categoryName: "ট্র্যাক্টর (Tractor)",
        description: "জমি চাষ ও রোটাভেটর কাজের জন্য ৪৫ হর্সপাওয়ার কৃষি ট্র্যাক্টর।",
        ownerName: "রফিক এগ্রো রেন্টালস",
        ownerAddress: "সাভার, ঢাকা",
        hourlyRate: 1200,
        dailyRate: 7500,
        weeklyRate: 42000,
        operatorIncluded: true,
        deliveryAvailable: true,
        status: "AVAILABLE",
      },
      {
        id: 2002,
        name: "তাদানো ২৫-টন হাইড্রোলিক ক্রেন",
        categoryName: "ক্রেন (Crane)",
        description: "বড় নির্মাণ কাজ, স্টিল বিম ও ভারী মালামাল ওঠানোর মোবাইল ক্রেন।",
        ownerName: "মেট্রো হেভি লিফট",
        ownerAddress: "গাজীপুর সদর",
        hourlyRate: 3500,
        dailyRate: 22000,
        weeklyRate: 125000,
        operatorIncluded: true,
        deliveryAvailable: true,
        status: "AVAILABLE",
      },
      {
        id: 2003,
        name: "৬-ইঞ্চি ডিজেল ফিশারি ওয়াটার পাম্প",
        categoryName: "ওয়াটার পাম্প (Water Pump)",
        description: "মাছের ঘের, পুকুর সেচ ও দ্রুত পানি নিষ্কাশনের উচ্চ ক্ষমতার পাম্প।",
        ownerName: "পদ্মা ফিশারি গিয়ার",
        ownerAddress: "মুন্সিগঞ্জ সদর",
        hourlyRate: 450,
        dailyRate: 2800,
        weeklyRate: 16000,
        operatorIncluded: false,
        deliveryAvailable: true,
        status: "AVAILABLE",
      },
    ];
  }

  return [
    {
      id: 2001,
      name: "Mahindra 575 DI Tractor",
      categoryName: "Tractor",
      description:
        "45 HP agricultural tractor with rotavator attachment for seasonal plowing and land prep.",
      ownerName: "Rafiq Agro Rentals",
      ownerAddress: "Savar, Dhaka",
      hourlyRate: 1200,
      dailyRate: 7500,
      weeklyRate: 42000,
      operatorIncluded: true,
      deliveryAvailable: true,
      status: "AVAILABLE",
    },
    {
      id: 2002,
      name: "Tadano 25-Ton Hydraulic Crane",
      categoryName: "Crane",
      description:
        "Mobile crane for steel beam lifting, rooftop machinery placement, and construction sites.",
      ownerName: "Metro Heavy Lift",
      ownerAddress: "Gazipur Sadar",
      hourlyRate: 3500,
      dailyRate: 22000,
      weeklyRate: 125000,
      operatorIncluded: true,
      deliveryAvailable: true,
      status: "AVAILABLE",
    },
    {
      id: 2003,
      name: "6-Inch Diesel Fishery Water Pump",
      categoryName: "Water Pump",
      description:
        "High-flow dewatering pump for fish ponds, gher drainage, and seasonal irrigation.",
      ownerName: "Padma Fishery Gear",
      ownerAddress: "Munshiganj Sadar",
      hourlyRate: 450,
      dailyRate: 2800,
      weeklyRate: 16000,
      operatorIncluded: false,
      deliveryAvailable: true,
      status: "AVAILABLE",
    },
  ];
}
