// Wasla service worker: makes the app installable. It caches nothing, so every open
// loads the latest version from your PC, and nothing private is stored on the phone.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let m = {}; try { m = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(m.title || "Wasla", {
    body: m.body || "", tag: m.id || "wasla", renotify: true, icon: "/icon-192.png", data: { id: m.id || "" },
  }));
});
// Tapping a notification opens that chat (after unlocking, if Wasla is locked).
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const id = e.notification.data?.id || "";
  e.waitUntil((async () => {
    const [win] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (!win) return self.clients.openWindow(id ? "/?open=" + encodeURIComponent(id) : "/");
    win.postMessage({ open: id });
    return win.focus();
  })());
});
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => new Response(
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:16px system-ui;background:#262624;color:#faf9f5;display:grid;place-items:center;height:100vh;margin:0;text-align:center;padding:24px"><div><h2 style="font-family:Georgia,serif;font-weight:400">Can\'t reach your PC</h2><p style="color:#9c9a92">Check that the PC is on, Wasla is running, and Tailscale is connected on this phone.</p><button onclick="location.reload()" style="margin-top:12px;padding:10px 18px;border-radius:12px;border:0;background:#d97757;color:#fff;font:inherit">Try again</button></div>',
    { headers: { "content-type": "text/html; charset=utf-8" } }
  )));
});
