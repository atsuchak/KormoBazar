"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ChatProvider } from "@/components/chat/ChatProvider";
import { CustomerProvider, useCustomer } from "@/components/customer/CustomerProvider";
import { CustomerShell, type CustomerNavKey } from "@/components/customer/CustomerShell";
import { NotificationProvider } from "@/components/notifications/NotificationProvider";

const SCREENS: [prefix: string, key: CustomerNavKey][] = [
  ["/messages", "messages"],
  ["/requests", "work"],
  ["/jobs", "work"],
  ["/marketplace/machines", "machines"],
  ["/marketplace", "workers"],
  ["/machines", "machines"],
  ["/rentals", "machines"],
  ["/notifications", "notifications"],
  ["/profile", "profile"],
  ["/settings", "settings"],
  ["/more", "more"],
];

/** Data and navigation around every screen of a signed-in customer. `active` overrides the screen's own entry. */
export function CustomerFrame({ active, children }: { active?: CustomerNavKey; children: ReactNode }) {
  return (
    <ChatProvider>
      <NotificationProvider>
        <CustomerProvider>
          <Frame active={active}>{children}</Frame>
        </CustomerProvider>
      </NotificationProvider>
    </ChatProvider>
  );
}

function Frame({ active, children }: { active?: CustomerNavKey; children: ReactNode }) {
  const pathname = usePathname();
  const { home } = useCustomer();
  const current = active ?? SCREENS.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? "home";
  return (
    <CustomerShell active={current} profile={home?.profile} suspensionReason={home?.suspensionReason}>
      {children}
    </CustomerShell>
  );
}
