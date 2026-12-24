"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fetchChats, getUserSession, type Chat } from "@/lib/api";
import { connectChat, type SocketEvent } from "@/lib/chatSocket";

/** Null means the connection came back, so events may have been missed. */
type Listener = (event: SocketEvent | null) => void;

interface ChatState {
  /** Null until the first answer from the server. */
  chats: Chat[] | null;
  setChats: (chats: Chat[]) => void;
  failed: boolean;
  connectionLost: boolean;
  unread: number;
  reload: () => void;
  /** Returns the function that stops listening. */
  subscribe: (listener: Listener) => () => void;
}

const ChatContext = createContext<ChatState | null>(null);

export function useChats(): ChatState {
  const state = useContext(ChatContext);
  if (!state) throw new Error("useChats needs ChatProvider");
  return state;
}

/** Holds the chat list and the live connection for every screen below it. */
export function ChatProvider({ children }: { children: ReactNode }) {
  const [chats, setChats] = useState<Chat[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [connectionLost, setConnectionLost] = useState(false);
  const listeners = useRef(new Set<Listener>());

  const reload = useCallback(() => {
    fetchChats()
      .then((data) => {
        setChats(data);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    // The page itself sends guests to the login screen.
    if (!getUserSession()) return;
    reload();
    let first = true;
    const tell = (event: SocketEvent | null) => {
      // Notifications count too: confirmed work opens a chat and completed work removes it.
      reload();
      listeners.current.forEach((listener) => listener(event));
    };
    return connectChat({
      onReady: () => {
        setConnectionLost(false);
        if (!first) tell(null);
        first = false;
      },
      onLost: () => setConnectionLost(true),
      onEvent: tell,
    });
  }, [reload]);

  const subscribe = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const unread = chats?.reduce((sum, chat) => sum + chat.unread, 0) ?? 0;
  const value = useMemo(
    () => ({ chats, setChats, failed, connectionLost, unread, reload, subscribe }),
    [chats, failed, connectionLost, unread, reload, subscribe]
  );
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}
