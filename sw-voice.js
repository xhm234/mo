/* 这份 SW 已经退休：整个 /mo/ 现在统一由 sw.js 负责。
   保留文件是为了让还开着旧版页面的设备能平滑退场——装上来就注销自己，
   把 scope 让给 sw.js，避免两个 SW 抢同一个 scope 互相顶替、互相删缓存。

   注意：这里故意不刷新页面。旧版 HTML 里写死的注册目标还是本文件，
   一刷新就会重新注册、再注销，来回死循环。等这些用户联网打开一次新版页面，
   注册目标自然会换成 sw.js，之后就都正常了。 */

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    try { await self.registration.unregister(); } catch (err) {}
  })());
});