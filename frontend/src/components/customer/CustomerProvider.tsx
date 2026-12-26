"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import {
  fetchCustomerHome,
  fetchWorkRequests,
  getUserSession,
  hasDeadline,
  homePath,
  type CustomerHome,
  type WorkRequest,
} from "@/lib/api";

// Notifications announce most changes, polling keeps a running countdown right when one gets lost.
const POLL_MS = 4000;

interface CustomerState {
  /** Null until the first answer from the server. */
  home: CustomerHome | null;
  /** Running bookings first, then the newest. Null until the first answer. */
  requests: WorkRequest[] | null;
  /** The live request that is still searching or waiting for the customer. Only one can run at a time. */
  active: WorkRequest | undefined;
  /** When `requests` arrived, so countdowns can run between polls. */
  receivedAt: number;
  failed: boolean;
  /** Settles when the newest state is on screen. Never rejects. */
  refresh: () => Promise<void>;
  reloadHome: () => void;
}

const CustomerContext = createContext<CustomerState | null>(null);

export function useCustomer(): CustomerState {
  const state = useContext(CustomerContext);
  if (!state) throw new Error("useCustomer needs CustomerProvider");
  return state;
}

export function CustomerProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { version } = useNotifications();
  const [home, setHome] = useState<CustomerHome | null>(null);
  const [snapshot, setSnapshot] = useState<{ requests: WorkRequest[] | null; receivedAt: number }>({
    requests: null,
    receivedAt: 0,
  });
  const [failed, setFailed] = useState(false);
  // A slow poll must not overwrite the answer of a later one.
  const latest = useRef(0);

  const reloadHome = useCallback(() => {
    fetchCustomerHome()
      .then(setHome)
      .catch(() => setFailed(true));
  }, []);

  const refresh = useCallback(() => {
    const call = ++latest.current;
    return fetchWorkRequests().then(
      (requests) => {
        if (call !== latest.current) return;
        setSnapshot({ requests, receivedAt: Date.now() });
        setFailed(false);
      },
      () => {
        if (call === latest.current) setFailed(true);
      }
    );
  }, []);

  // Data goes stale, so every screen change and every notification loads it again.
  useEffect(() => {
    const session = getUserSession();
    const start = session ? homePath(session.role) : "/login";
    if (start !== "/dashboard") {
      router.replace(start);
      return;
    }
    reloadHome();
    void refresh();
  }, [router, pathname, version, reloadHome, refresh]);

  const active = snapshot.requests?.find(({ kind, status }) => kind === "LIVE" && hasDeadline(status));
  const waiting = snapshot.requests?.some(({ status }) => hasDeadline(status)) ?? false;

  useEffect(() => {
    if (!waiting) return;
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", refreshIfVisible);
    const timer = setInterval(refreshIfVisible, POLL_MS);
    return () => {
      document.removeEventListener("visibilitychange", refreshIfVisible);
      clearInterval(timer);
    };
  }, [refresh, waiting]);

  return (
    <CustomerContext.Provider value={{ home, ...snapshot, active, failed, refresh, reloadHome }}>
      {children}
    </CustomerContext.Provider>
  );
}
