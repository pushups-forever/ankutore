import { getStore } from "@netlify/blobs";
import webpush from "web-push";
import { createApp, ORIGIN } from "../../lib/app.mjs";
import { docs, verify } from "../../lib/firebase.mjs";

// 署名の鍵は最初の1回だけサーバーの中で作り、外には公開鍵しか出さない
let cached;
async function vapid() {
  if (cached) return cached;
  const store = getStore({ name: "vapid", consistency: "strong" });
  let keys = await store.get("keys", { type: "json" });
  if (!keys) {
    await store.setJSON("keys", webpush.generateVAPIDKeys(), { onlyIfNew: true });
    keys = await store.get("keys", { type: "json" });
  }
  return (cached = keys);
}

async function push(sub, payload, options) {
  const { publicKey, privateKey } = await vapid();
  try {
    const r = await webpush.sendNotification(sub, payload, { ...options, timeout: 8000, vapidDetails: { subject: ORIGIN + "/ankutore/", publicKey, privateKey } });
    return { status: r.statusCode };
  } catch (e) {
    return { status: e.statusCode || 0 };
  }
}

export default req => createApp({
  verify, docs, push,
  store: getStore({ name: "subs", consistency: "strong" }),
  marks: getStore({ name: "sent", consistency: "strong" }),
  visits: getStore({ name: "visits", consistency: "strong" }),
  publicKey: async () => (await vapid()).publicKey,
})(req);

export const config = {
  path: ["/key", "/subscribe", "/unsubscribe", "/send", "/visit", "/stats"],
  rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
