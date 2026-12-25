import type { Language } from "@/data/landingContent";

const bn = {
  button: "অ্যাকাউন্ট ডিলিট করুন",
  title: "অ্যাকাউন্ট ডিলিট করতে চান?",
  text: "আপনার নাম, ফোন নম্বর, ইমেইল, ছবি, ঠিকানা, মেসেজ আর পোস্ট সব মুছে যাবে। আর ফেরত আনা যাবে না।",
  kept: "শেষ হওয়া কাজ ও টাকার হিসাব অন্য পক্ষের কাছে থাকবে, কিন্তু আপনার নাম ছাড়া।",
  no: "না, থাকুক",
  yes: "হ্যাঁ, ডিলিট",
  busy: "ডিলিট হচ্ছে",
  activeWork: "আপনার একটি কাজ এখনও চলছে বা পাকা আছে। আগে কাজটি শেষ বা বাতিল করুন।",
  waitingMoney: "আপনার টাকা পাওনা আছে। আগে প্রোফাইলে বিকাশ নম্বর দিন।",
  paymentInReview: "আপনার একটি পেমেন্ট এখনও দেখা হচ্ছে। শেষ হলে আবার চেষ্টা করুন।",
  failed: "ডিলিট হয়নি। আবার চেষ্টা করুন।",
};

const en: typeof bn = {
  button: "Delete account",
  title: "Delete your account?",
  text: "Your name, phone number, email, photo, address, messages and posts are all removed. This cannot be undone.",
  kept: "The other side keeps the record of finished work and payments, but without your name.",
  no: "No, keep it",
  yes: "Yes, delete",
  busy: "Deleting",
  activeWork: "You still have work that is confirmed or in progress. Finish or cancel it first.",
  waitingMoney: "Money is waiting for you. Add your bKash number in your profile first.",
  paymentInReview: "One of your payments is still being checked. Try again when that is done.",
  failed: "Your account was not deleted. Try again.",
};

export const deleteContent: Record<Language, typeof bn> = { bn, en };
