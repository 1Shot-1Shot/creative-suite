const FILES = ["assets/index-9jxg9dsf.js","assets/export-DZo_JSYl.js","assets/player-B6Xk4ZKk.js","assets/ffmpeg-core-FcK5gJil.js","assets/ffmpeg-core-OJhqcQLB.wasm","assets/index-hFxrds-b.css","assets/worker-CS9nFsdI.js"]
/* global FILES */ // the built file names, added by vite.config.ts
const CACHE = 'app'
const fresh = (url) => new Request(url, { cache: 'reload' })

self.addEventListener('install', (e) => {
  // The 32 MB encoder is left out here and kept after the first video export
  const files = FILES.filter((f) => !f.includes('ffmpeg-core'))
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([fresh('./'), ...files])))
})

self.addEventListener('activate', (e) => {
  const keep = new Set([...FILES, './'].map((f) => new URL(f, self.registration.scope).href))
  e.waitUntil(caches.open(CACHE).then(async (c) => {
    for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r)
  }))
})

self.addEventListener('fetch', (e) => {
  const { request } = e
  // The page comes from the network so updates show at once; the saved copy is for when there is none
  if (request.mode === 'navigate') return e.respondWith(fetch(request).catch(() => caches.match('./')))
  // Built files have a hash in their name, so a saved one is never out of date
  if (!request.url.startsWith(`${self.registration.scope}assets/`)) return
  e.respondWith(caches.match(request).then(async (hit) => {
    if (hit) return hit
    const res = await fetch(request)
    if (res.ok) {
      const copy = res.clone()
      e.waitUntil(caches.open(CACHE).then((c) => c.put(request, copy)))
    }
    return res
  }))
})
