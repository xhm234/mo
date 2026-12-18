/* 语音版的离线缓存，单独一份，绝不碰 四路.html 的缓存（v98 已冻结）。
   同样是在线时先问服务器（3 秒超时），离线直接用本地副本，网慢才吃本地副本。 */

const CACHE = 'si4lu-voice-v23';
const CORE = [
  '/mo/四路-语音版.html',
  '/mo/m3u8/四路-语音版.html'
];
const CDN = [
  'https://fastly.jsdelivr.net/npm/hls.js@1.5.13/dist/hls.min.js',
  'https://cdn.jsdelivr.net/npm/hls.js@1.5.13/dist/hls.min.js',
  'https://unpkg.com/hls.js@1.5.13/dist/hls.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.13/hls.min.js',
  'https://cdn.bootcdn.net/ajax/libs/hls.js/1.5.13/hls.min.js'
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(
    CORE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))
  )));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE && k !== 'si4lu-v98').map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

function timeout(ms){ return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const isCore = CORE.some(u => req.url.indexOf(u) >= 0);
  const isCdn = CDN.indexOf(req.url) >= 0;
  if (!isCore && !isCdn) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    /* 没网就别等：直接用本地副本，保证断网也能打开 */
    if (self.navigator && self.navigator.onLine === false) {
      const hit0 = await c.match(req);
      return hit0 || fetch(req).catch(() => new Response('', { status: 503 }));
    }
    try {
      const r = await Promise.race([fetch(req, { cache: 'no-cache' }), timeout(3000)]);
      if (r && r.ok) c.put(req, r.clone()).catch(() => {});
      return r;
    } catch (err) {
      const hit = await c.match(req);
      if (hit) return hit;
      return fetch(req);
    }
  })());
});
