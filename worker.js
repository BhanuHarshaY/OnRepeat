const version = 'CACHE_VERSION',
  photos = PHOTO_FILES
const shell = [
  './',
  'index.html',
  'style.css',
  'app.webmanifest',
  'mark.svg',
  'icon.png',
  'plex.woff2',
  'art.js',
  'moves.js',
  'catalog.js',
  'demos.js',
  'exercises.js',
  'training.js',
  'app.js',
  'CREDITS.md',
  'config.js',
  'sync.js',
  'account.js',
]
self.addEventListener('install', (ev) =>
  ev.waitUntil(
    (async () => {
      const cache = await caches.open(version)
      await cache.addAll(shell)
      await Promise.allSettled(photos.map((file) => cache.add(file)))
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (ev) =>
  ev.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if ((k.startsWith('onrepeat-') || k.startsWith('cadence-')) && k !== version) await caches.delete(k)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (ev) => {
  const url = new URL(ev.request.url)
  if (ev.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/'))
    return
  ev.respondWith(
    (async () => {
      const cache = await caches.open(version)
      return (await cache.match(ev.request, { ignoreSearch: true })) || fetch(ev.request)
    })(),
  )
})
