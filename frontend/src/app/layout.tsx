import type { Metadata } from "next";
import { Hind_Siliguri, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const hindSiliguri = Hind_Siliguri({
  variable: "--font-bangla",
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-english",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "কর্মবাজার | KormoBazar — শ্রম, যন্ত্রপাতি ও হোম সার্ভিস মার্কেটপ্লেস",
  description:
    "মধ্যস্থতাকারী ছাড়াই সরাসরি দক্ষ শ্রমিক নিয়োগ, কৃষি ও নির্মাণ যন্ত্রপাতি ভাড়া এবং ঘরের কাজের সেবা খুঁজুন।",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="bn"
      className={`${hindSiliguri.variable} ${plusJakartaSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-white text-slate-900">
        {children}
      </body>
    </html>
  );
}
