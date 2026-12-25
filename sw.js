// Пласт. Автономный комплект одной версии, ограниченный областью приложения.
const BUILD = '2026.12.25.2';
const BASE = new URL('./', self.location.href);
const prefix = 'plast:' + BASE.pathname + ':';
const CACHE = prefix + BUILD;
const INDEX = new URL('index.html', BASE).href;
const FILES = ['index.html','manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png'].map(f=>new URL(f,BASE).href);

self.addEventListener('install', event => event.waitUntil((async () => {
  // При неполной публикации остаётся работать предыдущая версия.
  const items = await Promise.all(FILES.map(async url => {
    const res = await fetch(url,{cache:'reload', credentials:'same-origin'});
    if (!res.ok || res.redirected) throw new Error('Файл недоступен: '+url);
    if (url === INDEX && !(await res.clone().text()).includes('name="plast-build" content="'+BUILD+'"'))
      throw new Error('Версии страницы и офлайн-модуля различаются');
    return [url,res];
  }));
  const cache=await caches.open(CACHE);
  for (const [url,res] of items) {
    if (url===INDEX) await cache.put(BASE.href,res.clone());
    await cache.put(url,res);
  }
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key===CACHE) continue;
    if (key.startsWith(prefix)) await caches.delete(key);
    else if (/^oil-forecast-v2-\d+$/.test(key)) {
      // У старого кэша не было префикса пути. Чужие данные оставляем.
      const legacy=await caches.open(key);
      const urls=(await legacy.keys()).map(req=>req.url);
      if (urls.includes(INDEX) && urls.every(url=>url.startsWith(BASE.href))) await caches.delete(key);
    }
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const req=event.request;
  if (req.method!=='GET') return;
  const url=new URL(req.url);
  url.search=''; url.hash='';
  if (url.href!==BASE.href && !FILES.includes(url.href)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const hit=await cache.match(url.href);
    if (hit) return hit;
    return fetch(req);
  })());
});
