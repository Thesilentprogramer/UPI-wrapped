import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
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
  ShieldCheck,
  ShoppingBag,
  TrendingDown,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import type { WrappedSummary } from '../../types/wrapped';
import { CardFrame } from './CardFrame';
import { displayAmount, formatINR, formatINRCompact, formatShortDate, getInitials, maskName } from './formatters';
import { BrandBadge, CATEGORY_EMOJI } from './brandLogos';
import { getMemeForCard } from '../../engine/memeEngine';
import { getSpendingAnthem } from '../../engine/soundtrackEngine';

export type RoastLevel = 'gentle' | 'savage';

export interface StitchCardProps {
  summary: WrappedSummary;
  hideAmounts: boolean;
  hideNames: boolean;
  roastLevel: RoastLevel;
  fixedSize?: boolean;
}

export interface StitchCardDefinition {
  id: string;
  pillLabel: string;
  title: string;
  badgeText: string;
  emoji: string;
  bgHex: string;
  fgHex: string;
  glowClass: string;
  borderHex?: string;
  iconBgHex: string;
  iconFgHex: string;
  Icon: typeof Wallet;
  kicker: string;
  getKicker?: (s: WrappedSummary) => string;
  getMetric: (s: WrappedSummary, hideAmounts: boolean, hideNames: boolean) => string;
  getSub: (s: WrappedSummary, hideAmounts: boolean, hideNames: boolean) => string;
  renderVisual: (
    s: WrappedSummary,
    hideAmounts: boolean,
    hideNames: boolean,
    animate?: boolean
  ) => ReactNode;
  getGentle: (s: WrappedSummary, opts: { hideAmounts: boolean; hideNames: boolean }) => string;
  getSavage: (s: WrappedSummary, opts: { hideAmounts: boolean; hideNames: boolean }) => string;
}

const THEME = {
  yellow: { bgHex: '#F9E836', fgHex: '#1F1C00', glowClass: 'bg-secondary/18', iconBgHex: '#0D0F0E', iconFgHex: '#F9E836' },
  cyan: { bgHex: '#A5EAFF', fgHex: '#001F27', glowClass: 'bg-tertiary/18', iconBgHex: '#0D0F0E', iconFgHex: '#A5EAFF' },
  lime: { bgHex: '#A3F738', fgHex: '#102000', glowClass: 'bg-primary/18', iconBgHex: '#0D0F0E', iconFgHex: '#A3F738' },
  coral: { bgHex: '#FF7A7A', fgHex: '#2A0505', glowClass: 'bg-coral/18', iconBgHex: '#0D0F0E', iconFgHex: '#FF7A7A' },
  violet: { bgHex: '#C9B3FF', fgHex: '#1B0E38', glowClass: 'bg-violet/18', iconBgHex: '#0D0F0E', iconFgHex: '#C9B3FF' },
  dark: { bgHex: '#1E201F', fgHex: '#F1F1EF', glowClass: 'bg-primary/12', borderHex: '#2F3130', iconBgHex: '#282A29', iconFgHex: '#A3F738' },
};

const SPRING_BAR = { type: 'spring' as const, bounce: 0, duration: 0.5 };

function ReceiptTeeth({ color = '#0D0F0E', count = 18 }: { color?: string; count?: number }) {
  const step = 300 / count;
  const pts: string[] = [];
  for (let i = 0; i < count; i++) {
    const x1 = i * step;
    const mid = x1 + step / 2;
    const x2 = x1 + step;
    pts.push(`${x1},0 ${mid},8 ${x2},0`);
  }
  return (
    <svg viewBox="0 0 300 9" preserveAspectRatio="none" className="block w-full h-[8px]" aria-hidden="true">
      <polygon points={`0,9 ${pts.join(' ')} 300,9`} fill={color} />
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
  // 01 THE BIG HOOK — Dense 18×6 Dot Matrix + Cutting Chai Counter
  {
    id: '01-hook',
    pillLabel: '01 Hook',
    title: 'The Big Hook',
    badgeText: '01 / 15 • THE BIG HOOK',
    emoji: '💸',
    ...THEME.yellow,
    Icon: Wallet,
    kicker: 'TRUE SPEND VS. RAW VOLUME',
    getMetric: (s, hide) => (hide ? `${s.totals.totalDebits} swipes` : formatINR(s.totals.trueSpend)),
    getSub: (s, hide) =>
      hide
        ? `${s.totals.activeDays} active days • ${s.stats.excludedSelfTransfersCount} self-transfers stripped`
        : `${Math.round(s.totals.trueSpend / 15).toLocaleString('en-IN')} cutting chais at ₹15 • ${formatINRCompact(s.stats.excludedSelfTransfersAmount)} self stripped`,
    renderVisual: (s, hide, _hideNames, animate = true) => {
      const totalDots = 108; // 18 x 6 dense matrix
      const ratio = s.rawVolume > 0 ? s.totals.trueSpend / s.rawVolume : 1;
      const filled = Math.min(totalDots, Math.max(8, Math.round(ratio * totalDots)));
      return (
        <div className="flex flex-col gap-2.5">
          <div className="grid gap-[4px]" style={{ gridTemplateColumns: 'repeat(18, minmax(0, 1fr))' }}>
            {Array.from({ length: totalDots }).map((_, i) => {
              const active = i < filled;
              return animate ? (
                <motion.span
                  key={i}
                  initial={{ opacity: 0.2 }}
                  animate={{ opacity: active ? 1 : 0.35 }}
                  transition={{ duration: 0.25, delay: Math.min(i * 0.004, 0.38) }}
                  className={`aspect-square rounded-full ${active ? 'bg-primary' : 'bg-surface-container-highest'}`}
                />
              ) : (
                <span
                  key={i}
                  className={`aspect-square rounded-full ${active ? 'bg-primary' : 'bg-surface-container-highest opacity-35'}`}
                />
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-2 border-t border-outline-variant/60 pt-2 text-[11px] font-mono">
            <div>
              <span className="block text-[9px] text-on-surface-variant">DAILY AVG</span>
              <span className="font-bold text-on-surface tabular-nums">
                {hide ? '•••' : formatINR(s.totals.avgDailySpend)}
              </span>
            </div>
            <div className="text-right">
              <span className="block text-[9px] text-on-surface-variant">MONEY IN</span>
              <span className="font-bold text-primary tabular-nums">
                {hide ? '•••' : formatINRCompact(s.totals.totalInflow)}
              </span>
            </div>
          </div>
        </div>
      );
    },
    getGentle: () => 'Stripping self-transfers gave you an honest look at what actually left your pocket.',
    getSavage: (s, { hideAmounts: hide }) =>
      s.stats.excludedSelfTransfersCount > 0
        ? `You shuffled ${hide ? 'your own cash' : formatINRCompact(s.stats.excludedSelfTransfersAmount)} between your own accounts just to feel rich for 4 seconds.`
        : 'Every single rupee counted — no self-transfers to hide behind.',
  },

  // 02 DEATH BY ₹20 — 7×5 Shaded 3D Golden Coins Grid
  {
    id: '02-micro',
    pillLabel: '02 ₹20 Micro',
    title: 'Death by ₹20',
    badgeText: '02 / 15 • DEATH BY ₹20',
    emoji: '☕',
    ...THEME.cyan,
    Icon: Coffee,
    kicker: 'SMALL PAYMENTS UNDER ₹100',
    getMetric: (s) => `${s.totals.microSpendCount} taps`,
    getSub: (s, hide) =>
      hide
        ? '☕ Chai, 🛺 auto, 🥟 samosa — cashless streak'
        : `Together they came to ${formatINR(s.totals.microSpendTotal)}`,
    renderVisual: (s, hide, _hideNames, animate = true) => {
      const coinCount = 35; // 7 x 5 golden coin grid
      const litCoins = Math.min(coinCount, Math.max(5, Math.round((s.totals.microSpendCount / 180) * coinCount)));
      return (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-7 gap-1.5 justify-items-center py-0.5">
            {Array.from({ length: coinCount }).map((_, i) => {
              const lit = i < litCoins;
              const style = lit
                ? {
                    background: 'radial-gradient(circle at 32% 28%, #FFF59D 0%, #F9C935 55%, #B87B00 100%)',
                    boxShadow: 'inset 0 -2px 3px rgba(100,60,0,0.45), 0 2px 6px rgba(249,201,53,0.22)',
                  }
                : { background: '#232625' };
              return animate ? (
                <motion.span
                  key={i}
                  initial={{ opacity: 0.25, transform: 'scale(0.88)' }}
                  animate={{ opacity: 1, transform: 'scale(1)' }}
                  transition={{ duration: 0.24, delay: i * 0.008 }}
                  style={style}
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-[#4A2E00]"
                >
                  {lit ? '₹' : ''}
                </motion.span>
              ) : (
                <span
                  key={i}
                  style={style}
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-[#4A2E00]"
                >
                  {lit ? '₹' : ''}
                </span>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-on-surface-variant">
            <span>☕ Chai • 🛺 Auto • 🥟 Samosa</span>
            <span className="text-secondary tabular-nums">
              {hide ? 'masked' : `Min ${formatINR(s.totals.smallestSpend.amount)}`}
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

  // 03 BIGGEST FLEX — Tilted Serrated White Thermal Receipt
  {
    id: '03-flex',
    pillLabel: '03 Big Flex',
    title: 'Biggest Flex',
    badgeText: '03 / 15 • BIGGEST FLEX',
    emoji: '🧾',
    ...THEME.lime,
    Icon: Receipt,
    kicker: 'ONE PAYMENT YOU PROBABLY REMEMBER',
    getMetric: (s, hide) => (hide ? 'Masked flex' : formatINR(s.habits.biggestSingleSpend.amount)),
    getSub: (s, _hide, hideNames) =>
      `${hideNames ? 'Top Merchant' : s.habits.biggestSingleSpend.merchant} • ${formatShortDate(s.habits.biggestSingleSpend.date)}`,
    renderVisual: (s, hide, hideNames, animate = true) => {
      const merchant = hideNames ? 'Top Merchant' : s.habits.biggestSingleSpend.merchant;
      const receiptBody = (
        <div className="mx-auto w-[92%] -rotate-2 drop-shadow-[0_12px_24px_rgba(0,0,0,0.45)]">
          <div className="rounded-t-md bg-[#F7F6F2] px-4 pt-3.5 pb-2.5 text-[#171918]">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-dashed border-black/15">
              <div className="flex items-center gap-2 min-w-0">
                <BrandBadge name={s.habits.biggestSingleSpend.merchant} size={26} />
                <div className="min-w-0">
                  <span className="block text-[9px] font-mono uppercase tracking-wider text-black/50">PAID TO</span>
                  <span className="block text-sm font-extrabold leading-tight truncate">{merchant}</span>
                </div>
              </div>
              <span className="text-base" aria-hidden="true">🔥</span>
            </div>
            <p className="mt-2 font-display text-[28px] leading-none font-extrabold text-[#D9381E] tabular-nums">
              {hide ? '₹ •••••' : formatINR(s.habits.biggestSingleSpend.amount)}
            </p>
            <div className="mt-2 flex items-center justify-between text-[9px] font-mono text-black/55 tabular-nums">
              <span>{formatShortDate(s.habits.biggestSingleSpend.date)}</span>
              <span>{s.habits.biggestSingleSpend.utr ? `UTR ••${s.habits.biggestSingleSpend.utr.slice(-4)}` : 'UPI VERIFIED'}</span>
            </div>
          </div>
          <ReceiptTeeth color="#0D0F0E" count={18} />
        </div>
      );
      return animate ? (
        <motion.div
          initial={{ opacity: 0.2, transform: 'translateY(10px) rotate(1deg)' }}
          animate={{ opacity: 1, transform: 'translateY(0px) rotate(0deg)' }}
          transition={SPRING_BAR}
          className="py-1"
        >
          {receiptBody}
        </motion.div>
      ) : (
        <div className="py-1">{receiptBody}</div>
      );
    },
    getGentle: () => 'Sometimes one big purchase saves time, money, or joy all year long.',
    getSavage: () => 'No EMI, no hesitation — just raw UPI confidence and a brief heartbeat pause.',
  },

  // 04 ROLLERCOASTER — 12 Tall Monthly Pill Bars + Floating Peak Label
  {
    id: '04-monthly',
    pillLabel: '04 Monthly',
    title: 'Rollercoaster',
    badgeText: '04 / 15 • ROLLERCOASTER',
    emoji: '🎢',
    ...THEME.dark,
    Icon: BarChart3,
    kicker: 'MONTH-BY-MONTH SPEND VELOCITY',
    getMetric: (s) => s.velocity.busiestMonth.label,
    getSub: (s, hide) =>
      hide
        ? `${s.velocity.busiestMonth.count} debits in your busiest month`
        : `${formatINRCompact(s.velocity.busiestMonth.spend)} peak • Quietest: ${s.velocity.quietestMonth.label}`,
    renderVisual: (s, hide, _hideNames, animate = true) => {
      const bars = s.monthlyTrend.slice(-12);
      const maxVal = Math.max(...bars.map((m) => m.spend), 1);
      return (
        <div className="flex flex-col gap-2 pt-3">
          <div className="flex items-end gap-1.5 h-28 px-0.5">
            {bars.map((m, i) => {
              const isPeak = m.label === s.velocity.busiestMonth.label;
              const pct = Math.max(0.14, m.spend / maxVal);
              const barStyle = isPeak
                ? {
                    height: `${Math.round(pct * 100)}%`,
                    transformOrigin: 'bottom center',
                    boxShadow: '0 0 14px rgba(163, 247, 56, 0.55)',
                  }
                : { height: `${Math.round(pct * 100)}%`, transformOrigin: 'bottom center' };
              return (
                <div key={m.monthKey} className="relative flex-1 flex flex-col items-center justify-end h-full">
                  {isPeak && (
                    <span className="absolute -top-4 whitespace-nowrap text-[9px] font-mono font-bold text-primary tabular-nums">
                      {hide ? 'PEAK' : formatINRCompact(m.spend)}
                    </span>
                  )}
                  {animate ? (
                    <motion.span
                      initial={{ transform: 'scaleY(0.12)', opacity: 0.35 }}
                      animate={{ transform: 'scaleY(1)', opacity: 1 }}
                      transition={{ ...SPRING_BAR, delay: i * 0.025 }}
                      style={barStyle}
                      className={`w-full rounded-full ${isPeak ? 'bg-primary' : 'bg-surface-container-highest'}`}
                    />
                  ) : (
                    <span
                      style={barStyle}
                      className={`w-full rounded-full ${isPeak ? 'bg-primary' : 'bg-surface-container-highest'}`}
                    />
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[9px] font-mono text-on-surface-variant">
            {bars.filter((_, i) => i === 0 || i === Math.floor(bars.length / 2) || i === bars.length - 1).map((m) => (
              <span key={m.monthKey}>{m.label}</span>
            ))}
          </div>
        </div>
      );
    },
    getGentle: () => 'Every year has seasons of higher spending — seeing them clearly puts you in control.',
    getSavage: (s) => `Whatever happened in ${s.velocity.busiestMonth.label}, your debit card still hasn’t emotionally recovered.`,
  },

  // 05 TOP 5 MERCHANTS — Slim Multi-Color Horizontal Bars + Real Brand SVGs
  {
    id: '05-top5',
    pillLabel: '05 Top 5',
    title: 'Top 5 Merchants',
    badgeText: '05 / 15 • TOP 5 MERCHANTS',
    emoji: '🏆',
    ...THEME.coral,
    Icon: Trophy,
    kicker: 'WHERE YOUR MONEY ACTUALLY LIVED',
    getMetric: (s, _hide, hideNames) => (hideNames ? '#1 Merchant' : s.topMerchants[0]?.cleanName || 'Top Spot'),
    getSub: (s, hide) => {
      const top = s.topMerchants[0];
      if (!top) return 'Upload statements to rank your merchants';
      return `${top.count} orders • ${displayAmount(top.amount, hide, { sharePct: top.sharePct })}`;
    },
    renderVisual: (s, hide, hideNames, animate = true) => {
      const rows = s.topMerchants.slice(0, 5);
      const maxAmt = rows[0]?.amount || 1;
      const barColors = ['bg-primary', 'bg-secondary', 'bg-tertiary', 'bg-violet', 'bg-coral'];
      return (
        <div className="flex flex-col gap-2">
          {rows.map((m, i) => {
            const pct = Math.max(0.08, m.amount / maxAmt);
            return (
              <div key={m.cleanName} className="flex items-center gap-2 text-[11px]">
                <BrandBadge name={m.cleanName} category={m.category} size={22} />
                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-on-surface">
                      {hideNames ? `Merchant #${i + 1}` : m.cleanName}
                    </span>
                    <span className="font-mono text-[10px] text-on-surface-variant shrink-0 tabular-nums">
                      {hide ? `${Math.round(m.sharePct)}%` : formatINRCompact(m.amount)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-surface-container-highest overflow-hidden">
                    {animate ? (
                      <motion.div
                        initial={{ transform: 'scaleX(0.08)' }}
                        animate={{ transform: 'scaleX(1)' }}
                        transition={{ ...SPRING_BAR, delay: i * 0.05 }}
                        style={{ width: `${Math.round(pct * 100)}%`, transformOrigin: 'left center' }}
                        className={`h-full rounded-full ${barColors[i]}`}
                      />
                    ) : (
                      <div
                        style={{ width: `${Math.round(pct * 100)}%` }}
                        className={`h-full rounded-full ${barColors[i]}`}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      );
    },
    getGentle: () => 'Your top 5 spots reflect what made your daily routine easier.',
    getSavage: () => 'You deserve equity, a board seat, and at least one festival hamper from your #1 merchant.',
  },

  // 06 RIVALRY — Oversized Cropped Corner Donut Ring + Brand Logo Face-Off Bars
  {
    id: '06-rivalry',
    pillLabel: '06 Wars',
    title: 'Quick-Com & Food Wars',
    badgeText: '06 / 15 • FOOD WARS',
    emoji: '⚔️',
    ...THEME.violet,
    Icon: ShoppingBag,
    kicker: 'THE GREATEST RIVALRY IN YOUR LEDGER',
    getKicker: (s) => s.rivalry.title.toUpperCase(),
    getMetric: (s) => `${s.rivalry.combinedCount} orders`,
    getSub: (s, hide) => `${s.rivalry.cadenceText} • ${hide ? 'total masked' : formatINRCompact(s.rivalry.combinedAmount)}`,
    renderVisual: (s, hide, _hideNames, animate = true) => {
      const total = Math.max(1, s.rivalry.leftAmount + s.rivalry.rightAmount);
      const leftPct = Math.round((s.rivalry.leftAmount / total) * 100);
      const rightPct = 100 - leftPct;
      const r = 48;
      const c = 2 * Math.PI * r;
      const dashLeft = (leftPct / 100) * c;
      return (
        <div className="relative overflow-hidden flex flex-col gap-3 min-h-[116px] justify-center">
          {/* Cropped top-right oversized donut ring */}
          <svg
            viewBox="0 0 120 120"
            className="pointer-events-none absolute -top-9 -right-9 w-32 h-32 opacity-90"
            aria-hidden="true"
          >
            <circle cx="60" cy="60" r={r} fill="none" stroke="#282A29" strokeWidth="13" />
            <circle
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke="#A3F738"
              strokeWidth="13"
              strokeDasharray={`${dashLeft} ${c}`}
              transform="rotate(-90 60 60)"
            />
          </svg>

          <div className="relative z-10 flex flex-col gap-2.5 pr-10">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="inline-flex items-center gap-1.5">
                  <BrandBadge name={s.rivalry.leftName} size={20} />
                  {s.rivalry.leftName}
                </span>
                <span className="font-mono text-[11px] tabular-nums">
                  {hide ? `${leftPct}%` : `${s.rivalry.leftCount} • ${formatINRCompact(s.rivalry.leftAmount)}`}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-surface-container-highest overflow-hidden">
                {animate ? (
                  <motion.div
                    initial={{ transform: 'scaleX(0.1)' }}
                    animate={{ transform: 'scaleX(1)' }}
                    transition={SPRING_BAR}
                    style={{ width: `${leftPct}%`, transformOrigin: 'left center' }}
                    className="h-full rounded-full bg-primary"
                  />
                ) : (
                  <div style={{ width: `${leftPct}%` }} className="h-full rounded-full bg-primary" />
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="inline-flex items-center gap-1.5">
                  <BrandBadge name={s.rivalry.rightName} size={20} />
                  {s.rivalry.rightName}
                </span>
                <span className="font-mono text-[11px] tabular-nums">
                  {hide ? `${rightPct}%` : `${s.rivalry.rightCount} • ${formatINRCompact(s.rivalry.rightAmount)}`}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-surface-container-highest overflow-hidden">
                {animate ? (
                  <motion.div
                    initial={{ transform: 'scaleX(0.1)' }}
                    animate={{ transform: 'scaleX(1)' }}
                    transition={{ ...SPRING_BAR, delay: 0.08 }}
                    style={{ width: `${rightPct}%`, transformOrigin: 'left center' }}
                    className="h-full rounded-full bg-coral"
                  />
                ) : (
                  <div style={{ width: `${rightPct}%` }} className="h-full rounded-full bg-coral" />
                )}
              </div>
            </div>
          </div>
        </div>
      );
    },
    getGentle: () => 'Convenience apps bought back hours of your week when life got hectic.',
    getSavage: () => 'Your kitchen is mostly decorative. Both apps have your gate code on speed dial.',
  },

  // 07 COMMUTE TRACKER — Dotted Route Track + Ride Brand Badges
  {
    id: '07-commute',
    pillLabel: '07 Commute',
    title: 'Commute Tracker',
    badgeText: '07 / 15 • COMMUTE',
    emoji: '🛺',
    ...THEME.dark,
    Icon: Car,
    kicker: 'MOBILITY & TRAVEL',
    getMetric: (s) => `~${s.commute.estimatedKm.toLocaleString('en-IN')} km`,
    getSub: (s, hide) => {
      const base = `${s.commute.rideCount} rides • ${displayAmount(s.commute.totalAmt, hide)}`;
      return s.commute.flightsAndStaysAmt > 0 && !hide
        ? `${base} (incl. ${formatINRCompact(s.commute.flightsAndStaysAmt)} flights)`
        : base;
    },
    renderVisual: (s, hide, _hideNames, animate = true) => {
      const apps = s.commute.topApps.slice(0, 4);
      const rideShare = s.commute.totalAmt > 0 ? Math.min(100, Math.round((s.commute.localCommuteAmt / s.commute.totalAmt) * 100)) : 70;
      return (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 py-1">
            <span className="text-base" aria-hidden="true">🛺</span>
            <div className="relative flex-1 h-2 rounded-full bg-surface-container-highest overflow-hidden">
              {animate ? (
                <motion.div
                  initial={{ transform: 'scaleX(0.1)' }}
                  animate={{ transform: 'scaleX(1)' }}
                  transition={SPRING_BAR}
                  style={{ width: `${rideShare}%`, transformOrigin: 'left center' }}
                  className="h-full rounded-full bg-tertiary"
                />
              ) : (
                <div style={{ width: `${rideShare}%` }} className="h-full rounded-full bg-tertiary" />
              )}
            </div>
            <span className="text-base" aria-hidden="true">{s.commute.flightsAndStaysAmt > 0 ? '✈️' : '📍'}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {apps.length > 0 ? (
              apps.map((app) => (
                <span key={app} className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-high pl-1 pr-2.5 py-0.5 text-[11px] font-semibold">
                  <BrandBadge name={app} category="Commute & Travel" size={18} />
                  {app}
                </span>
              ))
            ) : (
              <span className="text-[11px] text-on-surface-variant">Minimal ride spend detected.</span>
            )}
          </div>
          <div className="flex justify-between text-[10px] font-mono text-on-surface-variant border-t border-outline-variant/60 pt-2">
            <span>LOCAL: {hide ? '•••' : formatINRCompact(s.commute.localCommuteAmt)}</span>
            <span>TRIPS: {hide ? '•••' : formatINRCompact(s.commute.flightsAndStaysAmt)}</span>
          </div>
        </div>
      );
    },
    getGentle: () => 'Getting where you needed to go without wrestling traffic is money well spent.',
    getSavage: () => 'Your driver rating probably matters more to you than your bank balance.',
  },

  // 08 AUTOPAY RECEIPT — Serrated Mandate Slip + Real Subscription Brand SVGs
  {
    id: '08-autopay',
    pillLabel: '08 AutoPay',
    title: 'AutoPay Receipt',
    badgeText: '08 / 15 • AUTOPAY',
    emoji: '📺',
    ...THEME.yellow,
    Icon: CreditCard,
    kicker: 'ANNUALIZED RECURRING MANDATES',
    getMetric: (s, hide) => (hide ? `${s.subscriptions.length} plans` : `${formatINRCompact(s.totalAnnualSubscriptions)}/yr`),
    getSub: (s) => `${s.subscriptions.length} active repeating payments detected`,
    renderVisual: (s, hide) => (
      <div className="flex flex-col">
        <div className="rounded-t-lg bg-surface-container-high/70 px-3 py-2.5 flex flex-col gap-2">
          {s.subscriptions.slice(0, 4).map((sub) => (
            <div key={sub.merchant} className="flex items-center justify-between gap-2 text-xs font-mono">
              <span className="inline-flex items-center gap-2 min-w-0 font-sans font-semibold">
                <BrandBadge name={sub.merchant} category="Subscriptions" size={20} />
                <span className="truncate">{sub.merchant}</span>
              </span>
              <span className="text-secondary shrink-0 tabular-nums">
                {hide ? '•••' : `${formatINR(sub.monthlyAmount)}/mo`}
              </span>
            </div>
          ))}
          {s.subscriptions.length === 0 && (
            <p className="text-xs text-on-surface-variant">No recurring mandates detected.</p>
          )}
        </div>
        <ReceiptTeeth color="#1E201F" count={16} />
      </div>
    ),
    getGentle: () => 'Canceling even one unused plan frees up easy savings every month.',
    getSavage: () => 'You started a 7-day free trial in 2024 and adopted a permanent roommate.',
  },

  // 09 MIDNIGHT CRAVINGS — Glowing Crescent Moon + 24-Hour Vertical Histogram
  {
    id: '09-midnight',
    pillLabel: '09 Midnight',
    title: 'Midnight Cravings',
    badgeText: '09 / 15 • AFTER 11 PM',
    emoji: '🌙',
    ...THEME.dark,
    Icon: Moon,
    kicker: 'LATE-NIGHT TRANSACTIONS (11 PM – 4 AM)',
    getMetric: (s) => `${s.habits.lateNightCount} orders`,
    getSub: (s, hide) => {
      const amt = hide ? 'after-hours spend masked' : `${formatINR(s.habits.lateNightSpend)} after 11 PM`;
      return `${amt} • Peak: ${s.habits.peakHourLabel}`;
    },
    renderVisual: (s, _hide, hideNames, animate = true) => {
      const hourly = s.habits.hourlyCounts;
      const maxH = Math.max(...hourly, 1);
      const latest = s.habits.latestLateNightTx;
      return (
        <div className="relative flex flex-col gap-2">
          {/* Glowing crescent moon */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono text-on-surface-variant">
              {latest
                ? `Latest: ${latest.timeLabel} on ${hideNames ? 'merchant' : latest.merchant}`
                : `Most active around ${s.habits.peakHourLabel}`}
            </span>
            <svg viewBox="0 0 28 28" className="w-7 h-7 shrink-0 drop-shadow-[0_0_8px_rgba(165,234,255,0.6)]" aria-hidden="true">
              <path d="M19.5 18.2A8.5 8.5 0 0 1 9.8 6.5a8.5 8.5 0 1 0 9.7 11.7z" fill="#A5EAFF" />
            </svg>
          </div>

          <div className="flex items-end gap-[2.5px] h-20">
            {hourly.map((cnt, hr) => {
              const isNight = hr >= 23 || hr < 4;
              const pct = Math.max(0.12, cnt / maxH);
              const style = isNight && cnt > 0
                ? {
                    height: `${Math.round(pct * 100)}%`,
                    transformOrigin: 'bottom center',
                    boxShadow: '0 0 8px rgba(165, 234, 255, 0.55)',
                  }
                : { height: `${Math.round(pct * 100)}%`, transformOrigin: 'bottom center' };
              return animate ? (
                <motion.span
                  key={hr}
                  initial={{ transform: 'scaleY(0.15)', opacity: 0.4 }}
                  animate={{ transform: 'scaleY(1)', opacity: 1 }}
                  transition={{ ...SPRING_BAR, delay: hr * 0.012 }}
                  style={style}
                  className={`flex-1 rounded-t-sm ${isNight ? 'bg-tertiary' : 'bg-surface-container-highest'}`}
                />
              ) : (
                <span
                  key={hr}
                  style={style}
                  className={`flex-1 rounded-t-sm ${isNight ? 'bg-tertiary' : 'bg-surface-container-highest'}`}
                />
              );
            })}
          </div>
          <div className="flex justify-between text-[9px] font-mono text-on-surface-variant">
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

  // 10 WEEKEND WARRIOR — 7 Thick Weekday Pill Bars + Glowing Peak Day
  {
    id: '10-weekend',
    pillLabel: '10 Your Week',
    title: 'Weekend Warrior',
    badgeText: '10 / 15 • YOUR WEEK',
    emoji: '📆',
    ...THEME.coral,
    Icon: Calendar,
    kicker: 'WEEKDAY VS. WEEKEND RHYTHM',
    getMetric: (s) => `${s.habits.busiestDayOfWeek}`,
    getSub: (s) => `Active ${s.totals.activeDays} days • Busiest day: ${s.habits.busiestDayCount} payments`,
    renderVisual: (s, _hide, _hideNames, animate = true) => {
      const order = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      const vals = order.map((d) => s.habits.dayOfWeekSpend[d] || 0);
      const maxD = Math.max(...vals, 1);
      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-end gap-2 h-24 px-1">
            {order.map((day, idx) => {
              const pct = Math.max(0.18, vals[idx] / maxD);
              const isPeak = day === s.habits.busiestDayOfWeek;
              const style = isPeak
                ? {
                    height: `${Math.round(pct * 100)}%`,
                    transformOrigin: 'bottom center',
                    boxShadow: '0 0 16px rgba(163, 247, 56, 0.55)',
                  }
                : { height: `${Math.round(pct * 100)}%`, transformOrigin: 'bottom center' };
              return (
                <div key={day} className="flex-1 flex flex-col items-center justify-end gap-1.5 h-full">
                  {animate ? (
                    <motion.span
                      initial={{ transform: 'scaleY(0.16)', opacity: 0.4 }}
                      animate={{ transform: 'scaleY(1)', opacity: 1 }}
                      transition={{ ...SPRING_BAR, delay: idx * 0.04 }}
                      style={style}
                      className={`w-full rounded-full ${isPeak ? 'bg-primary' : 'bg-surface-container-highest'}`}
                    />
                  ) : (
                    <span
                      style={style}
                      className={`w-full rounded-full ${isPeak ? 'bg-primary' : 'bg-surface-container-highest'}`}
                    />
                  )}
                  <span className={`text-[9px] font-mono ${isPeak ? 'text-primary font-bold' : 'text-on-surface-variant'}`}>
                    {day.slice(0, 1)}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] font-mono text-on-surface-variant border-t border-outline-variant/60 pt-1.5">
            <span>WKND SHARE: {Math.round(s.weekendSplit.weekendSharePct)}%</span>
            <span>{s.weekendSplit.weekendDailyMultiplier.toFixed(1)}×/DAY</span>
          </div>
        </div>
      );
    },
    getGentle: () => 'Weekends are meant for unwinding — knowing your peak day keeps plans intentional.',
    getSavage: () => 'Monday to Thursday: monk mode. Peak day hits and you start funding the entire city.',
  },

  // 11 BROKE BEFORE PAYDAY — 5-Bucket Step-Down Drop Bars (🤑 → 🍜)
  {
    id: '11-payday',
    pillLabel: '11 Payday',
    title: 'Broke Before Payday',
    badgeText: '11 / 15 • PAYDAY DROP',
    emoji: '🤑',
    ...THEME.cyan,
    Icon: TrendingDown,
    kicker: 'WEEK 1 VS. MONTH-END VELOCITY',
    getMetric: (s) => `${s.paydayDrop.dropMultiplier.toFixed(1)}× drop`,
    getSub: (s, hide) =>
      hide
        ? 'Spending pace slows sharply by day 25'
        : `🤑 ${formatINRCompact(s.paydayDrop.week1Avg)}/day → 🍜 ${formatINRCompact(s.paydayDrop.monthEndAvg)}/day`,
    renderVisual: (s, hide, _hideNames, animate = true) => {
      const buckets = s.paydayDrop.bucketAvgs;
      const maxB = Math.max(...buckets, 1);
      const labels = ['D1–6', 'D7–12', 'D13–18', 'D19–24', 'D25+'];
      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-end gap-2.5 h-24 px-1">
            {buckets.map((v, i) => {
              const pct = Math.max(0.14, v / maxB);
              const color = i === 0 ? 'bg-primary' : i === buckets.length - 1 ? 'bg-coral' : 'bg-tertiary/75';
              return (
                <div key={i} className="flex-1 flex flex-col items-center justify-end gap-1 h-full">
                  <span className="text-[9px] font-mono text-on-surface-variant tabular-nums">
                    {hide ? '' : formatINRCompact(v)}
                  </span>
                  {animate ? (
                    <motion.span
                      initial={{ transform: 'scaleY(0.12)' }}
                      animate={{ transform: 'scaleY(1)' }}
                      transition={{ ...SPRING_BAR, delay: i * 0.06 }}
                      style={{ height: `${Math.round(pct * 82)}%`, transformOrigin: 'bottom center' }}
                      className={`w-full rounded-t-lg rounded-b-sm ${color}`}
                    />
                  ) : (
                    <span
                      style={{ height: `${Math.round(pct * 82)}%` }}
                      className={`w-full rounded-t-lg rounded-b-sm ${color}`}
                    />
                  )}
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-5 text-center text-[9px] font-mono text-on-surface-variant">
            {labels.map((l, i) => (
              <span key={l}>{i === 0 ? `🤑 ${l}` : i === 4 ? `🍜 ${l}` : l}</span>
            ))}
          </div>
        </div>
      );
    },
    getGentle: () => 'Smoothing out Week 1 makes the final week of every month feel relaxed.',
    getSavage: () => 'Day 1: Ambani energy. Day 25: suddenly checking if Maggi counts as a balanced meal.',
  },

  // 12 FRIEND ECONOMY — Glowing Concentric Radial Friend-Orbit Graph
  {
    id: '12-friends',
    pillLabel: '12 Friends',
    title: 'Friend Economy',
    badgeText: '12 / 15 • YOUR PEOPLE',
    emoji: '🤝',
    ...THEME.violet,
    Icon: Users,
    kicker: 'P2P SPLITS & FAVOURITE HUMANS',
    getMetric: (s) => `${s.friends.uniqueFriends} people`,
    getSub: (s, hide, hideNames) => {
      const top = s.friends.topPaid[0];
      if (!top) return 'Minimal P2P transfers detected';
      return `Most often: ${maskName(top.name, hideNames)} • ${top.count}× • ${displayAmount(top.amount, hide)}`;
    },
    renderVisual: (s, _hide, hideNames, animate = true) => {
      const top = s.friends.topPaid.slice(0, 4);
      const orbitPositions = [
        { left: '50%', top: '12%' },
        { left: '84%', top: '52%' },
        { left: '16%', top: '52%' },
        { left: '50%', top: '88%' },
      ];
      const colors = ['bg-primary text-on-primary', 'bg-secondary text-on-secondary', 'bg-tertiary text-on-tertiary', 'bg-coral text-on-coral'];
      return (
        <div className="relative h-[132px] w-full flex items-center justify-center overflow-hidden">
          {/* Concentric dashed orbit rings */}
          <span className="absolute w-20 h-20 rounded-full border border-dashed border-violet/35" aria-hidden="true" />
          <span className="absolute w-32 h-32 rounded-full border border-dashed border-white/15" aria-hidden="true" />

          {/* Glowing center "You" node */}
          <span
            style={{ boxShadow: '0 0 22px rgba(201, 179, 255, 0.55)' }}
            className="relative z-10 w-12 h-12 rounded-full bg-violet text-on-violet font-display text-xs font-extrabold flex items-center justify-center"
          >
            You
          </span>

          {/* Orbiting friend initial nodes */}
          {top.map((f, i) => {
            const pos = orbitPositions[i];
            const node = (
              <span
                className={`w-9 h-9 rounded-full font-display text-[11px] font-extrabold flex items-center justify-center shadow-lg ${colors[i % colors.length]}`}
                title={maskName(f.name, hideNames)}
              >
                {getInitials(maskName(f.name, hideNames))}
              </span>
            );
            return animate ? (
              <motion.div
                key={f.name}
                style={{ left: pos.left, top: pos.top }}
                initial={{ opacity: 0.25, transform: 'translate(-50%, -50%) scale(0.85)' }}
                animate={{ opacity: 1, transform: 'translate(-50%, -50%) scale(1)' }}
                transition={{ ...SPRING_BAR, delay: 0.08 + i * 0.07 }}
                className="absolute z-10"
              >
                {node}
              </motion.div>
            ) : (
              <div
                key={f.name}
                style={{ left: pos.left, top: pos.top, transform: 'translate(-50%, -50%)' }}
                className="absolute z-10"
              >
                {node}
              </div>
            );
          })}
        </div>
      );
    },
    getGentle: () => 'Shared bills and quick splits keep group plans effortless.',
    getSavage: (s, { hideNames }) => {
      const top = s.friends.topPaid[0];
      return top
        ? `You and ${maskName(top.name, hideNames)} basically run an unregulated micro-economy together.`
        : 'You paid for yourself and left the group chat debt-free.';
    },
  },

  // 13 GUILT INDEX — Proportional 3-Tier Emoji Breakdown + Regret Merchant Logo
  {
    id: '13-guilt',
    pillLabel: '13 Guilt',
    title: 'Guilt Index',
    badgeText: '13 / 15 • GUILT INDEX',
    emoji: '💀',
    ...THEME.dark,
    Icon: Brain,
    kicker: 'YOUR ESSENTIAL VS. REGRET SCORE',
    getMetric: (s) => `${Math.round(s.guiltBreakdown.essentialPct)}% sane`,
    getSub: (s) => `${Math.round(s.guiltBreakdown.lifestylePct)}% lifestyle • ${Math.round(s.guiltBreakdown.regretPct)}% pure regret`,
    renderVisual: (s, hide, hideNames, animate = true) => {
      const e = Math.round(s.guiltBreakdown.essentialPct);
      const l = Math.round(s.guiltBreakdown.lifestylePct);
      const r = Math.max(0, 100 - e - l);
      const topRegret = s.guiltBreakdown.topRegretMerchant;
      return (
        <div className="flex flex-col gap-3">
          <div className="flex h-4 w-full rounded-full overflow-hidden gap-1 bg-surface-container-low">
            {[
              { pct: e, cls: 'bg-primary' },
              { pct: l, cls: 'bg-secondary' },
              { pct: r, cls: 'bg-coral' },
            ].map((seg, i) =>
              animate ? (
                <motion.div
                  key={i}
                  initial={{ transform: 'scaleX(0.1)' }}
                  animate={{ transform: 'scaleX(1)' }}
                  transition={{ ...SPRING_BAR, delay: i * 0.06 }}
                  style={{ width: `${seg.pct}%`, transformOrigin: 'left center' }}
                  className={`${seg.cls} h-full`}
                />
              ) : (
                <div key={i} style={{ width: `${seg.pct}%` }} className={`${seg.cls} h-full`} />
              )
            )}
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-mono">
            <span className="rounded-lg bg-surface-container-high py-1 text-primary">🛡️ {e}%</span>
            <span className="rounded-lg bg-surface-container-high py-1 text-secondary">✨ {l}%</span>
            <span className="rounded-lg bg-surface-container-high py-1 text-coral">💀 {r}%</span>
          </div>
          {topRegret && (
            <div className="flex items-center justify-between gap-2 border-t border-outline-variant/60 pt-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 min-w-0 font-semibold">
                <BrandBadge name={topRegret.name} size={20} />
                <span className="truncate">Top regret: {hideNames ? 'masked' : topRegret.name}</span>
              </span>
              <span className="font-mono text-coral shrink-0 tabular-nums">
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

  // 14 FINAL VERDICT — Oversized Watermark + 2×2 Stat Grid + Spending Habit Anthem
  {
    id: '14-verdict',
    pillLabel: '14 Verdict',
    title: 'Final Verdict',
    badgeText: '14 / 15 • PERSONALITY',
    emoji: '👑',
    ...THEME.lime,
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
        <div className="flex flex-col gap-2.5">
          {/* Crisp 2x2 hairline stat grid matching RupeeWrap final poster */}
          <div className="grid grid-cols-2 rounded-xl border border-outline-variant overflow-hidden bg-surface-container-low">
            <div className="p-2.5 border-r border-b border-outline-variant">
              <span className="block text-[9px] font-mono text-on-surface-variant">SPENT</span>
              <span className="font-display text-sm font-extrabold tabular-nums">
                {hide ? '•••' : formatINRCompact(s.totals.trueSpend)}
              </span>
            </div>
            <div className="p-2.5 border-b border-outline-variant">
              <span className="block text-[9px] font-mono text-on-surface-variant">PAYMENTS</span>
              <span className="font-display text-sm font-extrabold tabular-nums">{s.totals.totalDebits}</span>
            </div>
            <div className="p-2.5 border-r border-outline-variant min-w-0">
              <span className="block text-[9px] font-mono text-on-surface-variant">TOP SPOT</span>
              <span className="flex items-center gap-1.5 text-xs font-bold truncate mt-0.5">
                {topSpot && <BrandBadge name={topSpot.cleanName} category={topSpot.category} size={16} />}
                <span className="truncate">{hideNames ? 'Masked' : topSpot?.cleanName || '—'}</span>
              </span>
            </div>
            <div className="p-2.5 min-w-0">
              <span className="block text-[9px] font-mono text-on-surface-variant">TOP CATEGORY</span>
              <span className="flex items-center gap-1 text-xs font-bold truncate mt-0.5">
                <span aria-hidden="true">{topCat ? CATEGORY_EMOJI[topCat.category] : '💸'}</span>
                <span className="truncate">{topCat?.category || '—'}</span>
              </span>
            </div>
          </div>

          {/* Spotify-style Spending Habit Anthem mini-player */}
          <div className="flex items-center gap-2.5 rounded-xl border border-outline-variant bg-surface-container-high/80 px-2.5 py-2">
            <span
              style={{ backgroundColor: anthem.accentHex }}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-base shrink-0"
              aria-hidden="true"
            >
              {anthem.emoji}
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-[9px] font-mono uppercase tracking-wide text-primary leading-tight">
                YOUR SPENDING ANTHEM
              </span>
              <span className="block text-xs font-bold text-on-surface truncate leading-tight">
                {anthem.title}
              </span>
              <span className="block text-[10px] text-on-surface-variant truncate leading-tight">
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

  // 15 DAILY STREAK — Dense 16×6 Glowing Activity Commit Matrix
  {
    id: '15-streak',
    pillLabel: '15 Streak',
    title: 'Daily Streak',
    badgeText: '15 / 15 • DAILY STREAK',
    emoji: '🔥',
    ...THEME.dark,
    Icon: Flame,
    kicker: 'CONSECUTIVE SPEND DAYS',
    getMetric: (s) => `${s.velocity.longestSpendStreakDays} days`,
    getSub: (s) => `Longest streak • ${s.velocity.zeroSpendDays} zero-spend days`,
    renderVisual: (s, _hide, _hideNames, animate = true) => {
      const palette = ['bg-surface-container-high', 'bg-primary-container', 'bg-primary/70', 'bg-primary'];
      return (
        <div className="flex flex-col gap-2">
          <div className="grid gap-[3px]" style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}>
            {s.contributionGrid.map((lvl, i) =>
              animate ? (
                <motion.span
                  key={i}
                  initial={{ opacity: 0.2 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.2, delay: Math.min(i * 0.004, 0.35) }}
                  className={`aspect-square rounded-[2px] ${palette[lvl] || palette[0]}`}
                />
              ) : (
                <span key={i} className={`aspect-square rounded-[2px] ${palette[lvl] || palette[0]}`} />
              )
            )}
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-on-surface-variant">
            <span>🔥 {s.velocity.longestSpendStreakDays}d streak • 🧘 {s.velocity.zeroSpendDays} calm</span>
            <div className="flex items-center gap-1">
              {palette.map((cls, i) => (
                <span key={i} className={`w-2.5 h-2.5 rounded-[2px] ${cls}`} />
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

export function StitchStoryCard({
  card,
  summary,
  hideAmounts,
  hideNames,
  roastLevel,
  fixedSize,
}: StitchCardProps & { card: StitchCardDefinition }) {
  const shouldReduceMotion = useReducedMotion();
  const animate = !fixedSize && !shouldReduceMotion;
  const Icon = card.Icon;
  const meme = getMemeForCard(card.id, summary, { hideAmounts, hideNames, roastLevel });

  return (
    <CardFrame
      background={card.bgHex}
      fixedSize={fixedSize}
      className="clay-highlight"
    >
      {/* Subtle tonal corner rings */}
      <div
        aria-hidden="true"
        style={{ borderColor: card.fgHex }}
        className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full border-2 opacity-10"
      />
      {card.id === '14-verdict' && (
        <span
          aria-hidden="true"
          style={{ color: card.fgHex }}
          className="pointer-events-none absolute top-11 left-4 font-display text-[46px] font-black tracking-[-0.05em] opacity-[0.06] select-none leading-none"
        >
          RUPEESTORY
        </span>
      )}

      {/* Card Header */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-sans text-[11px] font-semibold px-3 py-1 rounded-full bg-surface-container-lowest text-on-surface leading-none">
          <span aria-hidden="true">{card.emoji}</span>
          {card.badgeText}
        </span>
        <span
          style={{ backgroundColor: card.iconBgHex, color: card.iconFgHex }}
          className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
        >
          <Icon className="h-4 w-4" strokeWidth={2.2} />
        </span>
      </div>

      {/* Main Content */}
      <div style={{ color: card.fgHex }} className="relative z-10 flex flex-col gap-2.5 my-auto">
        <div className="flex flex-col gap-0.5">
          <p className="text-[10.5px] font-semibold tracking-wide opacity-80">
            {card.getKicker ? card.getKicker(summary) : card.kicker}
          </p>
          <h2 className="font-display text-[32px] leading-[1.03] font-extrabold tracking-[-0.03em] tabular-nums">
            {card.getMetric(summary, hideAmounts, hideNames)}
          </h2>
          <p className="text-[12px] font-semibold leading-snug opacity-90 pt-0.5 tabular-nums line-clamp-2">
            {card.getSub(summary, hideAmounts, hideNames)}
          </p>
        </div>

        {/* Dynamic Inner Visual Surface */}
        <div className="rounded-xl p-3 bg-surface-container-lowest text-on-surface">
          {card.renderVisual(summary, hideAmounts, hideNames, animate)}
        </div>

        {/* Habit Meme Strip (compact, fits cleanly inside 360×640) */}
        {meme && (
          <div
            style={{ backgroundColor: 'rgba(13, 15, 14, 0.14)' }}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[10.5px] leading-tight"
          >
            <span className="shrink-0 text-sm" aria-hidden="true">{meme.emoji}</span>
            <span className="min-w-0 truncate">
              <strong className="font-bold">{meme.template}:</strong> {meme.caption}
            </span>
          </div>
        )}
      </div>

      {/* Roast Footer */}
      <footer
        style={{ color: card.fgHex, borderColor: 'rgba(0,0,0,0.16)' }}
        className="relative z-10 flex flex-col gap-1.5 pt-2.5 border-t"
      >
        <p className="text-[12px] leading-snug font-medium line-clamp-2">
          {roastLevel === 'savage'
            ? card.getSavage(summary, { hideAmounts, hideNames })
            : card.getGentle(summary, { hideAmounts, hideNames })}
        </p>
        <div className="flex items-center justify-between text-[9.5px] font-mono opacity-75">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3 w-3" />
            RUPEESTORY • {summary.periodLabel}
          </span>
          <span>0 BYTES UPLOADED</span>
        </div>
      </footer>
    </CardFrame>
  );
}
