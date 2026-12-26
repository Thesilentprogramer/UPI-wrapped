import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import {
  Cpu,
  EyeOff,
  ImagePlus,
  Loader2,
  SendHorizontal,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { TransactionRecord, WrappedSummary } from '../../types/wrapped';
import {
  QUICK_INSIGHT_PROMPTS,
  answerInstantInsight,
  buildCompactFinancialContext,
} from '../../ai/insightsQueryEngine';
import {
  askSmolVlm,
  checkWebGpuSupport,
  clearSmolVlmCache,
  loadSmolVlm,
  type SmolVlmProgress,
  type SmolVlmStatus,
} from '../../ai/smolvlmClient';

interface InsightsChatbotProps {
  summary: WrappedSummary;
  transactions: TransactionRecord[];
  hideAmounts: boolean;
  hideNames: boolean;
  isSample: boolean;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  bullets?: string[];
  engine?: 'instant' | 'smolvlm';
  imagePreviewUrl?: string;
}

export function InsightsChatbot({
  summary,
  transactions,
  hideAmounts,
  hideNames,
  isSample,
}: InsightsChatbotProps) {
  const shouldReduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [chatMode, setChatMode] = useState<'instant' | 'smolvlm'>('instant');

  const [modelStatus, setModelStatus] = useState<SmolVlmStatus>('idle');
  const [deviceLabel, setDeviceLabel] = useState<'webgpu' | 'wasm' | null>(null);
  const [hasWebGpu, setHasWebGpu] = useState<boolean | null>(null);
  const [loadProgress, setLoadProgress] = useState<SmolVlmProgress>({ progress: 0 });
  const [modelError, setModelError] = useState<string | null>(null);

  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [attachedPreviewUrl, setAttachedPreviewUrl] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      engine: 'instant',
      text: isSample
        ? 'Ask anything about the demo ledger instantly (0ms, local). Optionally enable SmolVLM-500M-Instruct to analyze receipt screenshots right in your browser.'
        : 'Ask anything about your statements instantly (0ms, local). Optionally enable SmolVLM-500M-Instruct for on-device vision Q&A on receipts.',
    },
  ]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || hasWebGpu !== null) return;
    void checkWebGpuSupport().then(setHasWebGpu);
  }, [open, hasWebGpu]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
  }, [messages, isThinking, shouldReduceMotion]);

  useEffect(() => {
    return () => {
      if (attachedPreviewUrl) URL.revokeObjectURL(attachedPreviewUrl);
    };
  }, [attachedPreviewUrl]);

  const handleEnableSmolVlm = async () => {
    if (modelStatus === 'loading' || modelStatus === 'ready') return;
    setModelError(null);
    setModelStatus('loading');
    setLoadProgress({ progress: 0, status: 'Preparing ONNX worker…' });
    try {
      const { device } = await loadSmolVlm((p) => setLoadProgress(p));
      setDeviceLabel(device);
      setModelStatus('ready');
      setChatMode('smolvlm');
      toast.success(`SmolVLM-500M ready on ${device.toUpperCase()} (100% local)`);
    } catch (err) {
      setModelStatus('error');
      setModelError(err instanceof Error ? err.message : 'Failed to load SmolVLM-500M-Instruct.');
    }
  };

  const handleClearModel = async () => {
    await clearSmolVlmCache();
    setModelStatus('idle');
    setDeviceLabel(null);
    setChatMode('instant');
    setLoadProgress({ progress: 0 });
    setModelError(null);
    toast.success('Cleared SmolVLM-500M model cache');
  };

  const handlePickImage = (file: File | null) => {
    if (attachedPreviewUrl) URL.revokeObjectURL(attachedPreviewUrl);
    if (!file) {
      setAttachedFile(null);
      setAttachedPreviewUrl(null);
      return;
    }
    setAttachedFile(file);
    setAttachedPreviewUrl(URL.createObjectURL(file));
  };

  const sendQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed && !attachedFile) return;

    const questionText = trimmed || 'Summarize the merchant, amount, and details in this image.';
    const currentImage = attachedFile;
    const currentPreview = attachedPreviewUrl;

    setInput('');
    setAttachedFile(null);
    setAttachedPreviewUrl(null);

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: questionText,
      imagePreviewUrl: currentPreview || undefined,
    };
    setMessages((prev) => [...prev, userMsg]);

    if (currentImage && modelStatus !== 'ready') {
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          engine: 'instant',
          text: 'To analyze receipt or statement screenshots privately on-device, click "Enable SmolVLM-500M" above first.',
        },
      ]);
      return;
    }

    const useVlm = modelStatus === 'ready' && (chatMode === 'smolvlm' || Boolean(currentImage));

    if (!useVlm) {
      const reply = answerInstantInsight(questionText, summary, transactions, {
        hideAmounts,
        hideNames,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          engine: 'instant',
          text: reply.text,
          bullets: reply.bullets,
        },
      ]);
      return;
    }

    setIsThinking(true);
    try {
      const financialContext = buildCompactFinancialContext(summary, { hideAmounts, hideNames });
      const text = await askSmolVlm({
        prompt: questionText,
        financialContext,
        imageBlob: currentImage || undefined,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          engine: 'smolvlm',
          text,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          engine: 'instant',
          text: err instanceof Error ? `Local model note: ${err.message}` : 'Unable to generate local response.',
        },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.section
            key="insights-chat-panel"
            initial={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, transform: 'translateY(12px) scale(0.95)' }
            }
            animate={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 1, transform: 'translateY(0px) scale(1)' }
            }
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, transform: 'translateY(8px) scale(0.96)' }
            }
            transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            style={{ transformOrigin: 'bottom right' }}
            className="flex h-[min(78vh,560px)] w-[min(94vw,396px)] flex-col overflow-hidden rounded-[24px] border border-outline-variant bg-surface-container shadow-[0_24px_80px_rgba(0,0,0,0.68)]"
          >
            {/* Header */}
            <header className="flex items-center justify-between gap-2 border-b border-outline-variant bg-surface-container-low px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-container text-primary">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-extrabold text-on-surface leading-tight truncate">
                    RupeeStory Insights
                  </h2>
                  <p className="text-[10px] font-mono text-on-surface-variant truncate">
                    {modelStatus === 'ready' && chatMode === 'smolvlm'
                      ? `SmolVLM-500M • ${deviceLabel?.toUpperCase() || 'LOCAL'}`
                      : '0ms Instant Local Engine'}
                    {(hideAmounts || hideNames) && ' • Privacy Masked'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {modelStatus === 'ready' && (
                  <button
                    type="button"
                    onClick={() => void handleClearModel()}
                    title="Clear cached SmolVLM-500M model"
                    className="press-scale rounded-full p-1.5 text-on-surface-variant hover:bg-surface-container-high hover:text-coral cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close insights chatbot"
                  className="press-scale rounded-full p-1.5 text-on-surface-variant hover:bg-surface-container-high hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Opt-In SmolVLM-500M-Instruct Control Strip */}
            <div className="border-b border-outline-variant bg-surface-container-lowest/80 px-3.5 py-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                <span className="inline-flex items-center gap-1 text-on-surface-variant truncate">
                  <Cpu className="h-3 w-3 text-tertiary shrink-0" />
                  SmolVLM-500M-Instruct
                </span>
                <span className="rounded-full bg-surface-container-high px-2 py-0.5 text-[9px] text-tertiary shrink-0">
                  {hasWebGpu === null ? 'Checking GPU…' : hasWebGpu ? 'WebGPU Ready' : 'WASM Mode'}
                </span>
              </div>

              {(modelStatus === 'idle' || modelStatus === 'error') && (
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleEnableSmolVlm()}
                    className="press-scale inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-tertiary/40 bg-tertiary/12 px-3 py-1.5 text-[11px] font-bold text-tertiary hover:bg-tertiary/20 cursor-pointer"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    Enable SmolVLM-500M (~350 MB, On-Device)
                  </button>
                  {modelError && (
                    <p className="text-[10px] text-coral leading-snug">{modelError}</p>
                  )}
                </div>
              )}

              {modelStatus === 'loading' && (
                <div className="space-y-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-highest">
                    <div
                      style={{
                        transform: `scaleX(${Math.max(0.06, loadProgress.progress / 100)})`,
                        transformOrigin: 'left center',
                      }}
                      className="h-full w-full rounded-full bg-tertiary transition-transform duration-150"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-on-surface-variant">
                    <span className="truncate max-w-[240px]">
                      {loadProgress.file || loadProgress.status || 'Downloading ONNX weights…'}
                    </span>
                    <span className="tabular-nums">{Math.round(loadProgress.progress)}%</span>
                  </div>
                </div>
              )}

              {modelStatus === 'ready' && (
                <div className="grid grid-cols-2 rounded-full border border-outline-variant bg-surface-container-low p-0.5 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setChatMode('instant')}
                    className={`rounded-full py-1 cursor-pointer ${
                      chatMode === 'instant'
                        ? 'bg-primary text-on-primary'
                        : 'text-on-surface-variant hover:text-white'
                    }`}
                  >
                    Instant 0ms Math
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatMode('smolvlm')}
                    className={`rounded-full py-1 cursor-pointer ${
                      chatMode === 'smolvlm'
                        ? 'bg-tertiary text-on-tertiary'
                        : 'text-on-surface-variant hover:text-white'
                    }`}
                  >
                    SmolVLM-500M Vision
                  </button>
                </div>
              )}
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto clean-scroll p-3.5 space-y-3">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-primary text-on-primary font-medium'
                        : 'bg-surface-container-low border border-outline-variant text-on-surface'
                    }`}
                  >
                    {m.imagePreviewUrl && (
                      <img
                        src={m.imagePreviewUrl}
                        alt="Attached receipt"
                        className="mb-2 max-h-32 w-auto rounded-lg border border-black/15 object-cover"
                      />
                    )}
                    <p>{m.text}</p>
                    {m.bullets && m.bullets.length > 0 && (
                      <ul className="mt-1.5 space-y-1 border-t border-outline-variant/60 pt-1.5 text-[11px] text-on-surface-variant">
                        {m.bullets.map((b, idx) => (
                          <li key={idx}>• {b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              ))}

              {isThinking && (
                <div className="flex items-center gap-2 text-[11px] font-mono text-tertiary">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Running SmolVLM-500M locally…
                </div>
              )}

              {messages.length <= 2 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {QUICK_INSIGHT_PROMPTS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => void sendQuestion(chip)}
                      className="press-scale rounded-full border border-outline-variant bg-surface-container-high px-2.5 py-1 text-[10.5px] font-semibold text-on-surface hover:border-primary hover:text-primary cursor-pointer"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              )}
              <div ref={scrollEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSubmit}
              className="border-t border-outline-variant bg-surface-container-low p-3 space-y-2"
            >
              {attachedPreviewUrl && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 text-[11px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={attachedPreviewUrl}
                      alt="Selected receipt"
                      className="h-7 w-7 rounded object-cover"
                    />
                    <span className="truncate text-on-surface-variant">
                      {attachedFile?.name || 'Receipt image'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePickImage(null)}
                    className="text-on-surface-variant hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    handlePickImage(e.target.files?.[0] || null);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach receipt screenshot (SmolVLM-500M Vision)"
                  className="press-scale flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container-high text-on-surface-variant hover:text-tertiary cursor-pointer"
                >
                  <ImagePlus className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    modelStatus === 'ready' && chatMode === 'smolvlm'
                      ? 'Ask SmolVLM or describe receipt…'
                      : 'Ask about Swiggy, late-night, savings…'
                  }
                  className="flex-1 rounded-full border border-outline-variant bg-surface-container-lowest px-3.5 py-2 text-xs text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isThinking || (!input.trim() && !attachedFile)}
                  aria-label="Send question"
                  className="press-scale flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary disabled:opacity-40 cursor-pointer"
                >
                  <SendHorizontal className="h-4 w-4" />
                </button>
              </div>
              {(hideAmounts || hideNames) && (
                <p className="inline-flex items-center gap-1 text-[9.5px] font-mono text-primary/85 px-1">
                  <EyeOff className="h-3 w-3" />
                  Privacy masks active — answers respect Hide ₹ / Hide Names.
                </p>
              )}
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating Toggle Pill */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="press-scale inline-flex items-center gap-2 rounded-full border border-primary/50 bg-surface-container px-4 py-2.5 text-xs font-bold text-on-surface shadow-[0_12px_36px_rgba(0,0,0,0.55)] hover:border-primary cursor-pointer"
      >
        <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
        <Sparkles className="h-3.5 w-3.5 text-primary" />
        <span>Quick Insights</span>
      </button>
    </div>
  );
}
