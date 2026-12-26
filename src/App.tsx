import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Toaster, toast } from 'sonner';
import {
  BarChart3,
  Eye,
  EyeOff,
  Grid,
  Lock,
  LockOpen,
  PlaneTakeoff,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  UserX,
  Users,
  WifiOff,
} from 'lucide-react';
import type {
  Category,
  ManualColumnMapping,
  MerchantTag,
  TransactionRecord,
  UploadedFileStatus,
} from './types/wrapped';
import {
  getPasswordHintForFile,
  PdfPasswordRequiredError,
} from './parsers/parseStatementFile';
import { parseStatementInWorker } from './parsers/workerClient';
import { parseClipboardText } from './parsers/clipboardParser';
import { deduplicateAndFlagSelfTransfers } from './engine/deduplicator';
import { computeWrappedSummary } from './engine/analyticsEngine';
import { generateDemoTransactions, generateSampleCsvText } from './data/demoDataset';
import {
  clearVault,
  createAndSaveEncryptedVault,
  deleteLegacyPlaintextVault,
  isVaultEnabled,
  panicWipeAllData,
  readVaultEnvelope,
  saveEncryptedSnapshot,
  saveVaultEnvelope,
  setVaultEnabled,
  unlockEncryptedVault,
  type EncryptedVaultEnvelope,
  type VaultKeySession,
} from './ingestion/localVault';
import {
  decryptVaultPayload,
  parseBackupFile,
  serializeBackupFile,
  type VaultEnvelopeMeta,
} from './security/cryptoVault';
import { attachUtrHashes } from './security/piiScrubber';
import {
  VaultPassphraseModal,
  type VaultModalMode,
} from './components/vault/VaultPassphraseModal';
import { ColumnMapperModal } from './components/upload/ColumnMapperModal';
import { InsightsChatbot } from './components/chat/InsightsChatbot';
import { terminateSmolVlmWorker } from './ai/smolvlmClient';
import {
  consumeSharedFiles,
  registerShareTargetServiceWorker,
  type BeforeInstallPromptEvent,
} from './ingestion/shareTarget';
import { LandingTrust } from './components/screens/LandingTrust';
import { StatementDropzone } from './components/screens/StatementDropzone';
import { GuiltTagger } from './components/screens/GuiltTagger';
import { StoryCarousel } from './components/player/StoryCarousel';
import type { RoastLevel } from './components/cards/stitchCards';

const AnalyticsDashboard = lazy(() =>
  import('./components/dashboard/AnalyticsDashboard').then((m) => ({
    default: m.AnalyticsDashboard,
  }))
);

type AppStage = 'landing' | 'ingest' | 'review' | 'wrapped';
type WrappedViewMode = 'stories' | 'dashboard';

export default function App() {
  const [stage, setStage] = useState<AppStage>('landing');
  const shouldReduceMotion = useReducedMotion();
  const [viewMode, setViewMode] = useState<WrappedViewMode>('stories');
  const [storyStartIndex, setStoryStartIndex] = useState(0);
  const [showAirplaneDrawer, setShowAirplaneDrawer] = useState(false);

  const [files, setFiles] = useState<UploadedFileStatus[]>([]);
  const [rawByFile, setRawByFile] = useState<Record<string, TransactionRecord[]>>({});
  const [usingDemo, setUsingDemo] = useState(false);

  const [periodFilter, setPeriodFilter] = useState<string>('ALL');
  const [selfTerms, setSelfTerms] = useState<string[]>([]);
  const [manualSelfIds, setManualSelfIds] = useState<Set<string>>(new Set());
  const [categoryOverrides, setCategoryOverrides] = useState<Record<string, Category>>({});
  const [merchantTags, setMerchantTags] = useState<Record<string, MerchantTag>>({});

  const [hideAmounts, setHideAmounts] = useState(false);
  const [hideNames, setHideNames] = useState(false);
  const [roastLevel, setRoastLevel] = useState<RoastLevel>('savage');

  const [vaultEnabled, setVaultEnabledState] = useState<boolean>(() => isVaultEnabled());
  const [vaultSession, setVaultSession] = useState<VaultKeySession | null>(null);
  const [vaultMeta, setVaultMeta] = useState<VaultEnvelopeMeta | null>(null);
  const [vaultModalState, setVaultModalState] = useState<{
    open: boolean;
    mode: VaultModalMode;
    pendingImportEnvelope?: EncryptedVaultEnvelope;
  }>({ open: false, mode: 'setup' });
  const [activeGmailToken, setActiveGmailToken] = useState<string | null>(null);
  const [confirmDrawerPanic, setConfirmDrawerPanic] = useState(false);
  const [mappingFileId, setMappingFileId] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [sharedNotice, setSharedNotice] = useState<string | null>(null);

  const demoTxs = useMemo(() => generateDemoTransactions(), []);
  const demoSummary = useMemo(() => {
    const deduped = deduplicateAndFlagSelfTransfers(demoTxs);
    return computeWrappedSummary(deduped.transactions, {
      totalFiles: 2,
      rawTxCount: demoTxs.length,
      duplicatesRemoved: deduped.duplicatesRemoved,
      sampleMergedUtr: deduped.sampleMergedUtr,
    });
  }, [demoTxs]);

  const activeRawTransactions = useMemo(() => {
    if (usingDemo) return demoTxs;
    return Object.values(rawByFile).flat();
  }, [usingDemo, demoTxs, rawByFile]);

  const dedupedResult = useMemo(() => {
    const base = deduplicateAndFlagSelfTransfers(
      activeRawTransactions,
      selfTerms,
      manualSelfIds
    );
    if (Object.keys(categoryOverrides).length === 0) return base;
    const patched = base.transactions.map((tx) => {
      const ov = categoryOverrides[tx.id];
      if (!ov) return tx;
      return {
        ...tx,
        category: ov,
        isSelfTransfer: ov === 'Self Transfer' ? true : manualSelfIds.has(tx.id),
      };
    });
    const selfDebits = patched.filter((t) => t.isSelfTransfer && t.type === 'DEBIT');
    return {
      ...base,
      transactions: patched,
      selfTransfersCount: selfDebits.length,
      selfTransfersAmount: selfDebits.reduce((s, t) => s + t.amount, 0),
    };
  }, [activeRawTransactions, selfTerms, manualSelfIds, categoryOverrides]);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const tx of dedupedResult.transactions) {
      years.add(String(new Date(tx.date).getFullYear()));
    }
    return [...years].sort((a, b) => b.localeCompare(a));
  }, [dedupedResult.transactions]);

  const summary = useMemo(() => {
    return computeWrappedSummary(dedupedResult.transactions, {
      totalFiles: usingDemo ? 2 : files.filter((f) => f.status === 'parsed').length,
      rawTxCount: activeRawTransactions.length,
      duplicatesRemoved: dedupedResult.duplicatesRemoved,
      sampleMergedUtr: dedupedResult.sampleMergedUtr,
      merchantTags,
      periodFilter,
    });
  }, [dedupedResult, usingDemo, files, activeRawTransactions.length, merchantTags, periodFilter]);

  const parseOneFile = useCallback(
    async (
      fileId: string,
      file: File,
      password?: string,
      manualMapping?: ManualColumnMapping
    ) => {
      setFiles((prev) =>
        prev.map((f) => (f.id === fileId ? { ...f, status: 'parsing', error: undefined } : f))
      );
      try {
        const result = await parseStatementInWorker(file, password, manualMapping);
        if (result.needsColumnMapping && result.previewRows && result.previewRows.length > 0) {
          setFiles((prev) =>
            prev.map((f) =>
              f.id === fileId
                ? {
                    ...f,
                    status: 'needs_mapping',
                    detectedSource: result.detectedSource,
                    previewRows: result.previewRows,
                    error:
                      result.warnings[0] ||
                      'Could not auto-detect columns. Map columns manually to continue.',
                  }
                : f
            )
          );
          setMappingFileId(fileId);
          return;
        }
        if (result.transactions.length === 0) {
          setFiles((prev) =>
            prev.map((f) =>
              f.id === fileId
                ? {
                    ...f,
                    status: 'error',
                    detectedSource: result.detectedSource,
                    diagnostics: result.diagnostics,
                    previewRows: result.previewRows,
                    error: result.warnings[0] || 'No transactions found in this file.',
                  }
                : f
            )
          );
          return;
        }
        const hashedTxs = await attachUtrHashes(result.transactions);
        setUsingDemo(false);
        setRawByFile((prev) => ({ ...prev, [fileId]: hashedTxs }));
        toast.success(`Parsed ${hashedTxs.length} rows from ${file.name}`);
        setFiles((prev) =>
          prev.map((f) =>
            f.id === fileId
              ? {
                  ...f,
                  status: 'parsed',
                  detectedSource: result.detectedSource,
                  txCount: hashedTxs.length,
                  diagnostics: result.diagnostics,
                  previewRows: undefined,
                  error: undefined,
                }
              : f
          )
        );
      } catch (err) {
        if (err instanceof PdfPasswordRequiredError) {
          setFiles((prev) =>
            prev.map((f) =>
              f.id === fileId
                ? {
                    ...f,
                    status: 'needs_password',
                    error: err.message,
                    passwordHint: getPasswordHintForFile(file.name),
                  }
                : f
            )
          );
          return;
        }
        setFiles((prev) =>
          prev.map((f) =>
            f.id === fileId
              ? {
                  ...f,
                  status: 'error',
                  error: err instanceof Error ? err.message : 'Failed to parse statement.',
                }
              : f
          )
        );
      }
    },
    []
  );

  const handleFilesSelected = useCallback(
    (incoming: File[]) => {
      const newEntries: UploadedFileStatus[] = incoming.map((file, idx) => ({
        id: `file_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        fileName: file.name,
        fileSize: file.size,
        status: 'parsing',
        rawFile: file,
      }));
      setFiles((prev) => [...prev, ...newEntries]);
      newEntries.forEach((entry) => {
        void parseOneFile(entry.id, entry.rawFile);
      });
    },
    [parseOneFile]
  );

  const handlePasteText = useCallback((rawText: string) => {
    const fileId = `paste_${Date.now()}`;
    const result = parseClipboardText(rawText, 'Pasted Statement');
    const fakeFile = new File([rawText], 'Pasted Statement.txt', { type: 'text/plain' });

    if (result.transactions.length === 0) {
      setFiles((prev) => [
        ...prev,
        {
          id: fileId,
          fileName: 'Pasted Statement',
          fileSize: rawText.length,
          status: 'error',
          detectedSource: 'clipboard',
          error: result.warnings[0] || 'No valid rows detected.',
          rawFile: fakeFile,
        },
      ]);
      return;
    }

    setUsingDemo(false);
    setRawByFile((prev) => ({ ...prev, [fileId]: result.transactions }));
    toast.success(`Parsed ${result.transactions.length} pasted rows`);
    setFiles((prev) => [
      ...prev,
      {
        id: fileId,
        fileName: 'Pasted Statement',
        fileSize: rawText.length,
        status: 'parsed',
        detectedSource: 'clipboard',
        txCount: result.transactions.length,
        rawFile: fakeFile,
      },
    ]);
    void attachUtrHashes(result.transactions).then((hashed) => {
      setRawByFile((prev) => (prev[fileId] ? { ...prev, [fileId]: hashed } : prev));
    });
  }, []);

  useEffect(() => {
    registerShareTargetServiceWorker();
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    void deleteLegacyPlaintextVault();
    void readVaultEnvelope().then((env) => {
      if (env) {
        setVaultMeta(env.meta);
      }
    });

    void consumeSharedFiles().then((shared) => {
      if (shared.length > 0) {
        setStage('ingest');
        setSharedNotice(`Received ${shared.length} statement${shared.length === 1 ? '' : 's'} from your device Share Sheet.`);
        handleFilesSelected(shared);
      }
    });

    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, [handleFilesSelected]);

  useEffect(() => {
    if (!vaultEnabled || !vaultSession || usingDemo) return;
    const realTxs = Object.values(rawByFile).flat();
    if (realTxs.length === 0) return;
    const fileNames = files.filter((f) => f.status === 'parsed').map((f) => f.fileName);
    const updatedAt = new Date().toISOString();
    void saveEncryptedSnapshot({ transactions: realTxs, fileNames, updatedAt }, vaultSession).then(
      (savedEnvelope) => {
        if (savedEnvelope) {
          setVaultMeta(savedEnvelope.meta);
        }
      }
    );
  }, [vaultEnabled, vaultSession, usingDemo, rawByFile, files]);

  const handleLockVault = useCallback((isAutoLock = false) => {
    setVaultSession(null);
    setFiles((prev) => {
      const vaultIds = prev.filter((f) => f.id.startsWith('vault_')).map((f) => f.id);
      if (vaultIds.length > 0) {
        setRawByFile((rawPrev) => {
          const next = { ...rawPrev };
          for (const vid of vaultIds) delete next[vid];
          return next;
        });
        return prev.filter((f) => !f.id.startsWith('vault_'));
      }
      return prev;
    });
    if (isAutoLock) {
      toast.info('Encrypted Vault auto-locked after 15 minutes of inactivity');
    } else {
      toast.success('Encrypted Vault locked');
    }
  }, []);

  useEffect(() => {
    if (!vaultSession) return;
    const AUTO_LOCK_MS = 15 * 60 * 1000;
    let timer = window.setTimeout(() => handleLockVault(true), AUTO_LOCK_MS);
    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => handleLockVault(true), AUTO_LOCK_MS);
    };
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [vaultSession, handleLockVault]);

  const handleToggleVault = (enabled: boolean) => {
    if (!enabled) {
      setVaultEnabledState(false);
      setVaultEnabled(false);
      if (vaultSession) handleLockVault(false);
      return;
    }
    if (vaultSession) {
      setVaultEnabledState(true);
      setVaultEnabled(true);
      return;
    }
    setVaultModalState({ open: true, mode: vaultMeta ? 'unlock' : 'setup' });
  };

  const handleRestoreVault = () => {
    if (vaultSession) {
      setStage('review');
      return;
    }
    setVaultModalState({ open: true, mode: vaultMeta ? 'unlock' : 'setup' });
  };

  const handleVaultModalSubmit = async (passphrase: string) => {
    if (vaultModalState.mode === 'setup') {
      const realTxs = usingDemo ? [] : Object.values(rawByFile).flat();
      const fileNames = usingDemo
        ? []
        : files.filter((f) => f.status === 'parsed').map((f) => f.fileName);
      const updatedAt = new Date().toISOString();
      const { envelope, session } = await createAndSaveEncryptedVault(
        { transactions: realTxs, fileNames, updatedAt },
        passphrase
      );
      setVaultSession(session);
      setVaultMeta(envelope.meta);
      setVaultEnabledState(true);
      setVaultEnabled(true);
      toast.success('AES-256-GCM Encrypted Vault enabled');
      return;
    }

    if (vaultModalState.mode === 'import' && vaultModalState.pendingImportEnvelope) {
      const env = vaultModalState.pendingImportEnvelope;
      const { snapshot, session } = await decryptVaultPayload(env, passphrase);
      await saveVaultEnvelope(env);
      setVaultSession(session);
      setVaultMeta(env.meta);
      setVaultEnabledState(true);
      setVaultEnabled(true);
      if (snapshot.transactions.length > 0) {
        const id = `vault_${Date.now()}`;
        setUsingDemo(false);
        setRawByFile({ [id]: snapshot.transactions });
        setFiles([
          {
            id,
            fileName: `Encrypted Vault (${snapshot.fileNames.length} statements)`,
            fileSize: snapshot.transactions.length * 140,
            status: 'parsed',
            detectedSource: snapshot.transactions[0]?.source || 'bank_csv',
            txCount: snapshot.transactions.length,
            rawFile: new File([], 'imported.rupeevault'),
          },
        ]);
        setStage('review');
      }
      toast.success(`Imported ${snapshot.transactions.length} encrypted transactions`);
      return;
    }

    // Unlock existing IndexedDB envelope
    const { snapshot, session, envelope } = await unlockEncryptedVault(passphrase);
    setVaultSession(session);
    setVaultMeta(envelope.meta);
    setVaultEnabledState(true);
    setVaultEnabled(true);
    if (snapshot.transactions.length > 0) {
      const id = `vault_${Date.now()}`;
      setUsingDemo(false);
      setRawByFile({ [id]: snapshot.transactions });
      setFiles([
        {
          id,
          fileName: `Encrypted Vault (${snapshot.fileNames.length} statements)`,
          fileSize: snapshot.transactions.length * 140,
          status: 'parsed',
          detectedSource: snapshot.transactions[0]?.source || 'bank_csv',
          txCount: snapshot.transactions.length,
          rawFile: new File([], 'local-vault.rupeevault'),
        },
      ]);
      setStage('review');
      toast.success(`Unlocked ${snapshot.transactions.length} rows from Encrypted Vault`);
    } else {
      toast.success('Encrypted Vault unlocked');
    }
  };

  const handleExportVaultBackup = async () => {
    const env = await readVaultEnvelope();
    if (!env) {
      toast.error('No encrypted vault found to export yet.');
      return;
    }
    const json = serializeBackupFile(env);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rupeestory-backup-${new Date().toISOString().slice(0, 10)}.rupeevault`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success('Downloaded encrypted .rupeevault backup');
  };

  const handleImportVaultBackup = async (file: File) => {
    try {
      const raw = await file.text();
      const envelope = parseBackupFile(raw);
      setVaultModalState({
        open: true,
        mode: 'import',
        pendingImportEnvelope: envelope,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid .rupeevault backup file.');
    }
  };

  const handleClearVault = async () => {
    await clearVault();
    setVaultSession(null);
    setVaultMeta(null);
    setVaultEnabledState(false);
    setVaultEnabled(false);
    toast.success('Encrypted Vault wiped from browser');
  };

  const handlePanicWipe = async () => {
    terminateSmolVlmWorker();
    await panicWipeAllData(activeGmailToken);
    setActiveGmailToken(null);
    setVaultSession(null);
    setVaultMeta(null);
    setVaultEnabledState(false);
    setRawByFile({});
    setFiles([]);
    setUsingDemo(false);
    setManualSelfIds(new Set());
    setCategoryOverrides({});
    setMerchantTags({});
    setSelfTerms([]);
    setShowAirplaneDrawer(false);
    setConfirmDrawerPanic(false);
    setStage('landing');
    toast.success('Panic Wipe complete — all local data, caches & tokens cleared');
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };

  const handleUnlockPdf = useCallback(
    (fileId: string, password: string) => {
      const target = files.find((f) => f.id === fileId);
      if (target) void parseOneFile(fileId, target.rawFile, password);
    },
    [files, parseOneFile]
  );

  const handleApplyColumnMapping = useCallback(
    (fileId: string, mapping: ManualColumnMapping) => {
      const target = files.find((f) => f.id === fileId);
      if (target) void parseOneFile(fileId, target.rawFile, undefined, mapping);
    },
    [files, parseOneFile]
  );

  const mappingFile = useMemo(
    () => (mappingFileId ? files.find((f) => f.id === mappingFileId) || null : null),
    [mappingFileId, files]
  );

  const handleRemoveFile = useCallback((fileId: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== fileId));
    setRawByFile((prev) => {
      const next = { ...prev };
      delete next[fileId];
      return next;
    });
  }, []);

  const handleLaunchDemo = () => {
    setUsingDemo(true);
    setPeriodFilter('ALL');
    setViewMode('stories');
    setStage('wrapped');
  };

  const handleDownloadSampleCsv = () => {
    const csv = generateSampleCsvText();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-hdfc-upi-statement.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success('Downloaded sample HDFC UPI CSV');
  };

  const handleToggleSelfTransfer = (txId: string) => {
    setManualSelfIds((prev) => {
      const next = new Set(prev);
      if (next.has(txId)) next.delete(txId);
      else next.add(txId);
      return next;
    });
  };

  const handleChangeCategory = (txId: string, category: Category) => {
    setCategoryOverrides((prev) => ({ ...prev, [txId]: category }));
    if (category === 'Self Transfer') {
      setManualSelfIds((prev) => new Set(prev).add(txId));
    } else {
      setManualSelfIds((prev) => {
        const next = new Set(prev);
        next.delete(txId);
        return next;
      });
    }
  };

  const totalParsedTxs = Object.values(rawByFile).reduce((s, arr) => s + arr.length, 0);
  const canOpenData = usingDemo || totalParsedTxs > 0;

  const navItems: Array<{
    id: string;
    label: string;
    Icon: typeof ShieldCheck;
    active: boolean;
    disabled?: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'overview',
      label: 'Overview',
      Icon: ShieldCheck,
      active: stage === 'landing',
      onClick: () => setStage('landing'),
    },
    {
      id: 'dropzone',
      label: 'Dropzone',
      Icon: Upload,
      active: stage === 'ingest',
      onClick: () => setStage('ingest'),
    },
    {
      id: 'tagger',
      label: 'Guilt Tagger',
      Icon: SlidersHorizontal,
      active: stage === 'review',
      disabled: !canOpenData,
      onClick: () => setStage('review'),
    },
    {
      id: 'stories',
      label: 'Story Player',
      Icon: PlayCircle,
      active: stage === 'wrapped' && viewMode === 'stories',
      disabled: !canOpenData,
      onClick: () => {
        setViewMode('stories');
        setStage('wrapped');
      },
    },
    {
      id: 'breakdown',
      label: 'Breakdown',
      Icon: Grid,
      active: stage === 'wrapped' && viewMode === 'dashboard',
      disabled: !canOpenData,
      onClick: () => {
        setViewMode('dashboard');
        setStage('wrapped');
      },
    },
  ];

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Sticky Translucent Stitch Chrome */}
      <div className="sticky top-0 z-40 glass-chrome border-b border-outline-variant/60">
        <header className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setStage('landing')}
            className="press-scale flex items-center gap-2.5 cursor-pointer"
          >
            <img
              src="/logos/ruppeestory_logo_mark.jpg"
              alt="RupeeStory logo mark"
              className="w-10 h-10 rounded-[10px] object-cover border border-outline-variant"
            />
            <span className="font-display text-lg font-extrabold tracking-[-0.02em] text-on-surface">
              RupeeStory
            </span>
          </button>

          {/* Floating Capsule Pill Navbar with layoutId spring indicator */}
          <nav
            aria-label="Primary"
            className="bg-surface-container-low/90 border border-outline-variant rounded-full p-1 flex items-center gap-1 overflow-x-auto max-w-full"
          >
            {navItems.map((item) => {
              const Icon = item.Icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  onClick={item.onClick}
                  className={`relative press-scale shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors disabled:opacity-35 cursor-pointer ${
                    item.active
                      ? 'text-on-pill-active'
                      : 'text-on-surface-variant hover:text-white'
                  }`}
                >
                  {item.active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0.12 }
                          : { type: 'spring', bounce: 0, duration: 0.35 }
                      }
                      className="absolute inset-0 rounded-full bg-pill-active"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right privacy badge & story toggles */}
          <div className="flex items-center gap-2">
            {stage === 'wrapped' && (
              <>
                <button
                  type="button"
                  onClick={() => setHideAmounts((v) => !v)}
                  className={`press-scale inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold cursor-pointer ${
                    hideAmounts
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-outline-variant bg-surface-container-high text-on-surface hover:bg-surface-container-highest'
                  }`}
                >
                  {hideAmounts ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  Hide ₹
                </button>
                <button
                  type="button"
                  onClick={() => setHideNames((v) => !v)}
                  className={`press-scale inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold cursor-pointer ${
                    hideNames
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-outline-variant bg-surface-container-high text-on-surface hover:bg-surface-container-highest'
                  }`}
                >
                  {hideNames ? <UserX className="h-3.5 w-3.5" /> : <Users className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">Names</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                if (vaultSession) handleLockVault(false);
                else setVaultModalState({ open: true, mode: vaultMeta ? 'unlock' : 'setup' });
              }}
              className={`press-scale inline-flex items-center gap-1.5 border text-xs font-semibold px-3 py-2 rounded-full cursor-pointer ${
                vaultSession
                  ? 'border-primary/40 bg-primary-container text-primary'
                  : vaultMeta
                    ? 'border-secondary/40 bg-secondary/15 text-secondary'
                    : 'border-outline-variant bg-surface-container-high text-on-surface-variant hover:text-white'
              }`}
              title={
                vaultSession
                  ? 'Click to lock encrypted vault immediately'
                  : vaultMeta
                    ? 'Unlock encrypted vault'
                    : 'Enable AES-256-GCM encrypted vault'
              }
            >
              {vaultSession ? (
                <>
                  <LockOpen className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Vault Unlocked</span>
                </>
              ) : vaultMeta ? (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Vault Locked</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Session Only</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowAirplaneDrawer((v) => !v)}
              className="press-scale inline-flex items-center gap-1.5 bg-surface-container-high border border-outline-variant text-primary text-xs font-semibold px-3.5 py-2 rounded-full hover:bg-surface-container-highest cursor-pointer"
            >
              <PlaneTakeoff className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">0 Bytes Uploaded</span>
            </button>
          </div>
        </header>
      </div>

      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6 flex-1">
        {/* Interactive Airplane Mode / Privacy Inspector Drawer */}
        <AnimatePresence initial={false}>
          {showAirplaneDrawer && (
            <motion.section
              key="airplane-drawer"
              initial={
                shouldReduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, transform: 'translateY(-6px) scale(0.98)' }
              }
              animate={
                shouldReduceMotion
                  ? { opacity: 1 }
                  : { opacity: 1, transform: 'translateY(0px) scale(1)' }
              }
              exit={
                shouldReduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, transform: 'translateY(-4px) scale(0.98)' }
              }
              transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
              className="bg-surface-container border border-primary rounded-[20px] p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4">
                <span className="w-11 h-11 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                  <WifiOff className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-on-surface">
                    Airplane Mode Ready: 100% Client-Side Engine
                  </h2>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    Disconnect Wi-Fi right now and RupeeStory still parses PDFs, deduplicates UTRs, and renders all 15 cards locally.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="text-right">
                  <span className="block text-[10px] font-semibold text-on-surface-variant">NETWORK REQUESTS</span>
                  <span className="font-mono text-xs text-primary tabular-nums">0 bytes sent</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!confirmDrawerPanic) {
                      setConfirmDrawerPanic(true);
                      return;
                    }
                    void handlePanicWipe();
                  }}
                  onBlur={() => setConfirmDrawerPanic(false)}
                  className={`press-scale inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                    confirmDrawerPanic
                      ? 'bg-coral text-[#2A0505]'
                      : 'border border-coral/40 bg-coral/10 text-coral hover:bg-coral/20'
                  }`}
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {confirmDrawerPanic ? 'Confirm Wipe?' : 'Panic Wipe'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAirplaneDrawer(false)}
                  className="press-scale rounded-full bg-surface-container-high px-4 py-1.5 text-xs font-semibold text-on-surface cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Screen Router */}
        <div className="flex-1 flex flex-col">
          {stage === 'landing' && (
            <LandingTrust
              summary={canOpenData ? summary : demoSummary}
              isSample={!canOpenData || usingDemo}
              hasVaultData={Boolean(vaultMeta)}
              vaultFileCount={vaultMeta?.fileCount || 0}
              vaultLocked={Boolean(vaultMeta && !vaultSession)}
              onStartIngest={() => setStage('ingest')}
              onLaunchDemo={canOpenData ? () => { setStoryStartIndex(0); setViewMode('stories'); setStage('wrapped'); } : handleLaunchDemo}
              onOpenStoryCard={(cardIdx) => {
                if (!canOpenData) setUsingDemo(true);
                setStoryStartIndex(cardIdx);
                setViewMode('stories');
                setStage('wrapped');
              }}
              onRestoreVault={handleRestoreVault}
            />
          )}

          {stage === 'ingest' && (
            <StatementDropzone
              files={files}
              totalParsedTxs={totalParsedTxs}
              duplicatesMerged={dedupedResult.duplicatesRemoved}
              onFilesSelected={handleFilesSelected}
              onPasteText={handlePasteText}
              onUnlockPdf={handleUnlockPdf}
              onOpenColumnMapper={(fileId) => setMappingFileId(fileId)}
              onRemoveFile={handleRemoveFile}
              onContinue={() => setStage('review')}
              onDownloadSampleCsv={handleDownloadSampleCsv}
              onLaunchDemo={handleLaunchDemo}
              vaultEnabled={vaultEnabled}
              vaultUnlocked={Boolean(vaultSession)}
              onToggleVault={handleToggleVault}
              vaultInfo={vaultMeta}
              onRestoreVault={handleRestoreVault}
              onLockVault={() => handleLockVault(false)}
              onExportVaultBackup={() => void handleExportVaultBackup()}
              onImportVaultBackup={(file) => void handleImportVaultBackup(file)}
              onClearVault={() => void handleClearVault()}
              onPanicWipe={() => void handlePanicWipe()}
              onGmailTokenChange={setActiveGmailToken}
              installPrompt={installPrompt}
              onInstallPwa={() => void handleInstallPwa()}
              sharedNotice={sharedNotice}
            />
          )}

          {stage === 'review' && (
            <GuiltTagger
              summary={summary}
              availableYears={availableYears}
              periodFilter={periodFilter}
              onPeriodFilterChange={setPeriodFilter}
              selfTerms={selfTerms}
              onAddSelfTerm={(term) =>
                setSelfTerms((prev) => (prev.includes(term) ? prev : [...prev, term]))
              }
              onRemoveSelfTerm={(term) =>
                setSelfTerms((prev) => prev.filter((t) => t !== term))
              }
              merchantTags={merchantTags}
              onTagMerchant={(merchant, tag) =>
                setMerchantTags((prev) => ({ ...prev, [merchant]: tag }))
              }
              onLaunchStories={() => {
                setViewMode('stories');
                setStage('wrapped');
              }}
              onLaunchDashboard={() => {
                setViewMode('dashboard');
                setStage('wrapped');
              }}
            />
          )}

          {stage === 'wrapped' &&
            (viewMode === 'stories' ? (
              <StoryCarousel
                summary={summary}
                hideAmounts={hideAmounts}
                hideNames={hideNames}
                roastLevel={roastLevel}
                onRoastLevelChange={setRoastLevel}
                initialIndex={storyStartIndex}
              />
            ) : (
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center py-24 text-sm text-on-surface-variant">
                    Loading Breakdown Explorer…
                  </div>
                }
              >
                <AnalyticsDashboard
                  summary={summary}
                  transactions={dedupedResult.transactions}
                  hideAmounts={hideAmounts}
                  hideNames={hideNames}
                  onToggleSelfTransfer={handleToggleSelfTransfer}
                  onChangeCategory={handleChangeCategory}
                />
              </Suspense>
            ))}
        </div>

        {/* Clean footer */}
        <footer className="border-t border-outline-variant pt-4 pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-on-surface-variant">
          <span className="inline-flex items-center gap-2">
            <BarChart3 className="h-3.5 w-3.5 text-primary" />
            RupeeStory — 100% client-side engine (pdfjs-dist, PapaParse, SheetJS, Gmail REST API).
          </span>
          <span>
            Independent personal finance tool. Not affiliated with PhonePe, Google Pay, Paytm, or NPCI.
          </span>
        </footer>
      </div>
      {mappingFile && mappingFile.previewRows && (
        <ColumnMapperModal
          open={Boolean(mappingFile)}
          fileName={mappingFile.fileName}
          previewRows={mappingFile.previewRows}
          onOpenChange={(open) => {
            if (!open) setMappingFileId(null);
          }}
          onApplyMapping={(mapping) => handleApplyColumnMapping(mappingFile.id, mapping)}
        />
      )}

      <VaultPassphraseModal
        open={vaultModalState.open}
        mode={vaultModalState.mode}
        meta={
          vaultModalState.mode === 'import'
            ? vaultModalState.pendingImportEnvelope?.meta
            : vaultMeta
        }
        onOpenChange={(open) =>
          setVaultModalState((prev) => ({
            ...prev,
            open,
            pendingImportEnvelope: open ? prev.pendingImportEnvelope : undefined,
          }))
        }
        onSubmitPassphrase={handleVaultModalSubmit}
        onWipeVault={vaultModalState.mode === 'unlock' ? handleClearVault : undefined}
      />

      <InsightsChatbot
        summary={canOpenData ? summary : demoSummary}
        transactions={canOpenData ? dedupedResult.transactions : demoTxs}
        hideAmounts={hideAmounts}
        hideNames={hideNames}
        isSample={!canOpenData || usingDemo}
      />

      <Toaster
        theme="dark"
        position="bottom-center"
        toastOptions={{
          style: {
            background: '#1E201F',
            border: '1px solid #2F3130',
            color: '#F1F1EF',
            borderRadius: '9999px',
            fontSize: '13px',
          },
        }}
      />
    </div>
  );
}
