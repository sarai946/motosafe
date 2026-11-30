const CACHE_NAME = 'motosafe-v2'
const URLS_TO_CACHE = ['/', '/dashboard', '/perfil/demo']

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(URLS_TO_CACHE)))
  self.skipWaiting()
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  )
  self.clients.claim()
})

self.addEventListener('fetch', event => {
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request)))
})

// ── Recibir notificaciones push ──────────────────────────────
self.addEventListener('push', event => {
  if (!event.data) return
  const data = event.data.json()

  event.waitUntil(
    self.registration.showNotification(data.title || 'MotoSafe', {
      body: data.body || '',
      icon: '/icons/icon-192.svg',
      badge: '/icons/icon-192.svg',
      tag: data.tag || 'motosafe',
      data: { url: data.url || '/dashboard/alertas' },
      vibrate: [200, 100, 200],
      requireInteraction: data.urgent || false,
    })
  )
})

// ── Clic en notificación ─────────────────────────────────────
self.addEventListener('notificationclick', event => {
  event.notification.close()
  const url = event.notification.data?.url || '/dashboard/alertas'
  
  // Si es URL de Google Maps, abrirla directamente
  if (url.includes('google.com/maps')) {
    event.waitUntil(clients.openWindow(url))
    return
  }

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(url)
          return client.focus()
        }
      }
      return clients.openWindow(url)
    })
  )
})
