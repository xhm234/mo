/* 整个 /mo/ 只留一个 Service Worker：主文件和语音版共用同一个。
   以前两个页面各注册一个（sw.js / sw-voice.js）却都是 scope '/mo/'，
   浏览器只允许一个，后打开的会把前一个顶掉，而每个 SW 激活时又会把别人的缓存全删——
   结果就是"在线打开一次能看到新版本，退出去断网再打开提示需要联网"。
   现在只用一个缓存桶 si4lu-v115，四个页面全在安装时预存。

   策略：页面网络优先（3 秒超时），离线/超时直接用本地副本；CDN 脚本缓存优先。 */

const CACHE = 'si4lu-v127';
const KEEP = ['si4lu-v98', 'si4lu-v115', 'si4lu-v126'];   /* 主文件 v98 那份历史缓存不动，留作回滚 */
const PAGES = [
  '/mo/四路.html',
  '/mo/m3u8/四路.html',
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

/* 预存一个页面，失败重试一次：安装阶段网络抖一下不该让离线整份失效 */
function warm(c, u, tries) {
  return c.add(new Request(u, { cache: 'reload' })).catch(function () {
    return tries > 1 ? warm(c, u, tries - 1) : null;
  });
}

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(PAGES.map(u => warm(c, u, 2)))));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k.indexOf('si4lu-') === 0 && k !== CACHE && KEEP.indexOf(k) < 0)
          .map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

function timeout(ms) {
  return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = req.url;
  const isPage = url.indexOf('/mo/') >= 0 && /\.html(\?|#|$)/.test(url);
  const isCdn = CDN.indexOf(url) >= 0 || CDN.some(u => url.indexOf(u.split('@')[0]) >= 0);
  if (!isPage && !isCdn) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);

    if (isPage) {
      /* 断网就别等：直接给本地副本，一秒都不耽误 */
      if (self.navigator && self.navigator.onLine === false) {
        const h0 = (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true }));
        if (h0) return h0;
      }
      try {
        /* no-store：GitHub Pages 给 HTML 带 max-age=600，不走它十分钟内还是旧页面 */
        const fresh = await Promise.race([fetch(new Request(req, { cache: 'no-store' })), timeout(3000)]);
        if (fresh && fresh.ok) { cache.put(req, fresh.clone()); return fresh; }
      } catch (err) {}
      const hit = (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true }));
      if (hit) return hit;
      try { return await fetch(new Request(req, { cache: 'no-store' })); }
      catch (err) { return new Response('离线且无缓存', { status: 503 }); }
    }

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