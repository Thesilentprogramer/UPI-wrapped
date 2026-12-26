import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import NumberFlow from '@number-flow/react';
import {
  Layers,
  List,
  Plus,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { MerchantTag, WrappedSummary } from '../../types/wrapped';
import { formatINR, getInitials } from '../cards/formatters';

interface GuiltTaggerProps {
  summary: WrappedSummary;
  availableYears: string[];
  periodFilter: string;
  onPeriodFilterChange: (period: string) => void;
  selfTerms: string[];
  onAddSelfTerm: (term: string) => void;
  onRemoveSelfTerm: (term: string) => void;
  merchantTags: Record<string, MerchantTag>;
  onTagMerchant: (merchant: string, tag: MerchantTag) => void;
  onLaunchStories: () => void;
  onLaunchDashboard: () => void;
}

const BADGE_SWATCHES = [
  'bg-secondary text-on-secondary',
  'bg-coral text-on-coral',
  'bg-tertiary text-on-tertiary',
  'bg-violet text-on-violet',
  'bg-primary text-on-primary',
];

const TAG_META: Array<{ value: MerchantTag; label: string; keyHint: string; activeCls: string }> = [
  { value: 'Essential', label: 'Essential', keyHint: '1', activeCls: 'bg-primary text-on-primary' },
  { value: 'Lifestyle', label: 'Lifestyle', keyHint: '2', activeCls: 'bg-tertiary text-on-tertiary' },
  { value: 'Regret', label: 'Regret', keyHint: '3', activeCls: 'bg-coral text-on-coral' },
];

const INR_FORMAT = {
  style: 'currency' as const,
  currency: 'INR',
  maximumFractionDigits: 0,
};

export function GuiltTagger({
  summary,
  availableYears,
  periodFilter,
  onPeriodFilterChange,
  selfTerms,
  onAddSelfTerm,
  onRemoveSelfTerm,
  merchantTags,
  onTagMerchant,
  onLaunchStories,
  onLaunchDashboard,
}: GuiltTaggerProps) {
  const shouldReduceMotion = useReducedMotion();
  const [termInput, setTermInput] = useState('');
  const [tagMode, setTagMode] = useState<'list' | 'deck'>('list');
  const [deckIdx, setDeckIdx] = useState(0);

  const merchants = summary.topMerchants.slice(0, 12);
  const currentMerchant = merchants[deckIdx] || merchants[0];
  const essPct = Math.round(summary.guiltBreakdown.essentialPct);
  const lifePct = Math.round(summary.guiltBreakdown.lifestylePct);
  const regPct = Math.max(0, 100 - essPct - lifePct);

  const handleDeckTag = (tag: MerchantTag) => {
    if (!currentMerchant) return;
    onTagMerchant(currentMerchant.cleanName, tag);
    if (deckIdx < merchants.length - 1) setDeckIdx((i) => i + 1);
  };

  useEffect(() => {
    if (tagMode !== 'deck' || !currentMerchant) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === '1') handleDeckTag('Essential');
      else if (e.key === '2') handleDeckTag('Lifestyle');
      else if (e.key === '3') handleDeckTag('Regret');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl sm:text-[32px] font-extrabold tracking-[-0.02em] text-on-surface">
            15-Second Cleanup &amp; Guilt Tagger
          </h1>
          <p className="text-sm text-on-surface-variant">
            Confirm self-transfers so your spend isn’t inflated, then tag top merchants to calibrate your Guilt Index card.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={periodFilter}
            onChange={(e) => onPeriodFilterChange(e.target.value)}
            aria-label="Filter period"
            className="rounded-full border border-outline-variant bg-surface-container px-3.5 py-2.5 text-xs font-semibold text-on-surface focus:border-primary focus:outline-none"
          >
            <option value="ALL">All Time</option>
            <option value="LAST_12M">Last 12M</option>
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>{yr}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={onLaunchStories}
            className="press-scale inline-flex items-center gap-2 bg-primary text-on-primary font-bold text-sm px-5 py-3 rounded-full"
          >
            <Sparkles className="h-4 w-4" />
            Generate 15 Story Cards
          </button>
        </div>
      </section>

      {/* Two-column Symmetrical Bento matching Stitch GuiltTagger.html */}
      <main className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 5 cols: Self-Transfers + Clay True Spend Callout */}
        <section className="lg:col-span-5 bg-surface-container border border-outline-variant rounded-[24px] p-6 flex flex-col gap-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-on-surface">
                Detected Self-Transfers
              </h2>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Exclude money moved between your own accounts
              </p>
            </div>
            <span className="rounded-full bg-secondary text-on-secondary px-3 py-1 font-mono text-xs font-bold tabular-nums shrink-0">
              <NumberFlow
                value={Math.round(summary.stats.excludedSelfTransfersAmount)}
                format={INR_FORMAT}
                locales="en-IN"
              />
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="bg-surface-container-low border border-outline-variant rounded-[14px] p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-on-surface">Own Account Transfers</p>
                <p className="text-xs text-on-surface-variant tabular-nums">
                  {summary.stats.excludedSelfTransfersCount} transfers auto-stripped
                </p>
              </div>
              <span className="font-mono text-xs text-secondary tabular-nums">
                -{formatINR(summary.stats.excludedSelfTransfersAmount)}
              </span>
            </div>

            <div className="bg-surface-container-low border border-outline-variant rounded-[14px] p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-on-surface">UTR Duplicate Rows</p>
                <p className="text-xs text-on-surface-variant tabular-nums">
                  Cross-file overlaps merged cleanly
                </p>
              </div>
              <span className="font-mono text-xs text-primary tabular-nums">
                {summary.stats.duplicatesRemoved} merged
              </span>
            </div>
          </div>

          {/* Add custom self-transfer name/VPA */}
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (termInput.trim().length >= 2) {
                onAddSelfTerm(termInput.trim());
                setTermInput('');
              }
            }}
          >
            <input
              type="text"
              value={termInput}
              onChange={(e) => setTermInput(e.target.value)}
              placeholder="Add own name or UPI ID"
              className="flex-1 rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-2 text-xs text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              className="press-scale inline-flex items-center gap-1 rounded-full bg-surface-container-high border border-outline-variant px-3.5 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-highest"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </form>

          {selfTerms.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selfTerms.map((term) => (
                <span
                  key={term}
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-3 py-1 font-mono text-[11px] text-on-surface"
                >
                  {term}
                  <button
                    type="button"
                    onClick={() => onRemoveSelfTerm(term)}
                    className="text-on-surface-variant hover:text-coral"
                    aria-label={`Remove ${term}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Live Guilt Mix */}
          <div className="bg-surface-container-low border border-outline-variant rounded-[14px] p-4 space-y-2">
            <div className="flex justify-between text-[11px] font-mono tabular-nums">
              <span className="text-primary">Need {essPct}%</span>
              <span className="text-tertiary">Want {lifePct}%</span>
              <span className="text-coral">Regret {regPct}%</span>
            </div>
            <div className="relative flex h-2.5 w-full overflow-hidden rounded-full bg-coral">
              <div
                style={{
                  transform: `scaleX(${Math.min(1, Math.max(0, (essPct + lifePct) / 100))})`,
                  transformOrigin: 'left center',
                }}
                className="absolute inset-0 bg-tertiary transition-transform duration-200 ease-[var(--ease-out)]"
              />
              <div
                style={{
                  transform: `scaleX(${Math.min(1, Math.max(0, essPct / 100))})`,
                  transformOrigin: 'left center',
                }}
                className="absolute inset-0 bg-primary transition-transform duration-200 ease-[var(--ease-out)]"
              />
            </div>
          </div>

          {/* Solar Yellow Clay True Spend Callout */}
          <div className="mt-auto bg-secondary text-on-secondary rounded-[16px] p-5 flex items-center justify-between gap-3 clay-highlight">
            <div>
              <p className="text-[11px] font-bold tracking-wide">ADJUSTED TRUE SPEND</p>
              <p className="font-display text-3xl font-extrabold tabular-nums">
                <NumberFlow
                  value={Math.round(summary.totals.trueSpend)}
                  format={INR_FORMAT}
                  locales="en-IN"
                />
              </p>
            </div>
            <ShieldCheck className="h-7 w-7 shrink-0" />
          </div>
        </section>

        {/* Right 7 cols: Top Merchants Guilt Tagger */}
        <section className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-[24px] p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-on-surface">
                Tag Your Top Merchants
              </h2>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Tap Essential, Lifestyle, or Regret to calibrate your roast
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-full bg-surface-container-low border border-outline-variant p-0.5">
                {(
                  [
                    { id: 'list', label: 'List', Icon: List },
                    { id: 'deck', label: 'Fast-Tap', Icon: Layers },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = tagMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTagMode(id)}
                      className={`relative press-scale inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                        active ? 'text-on-pill-active' : 'text-on-surface-variant'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="tagger-mode-pill"
                          transition={
                            shouldReduceMotion
                              ? { duration: 0.1 }
                              : { type: 'spring', bounce: 0, duration: 0.3 }
                          }
                          className="absolute inset-0 rounded-full bg-pill-active"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10">{label}</span>
                    </button>
                  );
                })}
              </div>
              <span className="rounded-full bg-primary-container text-on-primary-container px-3 py-1 text-xs font-semibold tabular-nums">
                {Object.keys(merchantTags).length} / {merchants.length}
              </span>
            </div>
          </div>

          {tagMode === 'deck' && currentMerchant ? (
            <div className="flex flex-col gap-5 my-auto py-4">
              <p className="text-center font-mono text-xs text-on-surface-variant tabular-nums">
                {deckIdx + 1} / {merchants.length} • Press 1, 2, or 3 on keyboard
              </p>
              <div className="rounded-[20px] bg-surface-container-low border border-outline-variant p-8 text-center space-y-2">
                <span className={`mx-auto w-12 h-12 rounded-xl flex items-center justify-center font-display text-lg font-bold ${BADGE_SWATCHES[deckIdx % BADGE_SWATCHES.length]}`}>
                  {getInitials(currentMerchant.cleanName)}
                </span>
                <p className="text-xs font-semibold text-primary pt-1">{currentMerchant.category}</p>
                <h3 className="font-display text-3xl font-extrabold text-on-surface">
                  {currentMerchant.cleanName}
                </h3>
                <p className="font-mono text-sm text-on-surface-variant tabular-nums">
                  {currentMerchant.count} swipes • {formatINR(currentMerchant.amount)}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {TAG_META.map((opt) => {
                  const selected =
                    (merchantTags[currentMerchant.cleanName] || currentMerchant.defaultTag) === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleDeckTag(opt.value)}
                      className={`press-scale rounded-full py-3 text-sm font-bold ${
                        selected ? opt.activeCls : 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest'
                      }`}
                    >
                      {opt.label} [{opt.keyHint}]
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5 max-h-[500px] overflow-y-auto clean-scroll pr-1">
              {merchants.map((m, idx) => {
                const currentTag = merchantTags[m.cleanName] || m.defaultTag;
                return (
                  <div
                    key={m.cleanName}
                    className="bg-surface-container-low border border-outline-variant rounded-[14px] p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-10 h-10 shrink-0 rounded-[10px] font-display text-sm font-bold flex items-center justify-center ${
                          BADGE_SWATCHES[idx % BADGE_SWATCHES.length]
                        }`}
                      >
                        {getInitials(m.cleanName)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-on-surface truncate">{m.cleanName}</p>
                        <p className="font-mono text-xs text-on-surface-variant tabular-nums">
                          {m.count} swipes • {formatINR(m.amount)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {TAG_META.map((opt) => {
                        const active = currentTag === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => onTagMerchant(m.cleanName, opt.value)}
                            className={`press-scale rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                              active
                                ? opt.activeCls
                                : 'bg-surface-container-high text-on-surface-variant hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={onLaunchDashboard}
              className="press-scale rounded-full border border-outline-variant bg-surface-container-high px-4 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-highest"
            >
              Open Full Ledger Breakdown
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
