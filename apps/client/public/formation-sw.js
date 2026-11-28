const CACHE = 'formation-shell-4'

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const page = await fetch('/', { cache: 'reload' })
    if (!page.ok) throw Error('Formation shell unavailable')
    await cache.put('/', page.clone())
    const html = await page.text()
    const paths = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(entry => entry[1])
    await cache.addAll(paths)
    const fonts = new Set()
    for (const path of paths.filter(item => item.endsWith('.css'))) {
      const stylesheet = await cache.match(path, { ignoreVary: true })
      const css = await stylesheet?.text() ?? ''
      for (const [, font] of css.matchAll(/url\(["']?(\/assets\/[^"')]+\.woff2)["']?\)/g)) fonts.add(font)
    }
    await cache.addAll([...fonts])
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(key => key.startsWith('formation-shell-') && key !== CACHE)
      .map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE)
      try {
        const response = await fetch(request)
        if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
          await cache.put('/', response.clone())
        }
        return response
      } catch {
        return await cache.match('/') || Response.error()
      }
    })())
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE)
      // Hashed, same-origin files are identical across navigation and module requests.
      const saved = await cache.match(url.pathname, { ignoreVary: true })
      if (saved) return saved
      const response = await fetch(request)
      if (response.ok) await cache.put(url.pathname, response.clone())
      return response
    })())
  }
})
