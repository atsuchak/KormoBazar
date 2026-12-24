import { getAccessToken, type AppNotification, type ChatMessage } from "@/lib/api";

export type SocketEvent =
  | { type: "message"; chatId: number; message: ChatMessage }
  | { type: "notification"; notification: AppNotification };

interface Handlers {
  /** Signed in, also after a reconnect. Messages may have been missed, so reload. */
  onReady: () => void;
  onLost: () => void;
  onEvent: (event: SocketEvent) => void;
}

const HEARTBEAT_MS = 20_000;
const MAX_RETRY_MS = 15_000;
/** Same as ChatSocketHandler.TOKEN_REJECTED. */
const TOKEN_REJECTED = 4401;

/** Vercel does not forward WebSockets to the API, so production can name the backend directly. */
function socketUrl(): string {
  return process.env.NEXT_PUBLIC_WS_URL || `${window.location.origin.replace(/^http/, "ws")}/api/ws`;
}

/** Keeps a connection open until the returned function is called. */
export function connectChat({ onReady, onLost, onEvent }: Handlers): () => void {
  let socket: WebSocket | undefined;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let retryMs = 1000;
  let stopped = false;

  const retry = (renewToken: boolean) => {
    if (stopped) return;
    onLost();
    retryTimer = setTimeout(() => void open(renewToken), retryMs);
    retryMs = Math.min(retryMs * 2, MAX_RETRY_MS);
  };

  const open = async (renewToken: boolean) => {
    let token: string;
    try {
      token = await getAccessToken(renewToken);
    } catch {
      retry(renewToken);
      return;
    }
    if (stopped) return;

    const current = new WebSocket(socketUrl());
    socket = current;
    let answered = true;
    current.onopen = () => {
      current.send(token);
      heartbeat = setInterval(() => {
        // A phone that changed networks keeps a dead socket open, a missing answer reveals it.
        if (!answered) return current.close();
        answered = false;
        current.send("ping");
      }, HEARTBEAT_MS);
    };
    current.onmessage = ({ data }) => {
      answered = true;
      const event = JSON.parse(data as string) as SocketEvent | { type: "ready" } | { type: "pong" };
      if (event.type === "ready") {
        retryMs = 1000;
        onReady();
      } else if (event.type !== "pong") {
        onEvent(event);
      }
    };
    current.onclose = ({ code }) => {
      clearInterval(heartbeat);
      retry(code === TOKEN_REJECTED);
    };
  };

  void open(false);
  return () => {
    stopped = true;
    clearTimeout(retryTimer);
    clearInterval(heartbeat);
    socket?.close();
  };
}
