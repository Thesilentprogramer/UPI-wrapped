import { useRef, useState, type DragEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  CloudOff,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  HardDrive,
  KeyRound,
  Loader2,
  Lock,
  LockOpen,
  Mail,
  Merge,
  QrCode,
  Settings2,
  Share2,
  ShieldAlert,
  TableProperties,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SOURCE_LABELS, type UploadedFileStatus } from '../../types/wrapped';
import { ExportGuideTabs } from '../upload/ExportGuideTabs';
import { HoldToConfirmButton } from '../ui/HoldToConfirmButton';
import {
  downloadGmailAttachmentAsFile,
  getSavedGoogleClientId,
  listStatementEmails,
  requestGmailAccessToken,
  revokeGmailToken,
  saveGoogleClientId,
  type GmailStatementAttachment,
} from '../../ingestion/gmailFetcher';
import { DIRECT_LAUNCHERS, GOOGLE_CLOUD_CREDENTIALS_URL } from '../../ingestion/directLaunchers';
import type { BeforeInstallPromptEvent } from '../../ingestion/shareTarget';

interface StatementDropzoneProps {
  files: UploadedFileStatus[];
  totalParsedTxs: number;
  duplicatesMerged: number;
  onFilesSelected: (files: File[]) => void;
  onPasteText: (rawText: string) => void;
  onUnlockPdf: (fileId: string, password: string) => void;
  onOpenColumnMapper: (fileId: string) => void;
  onRemoveFile: (fileId: string) => void;
  onContinue: () => void;
  onDownloadSampleCsv: () => void;
  onLaunchDemo: () => void;
  vaultEnabled: boolean;
  vaultUnlocked: boolean;
  onToggleVault: (enabled: boolean) => void;
  vaultInfo: { fileCount: number; txCount: number; updatedAt: string } | null;
  onRestoreVault: () => void;
  onLockVault: () => void;
  onExportVaultBackup: () => void;
  onImportVaultBackup: (file: File) => void;
  onClearVault: () => void;
  onPanicWipe: () => void;
  onGmailTokenChange?: (token: string | null) => void;
  installPrompt: BeforeInstallPromptEvent | null;
  onInstallPwa: () => void;
  sharedNotice: string | null;
}

function formatBytes(bytes: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function StatementDropzone({
  files,
  totalParsedTxs,
  duplicatesMerged,
  onFilesSelected,
  onPasteText,
  onUnlockPdf,
  onOpenColumnMapper,
  onRemoveFile,
  onContinue,
  onDownloadSampleCsv,
  onLaunchDemo,
  vaultEnabled,
  vaultUnlocked,
  onToggleVault,
  vaultInfo,
  onRestoreVault,
  onLockVault,
  onExportVaultBackup,
  onImportVaultBackup,
  onClearVault,
  onPanicWipe,
  onGmailTokenChange,
  installPrompt,
  onInstallPwa,
  sharedNotice,
}: StatementDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [passwordDrafts, setPasswordDrafts] = useState<Record<string, string>>({});
  const [revealedPasswordIds, setRevealedPasswordIds] = useState<Set<string>>(new Set());
  const [expandedSkippedIds, setExpandedSkippedIds] = useState<Set<string>>(new Set());

  const togglePasswordReveal = (fileId: string) => {
    setRevealedPasswordIds((prev) => {
      const next = new Set(prev);
      if (next.has(fileId)) next.delete(fileId);
      else next.add(fileId);
      return next;
    });
  };

  const toggleSkipped = (fileId: string) => {
    setExpandedSkippedIds((prev) => {
      const next = new Set(prev);
      if (next.has(fileId)) next.delete(fileId);
      else next.add(fileId);
      return next;
    });
  };

  const formatShortSpan = (startIso: string, endIso: string): string => {
    const fmt = (iso: string) =>
      new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' });
    return `${fmt(startIso)} – ${fmt(endIso)}`;
  };

  // Gmail Auto-Fetch state
  const [clientId, setClientId] = useState<string>(() => getSavedGoogleClientId());
  const [showClientSetup, setShowClientSetup] = useState(false);
  const [gmailToken, setGmailToken] = useState<string | null>(null);
  const [lookbackMonths, setLookbackMonths] = useState<6 | 12>(12);
  const [gmailStatus, setGmailStatus] = useState<'idle' | 'connecting' | 'scanning' | 'importing'>('idle');
  const [gmailError, setGmailError] = useState<string | null>(null);
  const [gmailItems, setGmailItems] = useState<GmailStatementAttachment[]>([]);
  const [importedIds, setImportedIds] = useState<Set<string>>(new Set());

  const [pasteText, setPasteText] = useState('');
  const [showGuide, setShowGuide] = useState(false);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const list = Array.from(e.dataTransfer.files);
    if (list.length > 0) onFilesSelected(list);
  };

  const handleConnectGmail = async () => {
    setGmailError(null);
    const trimmed = clientId.trim();
    if (!trimmed) {
      setShowClientSetup(true);
      setGmailError('Paste your Google OAuth Client ID once below to enable 1-click Gmail Auto-Fetch.');
      return;
    }
    saveGoogleClientId(trimmed);
    try {
      setGmailStatus('connecting');
      const token = gmailToken || (await requestGmailAccessToken(trimmed));
      setGmailToken(token);
      onGmailTokenChange?.(token);
      setGmailStatus('scanning');
      const found = await listStatementEmails(token, lookbackMonths);
      setGmailItems(found);
      if (found.length === 0) {
        setGmailError(`No statement PDF/CSV/Excel attachments found in the last ${lookbackMonths} months.`);
      }
    } catch (err) {
      setGmailError(err instanceof Error ? err.message : 'Unable to connect to Gmail.');
    } finally {
      setGmailStatus('idle');
    }
  };

  const handleDisconnectGmail = () => {
    if (gmailToken) revokeGmailToken(gmailToken);
    setGmailToken(null);
    onGmailTokenChange?.(null);
    setGmailItems([]);
    setImportedIds(new Set());
    setGmailError(null);
  };

  const handleImportGmailItems = async (items: GmailStatementAttachment[]) => {
    if (!gmailToken || items.length === 0) return;
    setGmailStatus('importing');
    setGmailError(null);
    try {
      const downloaded: File[] = [];
      for (const item of items) {
        if (importedIds.has(item.id)) continue;
        const f = await downloadGmailAttachmentAsFile(gmailToken, item);
        downloaded.push(f);
        setImportedIds((prev) => new Set(prev).add(item.id));
      }
      if (downloaded.length > 0) onFilesSelected(downloaded);
    } catch (err) {
      setGmailError(err instanceof Error ? err.message : 'Failed to download attachment.');
    } finally {
      setGmailStatus('idle');
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setPasteText(text);
        onPasteText(text);
      }
    } catch {
      // User can paste into textarea manually
    }
  };

  const canContinue = totalParsedTxs > 0 && !files.some((f) => f.status === 'parsing');

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl sm:text-[32px] font-extrabold tracking-[-0.02em] text-on-surface">
            Multi-Statement Dropzone
          </h1>
          <p className="text-sm text-on-surface-variant">
            Pull straight from Gmail in 1 click, drop PDFs/CSVs together, or paste copied rows — everything parses locally.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {canContinue ? (
            <button
              type="button"
              onClick={onContinue}
              className="press-scale inline-flex items-center gap-2 bg-primary text-on-primary font-semibold text-sm px-5 py-3 rounded-full"
            >
              Continue to Cleanup
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onLaunchDemo}
              className="press-scale rounded-full border border-outline-variant bg-surface-container-high px-4 py-2.5 text-xs font-semibold text-on-surface hover:bg-surface-container-highest"
            >
              Try Sample Data
            </button>
          )}
        </div>
      </section>

      {sharedNotice && (
        <div className="rounded-xl border border-primary/40 bg-primary-container px-4 py-3 text-sm font-medium text-on-primary-container">
          {sharedNotice}
        </div>
      )}

      {/* Main 7/5 Bento Grid matching Stitch StatementDropzone.html */}
      <main className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Dropzone + 1-Click Gmail Auto-Fetch + Smart Paste */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <section className="bg-surface-container border border-outline-variant rounded-[24px] p-6 flex flex-col gap-5">
            <div
              role="button"
              tabIndex={0}
              onClick={() => inputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              onDrop={handleDrop}
              onDragOver={(e) => {
                e.preventDefault();
                if (!isDragging) setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              className={`border-2 border-dashed rounded-[20px] p-8 flex flex-col items-center justify-center text-center gap-4 min-h-[250px] cursor-pointer transition-colors ${
                isDragging
                  ? 'border-primary bg-primary-container/20'
                  : 'border-outline bg-surface-container-low hover:border-primary'
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                multiple
                accept=".pdf,.csv,.xlsx,.xls,.html,.htm,.json"
                className="sr-only"
                onChange={(e) => {
                  const list = Array.from(e.target.files || []);
                  if (list.length > 0) onFilesSelected(list);
                  e.target.value = '';
                }}
              />
              <span className="w-14 h-14 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
                <CloudOff className="h-7 w-7" />
              </span>
              <div className="space-y-1">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-on-surface">
                  Drop GPay, PhonePe, Paytm &amp; Bank PDFs here
                </h2>
                <p className="text-sm text-on-surface-variant max-w-md mx-auto">
                  Multi-file selection (.pdf, .csv, .xlsx, .html, .json). Locked bank PDFs unlock right here on-device.
                </p>
              </div>
              <span className="inline-flex items-center gap-2 bg-white text-on-pill-active font-semibold text-sm px-5 py-2.5 rounded-full">
                <FolderOpen className="h-4 w-4" />
                Select Statement Files
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-surface-container-low border border-outline-variant rounded-[14px] p-3.5 flex items-center gap-3">
                <Building2 className="h-5 w-5 text-primary shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-on-surface">HDFC / ICICI / SBI</p>
                  <p className="text-[11px] text-on-surface-variant">PDF, CSV &amp; XLS</p>
                </div>
              </div>
              <div className="bg-surface-container-low border border-outline-variant rounded-[14px] p-3.5 flex items-center gap-3">
                <QrCode className="h-5 w-5 text-secondary shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-on-surface">GPay &amp; PhonePe</p>
                  <p className="text-[11px] text-on-surface-variant">PDF &amp; Takeout</p>
                </div>
              </div>
              <div className="bg-surface-container-low border border-outline-variant rounded-[14px] p-3.5 flex items-center gap-3">
                <Merge className="h-5 w-5 text-tertiary shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-on-surface">Auto UTR Merge</p>
                  <p className="text-[11px] text-on-surface-variant">12-digit dedup</p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-on-surface-variant pt-1">
              <button
                type="button"
                onClick={onDownloadSampleCsv}
                className="press-scale inline-flex items-center gap-1.5 font-semibold text-on-surface hover:text-primary"
              >
                <Download className="h-3.5 w-3.5 text-primary" />
                Download sample HDFC CSV
              </button>

              {installPrompt ? (
                <button
                  type="button"
                  onClick={onInstallPwa}
                  className="press-scale inline-flex items-center gap-1.5 rounded-full bg-primary-container text-on-primary-container px-3 py-1 font-semibold"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Install for 1-tap Share Sheet
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <Share2 className="h-3.5 w-3.5 text-primary" />
                  Install PWA on mobile to share PDFs directly
                </span>
              )}
            </div>
          </section>

          {/* 1-Click Gmail Auto-Fetch */}
          <section className="bg-surface-container border border-outline-variant rounded-[24px] p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 shrink-0 rounded-xl bg-primary-container text-primary flex items-center justify-center">
                  <Mail className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-on-surface">
                    1-Click Gmail Auto-Fetch
                  </h2>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    Browser-only OAuth (<code className="font-mono text-on-surface">gmail.readonly</code>) finds bank &amp; UPI e-statements directly in your tab.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={lookbackMonths}
                  onChange={(e) => setLookbackMonths(Number(e.target.value) as 6 | 12)}
                  aria-label="Gmail lookback"
                  className="rounded-full border border-outline-variant bg-surface-container-low px-3 py-2 text-xs font-semibold text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value={6}>6m</option>
                  <option value={12}>12m</option>
                </select>

                <button
                  type="button"
                  onClick={handleConnectGmail}
                  disabled={gmailStatus !== 'idle'}
                  className="press-scale inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-on-primary disabled:opacity-60"
                >
                  {(gmailStatus === 'connecting' || gmailStatus === 'scanning') && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  {gmailToken ? 'Rescan' : 'Connect Gmail'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowClientSetup((v) => !v)}
                  className="press-scale rounded-full border border-outline-variant bg-surface-container-high p-2 text-on-surface-variant hover:text-white"
                  aria-label="Configure Google OAuth Client ID"
                >
                  <Settings2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {showClientSetup && (
              <div className="rounded-xl bg-surface-container-low border border-outline-variant p-4 space-y-2.5 text-xs">
                <p className="font-semibold text-on-surface">Bring-your-own Google OAuth Client ID</p>
                <p className="text-on-surface-variant leading-relaxed">
                  Add <code className="font-mono text-primary">{typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173'}</code> to Authorized JS Origins in Google Cloud Console.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={clientId}
                    onChange={(e) => {
                      setClientId(e.target.value);
                      saveGoogleClientId(e.target.value);
                    }}
                    placeholder="1234567890-abc.apps.googleusercontent.com"
                    className="flex-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 font-mono text-xs text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                  />
                  <a
                    href={GOOGLE_CLOUD_CREDENTIALS_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="press-scale inline-flex items-center justify-center gap-1.5 rounded-lg bg-surface-container-high px-3 py-2 font-semibold text-on-surface"
                  >
                    Console <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            )}

            {gmailError && (
              <p className="text-xs text-coral bg-coral/10 border border-coral/25 rounded-lg px-3 py-2">
                {gmailError}
              </p>
            )}

            {gmailItems.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-outline-variant">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-on-surface tabular-nums">
                    Found {gmailItems.length} attachments
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleImportGmailItems(gmailItems)}
                      disabled={gmailStatus === 'importing'}
                      className="press-scale rounded-full bg-primary px-3 py-1 font-bold text-on-primary"
                    >
                      {gmailStatus === 'importing' ? 'Importing…' : 'Import All'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDisconnectGmail}
                      className="press-scale text-on-surface-variant hover:text-white"
                    >
                      Disconnect
                    </button>
                  </div>
                </div>
                <div className="max-h-48 overflow-y-auto clean-scroll divide-y divide-[#2F3130] rounded-xl border border-outline-variant bg-surface-container-low">
                  {gmailItems.map((item) => {
                    const done = importedIds.has(item.id);
                    return (
                      <div key={item.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-on-surface truncate">{item.fileName}</p>
                          <p className="text-on-surface-variant truncate">
                            {item.subject} {item.size > 0 && `• ${formatBytes(item.size)}`}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={done || gmailStatus === 'importing'}
                          onClick={() => handleImportGmailItems([item])}
                          className={`press-scale shrink-0 rounded-full px-3 py-1 font-semibold ${
                            done ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest'
                          }`}
                        >
                          {done ? 'Done' : 'Import'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Smart Paste */}
          <section className="bg-surface-container border border-outline-variant rounded-[24px] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-on-surface">Smart Paste</h2>
                <p className="text-xs text-on-surface-variant">Copy rows directly from NetBanking, Excel, or Paytm.</p>
              </div>
              <button
                type="button"
                onClick={handlePasteFromClipboard}
                className="press-scale inline-flex items-center gap-1.5 rounded-full bg-surface-container-high border border-outline-variant px-3.5 py-1.5 text-xs font-semibold text-on-surface hover:bg-surface-container-highest"
              >
                <ClipboardPaste className="h-3.5 w-3.5 text-tertiary" />
                Paste
              </button>
            </div>
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={3}
              placeholder={'14/01/2026\tUPI/DR/512345678901/SWIGGY\t485.00'}
              className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-3 font-mono text-xs text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {DIRECT_LAUNCHERS.map((l) => (
                  <a
                    key={l.id}
                    href={l.url}
                    target="_blank"
                    rel="noreferrer"
                    className="press-scale inline-flex items-center gap-1 rounded-full bg-surface-container-low border border-outline-variant px-3 py-1 text-[11px] font-medium text-on-surface-variant hover:text-white"
                  >
                    {l.label} <ExternalLink className="h-3 w-3" />
                  </a>
                ))}
              </div>
              <button
                type="button"
                disabled={!pasteText.trim()}
                onClick={() => {
                  onPasteText(pasteText);
                  setPasteText('');
                }}
                className="press-scale rounded-full bg-white px-4 py-1.5 text-xs font-bold text-on-pill-active disabled:opacity-40"
              >
                Parse Rows
              </button>
            </div>
          </section>
        </div>

        {/* Right 5 cols: Local Parsing Queue + Clay Summary Card + Local Vault */}
        <aside className="lg:col-span-5 flex flex-col gap-5">
          <section className="bg-surface-container border border-outline-variant rounded-[24px] p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-on-surface">Local Parsing Queue</h2>
              <span className="rounded-full bg-primary-container text-on-primary-container px-3 py-0.5 text-xs font-semibold tabular-nums">
                {files.length} {files.length === 1 ? 'File' : 'Files'}
              </span>
            </div>

            {files.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-outline-variant bg-surface-container-low p-6 text-center text-xs text-on-surface-variant">
                Files you drop, import from Gmail, or paste appear here with live local parsing status.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {files.map((file) => (
                  <div
                    key={file.id}
                    className={`rounded-[14px] border p-4 flex flex-col gap-2.5 ${
                      file.status === 'needs_password'
                        ? 'bg-surface-container-high border-secondary'
                        : file.status === 'needs_mapping'
                          ? 'bg-surface-container-high border-tertiary/70'
                          : file.status === 'error'
                            ? 'bg-surface-container-low border-coral/60'
                            : 'bg-surface-container-low border-outline-variant'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {file.status === 'parsing' && <Loader2 className="h-4 w-4 shrink-0 text-tertiary animate-spin" />}
                        {file.status === 'parsed' && <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />}
                        {file.status === 'needs_password' && <KeyRound className="h-4 w-4 shrink-0 text-secondary" />}
                        {file.status === 'needs_mapping' && <TableProperties className="h-4 w-4 shrink-0 text-tertiary" />}
                        {file.status === 'error' && <AlertCircle className="h-4 w-4 shrink-0 text-coral" />}
                        <span className="text-sm font-semibold text-on-surface truncate">{file.fileName}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveFile(file.id)}
                        className="press-scale text-on-surface-variant hover:text-white shrink-0"
                        aria-label={`Remove ${file.fileName}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-on-surface-variant">
                        {file.detectedSource ? SOURCE_LABELS[file.detectedSource] : formatBytes(file.fileSize)}
                      </span>
                      {file.status === 'parsed' && (
                        <span className="text-primary">{file.txCount} rows</span>
                      )}
                      {file.status === 'parsing' && <span className="text-tertiary">Reading…</span>}
                      {file.status === 'needs_password' && (
                        <span className="rounded-full bg-secondary text-on-secondary px-2.5 py-0.5 font-sans text-[10px] font-bold">
                          Password Needed
                        </span>
                      )}
                      {file.status === 'needs_mapping' && (
                        <span className="rounded-full bg-tertiary text-on-tertiary px-2.5 py-0.5 font-sans text-[10px] font-bold">
                          Map Columns
                        </span>
                      )}
                    </div>

                    {file.status === 'parsed' && (
                      <>
                        <div className="h-1.5 w-full rounded-full bg-surface-container-highest overflow-hidden">
                          <div className="h-full w-full bg-primary rounded-full" />
                        </div>
                        {file.diagnostics && (
                          <div className="flex flex-col gap-1.5 pt-0.5 text-[11px] font-mono text-on-surface-variant">
                            <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
                              <span>
                                {file.diagnostics.parsedCount} parsed • {file.diagnostics.skippedCount} skipped
                                {file.diagnostics.dateSpan &&
                                  ` • ${formatShortSpan(file.diagnostics.dateSpan.start, file.diagnostics.dateSpan.end)}`}
                              </span>
                              {file.diagnostics.skippedCount > 0 && file.diagnostics.skippedSamples.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => toggleSkipped(file.id)}
                                  className="font-sans font-semibold text-tertiary hover:underline cursor-pointer"
                                >
                                  {expandedSkippedIds.has(file.id)
                                    ? 'Hide skipped'
                                    : `Inspect skipped (${file.diagnostics.skippedCount})`}
                                </button>
                              )}
                            </div>
                            {expandedSkippedIds.has(file.id) && file.diagnostics.skippedSamples.length > 0 && (
                              <ul className="space-y-1 rounded-lg border border-outline-variant bg-surface-container-lowest p-2 text-[10px] text-on-surface-variant">
                                {file.diagnostics.skippedSamples.map((sample, sIdx) => (
                                  <li key={sIdx} className="truncate">
                                    {sample}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </>
                    )}

                    {file.status === 'needs_mapping' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <p className="text-[11px] text-on-surface-variant flex-1 min-w-[160px]">
                          {file.error || 'Unrecognized bank headers. Map your Date, Narration, and Amount columns.'}
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenColumnMapper(file.id)}
                          className="press-scale shrink-0 rounded-full bg-tertiary text-on-tertiary px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                        >
                          Map Columns
                        </button>
                      </div>
                    )}

                    {file.status === 'error' && file.error && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-coral flex-1 min-w-[160px]">{file.error}</p>
                        {file.previewRows && file.previewRows.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onOpenColumnMapper(file.id)}
                            className="press-scale shrink-0 rounded-full border border-tertiary/50 bg-tertiary/12 px-3 py-1 text-[11px] font-bold text-tertiary hover:bg-tertiary/20 cursor-pointer"
                          >
                            Try Manual Column Mapper
                          </button>
                        )}
                      </div>
                    )}

                    {file.status === 'needs_password' && (
                      <form
                        className="space-y-2 pt-1"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const pwd = (passwordDrafts[file.id] || '').trim();
                          if (pwd) onUnlockPdf(file.id, pwd);
                        }}
                      >
                        {file.passwordAttemptFailed && (
                          <p
                            role="alert"
                            className="flex items-center gap-1.5 text-[11px] font-semibold text-coral"
                          >
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            {file.error || 'Incorrect PDF password. Please try again.'}
                          </p>
                        )}
                        <p className="text-[11px] text-on-surface-variant">
                          {file.passwordHint || 'Usually Customer ID, mobile number, or DDMMYYYY.'}
                        </p>
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <input
                              type={revealedPasswordIds.has(file.id) ? 'text' : 'password'}
                              value={passwordDrafts[file.id] || ''}
                              onChange={(e) =>
                                setPasswordDrafts((prev) => ({ ...prev, [file.id]: e.target.value }))
                              }
                              autoFocus
                              autoComplete="off"
                              aria-label={`Password for ${file.fileName}`}
                              aria-invalid={file.passwordAttemptFailed || undefined}
                              placeholder="PDF password"
                              className={`w-full rounded-lg border bg-surface-container-lowest py-2 pl-3 pr-9 font-mono text-xs text-on-surface focus:outline-none ${
                                file.passwordAttemptFailed
                                  ? 'border-coral focus:border-coral'
                                  : 'border-outline-variant focus:border-primary'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => togglePasswordReveal(file.id)}
                              aria-label={
                                revealedPasswordIds.has(file.id) ? 'Hide password' : 'Show password'
                              }
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
                            >
                              {revealedPasswordIds.has(file.id) ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                          <button
                            type="submit"
                            disabled={!(passwordDrafts[file.id] || '').trim()}
                            className="press-scale rounded-full bg-secondary text-on-secondary px-4 py-2 text-xs font-bold disabled:opacity-40"
                          >
                            Unlock
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Ice Cyan Clay Summary Card */}
          <article className="bg-tertiary text-on-tertiary rounded-[24px] p-6 flex items-center justify-between gap-4 clay-highlight">
            <div>
              <p className="text-xs font-bold tracking-wide">COMBINED TRANSACTIONS</p>
              <p className="font-display text-[40px] leading-tight font-extrabold tabular-nums">
                {totalParsedTxs.toLocaleString('en-IN')}
              </p>
              <p className="text-sm opacity-85 tabular-nums">
                {duplicatesMerged} duplicate UTRs merged cleanly
              </p>
            </div>
            <span className="w-12 h-12 rounded-full bg-[#001F27] text-tertiary flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-6 w-6" />
            </span>
          </article>

          {/* AES-256-GCM Encrypted Local Vault */}
          <section className="bg-surface-container border border-outline-variant rounded-[24px] p-5 flex flex-col gap-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <HardDrive className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-on-surface">AES-256-GCM Encrypted Vault</p>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        vaultUnlocked
                          ? 'bg-primary-container text-primary'
                          : vaultInfo
                            ? 'bg-secondary/15 text-secondary'
                            : 'bg-surface-container-high text-on-surface-variant'
                      }`}
                    >
                      {vaultUnlocked ? (
                        <>
                          <LockOpen className="h-2.5 w-2.5" /> Unlocked
                        </>
                      ) : vaultInfo ? (
                        <>
                          <Lock className="h-2.5 w-2.5" /> Locked
                        </>
                      ) : (
                        'Session Only'
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    PII-scrubbed, SHA-256 UTR-hashed, encrypted with PBKDF2 (600k rounds) in IndexedDB. Auto-locks after 15 min idle.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleVault(!vaultEnabled)}
                className={`press-scale shrink-0 rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                  vaultEnabled ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface-variant'
                }`}
              >
                {vaultEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {vaultInfo && !vaultUnlocked && (
                <button
                  type="button"
                  onClick={onRestoreVault}
                  className="press-scale inline-flex items-center gap-1.5 rounded-full bg-secondary text-on-secondary px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  <Database className="h-3.5 w-3.5" />
                  Unlock &amp; Load ({vaultInfo.txCount})
                </button>
              )}
              {vaultUnlocked && (
                <button
                  type="button"
                  onClick={onLockVault}
                  className="press-scale inline-flex items-center gap-1.5 rounded-full bg-primary-container text-primary px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Lock Now
                </button>
              )}
              {vaultInfo && (
                <button
                  type="button"
                  onClick={onExportVaultBackup}
                  className="press-scale inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-high text-on-surface px-3 py-1.5 text-xs font-semibold hover:bg-surface-container-highest cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-tertiary" />
                  Export .rupeevault
                </button>
              )}

              <input
                ref={backupInputRef}
                type="file"
                accept=".rupeevault,.json"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportVaultBackup(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="press-scale inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-high text-on-surface px-3 py-1.5 text-xs font-semibold hover:bg-surface-container-highest cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-violet" />
                Import .rupeevault
              </button>

              {vaultInfo && (
                <button
                  type="button"
                  onClick={onClearVault}
                  className="press-scale inline-flex items-center gap-1 rounded-full bg-surface-container-high text-coral px-2.5 py-1.5 text-xs cursor-pointer"
                  title="Delete encrypted vault from browser"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-outline-variant/60 pt-3">
              <span className="text-[11px] text-on-surface-variant">
                Hold to wipe IndexedDB, CacheStorage, local prefs &amp; Gmail token.
              </span>
              <HoldToConfirmButton
                label="Hold to Wipe"
                holdingLabel="Keep holding…"
                onConfirm={onPanicWipe}
                icon={<ShieldAlert className="h-3.5 w-3.5" />}
                className="shrink-0"
              />
            </div>
          </section>

          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="press-scale inline-flex items-center justify-between rounded-[16px] border border-outline-variant bg-surface-container px-4 py-3 text-xs font-semibold text-on-surface-variant hover:text-white"
          >
            <span>Need step-by-step app export instructions?</span>
            {showGuide ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </aside>
      </main>

      {showGuide && <ExportGuideTabs />}
    </div>
  );
}
