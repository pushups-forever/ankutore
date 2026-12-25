// 暗トレの通知。アプリを閉じていても、教材のシェアとチャットを知らせる
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

// iPhone・iPadとSafariは、届いた通知を必ず表示しないと登録が取り消される
const MUST_SHOW = /iPhone|iPad|Macintosh/.test(self.navigator.userAgent) && !/Chrome|Firefox/.test(self.navigator.userAgent);
const windows = async () => (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).filter(c => c.url.startsWith(self.registration.scope));

// 開いている画面が、もう同じお知らせを出しているか
function shownInApp(client, d) {
  return new Promise(done => {
    const ch = new MessageChannel();
    ch.port1.onmessage = e => done(!!e.data);
    setTimeout(() => done(false), 500);
    client.postMessage({ type: "push", g: d.g, kind: d.kind }, [ch.port2]);
  });
}
self.addEventListener("push", e => e.waitUntil((async () => {
  let d = {};
  try { d = e.data.json(); } catch {}
  let quiet = false;
  for (const c of await windows()) if (c.visibilityState === "visible" && await shownInApp(c, d)) quiet = true;
  if (quiet && !MUST_SHOW) return;
  await self.registration.showNotification(d.title || "暗トレ", { body: d.body || "新しいお知らせがあります", tag: d.tag, icon: "icon-192.png", silent: quiet, data: { g: d.g, kind: d.kind } });
})()));

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const { g = "", kind = "" } = e.notification.data || {};
  e.waitUntil((async () => {
    const c = (await windows())[0];
    if (c) {
      c.postMessage({ type: "open", g, kind });
      try { return await c.focus(); } catch {}
    }
    return self.clients.openWindow("./?" + new URLSearchParams({ g, open: kind }));
  })());
});
