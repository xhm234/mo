/* 播放器离线缓存：网络优先（1.8 秒超时），超时或失败直接用本地副本。
   为什么这么做：GitHub Pages 在国内链路经常要重下 354KB，页面内容其实一直没变。
   network-first 保证每次都能拿到新版本，只有网慢时才吃缓存。 */

const CACHE = 'si4lu-v102';
const CORE = [
  '/mo/四路.html',
  '/mo/m3u8/四路.html'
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
  e.waitUntil(
    caches.open(CACHE).then(c => {
      /* 逐个塞，任何一个失败都不影响安装 */
      return Promise.all(CORE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    })
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE).map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

function timeout(ms){
  return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = req.url;
  const isPage = url.indexOf('/mo/') >= 0 && /\.html(\?|$)/.test(url);
  const isCdn = CDN.some(u => url.indexOf(u.split('@')[0]) >= 0);

  if (!isPage && !isCdn) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    /* 页面：网络优先，3 秒没回来就用缓存，省掉干等；离线直接读本地，一秒都不耽误 */
    if (isPage) {
      if (self.navigator && self.navigator.onLine === false) {
        const h0 = (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true }));
        if (h0) return h0;
      }
      try {
        /* no-store 是关键：GitHub Pages 给 HTML 带 max-age=600，
           不走 no-store 的话十分钟内拿到的还是旧页面 */
        const fresh = await Promise.race([fetch(new Request(req, { cache: 'no-store' })), timeout(3000)]);
        if (fresh && fresh.ok) {
          cache.put(req, fresh.clone());
          return fresh;
        }
      } catch (err) {}
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try { return await fetch(new Request(req, { cache: 'no-store' })); } catch (err) { return new Response('离线且无缓存', { status: 503 }); }
    }

    /* CDN 脚本：缓存优先，只在没有时才去拿 */
    const hit = await cache.match(req);
    if (hit) return hit;
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok) cache.put(req, fresh.clone());
      return fresh;
    } catch (err) {
      return new Response('', { status: 504 });
    }
  })());
});