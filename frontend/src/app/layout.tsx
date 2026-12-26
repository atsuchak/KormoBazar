import type { Metadata } from "next";
import { Anek_Bangla, Anek_Latin, Galada, Noto_Sans_Bengali, Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { InstallPrompt } from "@/components/InstallPrompt";
import "./globals.css";

const banglaFallbackFont = Noto_Sans_Bengali({
  variable: "--font-bangla",
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-english",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

// The new look, see .fresh-look in globals.css.
const anekBangla = Anek_Bangla({ variable: "--font-anek-bangla", subsets: ["bengali", "latin"] });
const galada = Galada({ variable: "--font-lettering", subsets: ["bengali"], weight: "400", preload: false });
const anekLatin = Anek_Latin({ variable: "--font-anek-latin", subsets: ["latin"] });

// The browser can offer the install before React has loaded, so this keeps the offer for InstallPrompt.
const KEEP_INSTALL_EVENT =
  'addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.installEvent=e})';

export const metadata: Metadata = {
  title: "কর্মবাজার | KormoBazar — শ্রম, যন্ত্রপাতি ও হোম সার্ভিস মার্কেটপ্লেস",
  description:
    "মধ্যস্থতাকারী ছাড়াই সরাসরি দক্ষ শ্রমিক নিয়োগ, কৃষি ও নির্মাণ যন্ত্রপাতি ভাড়া এবং ঘরের কাজের সেবা খুঁজুন।",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="bn"
      className={`${banglaFallbackFont.variable} ${plusJakartaSans.variable} ${anekBangla.variable} ${anekLatin.variable} ${galada.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-white text-ink">
        <script dangerouslySetInnerHTML={{ __html: KEEP_INSTALL_EVENT }} />
        {children}
        <Suspense>
          <InstallPrompt />
        </Suspense>
      </body>
    </html>
  );
}
