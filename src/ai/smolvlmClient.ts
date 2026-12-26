export type SmolVlmStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface SmolVlmProgress {
  file?: string;
  progress: number;
  status?: string;
}

type WorkerResponse =
  | { type: 'progress'; file?: string; progress: number; status?: string }
  | { type: 'ready'; device: 'webgpu' | 'wasm' }
  | { type: 'result'; id: string; text: string }
  | { type: 'error'; id?: string; message: string };

interface PendingGen {
  resolve: (text: string) => void;
  reject: (err: Error) => void;
}

let worker: Worker | null = null;
let loadPromise: Promise<{ device: 'webgpu' | 'wasm' }> | null = null;
let readyDevice: 'webgpu' | 'wasm' | null = null;
let progressHandler: ((p: SmolVlmProgress) => void) | null = null;
let reqCounter = 0;
const pendingGenerations = new Map<string, PendingGen>();

export async function checkWebGpuSupport(): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  try {
    const gpu = (navigator as unknown as { gpu?: { requestAdapter: () => Promise<unknown | null> } }).gpu;
    if (!gpu) return false;
    const adapter = await gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

export function loadSmolVlm(
  onProgress?: (p: SmolVlmProgress) => void
): Promise<{ device: 'webgpu' | 'wasm' }> {
  if (readyDevice && worker) {
    return Promise.resolve({ device: readyDevice });
  }
  progressHandler = onProgress || null;
  if (loadPromise) return loadPromise;

  loadPromise = new Promise<{ device: 'webgpu' | 'wasm' }>((resolve, reject) => {
    try {
      worker = new Worker(new URL('./smolvlmWorker.ts', import.meta.url), {
        type: 'module',
      });
    } catch (err) {
      loadPromise = null;
      reject(err instanceof Error ? err : new Error('Web Workers are unavailable in this browser.'));
      return;
    }

    let settled = false;

    worker.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
      const data = event.data;
      if (data.type === 'progress') {
        progressHandler?.({
          file: data.file,
          progress: data.progress,
          status: data.status,
        });
        return;
      }
      if (data.type === 'ready') {
        readyDevice = data.device;
        if (!settled) {
          settled = true;
          resolve({ device: data.device });
        }
        return;
      }
      if (data.type === 'result') {
        const entry = pendingGenerations.get(data.id);
        if (entry) {
          pendingGenerations.delete(data.id);
          entry.resolve(data.text);
        }
        return;
      }
      if (data.type === 'error') {
        if (data.id) {
          const entry = pendingGenerations.get(data.id);
          if (entry) {
            pendingGenerations.delete(data.id);
            entry.reject(new Error(data.message));
          }
        } else if (!settled) {
          settled = true;
          loadPromise = null;
          reject(new Error(data.message));
        }
      }
    });

    worker.addEventListener('error', (ev) => {
      const msg = ev.message || 'SmolVLM-500M worker crashed.';
      for (const [id, entry] of pendingGenerations.entries()) {
        pendingGenerations.delete(id);
        entry.reject(new Error(msg));
      }
      if (!settled) {
        settled = true;
        loadPromise = null;
        reject(new Error(msg));
      }
      terminateSmolVlmWorker();
    });

    worker.postMessage({ type: 'load' });
  });

  return loadPromise;
}

export async function askSmolVlm(params: {
  prompt: string;
  financialContext: string;
  imageBlob?: Blob;
}): Promise<string> {
  if (!worker || !readyDevice) {
    throw new Error('SmolVLM-500M is not loaded yet.');
  }
  return new Promise<string>((resolve, reject) => {
    const id = `gen_${++reqCounter}_${Date.now()}`;
    pendingGenerations.set(id, { resolve, reject });
    worker!.postMessage({
      type: 'generate',
      id,
      prompt: params.prompt,
      financialContext: params.financialContext,
      imageBlob: params.imageBlob,
    });
  });
}

export function terminateSmolVlmWorker(): void {
  if (worker) {
    worker.terminate();
    worker = null;
  }
  loadPromise = null;
  readyDevice = null;
  progressHandler = null;
  for (const [id, entry] of pendingGenerations.entries()) {
    pendingGenerations.delete(id);
    entry.reject(new Error('SmolVLM worker terminated.'));
  }
}

export async function clearSmolVlmCache(): Promise<void> {
  terminateSmolVlmWorker();
  if (typeof caches === 'undefined') return;
  try {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => /transformers|huggingface|onnx/i.test(k))
        .map((k) => caches.delete(k))
    );
  } catch {
    // Ignore CacheStorage restrictions
  }
}
