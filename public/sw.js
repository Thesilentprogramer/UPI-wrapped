const SHARED_FILES_CACHE = 'rupeestory-shared-files-v1';
const SHARED_TTL_MS = 5 * 60 * 1000;

async function purgeExpiredSharedFiles() {
  try {
    const cache = await caches.open(SHARED_FILES_CACHE);
    const keys = await cache.keys();
    const now = Date.now();
    for (const req of keys) {
      const res = await cache.match(req);
      const tsHeader = res?.headers.get('X-Shared-Timestamp');
      const ts = tsHeader ? Number(tsHeader) : 0;
      if (!ts || !Number.isFinite(ts) || now - ts > SHARED_TTL_MS) {
        await cache.delete(req);
      }
    }
  } catch {
    // Ignore cache cleanup errors
  }
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await purgeExpiredSharedFiles();
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'POST' && url.pathname === '/share-target') {
    event.respondWith(
      (async () => {
        try {
          await purgeExpiredSharedFiles();
          const formData = await event.request.formData();
          const files = formData.getAll('statements');
          const cache = await caches.open(SHARED_FILES_CACHE);
          const now = Date.now();

          for (let i = 0; i < files.length; i++) {
            const entry = files[i];
            if (!(entry instanceof File)) continue;
            const key = `/__shared__/${now}-${i}-${encodeURIComponent(entry.name)}`;
            await cache.put(
              key,
              new Response(entry, {
                headers: {
                  'Content-Type': entry.type || 'application/octet-stream',
                  'X-Shared-Filename': encodeURIComponent(entry.name),
                  'X-Shared-Timestamp': String(now),
                },
              })
            );
          }
          return Response.redirect('/?shared=1', 303);
        } catch {
          return Response.redirect('/?shared=0', 303);
        }
      })()
    );
  }
});
