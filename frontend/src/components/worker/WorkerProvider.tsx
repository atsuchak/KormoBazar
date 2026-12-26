"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import type { WorkerCopy } from "@/data/workerContent";
import { fetchWorkerAccount, fetchWorkerHome, type UserProfileData, type WorkerHome } from "@/lib/api";

// shortcut: polls while the app is open, a locked phone gets nothing. Add web push when the user approves it.
const POLL_MS = 4000;

export type NoticeKey = keyof WorkerCopy["notices"];

interface WorkerState {
  /** Null until the first answer from the server. */
  home: WorkerHome | null;
  /** When `home` arrived, so countdowns can run between polls. */
  receivedAt: number;
  /** Name and photo for the frame. Null until loaded. */
  profile: UserProfileData | null;
  setProfile: (profile: UserProfileData) => void;
  connectionLost: boolean;
  busy: boolean;
  notice: NoticeKey | null;
  setNotice: (notice: NoticeKey | null) => void;
  refresh: () => void;
  /** Runs an action that returns the new state. Rejects when the action fails. */
  run: (action: () => Promise<WorkerHome>) => Promise<void>;
}

const WorkerContext = createContext<WorkerState | null>(null);

export function useWorker(): WorkerState {
  const state = useContext(WorkerContext);
  if (!state) throw new Error("useWorker needs WorkerProvider");
  return state;
}

export function WorkerProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<{ home: WorkerHome | null; receivedAt: number }>({
    home: null,
    receivedAt: 0,
  });
  const [connectionLost, setConnectionLost] = useState(false);
  const [busy, setBusy] = useState(false);
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [notice, setNotice] = useState<NoticeKey | null>(null);
  // A poll that started before an action must not overwrite the action's result.
  const actions = useRef(0);
  const running = useRef(false);

  useEffect(() => {
    // Without it the frame shows a plain icon instead of the photo.
    fetchWorkerAccount()
      .then((account) => setProfile(account.profile))
      .catch(() => undefined);
  }, []);

  const refresh = useCallback(() => {
    if (running.current) return;
    const startedAt = actions.current;
    fetchWorkerHome()
      .then((home) => {
        if (actions.current !== startedAt) return;
        setSnapshot({ home, receivedAt: Date.now() });
        setConnectionLost(false);
      })
      .catch(() => setConnectionLost(true));
  }, []);

  const run = useCallback(async (action: () => Promise<WorkerHome>) => {
    actions.current += 1;
    running.current = true;
    setBusy(true);
    setNotice(null);
    try {
      setSnapshot({ home: await action(), receivedAt: Date.now() });
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  const online = snapshot.home?.online ?? false;
  const current = snapshot.home?.current?.status;
  const waiting = online || connectionLost || current === "HELD" || current === "AWAITING_PAYMENT";
  const { version } = useNotifications();

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    refreshIfVisible();
    document.addEventListener("visibilitychange", refreshIfVisible);
    const timer = waiting ? setInterval(refreshIfVisible, POLL_MS) : undefined;
    return () => {
      document.removeEventListener("visibilitychange", refreshIfVisible);
      clearInterval(timer);
    };
    // A new notification means that something changed.
  }, [refresh, waiting, version]);

  return (
    <WorkerContext.Provider value={{ ...snapshot, profile, setProfile, connectionLost, busy, notice, setNotice, refresh, run }}>
      {children}
    </WorkerContext.Provider>
  );
}

/** Whole seconds until `deadline` (epoch milliseconds), never below zero. */
export function useSecondsUntil(deadline: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
