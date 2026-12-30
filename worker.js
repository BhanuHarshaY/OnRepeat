// Replace the old offline worker and discard only OnRepeat's former public shell.
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith('onrepeat-') || name.startsWith('cadence-')) await caches.delete(name)
      }
      await self.clients.claim()
      await self.registration.unregister()
    })(),
  ),
)
