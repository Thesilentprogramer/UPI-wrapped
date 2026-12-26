import type { TransactionRecord, WrappedSummary } from '../types/wrapped';
import { formatINR, formatINRCompact, maskName } from '../components/cards/formatters';
import { getSpendingAnthem } from '../engine/soundtrackEngine';

export interface InsightsQueryOptions {
  hideAmounts: boolean;
  hideNames: boolean;
}

export interface InstantInsightReply {
  text: string;
  bullets?: string[];
  matchedIntent: string;
}

export const QUICK_INSIGHT_PROMPTS: string[] = [
  'Top 5 spending spots?',
  'Which subscriptions can I cut?',
  'Show my late-night orders',
  'Weekday vs weekend split?',
  'How can I save money?',
];

function money(amount: number, hideAmounts: boolean, sharePct?: number): string {
  if (hideAmounts) {
    return sharePct !== undefined ? `${Math.round(sharePct)}% share` : '••••';
  }
  return formatINR(amount);
}

function compactMoney(amount: number, hideAmounts: boolean): string {
  if (hideAmounts) return '••••';
  return formatINRCompact(amount);
}

function findMatchingMerchant(
  lowerQuestion: string,
  summary: WrappedSummary,
  transactions: TransactionRecord[]
): { name: string; amount: number; count: number; sharePct: number } | null {
  const realDebits = transactions.filter((t) => !t.isSelfTransfer && t.type === 'DEBIT');
  const merchantTotals = new Map<string, { amount: number; count: number }>();

  for (const tx of realDebits) {
    const key = tx.cleanMerchant.trim();
    if (!key) continue;
    const prev = merchantTotals.get(key) || { amount: 0, count: 0 };
    prev.amount += tx.amount;
    prev.count += 1;
    merchantTotals.set(key, prev);
  }

  for (const tm of summary.topMerchants) {
    if (!merchantTotals.has(tm.cleanName)) {
      merchantTotals.set(tm.cleanName, { amount: tm.amount, count: tm.count });
    }
  }

  // Match longest merchant name first so "Big Basket" beats shorter substrings
  const candidates = [...merchantTotals.entries()]
    .filter(([name]) => name.length >= 3)
    .sort((a, b) => b[0].length - a[0].length);

  for (const [name, stat] of candidates) {
    const lowerName = name.toLowerCase();
    if (lowerQuestion.includes(lowerName)) {
      const sharePct = summary.totals.trueSpend > 0
        ? (stat.amount / summary.totals.trueSpend) * 100
        : 0;
      return { name, amount: stat.amount, count: stat.count, sharePct };
    }
  }

  // Also check single-token keywords from known merchant names (e.g. "swiggy", "uber", "zomato")
  for (const [name, stat] of candidates) {
    const firstWord = name.toLowerCase().split(/\s+/)[0];
    if (firstWord && firstWord.length >= 4 && lowerQuestion.includes(firstWord)) {
      const sharePct = summary.totals.trueSpend > 0
        ? (stat.amount / summary.totals.trueSpend) * 100
        : 0;
      return { name, amount: stat.amount, count: stat.count, sharePct };
    }
  }

  return null;
}

export function answerInstantInsight(
  question: string,
  summary: WrappedSummary,
  transactions: TransactionRecord[],
  opts: InsightsQueryOptions
): InstantInsightReply {
  const { hideAmounts, hideNames } = opts;
  const q = question.trim().toLowerCase();

  if (!q) {
    return {
      matchedIntent: 'empty',
      text: 'Ask anything about your spending — merchants, late-night orders, subscriptions, weekend habits, or ways to save.',
    };
  }

  // 1. Specific merchant lookup (only when user isn't explicitly asking for the top-5 list)
  if (!/\btop\s*5\b|\btop\s*five\b|\btop\s*merchants?\b/.test(q)) {
    const matched = findMatchingMerchant(q, summary, transactions);
    if (matched) {
      const avg = matched.count > 0 ? matched.amount / matched.count : 0;
      const displayName = hideNames ? 'Selected Merchant' : matched.name;
      return {
        matchedIntent: 'merchant',
        text: `${displayName}: ${matched.count} payments totaling ${money(matched.amount, hideAmounts, matched.sharePct)}.`,
        bullets: [
          `Average ticket: ${money(avg, hideAmounts)}`,
          `Share of true spend: ${matched.sharePct.toFixed(1)}%`,
          `Period: ${summary.periodLabel}`,
        ],
      };
    }
  }

  // 2. Subscriptions / AutoPay / Cancel
  if (/(subscri|autopay|mandate|recurring|cancel|cut)/.test(q) && !/save/.test(q)) {
    if (summary.subscriptions.length === 0) {
      return {
        matchedIntent: 'subscriptions',
        text: 'No repeating monthly subscriptions or AutoPay mandates were detected in this period.',
      };
    }
    const bullets = summary.subscriptions.slice(0, 5).map((sub) =>
      `${hideNames ? 'Subscription' : sub.merchant}: ${hideAmounts ? 'masked' : `${formatINR(sub.monthlyAmount)}/mo (${formatINRCompact(sub.annualizedCost)}/yr)`}`
    );
    return {
      matchedIntent: 'subscriptions',
      text: `You have ${summary.subscriptions.length} recurring plans totaling ${hideAmounts ? 'masked annual spend' : `${formatINR(summary.totalAnnualSubscriptions)}/year`}.`,
      bullets,
    };
  }

  // 3. Late-night / midnight / after 11 PM
  if (/(late[\s-]?night|midnight|11\s*pm|after\s*11|night\s*order|sleep|craving)/.test(q)) {
    const latest = summary.habits.latestLateNightTx;
    const bullets: string[] = [
      `Peak active hour overall: ${summary.habits.peakHourLabel}`,
    ];
    if (latest) {
      const latestMerchant = hideNames ? 'masked merchant' : latest.merchant;
      bullets.unshift(
        `Latest order: ${latest.timeLabel} at ${latestMerchant} (${money(latest.amount, hideAmounts)})`
      );
    }
    return {
      matchedIntent: 'late_night',
      text: `You made ${summary.habits.lateNightCount} payments between 11 PM and 4 AM, totaling ${money(summary.habits.lateNightSpend, hideAmounts)}.`,
      bullets,
    };
  }

  // 4. Weekend vs weekday / busiest day
  if (/(weekend|weekday|busiest\s*day|which\s*day|week\s*split)/.test(q)) {
    return {
      matchedIntent: 'weekend',
      text: `${summary.habits.busiestDayOfWeek} is your biggest spending day, and weekends account for ${Math.round(summary.weekendSplit.weekendSharePct)}% of spend.`,
      bullets: [
        `Weekend daily pace: ${summary.weekendSplit.weekendDailyMultiplier.toFixed(1)}× weekday average`,
        `Weekday total: ${money(summary.weekendSplit.weekdaySpend, hideAmounts)} (${summary.weekendSplit.weekdayCount} txns)`,
        `Weekend total: ${money(summary.weekendSplit.weekendSpend, hideAmounts)} (${summary.weekendSplit.weekendCount} txns)`,
        `Busiest single day: ${summary.habits.busiestDayCount} payments`,
      ],
    };
  }

  // 5. Friends / P2P / splits
  if (/(friend|p2p|split|owe|people|transfer\s*to\s*people|who\s*did\s*i\s*pay)/.test(q)) {
    const bullets = summary.friends.topPaid.slice(0, 4).map((f, idx) =>
      `#${idx + 1} ${maskName(f.name, hideNames)}: ${f.count}× (${money(f.amount, hideAmounts)})`
    );
    return {
      matchedIntent: 'friends',
      text: `You sent P2P payments to ${summary.friends.uniqueFriends} people totaling ${money(summary.friends.totalP2POut, hideAmounts)} (received ${money(summary.friends.totalP2PIn, hideAmounts)}).`,
      bullets,
    };
  }

  // 6. Micro-spends / chai / under 100
  if (/(micro|chai|samosa|under\s*100|small\s*pay|tiny|₹20|20\s*rs)/.test(q)) {
    return {
      matchedIntent: 'micro',
      text: `You tapped ${summary.totals.microSpendCount} small payments under ₹100, adding up to ${money(summary.totals.microSpendTotal, hideAmounts)}.`,
      bullets: [
        `Smallest payment: ${money(summary.totals.smallestSpend.amount, hideAmounts)} at ${hideNames ? 'masked spot' : summary.totals.smallestSpend.merchant}`,
        `Average ticket overall: ${money(summary.totals.avgTicketSize, hideAmounts)}`,
      ],
    };
  }

  // 7. Payday drop / month-end
  if (/(payday|salary|month[\s-]?end|week\s*1|broke)/.test(q)) {
    return {
      matchedIntent: 'payday',
      text: `Your daily spend drops ${summary.paydayDrop.dropMultiplier.toFixed(1)}× between Week 1 and month-end.`,
      bullets: [
        `Week 1 daily avg: ${money(summary.paydayDrop.week1Avg, hideAmounts)}/day`,
        `Day 25+ daily avg: ${money(summary.paydayDrop.monthEndAvg, hideAmounts)}/day`,
      ],
    };
  }

  // 8. Biggest single spend / flex / biggest month
  if (/(biggest|largest|highest|flex|peak\s*month|busiest\s*month)/.test(q)) {
    const big = summary.habits.biggestSingleSpend;
    return {
      matchedIntent: 'biggest',
      text: `Biggest single payment: ${money(big.amount, hideAmounts)} at ${hideNames ? 'Top Merchant' : big.merchant}.`,
      bullets: [
        `Busiest month: ${summary.velocity.busiestMonth.label} (${compactMoney(summary.velocity.busiestMonth.spend, hideAmounts)}, ${summary.velocity.busiestMonth.count} txns)`,
        `Quietest month: ${summary.velocity.quietestMonth.label} (${compactMoney(summary.velocity.quietestMonth.spend, hideAmounts)})`,
      ],
    };
  }

  // 9. Savings / cut costs / guilt / regret
  if (/(save|saving|budget|cut|regret|guilt|reduce|advice|tip)/.test(q)) {
    const regretCut = summary.guiltBreakdown.regretAmt * 0.5;
    const subCut = summary.totalAnnualSubscriptions * 0.3;
    const lateCut = summary.habits.lateNightSpend * 0.5;
    const totalPotential = regretCut + subCut + lateCut;
    return {
      matchedIntent: 'savings',
      text: hideAmounts
        ? 'Cutting half of regret/late-night orders and trimming 30% of AutoPay unlocks big annual savings.'
        : `Realistic annual savings opportunity: ~${formatINRCompact(totalPotential)} without touching essentials.`,
      bullets: [
        `Trim 50% of regret spend (${Math.round(summary.guiltBreakdown.regretPct)}% of total): ${hideAmounts ? 'masked' : `save ~${formatINRCompact(regretCut)}`}`,
        `Pause 1–2 unused AutoPay plans: ${hideAmounts ? 'masked' : `save ~${formatINRCompact(subCut)}/yr`}`,
        `Cut half of post-11 PM orders (${summary.habits.lateNightCount} txns): ${hideAmounts ? 'masked' : `save ~${formatINRCompact(lateCut)}`}`,
      ],
    };
  }

  // 10. Anthem / song / archetype / persona
  if (/(anthem|song|music|track|persona|archetype|personality|verdict)/.test(q)) {
    const anthem = getSpendingAnthem(summary);
    return {
      matchedIntent: 'anthem',
      text: `You are "${summary.persona.title}" (${summary.persona.badge}). Your spending anthem is "${anthem.title}" by ${anthem.artist}.`,
      bullets: [
        summary.persona.roastLine,
        `Anthem match: ${anthem.matchReason}`,
      ],
    };
  }

  // 11. Top merchants / categories / overview fallback
  const top5 = summary.topMerchants.slice(0, 5).map((m, idx) =>
    `#${idx + 1} ${hideNames ? `Merchant ${idx + 1}` : m.cleanName}: ${money(m.amount, hideAmounts, m.sharePct)} (${m.count}×)`
  );
  const topCat = summary.categories[0];
  return {
    matchedIntent: 'overview',
    text: `Summary for ${summary.periodLabel}: ${summary.totals.totalDebits} debits totaling ${money(summary.totals.trueSpend, hideAmounts)}. Top category: ${topCat?.category || '—'}.`,
    bullets: top5,
  };
}

export function buildCompactFinancialContext(
  summary: WrappedSummary,
  opts: InsightsQueryOptions
): string {
  const { hideAmounts, hideNames } = opts;
  const topCats = summary.categories
    .slice(0, 4)
    .map((c) => `${c.category}: ${Math.round(c.sharePct)}%${hideAmounts ? '' : ` (${formatINRCompact(c.amount)})`}`)
    .join(', ');
  const topMerchants = summary.topMerchants
    .slice(0, 5)
    .map((m, idx) => `${hideNames ? `Merchant#${idx + 1}` : m.cleanName} (${m.count}x${hideAmounts ? '' : `, ${formatINRCompact(m.amount)}`})`)
    .join(', ');
  const topFriend = summary.friends.topPaid[0];
  const friendLine = topFriend
    ? `${maskName(topFriend.name, hideNames)} (${topFriend.count}x${hideAmounts ? '' : `, ${formatINRCompact(topFriend.amount)}`})`
    : 'none';

  return [
    `Period: ${summary.periodLabel}.`,
    `Archetype: ${summary.persona.title}.`,
    `Total debits: ${summary.totals.totalDebits}. True spend: ${hideAmounts ? '[masked]' : formatINRCompact(summary.totals.trueSpend)}. Inflow: ${hideAmounts ? '[masked]' : formatINRCompact(summary.totals.totalInflow)}.`,
    `Top categories: ${topCats}.`,
    `Top merchants: ${topMerchants}.`,
    `Micro spends (<100): ${summary.totals.microSpendCount}${hideAmounts ? '' : ` (${formatINRCompact(summary.totals.microSpendTotal)})`}.`,
    `Late-night (11PM-4AM): ${summary.habits.lateNightCount}${hideAmounts ? '' : ` (${formatINRCompact(summary.habits.lateNightSpend)})`}. Peak day: ${summary.habits.busiestDayOfWeek}.`,
    `Weekend share: ${Math.round(summary.weekendSplit.weekendSharePct)}%. Payday drop: ${summary.paydayDrop.dropMultiplier.toFixed(1)}x.`,
    `Subscriptions: ${summary.subscriptions.length}${hideAmounts ? '' : ` (${formatINRCompact(summary.totalAnnualSubscriptions)}/yr)`}.`,
    `Top P2P contact: ${friendLine}.`,
  ].join(' ');
}
