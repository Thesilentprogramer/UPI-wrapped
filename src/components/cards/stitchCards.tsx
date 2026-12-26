import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import NumberFlow from '@number-flow/react';
import {
  Award,
  BarChart3,
  Brain,
  Calendar,
  Car,
  Coffee,
  CreditCard,
  Flame,
  Moon,
  Receipt,
  ShoppingBag,
  TrendingDown,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import type { WrappedSummary } from '../../types/wrapped';
import { CardFrame } from './CardFrame';
import { displayAmount, formatINR, formatINRCompact, formatShortDate, maskName } from './formatters';
import { BrandBadge, CATEGORY_EMOJI } from './brandLogos';
import { CardDecor, CardSpotArt } from './cardArt';
import { CloseCircle } from './CloseCircle';
import { MemePanel, getMemeScene } from './memeScene';
import { ROLE_LABELS } from '../../engine/closeCircle';
import { getMemeForCard } from '../../engine/memeEngine';
import { getSpendingAnthem } from '../../engine/soundtrackEngine';

export type RoastLevel = 'gentle' | 'savage';

export interface StitchCardProps {
  summary: WrappedSummary;
  hideAmounts: boolean;
  hideNames: boolean;
  roastLevel: RoastLevel;
  fixedSize?: boolean;
  /** Fired by cards with in-card gestures so the player can pause autoplay. */
  onInspectChange?: (inspecting: boolean) => void;
}

/** Passed to renderVisual by cards whose visual can be explored in place. */
export interface CardVisualContext {
  interactive: boolean;
  onInspectChange?: (inspecting: boolean) => void;
}

export interface StitchCardDefinition {
  id: string;
  pillLabel: string;
  title: string;
  badgeText: string;
  surfaceTone: 'dark' | 'light';
  posterBg: string;
  posterFg: string;
  mutedFg: string;
  ruleColor: string;
  accentHex: string;
  // Legacy alias tokens kept for peek card / carousel compatibility
  bgHex: string;
  fgHex: string;
  meshBg: string;
  glowClass: string;
  Icon: typeof Wallet;
  kicker: string;
  getKicker?: (s: WrappedSummary) => string;
  getMetric: (s: WrappedSummary, hideAmounts: boolean, hideNames: boolean) => string;
  renderHeroMetric?: (s: WrappedSummary, hideAmounts: boolean, hideNames: boolean) => ReactNode;
  getSub: (s: WrappedSummary, hideAmounts: boolean, hideNames: boolean) => string;
  renderBgArt?: (s: WrappedSummary) => ReactNode;
  /** Hide the corner sticker when the data visual needs the room. */
  hideSpotArt?: boolean;
  renderVisual: (
    s: WrappedSummary,
    hideAmounts: boolean,
    hideNames: boolean,
    animate?: boolean,
    ctx?: CardVisualContext
  ) => ReactNode;
  /** The card handles its own taps, so the player yields its tap zones. */
  interactive?: boolean;
  getGentle: (s: WrappedSummary, opts: { hideAmounts: boolean; hideNames: boolean }) => string;
  getSavage: (s: WrappedSummary, opts: { hideAmounts: boolean; hideNames: boolean }) => string;
}

// Motion tokens (Emil Kowalski design-eng): strong ease-out, UI motion ≤ 300ms,
// springs only for "pop" moments, non-uniform stagger, enter from opacity 0.
const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const BAR = { duration: 0.28, ease: EASE_OUT };
const FADE = { duration: 0.22, ease: EASE_OUT };
const POP = { type: 'spring' as const, duration: 0.5, bounce: 0.2 };
/** 35ms steps that tighten as the list grows, capped so long grids never drag. */
const stagger = (i: number, step = 0.035, cap = 0.3) => Math.min(i * step * (1 - Math.min(i, 40) * 0.008), cap);
const INR_NF = { style: 'currency' as const, currency: 'INR', maximumFractionDigits: 0 };

function StatPair({
  left,
  right,
  labelColor,
  ruleColor,
}: {
  left: { label: string; value: ReactNode; color?: string };
  right: { label: string; value: ReactNode; color?: string };
  labelColor: string;
  ruleColor: string;
}) {
  return (
    <div style={{ borderColor: ruleColor }} className="grid grid-cols-2 gap-4 border-t pt-3">
      {[left, right].map((s, i) => (
        <div key={s.label} className={i === 1 ? 'text-right' : ''}>
          <span style={{ color: labelColor }} className="card-label block">
            {s.label}
          </span>
          <span style={{ color: s.color }} className="font-display text-xl font-extrabold tabular-nums leading-tight">
            {s.value}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Smooth monotone-ish path through points (Catmull-Rom → Bézier, open). */
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0].x},${pts[0].y}`;
  let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

function ReceiptTeeth({ paper, count = 18 }: { paper: string; count?: number }) {
  const step = 300 / count;
  const pts: string[] = [];
  for (let i = 0; i < count; i++) {
    const x1 = i * step;
    const mid = x1 + step / 2;
    const x2 = x1 + step;
    pts.push(`${x1},0 ${mid},8 ${x2},0`);
  }
  return (
    <svg viewBox="0 0 300 9" preserveAspectRatio="none" className="block w-full h-[9px] -mt-[1px]" aria-hidden="true">
      <polygon points={pts.join(' ')} fill={paper} />
    </svg>
  );
}

function EqBars({ color, animate }: { color: string; animate: boolean }) {
  const heights = [0.45, 0.9, 0.65, 1.0, 0.5];
  return (
    <div className="flex items-end gap-[2px] h-4 shrink-0" aria-hidden="true">
      {heights.map((h, i) =>
        animate ? (
          <motion.span
            key={i}
            style={{ backgroundColor: color, transformOrigin: 'bottom center' }}
            className="w-[3px] h-full rounded-full"
            animate={{ scaleY: [0.35, h, 0.4] }}
            transition={{
              repeat: Infinity,
              duration: 0.85 + i * 0.11,
              ease: 'easeInOut',
              delay: i * 0.08,
            }}
          />
        ) : (
          <span
            key={i}
            style={{
              backgroundColor: color,
              transform: `scaleY(${h})`,
              transformOrigin: 'bottom center',
            }}
            className="w-[3px] h-full rounded-full"
          />
        )
      )}
    </div>
  );
}

export const STITCH_CARDS: StitchCardDefinition[] = [
  // 01 DEEP EMERALD INK — Bold dot-matrix poster + flying rupee art
  {
    id: '01-hook',
    pillLabel: '01 Hook',
    title: 'The Big Hook',
    badgeText: '01 / 15',
    surfaceTone: 'dark',
    posterBg: '#0F2E24',
    posterFg: '#F7F5F0',
    mutedFg: 'rgba(247,245,240,0.68)',
    ruleColor: 'rgba(247,245,240,0.16)',
    accentHex: '#C8FF2E',
    bgHex: '#0F2E24',
    fgHex: '#F7F5F0',
    meshBg: '#0F2E24',
    glowClass: 'bg-primary/14',
    Icon: Wallet,
    kicker: 'money out',
    getMetric: (s, hide) => (hide ? `${s.totals.totalDebits} swipes` : formatINR(s.totals.trueSpend)),
    renderHeroMetric: (s, hide) =>
      hide ? `${s.totals.totalDebits} swipes` : <NumberFlow value={Math.round(s.totals.trueSpend)} locales="en-IN" format={INR_NF} />,
    getSub: (s, hide) =>
      hide
        ? `${s.totals.activeDays} active days • ${s.stats.excludedSelfTransfersCount} self-transfers removed`
        : `${Math.round(s.totals.trueSpend / 15).toLocaleString('en-IN')} cutting chais at ₹15 • ${formatINRCompact(s.stats.excludedSelfTransfersAmount)} self stripped`,
    renderVisual: (s, hide, _hideNames, animate = true) => {
      const totalDots = 108;
      const ratio = s.rawVolume > 0 ? s.totals.trueSpend / s.rawVolume : 1;
      const filled = Math.min(totalDots, Math.max(12, Math.round(ratio * totalDots)));
      return (
        <div className="flex flex-col gap-5">
          <div className="grid gap-[5px]" style={{ gridTemplateColumns: 'repeat(18, minmax(0, 1fr))' }}>
            {Array.from({ length: totalDots }).map((_, i) => {
              const active = i < filled;
              return animate ? (
                <motion.span
                  key={i}
                  initial={{ opacity: 0, transform: 'scale(0.6)' }}
                  animate={{ opacity: 1, transform: 'scale(1)' }}
                  transition={{ ...FADE, delay: Math.min((i % 18) * 0.012 + Math.floor(i / 18) * 0.03, 0.3) }}
                  style={{ backgroundColor: active ? '#C8FF2E' : 'rgba(247,245,240,0.14)' }}
                  className="aspect-square rounded-full"
                />
              ) : (
                <span
                  key={i}
                  style={{ backgroundColor: active ? '#C8FF2E' : 'rgba(247,245,240,0.14)' }}
                  className="aspect-square rounded-full"
                />
              );
            })}
          </div>
          <StatPair
            labelColor="rgba(247,245,240,0.5)"
            ruleColor="rgba(247,245,240,0.14)"
            left={{ label: 'Daily average', value: hide ? '•••' : formatINR(s.totals.avgDailySpend), color: '#F7F5F0' }}
            right={{ label: 'Money in', value: hide ? '•••' : formatINRCompact(s.totals.totalInflow), color: '#C8FF2E' }}
          />
        </div>
      );
    },
    getGentle: () => 'Stripping self-transfers gave you an honest look at what actually left your pocket.',
    getSavage: (s, { hideAmounts: hide }) =>
      s.stats.excludedSelfTransfersCount > 0
        ? `You shuffled ${hide ? 'your own cash' : formatINRCompact(s.stats.excludedSelfTransfersAmount)} between your own accounts just to feel rich for 4 seconds.`
        : 'Every single rupee counted — no self-transfers to hide behind.',
  },

  // 02 WARM PAPER CREAM — 7×5 editorial gold coin matrix
  {
    id: '02-micro',
    pillLabel: '02 ₹20 Micro',
    title: 'Death by ₹20',
    badgeText: '02 / 15',
    surfaceTone: 'light',
    posterBg: '#F5EFE4',
    posterFg: '#141413',
    mutedFg: 'rgba(20,20,19,0.62)',
    ruleColor: 'rgba(20,20,19,0.14)',
    accentHex: '#B45309',
    bgHex: '#F5EFE4',
    fgHex: '#141413',
    meshBg: '#F5EFE4',
    glowClass: 'bg-secondary/18',
    Icon: Coffee,
    kicker: 'under ₹100',
    getMetric: (s) => `${s.totals.microSpendCount} taps`,
    renderHeroMetric: (s) => (
      <span className="inline-flex items-baseline gap-2">
        <NumberFlow value={s.totals.microSpendCount} locales="en-IN" />
        <span className="text-2xl font-bold opacity-55 tracking-tight">taps</span>
      </span>
    ),
    getSub: (s, hide) =>
      hide
        ? 'Chai, auto, parking, and that one samosa.'
        : `Together they came to ${formatINR(s.totals.microSpendTotal)}.`,
    renderVisual: (s, hide, _hideNames, animate = true) => {
      const coinCount = 35;
      const litCoins = Math.min(coinCount, Math.max(6, Math.round((s.totals.microSpendCount / 180) * coinCount)));
      return (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-7 gap-2.5 justify-items-center py-1">
            {Array.from({ length: coinCount }).map((_, i) => {
              const lit = i < litCoins;
              const style = lit
                ? {
                    background: 'radial-gradient(circle at 30% 26%, #FEF08A 0%, #EAB308 55%, #A16207 100%)',
                    boxShadow: 'inset 0 -2px 2px rgba(113,63,18,0.45)',
                  }
                : { backgroundColor: 'rgba(20,20,19,0.08)' };
              return animate ? (
                <motion.span
                  key={i}
                  initial={{ opacity: 0, transform: 'scale(0.9) translateY(4px)' }}
                  animate={{ opacity: 1, transform: 'scale(1) translateY(0px)' }}
                  transition={{ ...FADE, delay: (i % 7) * 0.02 + Math.floor(i / 7) * 0.045 }}
                  style={style}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-black text-[#422006]"
                >
                  {lit ? '₹' : ''}
                </motion.span>
              ) : (
                <span
                  key={i}
                  style={style}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-black text-[#422006]"
                >
                  {lit ? '₹' : ''}
                </span>
              );
            })}
          </div>
          <div className="flex items-center justify-between border-t border-black/12 pt-2.5 text-[#141413]/65">
            <span className="card-label">Chai · auto · samosa</span>
            <span className="font-bold text-[#92400E] tabular-nums">
              {hide ? 'masked' : `min ${formatINR(s.totals.smallestSpend.amount)}`}
            </span>
          </div>
        </div>
      );
    },
    getGentle: () => 'Small everyday comforts quietly make up the rhythm of cashless life.',
    getSavage: (s, { hideAmounts: hide }) => {
      const total = s.totals.microSpendTotal;
      if (hide) return 'No big bill hurt you — death by a thousand innocent ₹20 QR scans.';
      if (total < 2000) return `Just ${formatINR(total)} in tiny taps — surprisingly disciplined for someone with UPI on speed dial.`;
      if (total < 6000) return `No big bill hurt you — ${formatINR(total)} in samosas, chai & autos quietly ate a weekend getaway.`;
      return `You did not go broke from rent. You funded a whole Goa trip in innocent ${formatINR(total)} tap-by-tap doses.`;
    },
  },

  // 03 SIGNAL VERMILION — Tilted crisp paper receipt with matching serrated teeth
  {
    id: '03-flex',
    pillLabel: '03 Big Flex',
    title: 'Biggest Flex',
    badgeText: '03 / 15',
    surfaceTone: 'dark',
    posterBg: '#E04324',
    posterFg: '#FAF6EE',
    mutedFg: 'rgba(250,246,238,0.78)',
    ruleColor: 'rgba(250,246,238,0.22)',
    accentHex: '#141413',
    bgHex: '#E04324',
    fgHex: '#FAF6EE',
    meshBg: '#E04324',
    glowClass: 'bg-coral/22',
    Icon: Receipt,
    kicker: 'biggest single buy',
    getMetric: (s, hide) => (hide ? 'Masked flex' : formatINR(s.habits.biggestSingleSpend.amount)),
    renderHeroMetric: (s, hide) =>
      hide ? 'Masked flex' : <NumberFlow value={Math.round(s.habits.biggestSingleSpend.amount)} locales="en-IN" format={INR_NF} />,
    getSub: (s, _hide, hideNames) =>
      `${hideNames ? 'Top Merchant' : s.habits.biggestSingleSpend.merchant} on ${formatShortDate(s.habits.biggestSingleSpend.date)}`,
    renderVisual: (s, hide, hideNames, animate = true) => {
      const merchant = hideNames ? 'Top Merchant' : s.habits.biggestSingleSpend.merchant;
      const receipt = (
        <div className="mx-auto w-[94%] -rotate-2 drop-shadow-[0_18px_22px_rgba(80,10,0,0.32)]">
          <div className="rounded-t-[3px] bg-[#FAF8F4] px-5 pt-4 pb-3.5 text-[#141413]">
            <div className="flex items-center gap-2.5 pb-3 border-b border-dashed border-black/15">
              <BrandBadge name={s.habits.biggestSingleSpend.merchant} size={28} />
              <div className="min-w-0">
                <span className="card-label block text-black/45">Paid to</span>
                <span className="block text-base font-extrabold leading-tight truncate">{merchant}</span>
              </div>
            </div>
            <p className="mt-3.5 font-display text-[36px] leading-none font-extrabold text-[#C93619] tracking-[-0.04em] tabular-nums">
              {hide ? '₹ •••••' : formatINR(s.habits.biggestSingleSpend.amount)}
            </p>
            <div className="mt-3.5 flex items-center justify-between text-[9.5px] font-mono text-black/55 tabular-nums">
              <span>{formatShortDate(s.habits.biggestSingleSpend.date)}</span>
              <span>{s.habits.biggestSingleSpend.utr ? `UTR ••${s.habits.biggestSingleSpend.utr.slice(-4)}` : 'VERIFIED'}</span>
            </div>
          </div>
          <ReceiptTeeth paper="#FAF8F4" count={20} />
        </div>
      );
      return animate ? (
        <motion.div
          initial={{ opacity: 0, transform: 'translateY(16px) rotate(2deg) scale(0.96)' }}
          animate={{ opacity: 1, transform: 'translateY(0px) rotate(0deg) scale(1)' }}
          transition={POP}
          className="py-2"
        >
          {receipt}
        </motion.div>
      ) : (
        <div className="py-2">{receipt}</div>
      );
    },
    getGentle: () => 'Sometimes one big purchase saves time, money, or joy all year long.',
    getSavage: () => 'No EMI, no hesitation — just raw UPI confidence and a brief heartbeat pause.',
  },

  // 04 ELECTRIC COBALT — Sharp 12-month Swiss vertical bars
  {
    id: '04-monthly',
    pillLabel: '04 Monthly',
    title: 'Rollercoaster',
    badgeText: '04 / 15',
    surfaceTone: 'dark',
    posterBg: '#1847F0',
    posterFg: '#FFFFFF',
    mutedFg: 'rgba(255,255,255,0.72)',
    ruleColor: 'rgba(255,255,255,0.2)',
    accentHex: '#C8FF2E',
    bgHex: '#1847F0',
    fgHex: '#FFFFFF',
    meshBg: '#1847F0',
    glowClass: 'bg-tertiary/18',
    Icon: BarChart3,
    kicker: 'month by month',
    getMetric: (s) => s.velocity.busiestMonth.label,
    getSub: (s, hide) =>
      hide
        ? `${s.velocity.busiestMonth.count} debits in your busiest month`
        : `${formatINRCompact(s.velocity.busiestMonth.spend)} peak — quietest was ${s.velocity.quietestMonth.label}`,
    renderVisual: (s, hide, _hideNames, animate = true) => {
      const months = s.monthlyTrend.slice(-12);
      const W = 312;
      const H = 150;
      const top = 30;
      const bottom = H - 6;
      const maxVal = Math.max(...months.map((m) => m.spend), 1);
      const step = months.length > 1 ? (W - 16) / (months.length - 1) : 0;
      const pts = months.map((m, i) => ({
        x: months.length > 1 ? 8 + i * step : W / 2,
        y: bottom - (m.spend / maxVal) * (bottom - top),
        m,
      }));
      const line = smoothPath(pts);
      const area = pts.length > 1 ? `${line} L${pts[pts.length - 1].x},${H} L${pts[0].x},${H} Z` : '';
      const peak = pts.find((p) => p.m.label === s.velocity.busiestMonth.label) ?? pts[0];
      const quiet = pts.find((p) => p.m.label === s.velocity.quietestMonth.label);
      const labelX = peak ? Math.min(W - 30, Math.max(30, peak.x)) : 0;
      return (
        <div className="flex flex-col gap-2 pt-2">
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} className="overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id="monthly-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#C8FF2E" stopOpacity={0.42} />
                <stop offset="100%" stopColor="#C8FF2E" stopOpacity={0} />
              </linearGradient>
            </defs>
            {[0.33, 0.66].map((t) => (
              <line key={t} x1={0} x2={W} y1={top + (bottom - top) * t} y2={top + (bottom - top) * t} stroke="rgba(255,255,255,0.12)" strokeDasharray="2 5" />
            ))}
            <line x1={0} x2={W} y1={H} y2={H} stroke="rgba(255,255,255,0.25)" />
            {area &&
              (animate ? (
                <motion.path d={area} fill="url(#monthly-fill)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ ...FADE, delay: 0.25 }} />
              ) : (
                <path d={area} fill="url(#monthly-fill)" />
              ))}
            {animate ? (
              <motion.path
                d={line}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={2.5}
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.55, ease: EASE_OUT }}
              />
            ) : (
              <path d={line} fill="none" stroke="#FFFFFF" strokeWidth={2.5} strokeLinecap="round" />
            )}
            {quiet && quiet !== peak && (
              <circle cx={quiet.x} cy={quiet.y} r={4.5} fill="#1847F0" stroke="#FFFFFF" strokeWidth={2} />
            )}
            {peak && (
              <g>
                <line x1={peak.x} x2={peak.x} y1={peak.y} y2={H} stroke="#C8FF2E" strokeOpacity={0.6} strokeDasharray="2 3" />
                <circle cx={peak.x} cy={peak.y} r={9} fill="#C8FF2E" fillOpacity={0.25} />
                <circle cx={peak.x} cy={peak.y} r={5} fill="#C8FF2E" />
                <text x={labelX} y={peak.y - 14} textAnchor="middle" fontSize={11} fontWeight={800} fill="#C8FF2E" className="font-mono">
                  {hide ? 'PEAK' : formatINRCompact(peak.m.spend)}
                </text>
              </g>
            )}
          </svg>
          <div className="flex items-center justify-between text-white/65">
            {months.filter((_, i) => i === 0 || i === Math.floor(months.length / 2) || i === months.length - 1).map((m) => (
              <span key={m.monthKey} className="card-label">{m.label}</span>
            ))}
          </div>
          <div className="flex items-center gap-4 text-[10px] font-mono text-white/70">
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#C8FF2E]" /> peak</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full border-2 border-white" /> quietest · {s.velocity.quietestMonth.label}</span>
          </div>
        </div>
      );
    },
    getGentle: () => 'Every year has seasons of higher spending — seeing them clearly puts you in control.',
    getSavage: (s) => `Whatever happened in ${s.velocity.busiestMonth.label}, your debit card still hasn’t emotionally recovered.`,
  },

  // 05 ACID LIME — Authentic Kapwing Spotify "Top 5 Artists" Ranked Poster!
  {
    id: '05-top5',
    pillLabel: '05 Top 5',
    title: 'Top 5 Merchants',
    badgeText: '05 / 15',
    surfaceTone: 'light',
    posterBg: '#C8FF2E',
    posterFg: '#101210',
    mutedFg: 'rgba(16,18,16,0.68)',
    ruleColor: 'rgba(16,18,16,0.16)',
    accentHex: '#101210',
    bgHex: '#C8FF2E',
    fgHex: '#101210',
    meshBg: '#C8FF2E',
    glowClass: 'bg-primary/20',
    Icon: Trophy,
    kicker: 'top merchants',
    getMetric: (s, _hide, hideNames) => (hideNames ? '#1 Merchant' : s.topMerchants[0]?.cleanName || 'Top Spot'),
    getSub: (s, hide) => {
      const top = s.topMerchants[0];
      if (!top) return 'Upload statements to rank your merchants';
      return `${top.count} payments • ${displayAmount(top.amount, hide, { sharePct: top.sharePct })}`;
    },
    renderVisual: (s, hide, hideNames) => {
      const rows = s.topMerchants.slice(0, 5);
      return (
        <div className="flex flex-col border-t border-[#101210]/18">
          {rows.map((m, i) => (
            <div
              key={m.cleanName}
              className="flex items-center gap-3 py-2.5 border-b border-[#101210]/14 last:border-b-0"
            >
              <span className="font-display text-xl font-black w-5 text-[#101210]/55 tabular-nums leading-none">
                {i + 1}
              </span>
              <BrandBadge name={m.cleanName} category={m.category} size={26} />
              <div className="flex-1 min-w-0">
                <span className="block text-[13px] font-extrabold text-[#101210] truncate leading-tight">
                  {hideNames ? `Merchant ${i + 1}` : m.cleanName}
                </span>
                <span className="block text-[10px] font-mono text-[#101210]/60">
                  {m.count} orders
                </span>
              </div>
              <span className="font-mono text-xs font-bold text-[#101210] shrink-0 tabular-nums">
                {hide ? `${Math.round(m.sharePct)}%` : formatINRCompact(m.amount)}
              </span>
            </div>
          ))}
        </div>
      );
    },
    getGentle: () => 'Your top 5 spots reflect what made your daily routine easier.',
    getSavage: () => 'You deserve equity, a board seat, and at least one festival hamper from your #1 merchant.',
  },

  // 06 DEEP PETROL TEAL — VS Donut Sticker + Clean Rivalry Bars
  {
    id: '06-rivalry',
    pillLabel: '06 Wars',
    title: 'Quick-Com & Food Wars',
    badgeText: '06 / 15',
    surfaceTone: 'dark',
    posterBg: '#113745',
    posterFg: '#F9F6F0',
    mutedFg: 'rgba(249,246,240,0.68)',
    ruleColor: 'rgba(249,246,240,0.16)',
    accentHex: '#FC8019',
    bgHex: '#113745',
    fgHex: '#F9F6F0',
    meshBg: '#113745',
    glowClass: 'bg-coral/16',
    Icon: ShoppingBag,
    kicker: 'food wars',
    getKicker: (s) => s.rivalry.title.toLowerCase(),
    getMetric: (s) => `${s.rivalry.combinedCount} orders`,
    renderHeroMetric: (s) => (
      <span className="inline-flex items-baseline gap-2">
        <NumberFlow value={s.rivalry.combinedCount} locales="en-IN" />
        <span className="text-xl font-bold text-white/60 tracking-tight">orders</span>
      </span>
    ),
    getSub: (s, hide) => `${s.rivalry.cadenceText} • ${hide ? 'total masked' : formatINRCompact(s.rivalry.combinedAmount)}`,
    renderVisual: (s, hide, _hideNames, animate = true) => {
      const total = Math.max(1, s.rivalry.leftAmount + s.rivalry.rightAmount);
      const leftPct = Math.round((s.rivalry.leftAmount / total) * 100);
      const rightPct = 100 - leftPct;
      return (
        <div className="flex flex-col gap-5 border-t border-white/14 pt-5">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-bold text-white">
              <span className="inline-flex items-center gap-2">
                <BrandBadge name={s.rivalry.leftName} size={22} />
                {s.rivalry.leftName}
              </span>
              <span className="font-mono text-[11px] text-white/75 tabular-nums">
                {hide ? `${leftPct}%` : `${s.rivalry.leftCount} • ${formatINRCompact(s.rivalry.leftAmount)}`}
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-white/10 overflow-hidden">
              {animate ? (
                <motion.div
                  initial={{ transform: 'scaleX(0)' }}
                  animate={{ transform: 'scaleX(1)' }}
                  transition={{ ...BAR, duration: 0.4 }}
                  style={{ width: `${leftPct}%`, transformOrigin: 'left center', backgroundColor: '#FC8019' }}
                  className="h-full rounded-full"
                />
              ) : (
                <div style={{ width: `${leftPct}%`, backgroundColor: '#FC8019' }} className="h-full rounded-full" />
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-bold text-white">
              <span className="inline-flex items-center gap-2">
                <BrandBadge name={s.rivalry.rightName} size={22} />
                {s.rivalry.rightName}
              </span>
              <span className="font-mono text-[11px] text-white/75 tabular-nums">
                {hide ? `${rightPct}%` : `${s.rivalry.rightCount} • ${formatINRCompact(s.rivalry.rightAmount)}`}
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-white/10 overflow-hidden">
              {animate ? (
                <motion.div
                  initial={{ transform: 'scaleX(0)' }}
                  animate={{ transform: 'scaleX(1)' }}
                  transition={{ ...BAR, duration: 0.4, delay: 0.06 }}
                  style={{ width: `${rightPct}%`, transformOrigin: 'left center', backgroundColor: '#E23744' }}
                  className="h-full rounded-full"
                />
              ) : (
                <div style={{ width: `${rightPct}%`, backgroundColor: '#E23744' }} className="h-full rounded-full" />
              )}
            </div>
          </div>
        </div>
      );
    },
    getGentle: () => 'Convenience apps bought back hours of your week when life got hectic.',
    getSavage: () => 'Your kitchen is mostly decorative. Both apps have your gate code on speed dial.',
  },

  // 07 CRISP SKY EDITORIAL — Clean route bar & white merchant chips
  {
    id: '07-commute',
    pillLabel: '07 Commute',
    title: 'Commute Tracker',
    badgeText: '07 / 15',
    surfaceTone: 'light',
    posterBg: '#E6F2F8',
    posterFg: '#0C1D27',
    mutedFg: 'rgba(12,29,39,0.62)',
    ruleColor: 'rgba(12,29,39,0.14)',
    accentHex: '#0284C7',
    bgHex: '#E6F2F8',
    fgHex: '#0C1D27',
    meshBg: '#E6F2F8',
    glowClass: 'bg-tertiary/18',
    Icon: Car,
    kicker: 'mobility & travel',
    getMetric: (s) => `~${s.commute.estimatedKm.toLocaleString('en-IN')} km`,
    getSub: (s, hide) => {
      const base = `${s.commute.rideCount} rides • ${displayAmount(s.commute.totalAmt, hide)}`;
      return s.commute.flightsAndStaysAmt > 0 && !hide
        ? `${base} (incl. ${formatINRCompact(s.commute.flightsAndStaysAmt)} trips)`
        : base;
    },
    renderVisual: (s, hide, _hideNames, animate = true) => {
      const apps = s.commute.topApps.slice(0, 4);
      const rideShare = s.commute.totalAmt > 0 ? Math.min(100, Math.round((s.commute.localCommuteAmt / s.commute.totalAmt) * 100)) : 70;
      const hasTrips = s.commute.flightsAndStaysAmt > 0;
      return (
        <div className="flex flex-col gap-4 pt-1">
          <div className="relative h-[92px]">
            {/* Route rail */}
            <div className="absolute left-3 right-3 top-[14px] h-0 border-t-2 border-dotted border-[#0C1D27]/25" />
            {animate ? (
              <motion.div
                initial={{ transform: 'scaleX(0)' }}
                animate={{ transform: 'scaleX(1)' }}
                transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.05 }}
                style={{ width: `calc((100% - 24px) * ${rideShare / 100})`, transformOrigin: 'left center' }}
                className="absolute left-3 top-[13px] h-1 rounded-full bg-[#0284C7]"
              />
            ) : (
              <div style={{ width: `calc((100% - 24px) * ${rideShare / 100})` }} className="absolute left-3 top-[13px] h-1 rounded-full bg-[#0284C7]" />
            )}
            {/* Origin + destination pins */}
            <span className="absolute left-0 top-[4px] w-6 h-6 rounded-full bg-[#0C1D27] ring-4 ring-[#E6F2F8] flex items-center justify-center">
              <span className="w-2 h-2 rounded-full bg-[#E6F2F8]" />
            </span>
            <span className="absolute right-0 top-[4px] w-6 h-6 rounded-[7px] rotate-45 bg-[#0284C7] ring-4 ring-[#E6F2F8] flex items-center justify-center">
              <span className="w-2 h-2 rounded-full bg-white -rotate-45" />
            </span>
            {/* App stops */}
            <div className="absolute left-8 right-8 top-0 flex justify-around">
              {apps.length > 0 ? (
                apps.map((app, i) => {
                  const stop = (
                    <div className="flex flex-col items-center gap-1.5 w-[64px]">
                      <span className="w-3 h-3 mt-[9px] rounded-full bg-white border-2 border-[#0284C7]" />
                      <span className="paper-lift rounded-full bg-white p-[3px]">
                        <BrandBadge name={app} category="Commute & Travel" size={26} />
                      </span>
                      <span className="text-[10px] font-bold text-[#0C1D27] truncate max-w-full leading-tight">{app}</span>
                    </div>
                  );
                  return animate ? (
                    <motion.div
                      key={app}
                      initial={{ opacity: 0, transform: 'translateY(6px)' }}
                      animate={{ opacity: 1, transform: 'translateY(0px)' }}
                      transition={{ ...FADE, delay: 0.15 + stagger(i, 0.06) }}
                    >
                      {stop}
                    </motion.div>
                  ) : (
                    <div key={app}>{stop}</div>
                  );
                })
              ) : (
                <span className="mt-8 text-xs text-[#0C1D27]/60">Minimal ride spend detected.</span>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between text-[#0C1D27]/60">
            <span className="card-label">Start · local rides {rideShare}%</span>
            <span className="card-label">{hasTrips ? 'Flights & stays' : 'Destination'}</span>
          </div>
          <StatPair
            labelColor="rgba(12,29,39,0.5)"
            ruleColor="rgba(12,29,39,0.14)"
            left={{ label: 'Local rides', value: hide ? '•••' : formatINRCompact(s.commute.localCommuteAmt), color: '#0C1D27' }}
            right={{ label: 'Flights & stays', value: hide ? '•••' : formatINRCompact(s.commute.flightsAndStaysAmt), color: '#0369A1' }}
          />
        </div>
      );
    },
    getGentle: () => 'Getting where you needed to go without wrestling traffic is money well spent.',
    getSavage: () => 'Your driver rating probably matters more to you than your bank balance.',
  },

  // 08 WARM NEWSPRINT — Crisp white serrated recurring bill slip
  {
    id: '08-autopay',
    pillLabel: '08 AutoPay',
    title: 'AutoPay Receipt',
    badgeText: '08 / 15',
    surfaceTone: 'light',
    posterBg: '#ECE8DF',
    posterFg: '#141413',
    mutedFg: 'rgba(20,20,19,0.6)',
    ruleColor: 'rgba(20,20,19,0.14)',
    accentHex: '#DC2626',
    bgHex: '#ECE8DF',
    fgHex: '#141413',
    meshBg: '#ECE8DF',
    glowClass: 'bg-secondary/14',
    Icon: CreditCard,
    kicker: 'autopay mandates',
    getMetric: (s, hide) => (hide ? `${s.subscriptions.length} plans` : `${formatINRCompact(s.totalAnnualSubscriptions)}/yr`),
    getSub: (s) => `${s.subscriptions.length} active repeating payments detected`,
    renderVisual: (s, hide, _hideNames, animate = true) => {
      const subs = s.subscriptions.slice(0, 4);
      const monthly = s.subscriptions.reduce((t, sub) => t + sub.monthlyAmount, 0);
      const slip = (
        <div className="flex flex-col drop-shadow-[0_14px_18px_rgba(40,30,10,0.16)]">
          <div className="rounded-t-[3px] bg-white px-4 pt-3.5 pb-3 flex flex-col gap-2.5 text-[#141413]">
            <div className="flex items-center justify-between pb-2 border-b-2 border-[#141413]">
              <span className="card-label font-bold">Mandate · {s.subscriptions.length} active</span>
              <span className="card-label text-black/50">Monthly</span>
            </div>
            {subs.map((sub, i) => {
              const row = (
                <div className="flex items-center gap-2 text-xs">
                  <BrandBadge name={sub.merchant} category="Subscriptions" size={20} />
                  <span className="font-bold truncate max-w-[118px]">{sub.merchant}</span>
                  <span className="flex-1 min-w-[12px] border-b-2 border-dotted border-black/20 translate-y-[3px]" />
                  <span className="font-mono font-bold tabular-nums shrink-0">
                    {hide ? '•••' : formatINR(sub.monthlyAmount)}
                  </span>
                </div>
              );
              return animate ? (
                <motion.div key={sub.merchant} initial={{ opacity: 0, transform: 'translateX(-6px)' }} animate={{ opacity: 1, transform: 'translateX(0px)' }} transition={{ ...FADE, delay: 0.1 + stagger(i, 0.05) }}>
                  {row}
                </motion.div>
              ) : (
                <div key={sub.merchant}>{row}</div>
              );
            })}
            {s.subscriptions.length === 0 && <p className="text-xs text-black/55">No recurring mandates detected.</p>}
            {s.subscriptions.length > 0 && (
              <div className="mt-1 pt-2.5 border-t border-dashed border-black/25 flex items-end justify-between">
                <div>
                  <span className="card-label block text-black/50">Per year</span>
                  <span className="font-display text-[26px] leading-none font-black text-[#DC2626] tabular-nums tracking-[-0.03em]">
                    {hide ? '₹ •••' : formatINR(s.totalAnnualSubscriptions)}
                  </span>
                </div>
                <span className="font-mono text-[10px] text-black/55 tabular-nums">{hide ? '' : `${formatINR(monthly)}/mo`}</span>
              </div>
            )}
          </div>
          <ReceiptTeeth paper="#FFFFFF" count={18} />
        </div>
      );
      return slip;
    },
    getGentle: () => 'Canceling even one unused plan frees up easy savings every month.',
    getSavage: () => 'You started a 7-day free trial in 2024 and adopted a permanent roommate.',
  },

  // 09 MIDNIGHT INDIGO — Crisp corner crescent moon (zero overlap) + 24h bars
  {
    id: '09-midnight',
    pillLabel: '09 Midnight',
    title: 'Midnight Cravings',
    badgeText: '09 / 15',
    surfaceTone: 'dark',
    posterBg: '#0F172A',
    posterFg: '#F8FAFC',
    mutedFg: 'rgba(248,250,252,0.65)',
    ruleColor: 'rgba(248,250,252,0.14)',
    accentHex: '#38BDF8',
    bgHex: '#0F172A',
    fgHex: '#F8FAFC',
    meshBg: '#0F172A',
    glowClass: 'bg-tertiary/16',
    Icon: Moon,
    kicker: 'after 11 pm',
    getMetric: (s) => `${s.habits.lateNightCount} orders`,
    renderHeroMetric: (s) => (
      <span className="inline-flex items-baseline gap-2">
        <NumberFlow value={s.habits.lateNightCount} locales="en-IN" />
        <span className="text-xl font-bold text-white/60 tracking-tight">payments</span>
      </span>
    ),
    getSub: (s, hide) => {
      const amt = hide ? 'after-hours spend masked' : `${formatINR(s.habits.lateNightSpend)} after 11 PM`;
      return `${amt} • Peak: ${s.habits.peakHourLabel}`;
    },
    renderVisual: (s, _hide, hideNames, animate = true) => {
      const hourly = s.habits.hourlyCounts;
      const maxH = Math.max(...hourly, 1);
      const latest = s.habits.latestLateNightTx;
      return (
        <div className="flex flex-col gap-3">
          {latest && (
            <p className="text-[11px] font-mono text-[#7DD3FC]">
              Latest: {latest.timeLabel} on {hideNames ? 'merchant' : latest.merchant}
            </p>
          )}
          <div className="flex items-end gap-[3px] h-32 border-b border-white/18 pb-1">
            {hourly.map((cnt, hr) => {
              const isNight = hr >= 23 || hr < 4;
              const pct = Math.max(0.1, cnt / maxH);
              const style = {
                height: `${Math.round(pct * 100)}%`,
                transformOrigin: 'bottom center',
                backgroundColor: isNight && cnt > 0 ? '#38BDF8' : 'rgba(248,250,252,0.18)',
              };
              return animate ? (
                <motion.span
                  key={hr}
                  initial={{ transform: 'scaleY(0.05)', opacity: 0 }}
                  animate={{ transform: 'scaleY(1)', opacity: 1 }}
                  transition={{ ...BAR, delay: stagger(hr, 0.012) }}
                  style={style}
                  className="flex-1 rounded-t-[2px]"
                />
              ) : (
                <span key={hr} style={style} className="flex-1 rounded-t-[2px]" />
              );
            })}
          </div>
          <div className="flex justify-between text-[9.5px] font-mono text-white/50">
            <span>12 AM</span>
            <span>6 AM</span>
            <span>Noon</span>
            <span>6 PM</span>
            <span>11 PM</span>
          </div>
        </div>
      );
    },
    getGentle: () => 'Late nights deserve comfort food — maybe keep a backup snack stash next year.',
    getSavage: () => 'Your willpower clocks out at 10:59 PM. Your delivery cravings clock in right at 11:01.',
  },

  // 10 FOREST PINE — 7 bold solid weekday pill bars
  {
    id: '10-weekend',
    pillLabel: '10 Your Week',
    title: 'Weekend Warrior',
    badgeText: '10 / 15',
    surfaceTone: 'dark',
    posterBg: '#0D281D',
    posterFg: '#F2F7F4',
    mutedFg: 'rgba(242,247,244,0.68)',
    ruleColor: 'rgba(242,247,244,0.16)',
    accentHex: '#A3F738',
    bgHex: '#0D281D',
    fgHex: '#F2F7F4',
    meshBg: '#0D281D',
    glowClass: 'bg-primary/14',
    Icon: Calendar,
    kicker: 'your week',
    getMetric: (s) => `${s.habits.busiestDayOfWeek}`,
    getSub: (s) => `Active ${s.totals.activeDays} days • Busiest single day: ${s.habits.busiestDayCount} payments`,
    renderVisual: (s, _hide, _hideNames, animate = true) => {
      const order = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      const vals = order.map((d) => s.habits.dayOfWeekSpend[d] || 0);
      const maxD = Math.max(...vals, 1);
      const W = 312;
      const H = 160;
      const cx = W / 2;
      const cy = H - 4;
      const R0 = 56;
      const span = Math.PI / 7;
      const gap = 0.045;
      const sector = (a0: number, a1: number, r0: number, r1: number) => {
        const p = (a: number, r: number) => `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
        return `M${p(a0, r0)} L${p(a0, r1)} A${r1},${r1} 0 0 1 ${p(a1, r1)} L${p(a1, r0)} A${r0},${r0} 0 0 0 ${p(a0, r0)} Z`;
      };
      return (
        <div className="flex flex-col gap-3 pt-1">
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} aria-hidden="true">
            <path d={sector(Math.PI, Math.PI * 2, R0, R0 + 88)} fill="rgba(242,247,244,0.04)" />
            {order.map((day, i) => {
              const a0 = Math.PI + i * span + gap / 2;
              const a1 = a0 + span - gap;
              const len = 22 + (vals[i] / maxD) * 66;
              const isPeak = day === s.habits.busiestDayOfWeek;
              const isWeekend = i >= 5;
              const fill = isPeak ? '#A3F738' : isWeekend ? 'rgba(163,247,56,0.42)' : 'rgba(242,247,244,0.2)';
              const mid = (a0 + a1) / 2;
              const lx = cx + Math.cos(mid) * (R0 + 11);
              const ly = cy + Math.sin(mid) * (R0 + 11);
              const d = sector(a0, a1, R0, R0 + len);
              return (
                <g key={day}>
                  {animate ? (
                    <motion.path
                      d={d}
                      fill={fill}
                      style={{ transformOrigin: `${cx}px ${cy}px`, transformBox: 'view-box' }}
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ ...BAR, delay: stagger(i, 0.045) }}
                    />
                  ) : (
                    <path d={d} fill={fill} />
                  )}
                  <text x={lx} y={ly} dy="0.35em" textAnchor="middle" fontSize={9.5} fontWeight={800} fill={isPeak ? '#0D281D' : 'rgba(242,247,244,0.75)'} className="font-mono">
                    {day.slice(0, 1)}
                  </text>
                </g>
              );
            })}
            <text x={cx} y={cy - 18} textAnchor="middle" fontSize={26} fontWeight={900} fill="#A3F738" className="font-display">
              {s.weekendSplit.weekendDailyMultiplier.toFixed(1)}×
            </text>
            <text x={cx} y={cy - 4} textAnchor="middle" fontSize={8} fill="rgba(242,247,244,0.6)" letterSpacing="0.1em" className="font-mono">
              WEEKEND/DAY
            </text>
          </svg>
          <div className="flex justify-between border-t border-white/14 pt-2.5 text-white/65">
            <span className="card-label">Weekend share {Math.round(s.weekendSplit.weekendSharePct)}%</span>
            <span className="card-label text-[#A3F738]">Peak · {s.habits.busiestDayOfWeek}</span>
          </div>
        </div>
      );
    },
    getGentle: () => 'Weekends are meant for unwinding — knowing your peak day keeps plans intentional.',
    getSavage: () => 'Monday to Thursday: monk mode. Peak day hits and you start funding the entire city.',
  },

  // 11 SOLAR YELLOW PRINT — Swiss high-contrast step-down cliff bars
  {
    id: '11-payday',
    pillLabel: '11 Payday',
    title: 'Broke Before Payday',
    badgeText: '11 / 15',
    surfaceTone: 'light',
    posterBg: '#F9E438',
    posterFg: '#14130D',
    mutedFg: 'rgba(20,19,13,0.68)',
    ruleColor: 'rgba(20,19,13,0.18)',
    accentHex: '#D9381E',
    bgHex: '#F9E438',
    fgHex: '#14130D',
    meshBg: '#F9E438',
    glowClass: 'bg-secondary/20',
    Icon: TrendingDown,
    kicker: 'payday drop',
    getMetric: (s) => `${s.paydayDrop.dropMultiplier.toFixed(1)}× drop`,
    getSub: (s, hide) =>
      hide
        ? 'Spending pace slows sharply by day 25'
        : `Week 1: ${formatINRCompact(s.paydayDrop.week1Avg)}/day → Day 25+: ${formatINRCompact(s.paydayDrop.monthEndAvg)}/day`,
    renderVisual: (s, hide, _hideNames, animate = true) => {
      const buckets = s.paydayDrop.bucketAvgs;
      const labels = ['D1–6', 'D7–12', 'D13–18', 'D19–24', 'D25+'];
      const maxB = Math.max(...buckets, 1);
      const W = 312;
      const H = 140;
      const top = 22;
      const bottom = H - 4;
      const colW = W / buckets.length;
      const pts = buckets.map((v, i) => ({ x: colW * i + colW / 2, y: bottom - (v / maxB) * (bottom - top), v }));
      // Stepped "staircase down" path: hold each bucket's level across its column.
      let step = `M0,${pts[0]?.y ?? bottom}`;
      pts.forEach((p, i) => {
        const x1 = colW * (i + 1);
        step += ` L${x1 - (i === pts.length - 1 ? 0 : 10)},${p.y}`;
        if (i < pts.length - 1) step += ` L${x1 + 10},${pts[i + 1].y}`;
      });
      const area = `${step} L${W},${H} L0,${H} Z`;
      const first = pts[0];
      const last = pts[pts.length - 1];
      return (
        <div className="flex flex-col gap-2 pt-1">
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} className="overflow-visible" aria-hidden="true">
            <defs>
              <pattern id="payday-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
                <rect width="6" height="6" fill="rgba(20,19,13,0.06)" />
                <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(20,19,13,0.2)" strokeWidth="2" />
              </pattern>
            </defs>
            {animate ? (
              <motion.path d={area} fill="url(#payday-hatch)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ ...FADE, delay: 0.3 }} />
            ) : (
              <path d={area} fill="url(#payday-hatch)" />
            )}
            {animate ? (
              <motion.path
                d={step}
                fill="none"
                stroke="#14130D"
                strokeWidth={3}
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.6, ease: EASE_OUT }}
              />
            ) : (
              <path d={step} fill="none" stroke="#14130D" strokeWidth={3} strokeLinejoin="round" />
            )}
            {pts.map((p, i) => (
              <g key={i}>
                <circle cx={p.x} cy={p.y} r={i === 0 || i === pts.length - 1 ? 5.5 : 3.5} fill={i === pts.length - 1 ? '#D9381E' : '#14130D'} stroke="#F9E438" strokeWidth={2} />
                {!hide && (
                  <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize={9.5} fontWeight={800} fill={i === pts.length - 1 ? '#D9381E' : 'rgba(20,19,13,0.75)'} className="font-mono">
                    {formatINRCompact(p.v)}
                  </text>
                )}
              </g>
            ))}
            {first && last && first.y < last.y && (
              <g>
                <line x1={first.x + 12} y1={first.y + 6} x2={last.x - 12} y2={last.y - 14} stroke="#D9381E" strokeWidth={1.5} strokeDasharray="3 3" markerEnd="url(#payday-arrow)" />
                <defs>
                  <marker id="payday-arrow" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="7" markerHeight="7" orient="auto">
                    <path d="M0,0 L8,4 L0,8 Z" fill="#D9381E" />
                  </marker>
                </defs>
                <g transform={`translate(${(first.x + last.x) / 2 + 18}, ${(first.y + last.y) / 2 - 18})`}>
                  <rect x={-30} y={-13} width={60} height={24} rx={12} fill="#D9381E" />
                  <text x={0} y={0} dy="0.32em" textAnchor="middle" fontSize={12} fontWeight={900} fill="#F9E438" className="font-display">
                    −{s.paydayDrop.dropMultiplier.toFixed(1)}×
                  </text>
                </g>
              </g>
            )}
          </svg>
          <div className="grid grid-cols-5 text-center text-[#14130D]/65 border-t border-[#14130D]/22 pt-2">
            {labels.map((l) => (
              <span key={l} className="card-label font-bold">{l}</span>
            ))}
          </div>
        </div>
      );
    },
    getGentle: () => 'Smoothing out Week 1 makes the final week of every month feel relaxed.',
    getSavage: () => 'Day 1: Ambani energy. Day 25: suddenly checking if Maggi counts as a balanced meal.',
  },

  // 12 DEEP PLUM EDITORIAL — Clean geometric concentric friend-orbit map
  {
    id: '12-friends',
    pillLabel: '12 Friends',
    title: 'Friend Economy',
    badgeText: '12 / 15',
    surfaceTone: 'dark',
    posterBg: '#261036',
    posterFg: '#FAF5FF',
    mutedFg: 'rgba(250,245,255,0.68)',
    ruleColor: 'rgba(250,245,255,0.16)',
    accentHex: '#F472B6',
    bgHex: '#261036',
    fgHex: '#FAF5FF',
    meshBg: '#261036',
    glowClass: 'bg-violet/18',
    Icon: Users,
    kicker: 'your close circle',
    hideSpotArt: true,
    interactive: true,
    getMetric: (s) => `${s.friends.circle.length} in your circle`,
    renderHeroMetric: (s) => (
      <span className="inline-flex items-baseline gap-2">
        <NumberFlow value={s.friends.circle.length} locales="en-IN" />
        <span className="text-xl font-bold text-white/60 tracking-tight">in your circle</span>
      </span>
    ),
    getSub: (s, hide, hideNames) => {
      const ride = s.friends.circle.find((m) => m.role === 'ride-or-die');
      if (!ride) return 'Minimal person-to-person transfers detected';
      const money = hide ? '' : ` • ${formatINRCompact(ride.sentAmount + ride.receivedAmount)} moved`;
      return `${ROLE_LABELS['ride-or-die']}: ${maskName(ride.name, hideNames)} • ${ride.interactions}× in ${ride.activeMonths} mo${money}`;
    },
    renderVisual: (s, hide, hideNames, animate = true, ctx) => (
      <CloseCircle
        members={s.friends.circle}
        hideNames={hideNames}
        hideAmounts={hide}
        animate={animate}
        interactive={ctx?.interactive ?? false}
        onInspectChange={ctx?.onInspectChange}
      />
    ),
    getGentle: (s, { hideNames }) => {
      const ride = s.friends.circle.find((m) => m.role === 'ride-or-die');
      return ride
        ? `${maskName(ride.name, hideNames)} showed up in your payments ${ride.activeMonths} months out of the year. That's a real one.`
        : 'Shared bills and quick splits keep group plans effortless.';
    },
    getSavage: (s, { hideNames }) => {
      const c = s.friends.circle;
      const banker = c.find((m) => m.role === 'banker');
      const payer = c.find((m) => m.role === 'always-paying');
      if (banker) return `${maskName(banker.name, hideNames)} has quietly been your bank all year. Interest-free. For now.`;
      if (payer) return `You keep paying ${maskName(payer.name, hideNames)}. They keep saying "next time". Next time never came.`;
      const top = c[0];
      return top
        ? `You and ${maskName(top.name, hideNames)} basically run an unregulated micro-economy together.`
        : 'You paid for yourself and left the group chat debt-free.';
    },
  },

  // 13 DEEP BURGUNDY WINE — Clean 3-tier proportional guilt split + bandaged heart sticker
  {
    id: '13-guilt',
    pillLabel: '13 Guilt',
    title: 'Guilt Index',
    badgeText: '13 / 15',
    surfaceTone: 'dark',
    posterBg: '#3B0A1E',
    posterFg: '#FAFAFA',
    mutedFg: 'rgba(250,250,250,0.68)',
    ruleColor: 'rgba(250,250,250,0.16)',
    accentHex: '#FB7185',
    bgHex: '#3B0A1E',
    fgHex: '#FAFAFA',
    meshBg: '#3B0A1E',
    glowClass: 'bg-coral/16',
    Icon: Brain,
    kicker: 'guilt index',
    getMetric: (s) => `${Math.round(s.guiltBreakdown.essentialPct)}% sane`,
    getSub: (s) => `${Math.round(s.guiltBreakdown.lifestylePct)}% lifestyle • ${Math.round(s.guiltBreakdown.regretPct)}% pure regret`,
    renderVisual: (s, hide, hideNames, animate = true) => {
      const e = Math.round(s.guiltBreakdown.essentialPct);
      const l = Math.round(s.guiltBreakdown.lifestylePct);
      const r = Math.max(0, 100 - e - l);
      const topRegret = s.guiltBreakdown.topRegretMerchant;
      const tiers = [
        { label: 'Essential', pct: e, bg: '#C8FF2E', fg: '#1A2600' },
        { label: 'Lifestyle', pct: l, bg: '#F9E438', fg: '#2B2600' },
        { label: 'Regret', pct: r, bg: '#FB7185', fg: '#3B0A1E' },
      ];
      return (
        <div className="flex flex-col gap-2.5 border-t border-white/14 pt-4">
          {tiers.map((t, i) => {
            const width = Math.max(14, t.pct);
            const inside = width >= 34;
            const pill = (
              <div
                style={{ width: `${width}%`, backgroundColor: t.bg, color: t.fg }}
                className="h-[38px] rounded-full flex items-center justify-between px-3.5"
              >
                {inside && <span className="card-label font-bold">{t.label}</span>}
                <span className="font-display text-[17px] font-black tabular-nums">{t.pct}%</span>
              </div>
            );
            return (
              <div key={t.label} className="flex items-center gap-2.5">
                {animate ? (
                  <motion.div
                    className="flex flex-1 items-center gap-2.5"
                    initial={{ opacity: 0, transform: 'translateX(-10px)' }}
                    animate={{ opacity: 1, transform: 'translateX(0px)' }}
                    transition={{ ...BAR, delay: stagger(i, 0.06) }}
                  >
                    {pill}
                    {!inside && <span className="card-label text-white/70">{t.label}</span>}
                  </motion.div>
                ) : (
                  <div className="flex flex-1 items-center gap-2.5">
                    {pill}
                    {!inside && <span className="card-label text-white/70">{t.label}</span>}
                  </div>
                )}
              </div>
            );
          })}
          {topRegret && (
            <div className="flex items-center justify-between gap-2 border-t border-white/14 pt-3 mt-1 text-xs">
              <span className="inline-flex items-center gap-2 min-w-0 font-bold text-white">
                <BrandBadge name={topRegret.name} size={22} />
                <span className="truncate">Top regret: {hideNames ? 'masked' : topRegret.name}</span>
              </span>
              <span className="font-mono font-bold text-[#FB7185] shrink-0 tabular-nums">
                {hide ? `${topRegret.count}×` : formatINRCompact(topRegret.amount)}
              </span>
            </div>
          )}
        </div>
      );
    },
    getGentle: () => 'Progress beats perfection — even tagging your impulse spots builds awareness.',
    getSavage: () => 'We separated rent from poor decisions. The coral bar is your character arc.',
  },

  // 14 FINAL VERDICT — Authentic Kapwing Spotify Wrapped Summary Poster!
  {
    id: '14-verdict',
    pillLabel: '14 Verdict',
    title: 'Final Verdict',
    badgeText: '14 / 15',
    surfaceTone: 'dark',
    posterBg: '#111211',
    posterFg: '#F7F5F0',
    mutedFg: 'rgba(247,245,240,0.6)',
    ruleColor: 'rgba(247,245,240,0.14)',
    accentHex: '#C8FF2E',
    bgHex: '#111211',
    fgHex: '#F7F5F0',
    meshBg: '#111211',
    glowClass: 'bg-primary/18',
    Icon: Award,
    kicker: 'YOUR MONEY ARCHETYPE',
    getKicker: (s) => `YOUR ${s.periodLabel} MONEY ARCHETYPE`,
    getMetric: (s) => s.persona.title,
    getSub: (s) => s.persona.roastLine,
    renderVisual: (s, hide, hideNames, animate = true) => {
      const anthem = getSpendingAnthem(s);
      const topSpot = s.topMerchants[0];
      const topCat = s.categories[0];
      return (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 border-y border-white/14">
            <div className="py-2.5 pr-3 border-r border-b border-white/14">
              <span className="card-label block text-white/45">Total spent</span>
              <span className="font-display text-lg font-extrabold text-white tabular-nums">
                {hide ? '•••' : formatINRCompact(s.totals.trueSpend)}
              </span>
            </div>
            <div className="py-2.5 pl-3 border-b border-white/14">
              <span className="card-label block text-white/45">Payments</span>
              <span className="font-display text-lg font-extrabold text-white tabular-nums">{s.totals.totalDebits}</span>
            </div>
            <div className="py-2.5 pr-3 border-r border-white/14 min-w-0">
              <span className="card-label block text-white/45">Top spot</span>
              <span className="flex items-center gap-1.5 text-xs font-bold text-white truncate mt-0.5">
                {topSpot && <BrandBadge name={topSpot.cleanName} category={topSpot.category} size={18} />}
                <span className="truncate">{hideNames ? 'Masked' : topSpot?.cleanName || '—'}</span>
              </span>
            </div>
            <div className="py-2.5 pl-3 min-w-0">
              <span className="card-label block text-white/45">Top category</span>
              <span className="flex items-center gap-1 text-xs font-bold text-white truncate mt-0.5">
                <span aria-hidden="true">{topCat ? CATEGORY_EMOJI[topCat.category] : '💸'}</span>
                <span className="truncate">{topCat?.category || '—'}</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl bg-white/[0.06] px-3 py-2">
            <span
              style={{ backgroundColor: anthem.accentHex }}
              className="w-8 h-8 rounded-[6px] flex items-center justify-center text-base shrink-0"
              aria-hidden="true"
            >
              {anthem.emoji}
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-[8.5px] font-mono uppercase tracking-[0.12em] text-[#C8FF2E] leading-tight">
                Spending anthem
              </span>
              <span className="block text-xs font-bold text-white truncate leading-tight">
                {anthem.title}
              </span>
              <span className="block text-[10px] text-white/55 truncate leading-tight">
                {anthem.artist}
              </span>
            </div>
            <EqBars color={anthem.accentHex} animate={animate} />
          </div>
        </div>
      );
    },
    getGentle: () => 'Screenshot this poster and share your UPI year without leaking a single rupee.',
    getSavage: () => 'Frame this card. Forward it to your CA. Never look back.',
  },

  // 15 MINT EDITORIAL — Clean 16×6 emerald commit grid
  {
    id: '15-streak',
    pillLabel: '15 Streak',
    title: 'Daily Streak',
    badgeText: '15 / 15',
    surfaceTone: 'light',
    posterBg: '#DCFCE7',
    posterFg: '#0B2416',
    mutedFg: 'rgba(11,36,22,0.65)',
    ruleColor: 'rgba(11,36,22,0.14)',
    accentHex: '#15803D',
    bgHex: '#DCFCE7',
    fgHex: '#0B2416',
    meshBg: '#DCFCE7',
    glowClass: 'bg-primary/14',
    Icon: Flame,
    kicker: 'daily streak',
    getMetric: (s) => `${s.velocity.longestSpendStreakDays} days`,
    renderHeroMetric: (s) => (
      <span className="inline-flex items-baseline gap-2">
        <NumberFlow value={s.velocity.longestSpendStreakDays} locales="en-IN" />
        <span className="text-2xl font-bold opacity-55 tracking-tight">days</span>
      </span>
    ),
    getSub: (s) => `Longest streak • ${s.velocity.zeroSpendDays} zero-spend days`,
    renderVisual: (s, _hide, _hideNames, animate = true) => {
      const palette = [
        'rgba(11,36,22,0.09)',
        '#86EFAC',
        '#22C55E',
        '#14532D',
      ];
      return (
        <div className="flex flex-col gap-3.5 border-t border-[#0B2416]/14 pt-4">
          <div className="grid gap-[4px]" style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}>
            {s.contributionGrid.map((lvl, i) =>
              animate ? (
                <motion.span
                  key={i}
                  initial={{ opacity: 0, transform: 'scale(0.7)' }}
                  animate={{ opacity: 1, transform: 'scale(1)' }}
                  transition={{ ...FADE, delay: Math.min((i % 16) * 0.01 + Math.floor(i / 16) * 0.035, 0.3) }}
                  style={{ backgroundColor: palette[lvl] || palette[0] }}
                  className="aspect-square rounded-[3px]"
                />
              ) : (
                <span key={i} style={{ backgroundColor: palette[lvl] || palette[0] }} className="aspect-square rounded-[3px]" />
              )
            )}
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-[#0B2416]/65">
            <span>{s.velocity.longestSpendStreakDays}d streak • {s.velocity.zeroSpendDays} calm</span>
            <div className="flex items-center gap-1">
              {palette.map((bg, i) => (
                <span key={i} style={{ backgroundColor: bg }} className="w-2.5 h-2.5 rounded-[2px]" />
              ))}
            </div>
          </div>
        </div>
      );
    },
    getGentle: (s) => `Consistent rhythm across ${s.periodLabel} with ${s.velocity.zeroSpendDays} calm zero-spend days.`,
    getSavage: () => 'Your UPI QR scanner has a stronger commit graph than most software engineers.',
  },
];

/** Long names (e.g. "Rent & Maintenance") step down instead of breaking mid-word. */
function heroFontSize(text: string): number {
  const longestWord = Math.max(...text.split(/\s+/).map((w) => w.length));
  if (text.length > 22 || longestWord > 10) return 28;
  if (text.length > 14 || longestWord > 9) return 32;
  return 38;
}

export function StitchStoryCard({
  card,
  summary,
  hideAmounts,
  hideNames,
  roastLevel,
  fixedSize,
  onInspectChange,
}: StitchCardProps & { card: StitchCardDefinition }) {
  const shouldReduceMotion = useReducedMotion();
  const animate = !fixedSize && !shouldReduceMotion;
  // Exported PNGs and static previews stay inert.
  const visualCtx: CardVisualContext = { interactive: !fixedSize && Boolean(card.interactive), onInspectChange };
  const meme = getMemeForCard(card.id, summary, { hideAmounts, hideNames, roastLevel });
  const kickerText = card.getKicker ? card.getKicker(summary) : card.kicker;

  // Final Verdict runs its own poster layout: archetype band, meme panel, stats.
  if (card.id === '14-verdict') {
    const scene = getMemeScene(summary, hideAmounts);
    const anthem = getSpendingAnthem(summary);
    const topSpot = summary.topMerchants[0];
    const topCat = summary.categories[0];
    const stats: Array<{ label: string; value: string; accent?: boolean }> = [
      { label: 'Spent', value: hideAmounts ? '•••' : formatINRCompact(summary.totals.trueSpend), accent: true },
      { label: 'Payments', value: String(summary.totals.totalDebits) },
      { label: 'Top spot', value: hideNames ? 'Masked' : topSpot?.cleanName || '—' },
      { label: 'Category', value: (topCat?.category || '—').replace(' & Quick-Com', '').replace(' & Utilities', '') },
    ];

    return (
      <CardFrame background={card.posterBg} surfaceTone="dark" fixedSize={fixedSize} padded={false}>
        <CardDecor id={card.id} />

        {/* Archetype band */}
        <div className="relative z-10 bg-[#C8FF2E] text-[#101210] px-5 pt-4 pb-4">
          <div className="flex items-center justify-between card-label font-bold text-[#101210]/70">
            <span>{summary.periodLabel} wrapped</span>
            <span className="tabular-nums">{card.badgeText}</span>
          </div>
          <div className="flex items-end justify-between gap-2 pt-2">
            <div className="min-w-0 flex-1">
              <span className="card-label block font-bold text-[#101210]/60">{kickerText}</span>
              <h2 className="font-display text-[29px] leading-[0.94] font-black tracking-[-0.04em] text-balance pt-1">
                {summary.persona.title}
              </h2>
            </div>
            {animate ? (
              <motion.div
                initial={{ opacity: 0, transform: 'scale(0.9) rotate(-6deg)' }}
                animate={{ opacity: 1, transform: 'scale(1) rotate(0deg)' }}
                transition={{ ...POP, delay: 0.12 }}
                className="w-[58px] h-[58px] shrink-0"
              >
                <CardSpotArt id={card.id} summary={summary} />
              </motion.div>
            ) : (
              <div className="w-[58px] h-[58px] shrink-0">
                <CardSpotArt id={card.id} summary={summary} />
              </div>
            )}
          </div>
        </div>

        <div className="relative z-10 flex-1 flex flex-col gap-3 px-5 py-3.5 text-[#F7F5F0]">
          {/* Meme panel: original art, chosen by the loudest habit of the year */}
          {animate ? (
            <motion.div
              className="flex min-h-0 flex-1 flex-col"
              initial={{ opacity: 0, transform: 'translateY(10px) scale(0.97)' }}
              animate={{ opacity: 1, transform: 'translateY(0px) scale(1)' }}
              transition={{ ...POP, delay: 0.06 }}
            >
              <MemePanel scene={scene} />
            </motion.div>
          ) : (
            <MemePanel scene={scene} />
          )}

          {/* Stat strip */}
          <div className="grid grid-cols-4 gap-1.5">
            {stats.map((st) => (
              <div key={st.label} className="rounded-lg bg-white/[0.07] px-2 py-1.5 min-w-0">
                <span className="card-label block text-white/45 truncate">{st.label}</span>
                <span
                  className={`block font-display text-[13px] font-extrabold tabular-nums leading-tight truncate ${
                    st.accent ? 'text-[#C8FF2E]' : 'text-white'
                  }`}
                >
                  {st.value}
                </span>
              </div>
            ))}
          </div>

          {/* Anthem */}
          <div className="flex items-center gap-2.5 rounded-xl bg-white/[0.07] px-3 py-2">
            <span
              style={{ backgroundColor: anthem.accentHex }}
              className="w-8 h-8 rounded-[7px] flex items-center justify-center text-base shrink-0"
              aria-hidden="true"
            >
              {anthem.emoji}
            </span>
            <div className="min-w-0 flex-1">
              <span className="card-label block text-[#C8FF2E]">Spending anthem</span>
              <span className="block text-xs font-bold text-white truncate leading-tight">{anthem.title}</span>
              <span className="block text-[10px] text-white/55 truncate leading-tight">{anthem.artist}</span>
            </div>
            <EqBars color={anthem.accentHex} animate={animate} />
          </div>

          <footer className="flex flex-col gap-1.5 pt-2.5 border-t border-white/12">
            <p className="text-[11px] leading-snug text-white/75 line-clamp-2 text-balance">
              {roastLevel === 'savage'
                ? card.getSavage(summary, { hideAmounts, hideNames })
                : card.getGentle(summary, { hideAmounts, hideNames })}
            </p>
            <div className="flex items-center justify-between card-label text-white/45">
              <span className="font-bold text-white/70">rupeestory</span>
              <span>0 bytes uploaded</span>
            </div>
          </footer>
        </div>
      </CardFrame>
    );
  }

  return (
    <CardFrame
      background={card.posterBg}
      surfaceTone={card.surfaceTone}
      fixedSize={fixedSize}
    >
      {/* Tonal geometric backdrop */}
      <CardDecor id={card.id} />

      {/* Minimal Swiss Header */}
      <header
        style={{ color: card.mutedFg }}
        className="relative z-10 flex items-center justify-between gap-2 text-[10.5px] font-mono tracking-[0.06em]"
      >
        <span className="lowercase truncate">{kickerText}</span>
        <span className="tabular-nums shrink-0">{card.badgeText}</span>
      </header>

      {/* Main Content */}
      <div
        style={{ color: card.posterFg }}
        className="relative z-10 flex flex-col gap-4 my-auto py-1"
      >
        {/* Non-overlapping 2-column Hero Row: Metric + Bespoke Vector Sticker */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
            <h2
              style={{ fontSize: heroFontSize(card.getMetric(summary, hideAmounts, hideNames)) }}
              className="font-display leading-[0.95] font-black tracking-[-0.045em] tabular-nums text-balance [overflow-wrap:anywhere]"
            >
              {animate && card.renderHeroMetric
                ? card.renderHeroMetric(summary, hideAmounts, hideNames)
                : card.getMetric(summary, hideAmounts, hideNames)}
            </h2>
            <p
              style={{ color: card.mutedFg }}
              className="text-[12px] font-medium leading-snug pt-0.5 tabular-nums line-clamp-2"
            >
              {card.getSub(summary, hideAmounts, hideNames)}
            </p>
          </div>
          {!card.hideSpotArt && (animate ? (
            <motion.div
              initial={{ opacity: 0, transform: 'scale(0.9) rotate(-4deg)' }}
              animate={{ opacity: 1, transform: 'scale(1) rotate(0deg)' }}
              transition={{ ...POP, delay: 0.12 }}
              className="w-[84px] h-[84px] shrink-0 -mt-1"
            >
              <CardSpotArt id={card.id} summary={summary} />
            </motion.div>
          ) : (
            <div className="w-[84px] h-[84px] shrink-0 -mt-1">
              <CardSpotArt id={card.id} summary={summary} />
            </div>
          ))}
        </div>

        {/* Unboxed full-bleed data visual */}
        <div className="w-full">
          {card.renderVisual(summary, hideAmounts, hideNames, animate, visualCtx)}
        </div>

        {/* Clean non-truncated editorial meme note (no gray capsule slop!) */}
        {meme && (
          <div
            style={{ borderColor: card.accentHex }}
            className="border-l-2 pl-2.5 py-0.5 text-[10.5px] leading-snug"
          >
            <span className="font-bold">{meme.template}: </span>
            <span style={{ color: card.mutedFg }}>{meme.caption}</span>
          </div>
        )}
      </div>

      {/* Minimal Hairline Footer */}
      <footer
        style={{ color: card.posterFg, borderColor: card.ruleColor }}
        className="relative z-10 flex flex-col gap-2 pt-3 border-t"
      >
        <p className="text-[11.5px] leading-snug font-medium opacity-85 line-clamp-2 text-balance">
          {roastLevel === 'savage'
            ? card.getSavage(summary, { hideAmounts, hideNames })
            : card.getGentle(summary, { hideAmounts, hideNames })}
        </p>
        <div
          style={{ color: card.mutedFg }}
          className="flex items-center justify-between text-[9.5px] font-mono"
        >
          <span className="font-bold" style={{ color: card.posterFg }}>
            rupeestory
          </span>
          <span>{summary.periodLabel} • 0 bytes uploaded</span>
        </div>
      </footer>
    </CardFrame>
  );
}
