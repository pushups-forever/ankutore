// アプリとして開くためのしくみ。ネットがあれば常に最新版、なければ保存した版を使う。
const CACHE = 'slipline-2';
const FILES = [
  './',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'js/audio.js',
  'js/carmodel.js',
  'js/data.js',
  'js/main.js',
  'js/net.js',
  'js/race.js',
  'js/track.js',
  'js/view.js',
  'js/world.js',
  'manifest.webmanifest',
  'style.css',
  'vendor/jsm/postprocessing/EffectComposer.js',
  'vendor/jsm/postprocessing/MaskPass.js',
  'vendor/jsm/postprocessing/OutputPass.js',
  'vendor/jsm/postprocessing/Pass.js',
  'vendor/jsm/postprocessing/RenderPass.js',
  'vendor/jsm/postprocessing/ShaderPass.js',
  'vendor/jsm/postprocessing/UnrealBloomPass.js',
  'vendor/jsm/shaders/CopyShader.js',
  'vendor/jsm/shaders/LuminosityHighPassShader.js',
  'vendor/jsm/shaders/OutputShader.js',
  'vendor/jsm/utils/BufferGeometryUtils.js',
  'vendor/peerjs.min.js',
  'vendor/three.core.min.js',
  'vendor/three.module.min.js',
];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('slipline-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const page = e.request.mode === 'navigate', key = page ? './' : e.request;
  e.respondWith(fetch(e.request, page ? undefined : { cache: 'no-cache' }).then(r => {
    if (r.ok && !r.redirected) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); }
    return r;
  }).catch(async () => (await caches.match(key)) || Response.error()));
});
