import type { ManualColumnMapping, ParsedStatementResult } from '../types/wrapped';
import { parseStatementFile } from './parseStatementFile';

type WorkerResponse =
  | { id: string; ok: true; result: ParsedStatementResult }
  | { id: string; ok: false; errorMessage: string };

interface PendingRequest {
  resolve: (value: ParsedStatementResult) => void;
  reject: (reason?: unknown) => void;
}

let workerInstance: Worker | null = null;
let workerFailed = false;
let reqCounter = 0;
const pending = new Map<string, PendingRequest>();

function getWorker(): Worker | null {
  if (workerFailed || typeof Worker === 'undefined') return null;
  if (workerInstance) return workerInstance;

  try {
    const worker = new Worker(new URL('./parserWorker.ts', import.meta.url), {
      type: 'module',
    });

    worker.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
      const data = event.data;
      const entry = pending.get(data.id);
      if (!entry) return;
      pending.delete(data.id);
      if (data.ok) {
        entry.resolve(data.result);
      } else {
        entry.reject(new Error(data.errorMessage));
      }
    });

    worker.addEventListener('error', () => {
      workerFailed = true;
      for (const [id, entry] of pending.entries()) {
        pending.delete(id);
        entry.reject(new Error('Background parser worker crashed.'));
      }
      worker.terminate();
      workerInstance = null;
    });

    workerInstance = worker;
    return worker;
  } catch {
    workerFailed = true;
    return null;
  }
}

export async function parseStatementInWorker(
  file: File,
  password?: string,
  manualMapping?: ManualColumnMapping
): Promise<ParsedStatementResult> {
  const ext = file.name.toLowerCase().split('.').pop() || '';
  // Route PDFs directly to main-thread wrapper because pdfjs-dist manages its own dedicated worker.
  if (ext === 'pdf') {
    return parseStatementFile(file, password, manualMapping);
  }

  const worker = getWorker();
  if (!worker) {
    return parseStatementFile(file, password, manualMapping);
  }

  try {
    return await new Promise<ParsedStatementResult>((resolve, reject) => {
      const id = `parse_${++reqCounter}_${Date.now()}`;
      pending.set(id, { resolve, reject });
      worker.postMessage({ id, file, manualMapping });
    });
  } catch {
    // Seamless fallback if worker fails to initialize or execute
    return parseStatementFile(file, password, manualMapping);
  }
}
