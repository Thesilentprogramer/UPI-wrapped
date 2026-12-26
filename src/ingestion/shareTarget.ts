export const SHARED_FILES_CACHE = 'rupeestory-shared-files-v1';
const SHARED_TTL_MS = 5 * 60 * 1000;

export function registerShareTargetServiceWorker(): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Service worker registration is optional enhancement
    });
  });
}

export async function consumeSharedFiles(): Promise<File[]> {
  if (typeof caches === 'undefined') return [];
  try {
    const cache = await caches.open(SHARED_FILES_CACHE);
    const keys = await cache.keys();
    if (keys.length === 0) return [];

    const now = Date.now();
    const files: File[] = [];
    for (const req of keys) {
      const res = await cache.match(req);
      if (!res) {
        await cache.delete(req);
        continue;
      }
      const tsHeader = res.headers.get('X-Shared-Timestamp');
      const ts = tsHeader ? Number(tsHeader) : 0;
      const isExpired = tsHeader !== null && (!Number.isFinite(ts) || now - ts > SHARED_TTL_MS);
      if (isExpired) {
        await cache.delete(req);
        continue;
      }
      const blob = await res.blob();
      const rawName = res.headers.get('X-Shared-Filename') || 'shared-statement.pdf';
      const fileName = decodeURIComponent(rawName);
      const mimeType = res.headers.get('Content-Type') || blob.type || 'application/pdf';
      files.push(new File([blob], fileName, { type: mimeType }));
      await cache.delete(req);
    }
    return files;
  } catch {
    return [];
  }
}

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
