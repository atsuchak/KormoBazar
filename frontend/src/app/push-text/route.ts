import { notificationContent, notificationHref } from "@/data/notificationContent";
import type { AppNotification } from "@/lib/api";

/** Text and target of a push message for public/sw.js. It holds no data, it only words what it is given. */
export async function POST(request: Request) {
  const message = await request.json().catch(() => null);
  const { type, subject, linkId, worker } = message ?? {};
  const { text, workRequest } = notificationContent[message?.lang === "en" ? "en" : "bn"];
  if (typeof subject !== "string" || !Number.isInteger(linkId)) return new Response(null, { status: 400 });
  if (type === "WORK_REQUEST") return Response.json({ body: workRequest(subject), href: "/worker" });
  if (typeof type !== "string" || !Object.hasOwn(text, type)) return new Response(null, { status: 400 });
  const known = type as AppNotification["type"];
  return Response.json({ body: text[known](subject), href: notificationHref({ type: known, linkId }, worker === true) });
}
