export type Language = "bn" | "en";

interface TextItem {
  title: string;
  description: string;
}

export interface LandingCopy {
  nav: {
    marketplace: string;
    login: string;
    signup: string;
    /** Read by screen readers. */
    sections: string;
    trades: string;
    machines: string;
    steps: string;
    faq: string;
    contact: string;
  };
  hero: { title: string; subtitle: string; browse: string; join: string };
  /** Category names come from the database. `query` is the English name the marketplace search matches. */
  trades: { heading: string; items: { query: string; name: string }[] };
  machines: { heading: string; subtitle: string; groups: TextItem[]; facts: TextItem[]; rent: string; own: string };
  workers: { heading: string; items: TextItem[]; join: string };
  steps: {
    heading: string;
    items: TextItem[];
    preview: { caption: string; trade: string; amount: string; area: string; distance: string; when: string };
  };
  promises: { heading: string; items: TextItem[] };
  faq: { heading: string; items: { question: string; answer: string }[] };
  contact: {
    heading: string;
    subtitle: string;
    phone: string;
    question: string;
    send: string;
    sending: string;
    sent: string;
    sentText: (phone: string) => string;
    again: string;
    invalid: string;
    tooMany: string;
    failed: string;
    direct: string;
  };
  chat: {
    title: string;
    open: string;
    close: string;
    hello: string;
    input: string;
    send: string;
    notYet: string;
    leaveNumber: string;
    /** Read by screen readers in front of a written question. */
    you: string;
  };
  footer: {
    heading: string;
    hire: string;
    work: string;
    about: string;
    services: string;
    workers: string;
    page: string;
    account: string;
    help: string;
    privacy: string;
    terms: string;
    rights: string;
  };
}

/** Shown in the contact section and the footer. */
export const CONTACT = { phone: "01301085365", email: "support@kormobazar.com" };

export const landingContent: Record<Language, LandingCopy> = {
  bn: {
    nav: { marketplace: "মার্কেটপ্লেস", login: "লগইন", signup: "অ্যাকাউন্ট খুলুন", sections: "এই পাতার অংশ", trades: "কর্মী", machines: "যন্ত্রপাতি", steps: "যেভাবে কাজ হয়", faq: "প্রশ্ন", contact: "যোগাযোগ" },
    hero: {
      title: "কাছের কর্মী ডাকুন, কাছের কাজ ধরুন",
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
    },
    machines: {
      heading: "যন্ত্রপাতি কেনার দরকার নেই, ভাড়া নিন",
      subtitle: "কাছের মানুষের যন্ত্রপাতি, দিন বা ঘণ্টা হিসাবে",
      groups: [
        { title: "গাড়ি ও ভারী যন্ত্রপাতি", description: "ক্রেন, এক্সকাভেটর, পিকআপ" },
        { title: "কৃষি যন্ত্রপাতি", description: "ট্রাক্টর, পাওয়ার টিলার, পানির পাম্প" },
        { title: "নির্মাণ যন্ত্রপাতি", description: "মিক্সার মেশিন, ভাইব্রেটর" },
        { title: "হাতিয়ার ও টুলস", description: "ড্রিল, গ্রাইন্ডার, ওয়েল্ডিং মেশিন" },
        { title: "বিদ্যুৎ ও অন্যান্য", description: "জেনারেটর, লাইট" },
      ],
      facts: [
        { title: "নিজের দাম বলতে পারেন", description: "পুরো ভাড়ায় চান, বা কম দাম বলুন। মালিক রাজি হলে যন্ত্রপাতি আপনার জন্য ধরা থাকে।" },
        { title: "জমার টাকা ভাড়ায় ধরা হয়", description: "অনলাইনে জমা দিলে ভাড়া নিশ্চিত হয়। বাকি ভাড়া মালিককে নগদে দেন।" },
        { title: "দেওয়া-নেওয়ার ছবি থাকে", description: "যন্ত্রপাতি বুঝে নেওয়া আর ফেরতের সময় ছবি তোলা হয়। ক্ষতি নিয়ে কথা উঠলে ছবি দেখে সিদ্ধান্ত হয়।" },
      ],
      rent: "যন্ত্রপাতি দেখুন",
      own: "আমার যন্ত্রপাতি ভাড়া দেব",
    },
    workers: {
      heading: "হাতে কাজ জানা আছে? কাছের কাজ ফোনেই আসবে",
      items: [
        { title: "অনলাইন হলেই অনুরোধ আসে", description: "যে কাজ পারেন শুধু সেই কাজের অনুরোধ পাবেন। কাজ না চাইলে অফলাইন থাকুন।" },
        { title: "সামনের দিনের কাজও ধরা যায়", description: "কাস্টমারের দেওয়া কাজ দেখে আবেদন করুন, নিজের দামও বলতে পারেন।" },
        { title: "ভালো কাজের রেটিং জমে", description: "কাজ শেষে কাস্টমার রেটিং দেন, পরের কাস্টমার সেটা দেখেন।" },
      ],
      join: "কর্মী হিসেবে যোগ দিন",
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
    faq: {
      heading: "যা যা অনেকে জানতে চান",
      items: [
        { question: "কর্মী ডাকতে কি আগে টাকা দিতে হয়?", answer: "এখনকার কাজের জন্য আগে টাকা লাগে না। সামনের কোনো দিনের জন্য বুক করলে অনলাইনে অগ্রিম দিতে হয়। কত টাকা, সেটা দেওয়ার আগেই দেখতে পাবেন।" },
        { question: "বুকিং বাতিল হলে অগ্রিমের কী হয়?", answer: "কর্মী বাতিল করলে পুরো অগ্রিম ফেরত পান। আপনি বাতিল করলে একটা অংশ ফেরত পান, বাকিটা কর্মী ও কর্মবাজারের কাছে যায়।" },
        { question: "আমার ফোন নম্বর কে দেখতে পান?", answer: "কাজ বা ভাড়া নিশ্চিত হওয়ার পর শুধু অন্য পক্ষ দেখতে পান। তার আগে কেউ না।" },
        { question: "যন্ত্রপাতি ভাড়া নেব কীভাবে?", answer: "কাস্টমার অ্যাকাউন্ট খুলে যন্ত্রপাতি আর তারিখ বেছে অনুরোধ পাঠান। মালিক রাজি হলে অনলাইনে জমার টাকা দিন, তাহলেই ভাড়া নিশ্চিত।" },
        { question: "নিজের যন্ত্রপাতি কি ভাড়া দিতে পারি?", answer: "হ্যাঁ, কাস্টমার ও কর্মী দুজনেই পারেন। যন্ত্রপাতির ছবি, ভাড়া আর ঠিকানা দিলেই তালিকায় উঠে যায়।" },
        { question: "অ্যাকাউন্ট ছাড়া কি দেখা যায়?", answer: "মার্কেটপ্লেসের তালিকা দেখা যায়। বিস্তারিত দেখতে বা বুক করতে সাইন ইন করতে হবে।" },
      ],
    },
    contact: {
      heading: "আরও কিছু জানতে চান?",
      subtitle: "নম্বর রেখে যান, আমরা কল করব। নম্বরটি শুধু আপনাকে কল করার জন্যই রাখা হয়।",
      phone: "মোবাইল নম্বর",
      question: "কী জানতে চান? (না লিখলেও চলবে)",
      send: "আমাকে কল করুন",
      sending: "পাঠানো হচ্ছে",
      sent: "নম্বর পেয়েছি",
      sentText: (phone) => `${phone} নম্বরে আমরা কল করব।`,
      again: "অন্য নম্বর দিন",
      invalid: "১১ সংখ্যার মোবাইল নম্বর লিখুন, যেমন 01712345678",
      tooMany: "আজ আর নম্বর নেওয়া যাচ্ছে না। কাল আবার চেষ্টা করুন।",
      failed: "পাঠানো যায়নি। একটু পরে আবার চেষ্টা করুন।",
      direct: "সরাসরি যোগাযোগ",
    },
    chat: {
      title: "কর্মবাজার চ্যাটবট",
      open: "চ্যাটবট খুলুন",
      close: "চ্যাটবট বন্ধ করুন",
      hello: "আসসালামু আলাইকুম। নিচের প্রশ্নগুলো থেকে একটি বেছে নিন।",
      input: "আপনার প্রশ্ন লিখুন",
      send: "পাঠান",
      notYet: "লেখা প্রশ্নের উত্তর আমি এখনো দিতে পারি না। নম্বর রেখে গেলে আমাদের একজন আপনাকে কল করবেন।",
      leaveNumber: "নম্বর রেখে যাই",
      you: "আপনি",
    },
    footer: {
      heading: "আজ কোন কাজটা সারবেন?",
      hire: "কর্মী খুঁজুন",
      work: "কাজ খুঁজুন",
      about: "কাছের কর্মী আর যন্ত্রপাতি, এক জায়গায়",
      services: "সেবা",
      workers: "কর্মীদের জন্য",
      page: "জানুন",
      account: "অ্যাকাউন্ট",
      help: "সাহায্য",
      privacy: "প্রাইভেসি পলিসি",
      terms: "শর্তাবলি",
      rights: "© ২০২৬ কর্মবাজার",
    },
  },
  en: {
    nav: { marketplace: "Marketplace", login: "Log in", signup: "Create account", sections: "Parts of this page", trades: "Workers", machines: "Machines", steps: "How it works", faq: "Questions", contact: "Contact" },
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
    },
    machines: {
      heading: "Rent the machine instead of buying it",
      subtitle: "From people near you, by the day or by the hour",
      groups: [
        { title: "Vehicles and heavy machines", description: "Cranes, excavators, pickups" },
        { title: "Farming", description: "Tractors, power tillers, water pumps" },
        { title: "Construction", description: "Concrete mixers, vibrators" },
        { title: "Tools", description: "Drills, grinders, welding machines" },
        { title: "Power and others", description: "Generators, lights" },
      ],
      facts: [
        { title: "Name your price", description: "Ask at the full rent or offer less. Once the owner agrees, the machine is held for you." },
        { title: "The deposit counts towards the rent", description: "Pay it online to confirm the rental. The rest goes to the owner in cash." },
        { title: "Photos at handover and return", description: "Both are photographed. If there is a question about damage, the photos are compared." },
      ],
      rent: "See machines",
      own: "Rent out my machine",
    },
    workers: {
      heading: "Know a trade? Nearby work comes to your phone",
      items: [
        { title: "Go online to get requests", description: "You only get requests for the trades you know. Stay offline when you do not want work." },
        { title: "Take work for the days ahead", description: "Apply to jobs that customers post, and name your own price if you like." },
        { title: "Good work builds your rating", description: "Customers rate finished work, and the next customer sees it." },
      ],
      join: "Join as a worker",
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
    faq: {
      heading: "Questions people ask us",
      items: [
        { question: "Do I pay before a worker comes?", answer: "Not for work that is needed now. When you book for a later day, you pay an advance online. You see the amount before you pay." },
        { question: "What happens to the advance if a booking is cancelled?", answer: "If the worker cancels, you get all of it back. If you cancel, you get a part back, and the rest goes to the worker and KormoBazar." },
        { question: "Who can see my phone number?", answer: "Only the other side, and only after the work or rental is confirmed. Nobody sees it before that." },
        { question: "How do I rent a machine?", answer: "Create a customer account, choose a machine and the dates, and send a request. When the owner agrees, pay the deposit online and the rental is confirmed." },
        { question: "Can I rent out my own machine?", answer: "Yes, both customers and workers can. Add photos, the rent and the location, and it is in the list." },
        { question: "Can I look around without an account?", answer: "You can see the lists in the marketplace. Sign in to see details or to book." },
      ],
    },
    contact: {
      heading: "Want to know more?",
      subtitle: "Leave your number and we will call you. We only keep it to call you back.",
      phone: "Mobile number",
      question: "What would you like to know? (optional)",
      send: "Call me",
      sending: "Sending",
      sent: "We have your number",
      sentText: (phone) => `We will call you on ${phone}.`,
      again: "Use another number",
      invalid: "Enter an 11 digit mobile number, like 01712345678",
      tooMany: "We cannot take more numbers today. Please try again tomorrow.",
      failed: "This could not be sent. Please try again in a moment.",
      direct: "Contact us directly",
    },
    chat: {
      title: "KormoBazar chatbot",
      open: "Open the chatbot",
      close: "Close the chatbot",
      hello: "Hello. Choose one of the questions below.",
      input: "Write your question",
      send: "Send",
      notYet: "I cannot answer written questions yet. Leave your number and one of us will call you.",
      leaveNumber: "Leave my number",
      you: "You",
    },
    footer: {
      heading: "What needs doing today?",
      hire: "Find a worker",
      work: "Find work",
      about: "Workers and machines near you, in one place",
      services: "Services",
      workers: "For workers",
      page: "Learn more",
      account: "Account",
      help: "Help",
      privacy: "Privacy Policy",
      terms: "Terms",
      rights: "© 2026 KormoBazar",
    },
  },
};
