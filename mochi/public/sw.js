// Mochi's service worker: lets the installed app open offline and shows reminders.
//
// - Pages: network first, so a new version shows up as soon as you're online; the cached
//   app shell is used when offline.
// - Built files (/assets/*, icons, GIFs): cache first. Vite gives built files new names
//   when they change, so a cached copy is never stale.
// - Other sites (the Gemini API) are never cached.

const CACHE = 'mochi-v1'
const SHELL = ['/', '/manifest.webmanifest', '/icons/icon-192.png']

// Every JS/CSS file of the build, from the list Vite writes (see vite.config.js).
const builtFiles = async () => {
  try {
    const manifest = await (await fetch('/asset-manifest.json', { cache: 'no-store' })).json()
    const files = new Set()
    for (const entry of Object.values(manifest)) {
      for (const file of [entry.file, ...(entry.css ?? []), ...(entry.assets ?? [])]) if (file) files.add(`/${file}`)
    }
    return [...files]
  } catch {
    return [] // no manifest (e.g. an older build): pages are cached as they're opened instead
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await cache.addAll(SHELL)
    await cache.addAll(await builtFiles())
  })())
  self.skipWaiting()
})

// A new build has new file names. When the page sees one, it asks the service worker to cache
// it, and the old files are dropped.
self.addEventListener('message', (event) => {
  if (event.data !== 'refresh-cache') return
  event.waitUntil((async () => {
    const files = await builtFiles()
    if (!files.length) return
    const cache = await caches.open(CACHE)
    await cache.addAll(files)
    const keep = new Set([...SHELL, ...files].map((path) => new URL(path, self.location.origin).href))
    for (const request of await cache.keys()) {
      if (new URL(request.url).pathname.startsWith('/assets/') && !keep.has(request.url)) await cache.delete(request)
    }
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

const saveCopy = (request, response) => {
  if (response.ok) {
    const copy = response.clone()
    caches.open(CACHE).then((cache) => cache.put(request, copy))
  }
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    // Every route is the same single-page app, so one cached shell serves them all.
    event.respondWith(
      fetch(request)
        .then((response) => saveCopy('/', response))
        .catch(() => caches.match('/')),
    )
    return
  }

  // ignoreVary: servers often send "Vary: Origin", and module scripts are requested with an
  // Origin header that the cached copies were stored without. Our files never differ by origin.
  event.respondWith(
    caches.match(request, { ignoreVary: true })
      .then((hit) => hit ?? fetch(request).then((response) => saveCopy(request, response))),
  )
})

// Tapping a reminder opens (or focuses) Mochi on the page it's about.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = event.notification.data?.url ?? '/dashboard'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => 'focus' in w)
      if (open) return open.navigate(url).then((w) => (w ?? open).focus())
      return self.clients.openWindow(url)
    }),
  )
})
