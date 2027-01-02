// オフラインでも遊べるように保存する。ファイルを更新したら VERSION を変える。
const VERSION = 'yoru-13';
const FILES = ['./', 'index.html', 'world.js', 'game.js', 'three.min.js', 'net.js', 'people.js', 'peerjs.min.js', 'manifest.webmanifest', 'icon2-192.png', 'icon2-512.png', 'apple-touch-icon-2.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('yoru-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !font)) return;
  // 自分のファイルは新しいものを優先し、つながらなければ保存分。フォントは保存分を優先。
  const net = () => fetch(e.request, font ? {} : { cache: 'no-cache' }).then(r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); e.waitUntil(caches.open(VERSION).then(k => k.put(e.request, c))); } return r; });
  e.respondWith(font ? caches.match(e.request).then(r => r || net()) : net().catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
