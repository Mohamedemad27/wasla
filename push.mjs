// Web Push: notifies the phone through its own push service (Apple or Google), even when Wasla is closed.
// Messages are encrypted for the phone, and carry only the chat's title and what happened, never its content.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import * as webpush from "web-push";

const SUBJECT = "https://github.com/Mohamedemad27/wasla"; // push services require a contact; nothing personal

export function createPush(dataDir, deviceValid) {
  const file = path.join(dataDir, "push.json");
  let store = null;
  try { store = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  if (!store?.vapid) store = { vapid: webpush.generateVAPIDKeys(), subs: [] };
  const save = () => fs.writeFileSync(file, JSON.stringify(store, null, 2));
  save();

  // Phones that signed out, or were signed out by a password change, get nothing more.
  const prune = () => {
    const keep = store.subs.filter((s) => deviceValid(s.device));
    if (keep.length !== store.subs.length) { store.subs = keep; save(); }
  };
  return {
    publicKey: store.vapid.publicKey,
    add(sub, device) {
      let ok = false;
      try { ok = new URL(sub.endpoint).protocol === "https:" && !!sub.keys.p256dh && !!sub.keys.auth; } catch {}
      if (!ok) return false;
      store.subs = store.subs.filter((s) => s.sub.endpoint !== sub.endpoint);
      store.subs.push({ sub: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }, device });
      save();
      return true;
    },
    remove(endpoint) { store.subs = store.subs.filter((s) => s.sub.endpoint !== endpoint); save(); },
    count: () => store.subs.length,
    // Returns how many phones accepted it. `device` limits it to one phone.
    async send(msg, device) {
      prune();
      const to = store.subs.filter((s) => !device || s.device === device);
      const results = await Promise.all(to.map(async ({ sub }) => {
        try {
          await webpush.sendNotification(sub, JSON.stringify(msg), {
            vapidDetails: { subject: SUBJECT, ...store.vapid }, TTL: 12 * 3600, urgency: "high", timeout: 15000,
            // A newer message about the same chat replaces one not delivered yet.
            topic: crypto.createHash("sha256").update(msg.id || "wasla").digest("base64url").slice(0, 32),
          });
          return true;
        } catch (e) {
          if (e.statusCode === 404 || e.statusCode === 410) this.remove(sub.endpoint); // turned off on the phone
          else console.error("Notification failed:", e.statusCode || "", e.body || e.message);
          return false;
        }
      }));
      return results.filter(Boolean).length;
    },
  };
}
