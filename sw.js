// Офлайн-оболочка журнала: страница и скрипт берутся из кэша, если нет сети.
// Данные (api.github.com) сюда не попадают — они в localStorage приложения.
const CACHE = 'bj-shell-20270101b';
const STATIC = ['./manifest.webmanifest', './icon-192.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const res = await fetch('./index.html?sw=' + Date.now(), { cache: 'no-store' });
    const html = await res.clone().text();
    await c.put('./index.html', res);
    const scripts = Array.from(html.matchAll(/<script src="([^"]+)"/g)).map(m => './' + m[1]);
    await c.addAll(scripts.concat(STATIC));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // только старые оболочки: кэши аудиокниг (bj-audio) и видео упражнений (bj-media) не трогаем
    for (const k of await caches.keys()) if (k.startsWith('bj-shell-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  if (u.searchParams.has('vcheck') || u.searchParams.has('sw')) return; // проверка новой версии — всегда сеть, мимо кэша
  if (r.mode === 'navigate') {
    // Сначала сеть (таймаут 1.8 с), чтобы обновления подтягивались с 1-го открытия; без сети — мгновенно кэш.
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const netP = fetch('./index.html?sw=' + Date.now(), { cache: 'no-store' }).then(res => {
        if (res && res.ok) c.put('./index.html', res.clone());
        return res;
      }).catch(() => null);
      const cached = await c.match('./index.html');
      if (!cached) return (await netP) || Response.error();
      const fast = await Promise.race([netP, new Promise(resolve => setTimeout(() => resolve(null), 1800))]);
      return fast || cached;
    })());
    return;
  }
  // Скрипт и иконки версионированы — кэш, потом сеть.
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(r);
    if (hit) return hit;
    const res = await fetch(r);
    if (res.ok) c.put(r, res.clone());
    return res;
  })());
});
