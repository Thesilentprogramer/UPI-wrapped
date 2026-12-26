const MODEL_ID = 'HuggingFaceTB/SmolVLM-500M-Instruct';

type WorkerRequest =
  | { type: 'load' }
  | {
      type: 'generate';
      id: string;
      prompt: string;
      financialContext: string;
      imageBlob?: Blob;
    };

type WorkerResponse =
  | { type: 'progress'; file?: string; progress: number; status?: string }
  | { type: 'ready'; device: 'webgpu' | 'wasm' }
  | { type: 'result'; id: string; text: string }
  | { type: 'error'; id?: string; message: string };

interface ProgressEventData {
  file?: string;
  progress?: number;
  status?: string;
}

interface ProcessorLike {
  apply_chat_template: (
    messages: Array<{ role: string; content: Array<{ type: string; text?: string }> }>,
    opts: { tokenize?: boolean; add_generation_prompt?: boolean }
  ) => string;
  (text: string, images?: unknown[]): Promise<{
    input_ids?: { dims?: number[] };
    [key: string]: unknown;
  }>;
  batch_decode?: (tokens: unknown, opts?: { skip_special_tokens?: boolean }) => string[];
  decode?: (tokens: unknown, opts?: { skip_special_tokens?: boolean }) => string;
}

interface ModelLike {
  generate: (opts: Record<string, unknown>) => Promise<{
    slice?: (ranges: Array<null | [number | null, number | null]>) => unknown;
    [key: string]: unknown;
  }>;
}

interface RawImageStatic {
  fromBlob: (blob: Blob) => Promise<unknown>;
}

let processorInstance: ProcessorLike | null = null;
let modelInstance: ModelLike | null = null;
let rawImageHelper: RawImageStatic | null = null;
let activeDevice: 'webgpu' | 'wasm' = 'wasm';

function post(msg: WorkerResponse) {
  self.postMessage(msg);
}

async function detectWebGpu(): Promise<{ available: boolean; hasFp16: boolean }> {
  try {
    const gpu = (navigator as unknown as {
      gpu?: {
        requestAdapter: () => Promise<{ features?: { has: (f: string) => boolean } } | null>;
      };
    }).gpu;
    if (!gpu) return { available: false, hasFp16: false };
    const adapter = await gpu.requestAdapter();
    if (!adapter) return { available: false, hasFp16: false };
    const hasFp16 = Boolean(adapter.features?.has('shader-f16'));
    return { available: true, hasFp16 };
  } catch {
    return { available: false, hasFp16: false };
  }
}

async function handleLoad() {
  if (processorInstance && modelInstance) {
    post({ type: 'ready', device: activeDevice });
    return;
  }

  const transformers = await import('@huggingface/transformers');
  const mod = transformers as unknown as {
    env: { allowLocalModels: boolean; useBrowserCache: boolean };
    AutoProcessor: {
      from_pretrained: (id: string, opts?: Record<string, unknown>) => Promise<ProcessorLike>;
    };
    AutoModelForVision2Seq: {
      from_pretrained: (id: string, opts?: Record<string, unknown>) => Promise<ModelLike>;
    };
    RawImage: RawImageStatic;
  };

  mod.env.allowLocalModels = false;
  mod.env.useBrowserCache = true;
  rawImageHelper = mod.RawImage;

  const progressCallback = (info: ProgressEventData) => {
    if (typeof info?.progress === 'number') {
      post({
        type: 'progress',
        file: info.file,
        progress: Math.min(100, Math.max(0, info.progress)),
        status: info.status,
      });
    } else if (info?.status) {
      post({ type: 'progress', file: info.file, progress: 0, status: info.status });
    }
  };

  processorInstance = await mod.AutoProcessor.from_pretrained(MODEL_ID, {
    progress_callback: progressCallback,
  });

  const { available, hasFp16 } = await detectWebGpu();
  const tryLoad = async (device: 'webgpu' | 'wasm') =>
    mod.AutoModelForVision2Seq.from_pretrained(MODEL_ID, {
      device,
      dtype: {
        embed_tokens: device === 'webgpu' && hasFp16 ? 'fp16' : 'fp32',
        vision_encoder: 'q4',
        decoder_model_merged: 'q4',
      },
      progress_callback: progressCallback,
    });

  if (available) {
    try {
      modelInstance = await tryLoad('webgpu');
      activeDevice = 'webgpu';
    } catch {
      modelInstance = await tryLoad('wasm');
      activeDevice = 'wasm';
    }
  } else {
    modelInstance = await tryLoad('wasm');
    activeDevice = 'wasm';
  }

  post({ type: 'ready', device: activeDevice });
}

async function handleGenerate(req: Extract<WorkerRequest, { type: 'generate' }>) {
  if (!processorInstance || !modelInstance || !rawImageHelper) {
    post({
      type: 'error',
      id: req.id,
      message: 'SmolVLM-500M is not loaded yet. Click Enable SmolVLM-500M first.',
    });
    return;
  }

  const systemLine =
    `You are RupeeStory, a concise, privacy-first personal finance assistant. ` +
    `Answer clearly in 2-4 short sentences using this user spending snapshot: ${req.financialContext}`;

  const content: Array<{ type: string; text?: string }> = [];
  let images: unknown[] | undefined;

  if (req.imageBlob) {
    const rawImg = await rawImageHelper.fromBlob(req.imageBlob);
    images = [rawImg];
    content.push({ type: 'image' });
    content.push({
      type: 'text',
      text: `${systemLine}\nAnalyze the attached receipt/statement screenshot and answer: ${req.prompt}`,
    });
  } else {
    content.push({
      type: 'text',
      text: `${systemLine}\nUser question: ${req.prompt}`,
    });
  }

  const formatted = processorInstance.apply_chat_template(
    [{ role: 'user', content }],
    { tokenize: false, add_generation_prompt: true }
  );

  const inputs = images
    ? await processorInstance(formatted, images)
    : await processorInstance(formatted);

  const outputs = await modelInstance.generate({
    ...inputs,
    max_new_tokens: 180,
    do_sample: false,
  });

  const promptLen = inputs.input_ids?.dims?.[1] ?? 0;
  let decoded = '';

  if (promptLen > 0 && typeof outputs?.slice === 'function' && processorInstance.batch_decode) {
    const sliced = outputs.slice([null, [promptLen, null]]);
    decoded = processorInstance.batch_decode(sliced, { skip_special_tokens: true })[0] || '';
  } else if (processorInstance.batch_decode) {
    decoded = processorInstance.batch_decode(outputs, { skip_special_tokens: true })[0] || '';
  } else if (processorInstance.decode) {
    decoded = processorInstance.decode(outputs, { skip_special_tokens: true });
  }

  const assistantMarkerIdx = decoded.lastIndexOf('Assistant:');
  const cleanText =
    assistantMarkerIdx !== -1
      ? decoded.slice(assistantMarkerIdx + 'Assistant:'.length).trim()
      : decoded.trim();

  post({
    type: 'result',
    id: req.id,
    text: cleanText || 'I analyzed that locally, though the response was empty. Try a more specific question.',
  });
}

self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const data = event.data;
  void (async () => {
    try {
      if (data.type === 'load') {
        await handleLoad();
      } else if (data.type === 'generate') {
        await handleGenerate(data);
      }
    } catch (err) {
      post({
        type: 'error',
        id: data.type === 'generate' ? data.id : undefined,
        message: err instanceof Error ? err.message : 'SmolVLM-500M inference failed.',
      });
    }
  })();
});
