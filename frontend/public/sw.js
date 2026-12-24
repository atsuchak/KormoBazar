// Runs in the browser also while the app is closed. The backend sends PushMessage from PushDtos.java.
// Not bundled: the development server of Next.js builds broken service workers. So the text comes from /push-text.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const read = (message) =>
  fetch("/push-text", { method: "POST", body: JSON.stringify(message), signal: AbortSignal.timeout(5000) })
    .then((response) => (response.ok ? response.json() : Promise.reject(new Error("No text"))))
    // Without a connection the news still shows up, only less precise.
    .catch(() => ({
      body: message.lang === "bn" ? "নতুন খবর এসেছে। অ্যাপ খুলে দেখুন।" : "You have news. Open the app.",
      href: message.worker ? "/worker" : "/requests",
    }));

self.addEventListener("push", (event) => {
  const message = event.data.json();
  const ringing = message.type === "WORK_REQUEST";
  event.waitUntil(
    Promise.all([read(message), self.clients.matchAll({ type: "window" })]).then(([{ body, href }, pages]) => {
      // The open app already rings. Browsers still want every push to show something, so it stays quiet then.
      const open = pages.some((page) => page.visibilityState === "visible");
      return self.registration.showNotification("KormoBazar", {
        body,
        lang: message.lang,
        icon: "/icon-192.png",
        tag: `${message.type}-${message.linkId}`,
        silent: open,
        requireInteraction: ringing && !open,
        ...(open ? {} : { vibrate: ringing ? [500, 200, 500, 200, 500] : [300, 150, 300] }),
        data: href,
      });
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const href = event.notification.data;
  event.waitUntil(
    self.clients
      .matchAll({ type: "window" })
      .then(async ([page]) => {
        if (!page) return self.clients.openWindow(href);
        await page.focus();
        return page.navigate(href);
      })
      .catch(() => self.clients.openWindow(href))
  );
});
