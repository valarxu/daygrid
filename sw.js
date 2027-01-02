// Cache only the static app. Authenticated responses must never enter Cache Storage.
const CACHE = 'daygrid-static-v4'
const files = [
  './', './index.html', './style.css', './landscape.js', './pixel-scenes.js', './scenes.js', './icons.js', './app.js', './merge.js', './sync.js',
  './almanac.js', './assets/calendar-data.js', './assets/nunito-sans.woff2', './assets/barlow-condensed.woff2',
  './assets/sprout.svg', './assets/daygrid.svg', './apple-touch-icon.png',
  './manifest.webmanifest', './assets/icon-192.png', './assets/icon-512.png'
]
const urls = new Set(files.map(file => new URL(file, self.registration.scope).href))

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(files)).then(()=>self.skipWaiting()))
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('daygrid-static-') && name !== CACHE) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  url.search = ''
  if (!urls.has(url.href)) return
  event.respondWith((async () => {
    const cache = await caches.open(CACHE)
    let response
    try {
      response = await fetch(request)
      if (response.ok && response.type === 'basic' && !response.redirected) {
        try { await cache.put(url.href, response.clone()) } catch { /* full cache */ }
        return response
      }
      if (response.status < 500) return response
    } catch { /* Offline launch */ }
    return (await cache.match(url.href)) || response || Response.error()
  })())
})
