import { fetchPushKey, subscribePush, unsubscribePush } from "@/lib/api";
import type { Language } from "@/data/landingContent";

/** False over plain HTTP, and on an iPhone until the site is on the home screen. */
export const isPushSupported = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export async function getPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

const save = (subscription: PushSubscription, lang: Language) => {
  const { p256dh, auth } = subscription.toJSON().keys!;
  return subscribePush({ endpoint: subscription.endpoint, p256dh, auth, lang });
};

/** Asks for permission, so call it from a tap. Returns false when the user or the browser says no. */
export async function turnPushOn(lang: Language): Promise<boolean> {
  if ((await Notification.requestPermission()) !== "granted") return false;
  const { publicKey } = await fetchPushKey();
  await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  const registration = await navigator.serviceWorker.ready;
  // One made with an older server key would refuse the new key.
  await (await registration.pushManager.getSubscription())?.unsubscribe();
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: publicKey,
  });
  await save(subscription, lang);
  return true;
}

export async function turnPushOff(): Promise<void> {
  const subscription = await getPushSubscription();
  if (!subscription) return;
  await unsubscribePush(subscription.endpoint);
  await subscription.unsubscribe();
}

/** Keeps the language current, and gives a shared phone to the user who is signed in now. */
export async function syncPush(lang: Language): Promise<void> {
  const subscription = await getPushSubscription();
  if (subscription) await save(subscription, lang);
}
