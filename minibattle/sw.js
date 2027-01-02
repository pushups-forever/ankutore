// ネット優先（no-cache: 毎回、新しい版がないか確かめる）。つながらないときだけ保存した分を使う（1人用はオフラインでも遊べる）
const C='minibr-12',F=['./','index.html','net.js','fun.js','maps.js','three.min.js','peerjs.min.js','manifest.webmanifest','map0.jpg','map1.jpg','map2.jpg','map3.jpg','map4.jpg','map5.jpg','map6.jpg','icon-192.png','icon-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))));self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('minibr-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request.url,{cache:'no-cache'}).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k));}return r;}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));
});
