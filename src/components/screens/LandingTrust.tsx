import { useEffect, useState, type MouseEvent } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';
import NumberFlow from '@number-flow/react';
import { Tooltip } from '@base-ui/react/tooltip';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  FileUp,
  Lock,
  Mail,
  Play,
  Share2,
  Upload,
  WifiOff,
  Zap,
} from 'lucide-react';
import type { WrappedSummary } from '../../types/wrapped';
import { STITCH_CARDS, StitchStoryCard } from '../cards/stitchCards';
import { formatINR } from '../cards/formatters';
import { clayCardVariants, cn } from '../ui/primitives';

interface LandingTrustProps {
  summary: WrappedSummary;
  isSample: boolean;
  hasVaultData: boolean;
  vaultFileCount: number;
  vaultLocked?: boolean;
  onStartIngest: () => void;
  onLaunchDemo: () => void;
  onOpenStoryCard: (cardIndex: number) => void;
  onRestoreVault: () => void;
}

const HEATMAP_LEVEL_CLASSES: Record<number, string> = {
  0: 'bg-surface-container-highest',
  1: 'bg-primary-container',
  2: 'bg-primary hatch-lime',
  3: 'bg-secondary',
};

const HEATMAP_TIER_LABEL: Record<number, string> = {
  0: 'Quiet',
  1: 'Steady',
  2: 'Busy',
  3: 'Peak',
};

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SLOT_NAMES = ['Morning (5–11 AM)', 'Afternoon (12–5 PM)', 'Evening/Night (6 PM–4 AM)'];

const INR_FORMAT = {
  style: 'currency' as const,
  currency: 'INR',
  maximumFractionDigits: 0,
};

const FAN_INDICES = [
  { idx: 0, rotate: -4, offsetY: 10 },
  { idx: 8, rotate: 0, offsetY: -6 },
  { idx: 7, rotate: 4, offsetY: 10 },
];

const INGEST_LANES = [
  {
    id: 'gmail',
    title: '1-Click Gmail Auto-Fetch',
    subtitle: 'Browser-only OAuth pulls statement PDFs directly',
    Icon: Mail,
    accent: 'text-primary',
  },
  {
    id: 'drop',
    title: 'Multi-File PDF & CSV Drop',
    subtitle: 'PhonePe, GPay, Paytm, HDFC/SBI/ICICI with inline unlock',
    Icon: FileUp,
    accent: 'text-secondary',
  },
  {
    id: 'share',
    title: 'Mobile Share Sheet (PWA)',
    subtitle: 'Share downloaded statement PDFs straight to RupeeStory',
    Icon: Share2,
    accent: 'text-tertiary',
  },
  {
    id: 'paste',
    title: 'Smart NetBanking Paste',
    subtitle: 'Copy table rows from Excel or bank portals & parse live',
    Icon: ClipboardPaste,
    accent: 'text-violet',
  },
];

const SPRING_CRISP = { type: 'spring' as const, bounce: 0, duration: 0.36 };

export function LandingTrust({
  summary,
  isSample,
  hasVaultData,
  vaultFileCount,
  vaultLocked = false,
  onStartIngest,
  onLaunchDemo,
  onOpenStoryCard,
  onRestoreVault,
}: LandingTrustProps) {
  const shouldReduceMotion = useReducedMotion();
  const [utrView, setUtrView] = useState<'raw' | 'merged'>('merged');
  const [microMode, setMicroMode] = useState<'total' | 'taps' | 'biryani'>('total');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isFinePointer, setIsFinePointer] = useState(false);

  // Subtle decorative tilt on Solar Yellow micro-spend clay card (fine-pointer desktop only)
  const rawRotX = useMotionValue(0);
  const rawRotY = useMotionValue(0);
  const tiltX = useSpring(rawRotX, { stiffness: 140, damping: 18 });
  const tiltY = useSpring(rawRotY, { stiffness: 140, damping: 18 });

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    setIsFinePointer(mq.matches);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleYellowMove = (e: MouseEvent<HTMLElement>) => {
    if (!isFinePointer || shouldReduceMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    rawRotY.set(x * 7);
    rawRotX.set(-y * 7);
  };

  const resetYellowTilt = () => {
    rawRotX.set(0);
    rawRotY.set(0);
  };

  const enterProps = (delay = 0) =>
    shouldReduceMotion
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.18, delay } }
      : {
          initial: { opacity: 0, transform: 'translateY(12px) scale(0.97)' },
          animate: { opacity: 1, transform: 'translateY(0px) scale(1)' },
          transition: { duration: 0.34, delay, ease: [0.23, 1, 0.32, 1] as const },
        };

  const sourceA = summary.stats.sourceLabels[0] || 'PhonePe PDF';
  const sourceB = summary.stats.sourceLabels[1] || 'Bank CSV';
  const utrBadge = summary.stats.sampleMergedUtr
    ? `UTR #${summary.stats.sampleMergedUtr}`
    : '12-Digit UTR Engine';

  const biryaniCount = Math.max(1, Math.round(summary.totals.microSpendTotal / 280));
  const microValue =
    microMode === 'total'
      ? Math.round(summary.totals.microSpendTotal)
      : microMode === 'taps'
        ? summary.totals.microSpendCount
        : biryaniCount;

  return (
    <main className="flex flex-col gap-6">
      {/* Row 1: 12-Column VaultX Bento Symmetry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 8 cols: Hero Pitch + Interactive Live UTR Merge Simulator */}
        <motion.section
          {...enterProps(0)}
          className={cn(
            clayCardVariants({ tone: 'obsidian' }),
            'lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-8'
          )}
        >
          <div className="flex flex-col gap-5">
            <div className="inline-flex items-center gap-2 self-start bg-primary-container text-on-primary-container px-4 py-1.5 rounded-full text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-primary" />
              LOCAL-FIRST UPI &amp; BANK WRAP
            </div>

            <h1 className="font-display text-4xl sm:text-[52px] lg:text-[56px] leading-[1.06] font-extrabold tracking-[-0.03em] text-on-surface max-w-2xl">
              Your year in UPI, roasted without leaking a single rupee.
            </h1>

            <p className="text-base text-on-surface-variant leading-relaxed max-w-prose">
              Pull GPay, PhonePe, Paytm, or HDFC statements from Gmail in 1 click or drop them straight here. Self-transfers and duplicate UTRs merge inside your browser tab into 15 shareable story cards.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onLaunchDemo}
                className="press-scale inline-flex items-center justify-center gap-2 bg-primary text-on-primary font-semibold text-sm px-6 py-3.5 rounded-full cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                {isSample ? 'Try with Sample Data' : 'Open My Story Cards'}
              </button>

              <button
                type="button"
                onClick={onStartIngest}
                className="press-scale inline-flex items-center justify-center gap-2 bg-surface-container-high text-on-surface border border-outline-variant font-semibold text-sm px-6 py-3.5 rounded-full hover:bg-surface-container-highest cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                Upload My Statements
              </button>

              {hasVaultData && (
                <button
                  type="button"
                  onClick={onRestoreVault}
                  className="press-scale inline-flex items-center gap-2 rounded-full bg-primary-container text-on-primary-container px-4 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {vaultLocked ? `Unlock Local Vault (${vaultFileCount})` : `Resume Local Vault (${vaultFileCount})`}
                </button>
              )}
            </div>
          </div>

          {/* Interactive Live UTR Merge Simulator */}
          <div className="bg-surface-container-low border border-outline-variant rounded-lg p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-on-surface">
                  Interactive UTR Deduplication
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {isSample
                    ? 'Toggle to watch overlapping sample statements collapse by 12-digit UTR.'
                    : 'Computed live from your uploaded statements in browser memory.'}
                </p>
              </div>

              <div
                className="inline-flex rounded-full bg-surface-container border border-outline-variant p-1"
                role="group"
                aria-label="UTR Deduplication View"
              >
                {(['raw', 'merged'] as const).map((mode) => {
                  const active = utrView === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setUtrView(mode)}
                      className={cn(
                        'relative px-3.5 py-1.5 text-xs font-semibold rounded-full cursor-pointer transition-colors',
                        active ? 'text-on-pill-active' : 'text-on-surface-variant hover:text-on-surface'
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="utr-sim-pill"
                          transition={SPRING_CRISP}
                          className="absolute inset-0 rounded-full bg-pill-active"
                        />
                      )}
                      <span className="relative z-10">
                        {mode === 'raw' ? 'Raw Exports' : 'UTR Merged'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
              <div className="md:col-span-7 bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-3 overflow-hidden">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-on-surface-variant">
                    {utrView === 'raw' ? 'OVERLAPPING ROWS' : 'DEDUPLICATED RESULT'}
                  </span>
                  <span className="font-mono text-primary bg-primary-container px-2.5 py-0.5 rounded-full tabular-nums">
                    {utrBadge}
                  </span>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  {utrView === 'raw' ? (
                    <motion.div
                      key="raw-chips"
                      initial={{ opacity: 0, transform: 'translateX(-8px)' }}
                      animate={{ opacity: 1, transform: 'translateX(0px)' }}
                      exit={{ opacity: 0, transform: 'translateX(8px)' }}
                      transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                      className="flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between rounded-sm bg-surface-container-low border border-outline-variant px-3 py-2 text-xs">
                        <span className="font-semibold text-on-surface">{sourceA}</span>
                        <span className="font-mono text-secondary tabular-nums">Self + Duplicate UTRs included</span>
                      </div>
                      <div className="flex items-center justify-between rounded-sm bg-surface-container-low border border-outline-variant px-3 py-2 text-xs">
                        <span className="font-semibold text-on-surface">{sourceB}</span>
                        <span className="font-mono text-coral tabular-nums">
                          +{summary.stats.duplicatesRemoved} overlapping rows
                        </span>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="merged-chip"
                      initial={{ opacity: 0, transform: 'scale(0.96)' }}
                      animate={{ opacity: 1, transform: 'scale(1)' }}
                      exit={{ opacity: 0, transform: 'scale(0.96)' }}
                      transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                      className="flex flex-col gap-2 rounded-sm bg-primary-container/60 border border-primary/35 px-3.5 py-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-on-primary-container inline-flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                          1 Clean Verified Ledger
                        </span>
                        <span className="font-mono text-primary tabular-nums">
                          {summary.totals.totalDebits} swipes
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-on-primary-container/85 tabular-nums">
                        {summary.stats.excludedSelfTransfersCount} self-transfers (-{formatINR(summary.stats.excludedSelfTransfersAmount)}) &amp; {summary.stats.duplicatesRemoved} dupes stripped
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <motion.div
                layout
                transition={SPRING_CRISP}
                className={cn(
                  'md:col-span-5 rounded-md p-4 flex flex-col justify-between gap-2',
                  utrView === 'merged'
                    ? 'bg-primary text-on-primary clay-highlight'
                    : 'bg-surface-container-high border border-outline-variant text-on-surface'
                )}
              >
                <span className="text-[11px] font-bold">
                  {utrView === 'merged' ? 'TRUE SPEND' : 'RAW VOLUME'}
                </span>
                <div className="font-display text-3xl font-extrabold tabular-nums">
                  <NumberFlow
                    value={Math.round(utrView === 'merged' ? summary.totals.trueSpend : summary.rawVolume)}
                    format={INR_FORMAT}
                    locales="en-IN"
                  />
                </div>
                <p className="text-[11px] font-semibold opacity-85 tabular-nums">
                  {utrView === 'merged'
                    ? `${sourceA} + ${sourceB} deduplicated`
                    : 'Before self-transfer & UTR netting'}
                </p>
              </motion.div>
            </div>
          </div>
        </motion.section>

        {/* Right 4 cols: Living Clay Stack + Real-Data Tooltip Heatmap */}
        <aside className="lg:col-span-4 flex flex-col gap-5">
          {/* Solar Yellow Micro-Spend Ticker Card with fine-pointer spring tilt */}
          <motion.article
            {...enterProps(0.05)}
            onMouseMove={handleYellowMove}
            onMouseLeave={resetYellowTilt}
            style={
              isFinePointer && !shouldReduceMotion
                ? { rotateX: tiltX, rotateY: tiltY, transformPerspective: 800 }
                : undefined
            }
            className={cn(
              clayCardVariants({ tone: 'yellow' }),
              'flex flex-col justify-between gap-4'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="w-10 h-10 rounded-full bg-on-secondary text-secondary flex items-center justify-center shrink-0">
                <Zap className="h-5 w-5" />
              </span>

              <div className="inline-flex rounded-full bg-on-secondary/12 p-0.5 text-[11px] font-bold">
                {(
                  [
                    { id: 'total', label: '₹ Total' },
                    { id: 'taps', label: 'Taps' },
                    { id: 'biryani', label: 'Biryani' },
                  ] as const
                ).map((tab) => {
                  const active = microMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMicroMode(tab.id)}
                      className={cn(
                        'relative px-2.5 py-1 rounded-full cursor-pointer transition-colors',
                        active ? 'text-secondary' : 'text-on-secondary/80'
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="micro-mode-pill"
                          transition={SPRING_CRISP}
                          className="absolute inset-0 rounded-full bg-on-secondary"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-sm font-semibold">
                {isSample ? 'Sample Micro-Spends < ₹100' : 'Micro-Spends Under ₹100'}
              </p>
              <div className="font-display text-[40px] leading-tight font-extrabold tracking-[-0.03em] tabular-nums">
                <NumberFlow
                  value={microValue}
                  format={microMode === 'total' ? INR_FORMAT : undefined}
                  locales="en-IN"
                />
                {microMode === 'taps' && <span className="text-xl ml-1.5">taps</span>}
                {microMode === 'biryani' && <span className="text-xl ml-1.5">plates</span>}
              </div>
              <p className="text-xs font-medium opacity-80 tabular-nums">
                Smallest swipe: ₹{Math.round(summary.totals.smallestSpend.amount)} ({summary.totals.smallestSpend.merchant})
              </p>
            </div>
          </motion.article>

          {/* Ice Cyan Live Client-Side Telemetry Card */}
          <motion.article
            {...enterProps(0.1)}
            className={cn(
              clayCardVariants({ tone: 'cyan' }),
              'flex flex-col justify-between gap-4'
            )}
          >
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-full bg-on-tertiary text-tertiary flex items-center justify-center">
                {isOnline ? <Lock className="h-5 w-5" /> : <WifiOff className="h-5 w-5" />}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide">
                <span className={cn('h-2 w-2 rounded-full', isOnline ? 'bg-on-tertiary' : 'bg-coral')} />
                {isOnline ? '0 BYTES SENT' : 'OFFLINE READY'}
              </span>
            </div>

            <div>
              <p className="text-sm font-semibold">Local-Only Pipeline</p>
              <p className="font-display text-[40px] leading-tight font-extrabold tracking-[-0.03em] tabular-nums">
                0 Bytes
              </p>
              <div className="mt-2 flex items-center gap-1.5 text-[11px] font-bold">
                <span className="rounded-full bg-on-tertiary/12 px-2.5 py-0.5">Parse</span>
                <span>→</span>
                <span className="rounded-full bg-on-tertiary/12 px-2.5 py-0.5">Dedupe</span>
                <span>→</span>
                <span className="rounded-full bg-on-tertiary text-tertiary px-2.5 py-0.5">15 Cards</span>
              </div>
            </div>
          </motion.article>

          {/* Dynamic 3x7 Mon-Sun Heatmap with instant Base UI Tooltips */}
          <motion.article
            {...enterProps(0.15)}
            className={cn(
              clayCardVariants({ tone: 'obsidian' }),
              'flex flex-col gap-4 flex-1 justify-between'
            )}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-on-surface">Swipe Heatmap</h2>
              <button
                type="button"
                onClick={onLaunchDemo}
                className="press-scale inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                15 Cards Ready <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <Tooltip.Provider delay={220}>
              <div className="grid grid-cols-7 gap-2" aria-label="Spending intensity by weekday and time of day">
                {summary.habits.weekdayHeatmap.flatMap((row, rIdx) =>
                  row.map((lvl, cIdx) => (
                    <Tooltip.Root key={`${rIdx}-${cIdx}`}>
                      <Tooltip.Trigger
                        aria-label={`${DAY_NAMES[cIdx]}, ${SLOT_NAMES[rIdx]}: ${HEATMAP_TIER_LABEL[lvl]}`}
                        className={cn(
                          'h-7 w-full rounded-sm cursor-default focus:outline-none focus-visible:ring-1 focus-visible:ring-primary',
                          HEATMAP_LEVEL_CLASSES[lvl] || HEATMAP_LEVEL_CLASSES[0]
                        )}
                      />
                      <Tooltip.Portal>
                        <Tooltip.Positioner sideOffset={6}>
                          <Tooltip.Popup className="base-tooltip z-50 rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 text-[11px] text-on-surface shadow-lg">
                            <p className="font-bold">{DAY_NAMES[cIdx]}</p>
                            <p className="text-on-surface-variant">
                              {SLOT_NAMES[rIdx]} • <span className="text-primary font-semibold">{HEATMAP_TIER_LABEL[lvl]}</span>
                            </p>
                          </Tooltip.Popup>
                        </Tooltip.Positioner>
                      </Tooltip.Portal>
                    </Tooltip.Root>
                  ))
                )}
              </div>
            </Tooltip.Provider>

            <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-medium text-on-surface-variant">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
          </motion.article>
        </aside>
      </div>

      {/* Row 2: Interactive 3-Card Story Fan Showcase */}
      <motion.section
        {...enterProps(0.2)}
        className="bg-surface-container border border-outline-variant rounded-xl p-6 sm:p-8 flex flex-col gap-6 overflow-hidden"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-on-surface">
              Click any card to jump inside the deck
            </h2>
            <p className="text-sm text-on-surface-variant mt-1">
              {isSample ? 'Live interactive preview using sample statements.' : 'Rendered directly from your uploaded statements.'} Every card exports at crisp 1080×1920 PNG.
            </p>
          </div>
          <button
            type="button"
            onClick={onLaunchDemo}
            className="press-scale inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline cursor-pointer"
          >
            Open all 15 cards <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-start md:justify-center gap-4 md:gap-6 overflow-x-auto py-4 px-2 clean-scroll">
          {FAN_INDICES.map(({ idx, rotate, offsetY }) => {
            const card = STITCH_CARDS[idx];
            return (
              <motion.button
                key={card.id}
                type="button"
                onClick={() => onOpenStoryCard(idx)}
                aria-label={`Open card ${idx + 1}: ${card.title}`}
                initial={false}
                animate={
                  shouldReduceMotion
                    ? undefined
                    : { transform: `translateY(${offsetY}px) rotate(${rotate}deg) scale(1)` }
                }
                whileHover={
                  isFinePointer && !shouldReduceMotion
                    ? { transform: 'translateY(-8px) rotate(0deg) scale(1.03)' }
                    : undefined
                }
                whileTap={{ transform: `translateY(${offsetY}px) rotate(${rotate}deg) scale(0.97)` }}
                transition={SPRING_CRISP}
                className="shrink-0 w-[210px] sm:w-[232px] aspect-[9/16] rounded-[18px] overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <StitchStoryCard
                  card={card}
                  summary={summary}
                  hideAmounts={false}
                  hideNames={false}
                  roastLevel="savage"
                />
              </motion.button>
            );
          })}
        </div>
      </motion.section>

      {/* Row 3: 1-Click Ingestion Lanes */}
      <motion.section
        {...enterProps(0.25)}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        {INGEST_LANES.map((lane) => {
          const Icon = lane.Icon;
          return (
            <button
              key={lane.id}
              type="button"
              onClick={onStartIngest}
              className="hover-card-lift press-scale text-left rounded-xl border border-outline-variant bg-surface-container p-5 flex flex-col justify-between gap-3 hover:border-primary cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className={cn('w-9 h-9 rounded-lg bg-surface-container-high flex items-center justify-center', lane.accent)}>
                  <Icon className="h-4 w-4" />
                </span>
                <ArrowRight className="h-4 w-4 text-on-surface-variant" />
              </div>
              <div>
                <p className="font-display text-sm font-bold text-on-surface">{lane.title}</p>
                <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">{lane.subtitle}</p>
              </div>
            </button>
          );
        })}
      </motion.section>
    </main>
  );
}
