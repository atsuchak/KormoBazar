import type { Language } from "@/data/landingContent";
import type { UserRole } from "@/lib/api";

export interface ProfileCopy {
  pageTitle: string;
  pageSubtitle: string;
  backToDashboard: string;
  completionTitle: string;
  completedBadge: string;
  incompleteBadge: string;
  gateNotice: string;
  avatar: {
    uploadBtn: string;
    changeBtn: string;
    removeBtn: string;
    uploadingBtn: string;
    invalidTypeError: string;
    tooLargeError: string;
  };
  roleNames: Record<UserRole, string>;
  personal: {
    title: string;
    subtitle: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    usernameLabel: string;
    phoneLabel: string;
    phonePlaceholder: string;
    saveBtn: string;
    savingBtn: string;
    savedMsg: string;
  };
  emailCard: {
    title: string;
    subtitle: string;
    verifiedBadge: string;
    unverifiedBadge: string;
    sendLinkBtn: string;
    sendingBtn: string;
    resendLinkBtn: string;
    refreshBtn: string;
    hint: string;
  };
  locationCard: {
    title: string;
    subtitle: string;
    verifiedBadge: string;
    unverifiedBadge: string;
    addressLabel: string;
    addressPlaceholder: string;
    verifyBtn: string;
    verifyingBtn: string;
    savedMsg: string;
    pickPinError: string;
    enterAddressError: string;
  };
  nidCard: {
    title: string;
    verifiedBadge: string;
    pendingBadge: string;
    desc: string;
  };
  loading: string;
  errorTitle: string;
  retry: string;
}

export const profileContent: Record<Language, ProfileCopy> = {
  bn: {
    pageTitle: "প্রোফাইল ও যাচাই",
    pageSubtitle: "কাজ পোস্ট ও বুকিং আনলক করতে আপনার তথ্য, ইমেইল এবং ম্যাপ ঠিকানা যাচাই করুন।",
    backToDashboard: "ড্যাশবোর্ডে ফিরুন",
    completionTitle: "প্রোফাইল সম্পন্ন হয়েছে",
    completedBadge: "সম্পূর্ণ যাচাইকৃত",
    incompleteBadge: "অসম্পূর্ণ",
    gateNotice: "প্রোফাইল ১০০% সম্পন্ন না হওয়া পর্যন্ত কাজ পোস্ট এবং বুকিং ফিচার বন্ধ থাকবে।",
    avatar: {
      uploadBtn: "ছবি যোগ করুন",
      changeBtn: "ছবি পরিবর্তন করুন",
      removeBtn: "মুছে ফেলুন",
      uploadingBtn: "আপলোড হচ্ছে...",
      invalidTypeError: "শুধুমাত্র PNG, JPEG, বা WebP ছবি আপলোড করা যাবে।",
      tooLargeError: "ছবির সাইজ ৫ এমবি এর কম হতে হবে।",
    },
    roleNames: {
      CUSTOMER: "গ্রাহক",
      WORKER: "শ্রমিক",
      MACHINE_OWNER: "যন্ত্রপাতি মালিক",
      SERVICE_PROVIDER: "সার্ভিস প্রোভাইডার",
    },
    personal: {
      title: "ব্যক্তিগত তথ্য",
      subtitle: "আপনার নাম ও যোগাযোগের মোবাইল নম্বর আপডেট করুন।",
      fullNameLabel: "পুরো নাম",
      fullNamePlaceholder: "আপনার পুরো নাম লিখুন",
      usernameLabel: "ইউজারনেম",
      phoneLabel: "মোবাইল নম্বর",
      phonePlaceholder: "01XXXXXXXXX",
      saveBtn: "তথ্য সেভ করুন",
      savingBtn: "সেভ হচ্ছে...",
      savedMsg: "ব্যক্তিগত তথ্য আপডেট করা হয়েছে।",
    },
    emailCard: {
      title: "ইমেইল যাচাই (লিংক)",
      subtitle: "কোনো OTP ছাড়াই সরাসরি ইমেইল লিংকে ক্লিক করে যাচাই করুন।",
      verifiedBadge: "ইমেইল যাচাইকৃত",
      unverifiedBadge: "যাচাই বাকি",
      sendLinkBtn: "ভেরিফিকেশন লিংক পাঠান",
      sendingBtn: "পাঠানো হচ্ছে...",
      resendLinkBtn: "আবার লিংক পাঠান",
      refreshBtn: "স্ট্যাটাস রিফ্রেশ করুন",
      hint: "লিংক পাঠানোর পর আপনার ইনবক্স (বা স্প্যাম ফোল্ডার) চেক করে লিংকে ক্লিক করুন।",
    },
    locationCard: {
      title: "লোকেশন ও ঠিকানা",
      subtitle: "ম্যাপে পিন বসিয়ে ঠিকানা যাচাই করুন",
      verifiedBadge: "যাচাইকৃত",
      unverifiedBadge: "সেট করা হয়নি",
      addressLabel: "সম্পূর্ণ ঠিকানা",
      addressPlaceholder: "ম্যাপে পিন বসালে ঠিকানা এখানে আসবে, চাইলে এডিট করতে পারবেন",
      verifyBtn: "লোকেশন সেভ করুন",
      verifyingBtn: "সেভ হচ্ছে...",
      savedMsg: "ঠিকানা ও লোকেশন সেভ করা হয়েছে।",
      pickPinError: "আগে ম্যাপে ক্লিক করে বা সার্চ করে একটি লোকেশন পিন করুন।",
      enterAddressError: "আপনার ঠিকানা লিখুন।",
    },
    nidCard: {
      title: "এনআইডি যাচাই",
      verifiedBadge: "এনআইডি যাচাইকৃত",
      pendingBadge: "বাকি আছে (+২০%)",
      desc: "নিরাপদ লেনদেনের জন্য এনআইডি ডকুমেন্ট যাচাই পরবর্তী ধাপে যুক্ত হবে।",
    },
    loading: "প্রোফাইল লোড হচ্ছে...",
    errorTitle: "প্রোফাইল লোড করা যায়নি",
    retry: "আবার চেষ্টা করুন",
  },
  en: {
    pageTitle: "Profile & Verification",
    pageSubtitle: "Complete your details, email link verification, and map address to unlock bookings.",
    backToDashboard: "Back to Dashboard",
    completionTitle: "Profile completed",
    completedBadge: "Fully Verified",
    incompleteBadge: "Incomplete",
    gateNotice: "Job posting and booking features stay locked until your profile reaches 100%.",
    avatar: {
      uploadBtn: "Add Photo",
      changeBtn: "Change Photo",
      removeBtn: "Remove",
      uploadingBtn: "Uploading...",
      invalidTypeError: "Please choose a PNG, JPEG, or WebP image.",
      tooLargeError: "Image must be smaller than 5MB.",
    },
    roleNames: {
      CUSTOMER: "Customer",
      WORKER: "Worker",
      MACHINE_OWNER: "Machine Owner",
      SERVICE_PROVIDER: "Service Provider",
    },
    personal: {
      title: "Personal Information",
      subtitle: "Keep your full name and phone number up to date.",
      fullNameLabel: "Full Name",
      fullNamePlaceholder: "Enter your full name",
      usernameLabel: "Username",
      phoneLabel: "Phone Number",
      phonePlaceholder: "01XXXXXXXXX",
      saveBtn: "Save Changes",
      savingBtn: "Saving...",
      savedMsg: "Personal information updated.",
    },
    emailCard: {
      title: "Email Verification (Link)",
      subtitle: "Verify using a direct link sent to your inbox, no OTP needed.",
      verifiedBadge: "Email Verified",
      unverifiedBadge: "Unverified",
      sendLinkBtn: "Send Verification Link",
      sendingBtn: "Sending...",
      resendLinkBtn: "Resend Link",
      refreshBtn: "Refresh Status",
      hint: "After sending, open the email in your inbox (or spam) and click the verification link.",
    },
    locationCard: {
      title: "Location & Address",
      subtitle: "Drop a pin on the map to verify your address",
      verifiedBadge: "Verified",
      unverifiedBadge: "Not set",
      addressLabel: "Full Address",
      addressPlaceholder: "Drop a pin on the map to auto-fill, or refine your street address here",
      verifyBtn: "Save Location",
      verifyingBtn: "Saving...",
      savedMsg: "Your address and location have been saved.",
      pickPinError: "Please click on the map, search, or use GPS to place a pin first.",
      enterAddressError: "Please enter your address.",
    },
    nidCard: {
      title: "NID Verification",
      verifiedBadge: "NID Verified",
      pendingBadge: "Pending (+20%)",
      desc: "NID document upload and review will connect here in the next milestone.",
    },
    loading: "Loading profile...",
    errorTitle: "Could not load profile",
    retry: "Retry",
  },
};
