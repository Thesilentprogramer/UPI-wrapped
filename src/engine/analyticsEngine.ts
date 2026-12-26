import { buildCloseCircle, p2pIdentityKey } from './closeCircle';
import {
  SOURCE_LABELS,
  type Category,
  type CategoryBreakdownItem,
  type FriendInsight,
  type MerchantTag,
  type MonthlyTrendItem,
  type RivalryInsight,
  type SubscriptionItem,
  type TopMerchantItem,
  type TransactionRecord,
  type WrappedSummary,
} from '../types/wrapped';
import { getDefaultTagForCategory } from '../parsers/merchantNormalizer';
import { classifyPersona } from './personaEngine';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const KNOWN_SUBSCRIPTIONS = [
  'Netflix',
  'Spotify',
  'Apple One / iCloud',
  'Google / YouTube',
  'JioHotstar',
  'Amazon Prime',
  'Streaming OTT',
  'SaaS & AI Tools',
  'Cult.fit / Gym',
];

function formatHourLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return '12:00 AM';
  if (h === 12) return '12:00 PM';
  return h > 12 ? `${h - 12}:00 PM` : `${h}:00 AM`;
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function detectSubscriptions(debits: TransactionRecord[]): SubscriptionItem[] {
  const byMerchant = new Map<string, TransactionRecord[]>();
  for (const tx of debits) {
    if (tx.category === 'Food Delivery' || tx.category === 'Friends & P2P' || tx.category === 'Local & Misc') {
      if (!tx.isRecurring) continue;
    }
    const list = byMerchant.get(tx.cleanMerchant) || [];
    list.push(tx);
    byMerchant.set(tx.cleanMerchant, list);
  }

  const subs: SubscriptionItem[] = [];
  for (const [merchant, txs] of byMerchant.entries()) {
    const isKnown = KNOWN_SUBSCRIPTIONS.includes(merchant) || txs.some((t) => t.isRecurring || t.category === 'Subscriptions');
    const distinctMonths = new Set(txs.map((t) => monthKey(new Date(t.date))));

    if (distinctMonths.size < 2 && !isKnown) continue;

    // Group by similar amounts (±8%)
    const sortedAmts = txs.map((t) => t.amount).sort((a, b) => a - b);
    const medianAmt = sortedAmts[Math.floor(sortedAmts.length / 2)];
    const consistent = txs.filter((t) => Math.abs(t.amount - medianAmt) / Math.max(medianAmt, 1) <= 0.08);
    const consistentMonths = new Set(consistent.map((t) => monthKey(new Date(t.date))));

    if (consistentMonths.size >= 2 || (isKnown && txs.length >= 1)) {
      const avgMonthly = consistent.length > 0
        ? consistent.reduce((s, t) => s + t.amount, 0) / consistent.length
        : medianAmt;
      const days = (consistent.length > 0 ? consistent : txs).map((t) => new Date(t.date).getDate());
      const typicalDay = Math.round(days.reduce((a, b) => a + b, 0) / days.length);

      // Avoid treating giant variable bills as recurring subscriptions unless explicitly marked
      if (!isKnown && avgMonthly < 49) continue;

      subs.push({
        merchant,
        monthlyAmount: Math.round(avgMonthly),
        annualizedCost: Math.round(avgMonthly * 12),
        occurrences: consistent.length || txs.length,
        typicalDay,
      });
    }
  }

  return subs.sort((a, b) => b.annualizedCost - a.annualizedCost).slice(0, 7);
}

function buildRivalry(
  merchantStats: Map<string, { amount: number; count: number; category: Category }>,
  categories: CategoryBreakdownItem[],
  spanDays: number
): RivalryInsight {
  const swiggy = merchantStats.get('Swiggy') || { amount: 0, count: 0 };
  const zomato = merchantStats.get('Zomato') || { amount: 0, count: 0 };

  const blinkit = merchantStats.get('Blinkit') || { amount: 0, count: 0 };
  const zepto = merchantStats.get('Zepto') || { amount: 0, count: 0 };

  const makeCadence = (count: number) => {
    if (count <= 0) return 'No orders recorded';
    const every = Math.max(1, Math.round(spanDays / count));
    return every === 1 ? 'Almost every single day' : `1 order every ${every} days`;
  };

  if (swiggy.count + zomato.count >= 4) {
    const combinedAmount = swiggy.amount + zomato.amount;
    const combinedCount = swiggy.count + zomato.count;
    return {
      title: 'Swiggy vs. Zomato',
      leftName: 'Swiggy',
      leftAmount: swiggy.amount,
      leftCount: swiggy.count,
      rightName: 'Zomato',
      rightAmount: zomato.amount,
      rightCount: zomato.count,
      combinedAmount,
      combinedCount,
      cadenceText: makeCadence(combinedCount),
    };
  }

  if (blinkit.count + zepto.count >= 4) {
    const combinedAmount = blinkit.amount + zepto.amount;
    const combinedCount = blinkit.count + zepto.count;
    return {
      title: 'Blinkit vs. Zepto',
      leftName: 'Blinkit',
      leftAmount: blinkit.amount,
      leftCount: blinkit.count,
      rightName: 'Zepto',
      rightAmount: zepto.amount,
      rightCount: zepto.count,
      combinedAmount,
      combinedCount,
      cadenceText: makeCadence(combinedCount),
    };
  }

  const c1 = categories[0] || { category: 'Food Delivery', amount: 0, count: 0 };
  const c2 = categories[1] || { category: 'Shopping', amount: 0, count: 0 };
  return {
    title: `${c1.category} vs. ${c2.category}`,
    leftName: c1.category,
    leftAmount: c1.amount,
    leftCount: c1.count,
    rightName: c2.category,
    rightAmount: c2.amount,
    rightCount: c2.count,
    combinedAmount: c1.amount + c2.amount,
    combinedCount: c1.count + c2.count,
    cadenceText: makeCadence(c1.count + c2.count),
  };
}

export interface ComputeSummaryOptions {
  totalFiles: number;
  rawTxCount: number;
  duplicatesRemoved: number;
  sampleMergedUtr?: string;
  merchantTags?: Record<string, MerchantTag>;
  periodFilter?: string; // 'ALL' | 'LAST_12M' | '2026' | '2025' etc.
}

export function filterTransactionsByPeriod(
  transactions: TransactionRecord[],
  periodFilter = 'ALL'
): TransactionRecord[] {
  if (!periodFilter || periodFilter === 'ALL') return transactions;
  if (periodFilter === 'LAST_12M') {
    const newestMs = transactions.reduce((max, t) => Math.max(max, new Date(t.date).getTime()), 0);
    if (!newestMs) return transactions;
    const cutoff = newestMs - 365 * 86400 * 1000;
    return transactions.filter((t) => new Date(t.date).getTime() >= cutoff);
  }
  if (/^\d{4}$/.test(periodFilter)) {
    const yr = parseInt(periodFilter, 10);
    return transactions.filter((t) => new Date(t.date).getFullYear() === yr);
  }
  return transactions;
}

export function computeWrappedSummary(
  dedupedTransactions: TransactionRecord[],
  options: ComputeSummaryOptions
): WrappedSummary {
  const filtered = filterTransactionsByPeriod(dedupedTransactions, options.periodFilter);
  const userTags = options.merchantTags || {};

  const excludedSelfDebits = filtered.filter((t) => t.isSelfTransfer && t.type === 'DEBIT');
  const excludedSelfTransfersCount = excludedSelfDebits.length;
  const excludedSelfTransfersAmount = excludedSelfDebits.reduce((s, t) => s + t.amount, 0);

  const realTxs = filtered.filter((t) => !t.isSelfTransfer);
  const debits = realTxs.filter((t) => t.type === 'DEBIT');
  const credits = realTxs.filter((t) => t.type === 'CREDIT');

  const dates = realTxs.map((t) => new Date(t.date)).sort((a, b) => a.getTime() - b.getTime());
  const startDate = dates[0] || new Date();
  const endDate = dates[dates.length - 1] || new Date();
  const spanDays = Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1);

  const periodLabel =
    options.periodFilter && /^\d{4}$/.test(options.periodFilter)
      ? options.periodFilter
      : startDate.getFullYear() === endDate.getFullYear()
        ? `${startDate.getFullYear()}`
        : `${MONTH_SHORT[startDate.getMonth()]} ’${String(startDate.getFullYear()).slice(2)} – ${MONTH_SHORT[endDate.getMonth()]} ’${String(endDate.getFullYear()).slice(2)}`;

  const trueSpend = debits.reduce((s, t) => s + t.amount, 0);
  const totalInflow = credits.reduce((s, t) => s + t.amount, 0);
  const totalDebits = debits.length;

  const activeDaySet = new Set(debits.map((t) => dayKey(new Date(t.date))));
  const activeDays = activeDaySet.size;
  const avgDailySpend = trueSpend / Math.max(spanDays, 1);
  const avgTicketSize = totalDebits > 0 ? trueSpend / totalDebits : 0;

  // Micro spends (< ₹100)
  const microSpends = debits.filter((t) => t.amount > 0 && t.amount < 100);
  const microSpendCount = microSpends.length;
  const microSpendTotal = microSpends.reduce((s, t) => s + t.amount, 0);

  const smallestTx = debits.reduce<TransactionRecord | null>(
    (min, t) => (!min || t.amount < min.amount ? t : min),
    null
  );

  // Categories
  const catMap = new Map<Category, { amount: number; count: number }>();
  for (const tx of debits) {
    const prev = catMap.get(tx.category) || { amount: 0, count: 0 };
    prev.amount += tx.amount;
    prev.count += 1;
    catMap.set(tx.category, prev);
  }
  const categories: CategoryBreakdownItem[] = [...catMap.entries()]
    .map(([category, v]) => ({
      category,
      amount: v.amount,
      count: v.count,
      sharePct: trueSpend > 0 ? (v.amount / trueSpend) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Top merchants
  const merchantMap = new Map<string, { amount: number; count: number; category: Category }>();
  for (const tx of debits) {
    const prev = merchantMap.get(tx.cleanMerchant) || { amount: 0, count: 0, category: tx.category };
    prev.amount += tx.amount;
    prev.count += 1;
    merchantMap.set(tx.cleanMerchant, prev);
  }

  const topMerchants: TopMerchantItem[] = [...merchantMap.entries()]
    .map(([cleanName, v]) => ({
      cleanName,
      category: v.category,
      amount: v.amount,
      count: v.count,
      sharePct: trueSpend > 0 ? (v.amount / trueSpend) * 100 : 0,
      defaultTag: userTags[cleanName] || getDefaultTagForCategory(v.category),
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 15);

  // Rivalry
  const rivalry = buildRivalry(merchantMap, categories, spanDays);

  // Friends & P2P
  const p2pOutMap = new Map<string, { amount: number; count: number }>();
  const p2pInMap = new Map<string, { amount: number; count: number }>();
  let totalP2POut = 0;
  let totalP2PIn = 0;
  const uniqueFriendNames = new Set<string>();

  for (const tx of realTxs) {
    if (tx.category !== 'Friends & P2P') continue;
    uniqueFriendNames.add(p2pIdentityKey(tx));
    if (tx.type === 'DEBIT') {
      totalP2POut += tx.amount;
      const prev = p2pOutMap.get(tx.cleanMerchant) || { amount: 0, count: 0 };
      prev.amount += tx.amount;
      prev.count += 1;
      p2pOutMap.set(tx.cleanMerchant, prev);
    } else {
      totalP2PIn += tx.amount;
      const prev = p2pInMap.get(tx.cleanMerchant) || { amount: 0, count: 0 };
      prev.amount += tx.amount;
      prev.count += 1;
      p2pInMap.set(tx.cleanMerchant, prev);
    }
  }

  const topPaid: FriendInsight[] = [...p2pOutMap.entries()]
    .map(([name, v]) => ({ name, amount: v.amount, count: v.count }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const topReceivedFrom: FriendInsight | undefined = [...p2pInMap.entries()]
    .map(([name, v]) => ({ name, amount: v.amount, count: v.count }))
    .sort((a, b) => b.amount - a.amount)[0];

  // Subscriptions
  const subscriptions = detectSubscriptions(debits);
  const totalAnnualSubscriptions = subscriptions.reduce((s, sub) => s + sub.annualizedCost, 0);

  // Habits & Clock
  const hourlySpend = new Array<number>(24).fill(0);
  const hourlyCounts = new Array<number>(24).fill(0);
  const dayOfWeekSpend: Record<string, number> = {
    Monday: 0,
    Tuesday: 0,
    Wednesday: 0,
    Thursday: 0,
    Friday: 0,
    Saturday: 0,
    Sunday: 0,
  };
  const dailyTotals = new Map<string, { amount: number; count: number }>();

  let timedDebitCount = 0;
  let lateNightCount = 0;
  let lateNightSpend = 0;
  let latestLateNightRecord: { tx: TransactionRecord; score: number; hour: number; minute: number } | null = null;
  let weekendSpend = 0;
  let weekendCount = 0;
  let weekdaySpend = 0;
  let weekdayCount = 0;
  let biggestTx: TransactionRecord | null = null;

  for (const tx of debits) {
    const dt = new Date(tx.date);
    const hr = dt.getHours();
    const min = dt.getMinutes();
    const dow = WEEKDAYS[dt.getDay()];

    if (tx.hasTime) {
      timedDebitCount++;
      hourlySpend[hr] += tx.amount;
      hourlyCounts[hr] += 1;
      if (hr >= 23 || hr < 4) {
        lateNightCount++;
        lateNightSpend += tx.amount;
        const nightOrderScore = (hr < 4 ? hr + 24 : hr) * 60 + min;
        if (!latestLateNightRecord || nightOrderScore > latestLateNightRecord.score) {
          latestLateNightRecord = { tx, score: nightOrderScore, hour: hr, minute: min };
        }
      }
    }

    dayOfWeekSpend[dow] = (dayOfWeekSpend[dow] || 0) + tx.amount;
    if (dow === 'Friday' || dow === 'Saturday' || dow === 'Sunday') {
      weekendSpend += tx.amount;
      weekendCount += 1;
    } else {
      weekdaySpend += tx.amount;
      weekdayCount += 1;
    }

    const dk = dayKey(dt);
    const dPrev = dailyTotals.get(dk) || { amount: 0, count: 0 };
    dPrev.amount += tx.amount;
    dPrev.count += 1;
    dailyTotals.set(dk, dPrev);

    if (!biggestTx || tx.amount > biggestTx.amount) {
      biggestTx = tx;
    }
  }

  const hasReliableTimeData = timedDebitCount >= Math.max(3, Math.floor(debits.length * 0.15));
  let peakHour = 20;
  let peakVal = -1;
  if (hasReliableTimeData) {
    for (let h = 0; h < 24; h++) {
      if (hourlyCounts[h] > peakVal) {
        peakVal = hourlyCounts[h];
        peakHour = h;
      }
    }
  }

  const busiestDayOfWeek =
    Object.entries(dayOfWeekSpend).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Saturday';

  const biggestDayEntry = [...dailyTotals.entries()].sort((a, b) => b[1].amount - a[1].amount)[0];
  const busiestDayCount = Math.max(0, ...[...dailyTotals.values()].map((d) => d.count));

  const formatExact12h = (hour: number, minute: number): string => {
    const h12 = hour % 12 || 12;
    const ampm = hour >= 12 ? 'PM' : 'AM';
    return `${h12}:${String(minute).padStart(2, '0')} ${ampm}`;
  };

  const latestLateNightTx = latestLateNightRecord
    ? {
        merchant: latestLateNightRecord.tx.cleanMerchant,
        timeLabel: formatExact12h(latestLateNightRecord.hour, latestLateNightRecord.minute),
        amount: latestLateNightRecord.tx.amount,
        hour: latestLateNightRecord.hour,
      }
    : undefined;

  // Monthly Trend
  const monthMap = new Map<string, { spend: number; inflow: number; count: number }>();
  for (const tx of realTxs) {
    const dt = new Date(tx.date);
    const mk = monthKey(dt);
    const prev = monthMap.get(mk) || { spend: 0, inflow: 0, count: 0 };
    if (tx.type === 'DEBIT') {
      prev.spend += tx.amount;
      prev.count += 1;
    } else {
      prev.inflow += tx.amount;
    }
    monthMap.set(mk, prev);
  }

  const monthlyTrend: MonthlyTrendItem[] = [...monthMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([mk, v]) => {
      const [y, m] = mk.split('-');
      return {
        monthKey: mk,
        label: `${MONTH_SHORT[parseInt(m, 10) - 1]} ’${y.slice(2)}`,
        spend: v.spend,
        inflow: v.inflow,
        count: v.count,
      };
    });

  // Guilt / Vibe breakdown (driven by user tags with smart defaults)
  let essentialAmt = 0;
  let lifestyleAmt = 0;
  let regretAmt = 0;
  const regretMerchants = new Map<string, { amount: number; count: number }>();

  for (const tx of debits) {
    const tag: MerchantTag = userTags[tx.cleanMerchant] || getDefaultTagForCategory(tx.category);
    if (tag === 'Essential') essentialAmt += tx.amount;
    else if (tag === 'Regret') {
      regretAmt += tx.amount;
      const rPrev = regretMerchants.get(tx.cleanMerchant) || { amount: 0, count: 0 };
      rPrev.amount += tx.amount;
      rPrev.count += 1;
      regretMerchants.set(tx.cleanMerchant, rPrev);
    } else {
      lifestyleAmt += tx.amount;
    }
  }

  const safeTotal = Math.max(trueSpend, 1);
  const topRegretEntry = [...regretMerchants.entries()].sort((a, b) => b[1].amount - a[1].amount)[0];

  // Velocity metrics (streaks, zero-spend days, busiest/quietest months)
  const sortedActiveDays = [...activeDaySet].sort();
  let longestSpendStreakDays = sortedActiveDays.length > 0 ? 1 : 0;
  let currentStreak = longestSpendStreakDays;
  for (let i = 1; i < sortedActiveDays.length; i++) {
    const prevMs = new Date(`${sortedActiveDays[i - 1]}T00:00:00`).getTime();
    const currMs = new Date(`${sortedActiveDays[i]}T00:00:00`).getTime();
    const diffDays = Math.round((currMs - prevMs) / 86400000);
    if (diffDays === 1) {
      currentStreak++;
      if (currentStreak > longestSpendStreakDays) longestSpendStreakDays = currentStreak;
    } else if (diffDays > 1) {
      currentStreak = 1;
    }
  }
  const zeroSpendDays = Math.max(0, spanDays - activeDays);
  const avgSwipesPerWeek = totalDebits / Math.max(spanDays / 7, 1);

  const spendMonths = monthlyTrend.filter((m) => m.spend > 0);
  const busiestMonthItem = [...spendMonths].sort((a, b) => b.spend - a.spend)[0];
  const quietestMonthItem = [...spendMonths].sort((a, b) => a.spend - b.spend)[0];

  // Quick-commerce breakdown
  const quickComDebits = debits.filter((t) => t.category === 'Groceries & Quick-Com');
  const quickComMap = new Map<string, { amount: number; count: number }>();
  for (const tx of quickComDebits) {
    const prev = quickComMap.get(tx.cleanMerchant) || { amount: 0, count: 0 };
    prev.amount += tx.amount;
    prev.count += 1;
    quickComMap.set(tx.cleanMerchant, prev);
  }
  const quickComTotalAmt = quickComDebits.reduce((s, t) => s + t.amount, 0);
  const quickComTotalCount = quickComDebits.length;
  const quickComTopApps = [...quickComMap.entries()]
    .map(([name, v]) => ({ name, amount: v.amount, count: v.count }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 3);

  // Weekend vs Weekday burn split
  const weekendSharePct = (weekendSpend / safeTotal) * 100;
  const weekendDailyMultiplier = (weekendSpend / 3) / Math.max(weekdaySpend / 4, 1);

  // Cashflow & investments
  const investmentTotal = catMap.get('Investments')?.amount || 0;
  const investmentSharePct = (investmentTotal / safeTotal) * 100;
  const netSurplus = totalInflow - trueSpend;
  const savingsRatePct =
    totalInflow > 0
      ? Math.max(-100, Math.min(100, ((totalInflow - trueSpend + investmentTotal) / totalInflow) * 100))
      : 0;

  // Commute tracker (separate long-distance flights/stays/trains from local cab/auto km estimate)
  const LONG_DISTANCE_TRAVEL = new Set([
    'IndiGo',
    'Airlines',
    'MakeMyTrip',
    'Travel Booking',
    'Stays & Hotels',
    'IRCTC',
  ]);
  const commuteDebits = debits.filter((t) => t.category === 'Commute & Travel');
  const commuteTotalAmt = commuteDebits.reduce((s, t) => s + t.amount, 0);
  const localCommuteDebits = commuteDebits.filter((t) => !LONG_DISTANCE_TRAVEL.has(t.cleanMerchant));
  const flightsAndStaysDebits = commuteDebits.filter((t) => LONG_DISTANCE_TRAVEL.has(t.cleanMerchant));
  const localCommuteAmt = localCommuteDebits.reduce((s, t) => s + t.amount, 0);
  const flightsAndStaysAmt = flightsAndStaysDebits.reduce((s, t) => s + t.amount, 0);
  const commuteRideCount = commuteDebits.length;
  const commuteEstimatedKm = Math.round(localCommuteAmt / 18.5);
  const commuteAppSet = new Map<string, number>();
  for (const tx of commuteDebits) {
    commuteAppSet.set(tx.cleanMerchant, (commuteAppSet.get(tx.cleanMerchant) || 0) + 1);
  }
  const commuteTopApps = [...commuteAppSet.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name]) => name);

  // 3x7 Mon..Sun swipe heatmap: row 0 = Morning (5-11), row 1 = Afternoon (12-17), row 2 = Eve/Night (18-4)
  const rawHeatmap: number[][] = [
    new Array<number>(7).fill(0),
    new Array<number>(7).fill(0),
    new Array<number>(7).fill(0),
  ];
  for (const tx of debits) {
    const dt = new Date(tx.date);
    const col = (dt.getDay() + 6) % 7; // Mon=0 .. Sun=6
    const hr = dt.getHours();
    const row = hr >= 5 && hr <= 11 ? 0 : hr >= 12 && hr <= 17 ? 1 : 2;
    rawHeatmap[row][col] += 1;
  }
  const maxHeat = Math.max(...rawHeatmap.flat(), 1);
  const weekdayHeatmap = rawHeatmap.map((r) =>
    r.map((cnt) => {
      if (cnt === 0) return 0;
      const ratio = cnt / maxHeat;
      if (ratio < 0.35) return 1;
      if (ratio < 0.7) return 2;
      return 3;
    })
  );

  // Unique human-readable source labels
  const rawSources = [...new Set(dedupedTransactions.map((t) => t.source))];
  const nonDemoSources = rawSources.filter((s) => s !== 'demo');
  const sourceLabels = (nonDemoSources.length > 0 ? nonDemoSources : rawSources).map(
    (s) => SOURCE_LABELS[s] || s
  );

  // Payday drop (5 buckets across day of month: 1-6, 7-12, 13-18, 19-24, 25-31)
  const bucketTotals = [0, 0, 0, 0, 0];
  const bucketCounts = [0, 0, 0, 0, 0];
  for (const tx of debits) {
    const dom = new Date(tx.date).getDate();
    const bi = dom <= 6 ? 0 : dom <= 12 ? 1 : dom <= 18 ? 2 : dom <= 24 ? 3 : 4;
    bucketTotals[bi] += tx.amount;
    bucketCounts[bi] += 1;
  }
  const bucketAvgs = bucketTotals.map((tot, i) =>
    bucketCounts[i] > 0 ? Math.round(tot / bucketCounts[i]) : 0
  );
  const week1Avg = bucketAvgs[0];
  const monthEndAvg = bucketAvgs[4];
  const dropMultiplier = monthEndAvg > 0 ? week1Avg / monthEndAvg : week1Avg > 0 ? 1 : 0;

  // 96-cell GitHub-style contribution graph
  const gridBuckets = new Array<number>(96).fill(0);
  const startMs = startDate.getTime();
  const totalSpanMs = Math.max(86400000, endDate.getTime() - startMs);
  for (const tx of debits) {
    const idx = Math.min(95, Math.max(0, Math.floor(((new Date(tx.date).getTime() - startMs) / totalSpanMs) * 96)));
    gridBuckets[idx] += 1;
  }
  const maxBucket = Math.max(...gridBuckets, 1);
  const contributionGrid = gridBuckets.map((cnt) => {
    if (cnt === 0) return 0;
    const ratio = cnt / maxBucket;
    if (ratio < 0.34) return 1;
    if (ratio < 0.7) return 2;
    return 3;
  });

  const rawVolume = trueSpend + excludedSelfTransfersAmount;

  const foodSharePct = ((catMap.get('Food Delivery')?.amount || 0) / safeTotal) * 100;
  const quickComSharePct = (quickComTotalAmt / safeTotal) * 100;
  const p2pSharePct = ((catMap.get('Friends & P2P')?.amount || 0) / safeTotal) * 100;
  const investSharePct = investmentSharePct;
  const regretPct = (regretAmt / safeTotal) * 100;

  const persona = classifyPersona({
    trueSpend,
    foodSharePct,
    quickComSharePct,
    microSpendCount,
    microSpendTotal,
    lateNightCount,
    p2pSharePct,
    investSharePct,
    subscriptionAnnual: totalAnnualSubscriptions,
    weekendSharePct,
    regretPct,
  });

  return {
    periodLabel,
    dateRange: {
      start: startDate.toISOString(),
      end: endDate.toISOString(),
    },
    stats: {
      totalFiles: options.totalFiles,
      rawTxCount: options.rawTxCount,
      duplicatesRemoved: options.duplicatesRemoved,
      excludedSelfTransfersCount,
      excludedSelfTransfersAmount,
      sampleMergedUtr: options.sampleMergedUtr,
      sourceLabels,
    },
    totals: {
      trueSpend,
      totalInflow,
      netFlow: totalInflow - trueSpend,
      totalDebits,
      activeDays,
      avgDailySpend,
      avgTicketSize,
      microSpendCount,
      microSpendTotal,
      smallestSpend: smallestTx
        ? { merchant: smallestTx.cleanMerchant, amount: smallestTx.amount, date: smallestTx.date }
        : { merchant: '—', amount: 0, date: startDate.toISOString() },
    },
    categories,
    rivalry,
    topMerchants,
    friends: {
      topPaid,
      topReceivedFrom,
      totalP2POut,
      totalP2PIn,
      uniqueFriends: uniqueFriendNames.size,
      circle: buildCloseCircle(realTxs),
    },
    subscriptions,
    totalAnnualSubscriptions,
    habits: {
      hourlySpend,
      hourlyCounts,
      peakHour,
      peakHourLabel: hasReliableTimeData ? formatHourLabel(peakHour) : 'Evenings',
      lateNightCount,
      lateNightSpend,
      busiestDayOfWeek,
      dayOfWeekSpend,
      biggestSingleSpend: biggestTx
        ? { merchant: biggestTx.cleanMerchant, amount: biggestTx.amount, date: biggestTx.date, utr: biggestTx.utr }
        : { merchant: '—', amount: 0, date: startDate.toISOString() },
      biggestDay: biggestDayEntry
        ? { date: biggestDayEntry[0], amount: biggestDayEntry[1].amount, count: biggestDayEntry[1].count }
        : { date: dayKey(startDate), amount: 0, count: 0 },
      busiestDayCount,
      latestLateNightTx,
      hasReliableTimeData,
      weekdayHeatmap,
    },
    commute: {
      totalAmt: commuteTotalAmt,
      localCommuteAmt,
      flightsAndStaysAmt,
      rideCount: commuteRideCount,
      estimatedKm: commuteEstimatedKm,
      topApps: commuteTopApps,
    },
    paydayDrop: {
      week1Avg,
      monthEndAvg,
      dropMultiplier,
      bucketAvgs,
    },
    contributionGrid,
    rawVolume,
    monthlyTrend,
    guiltBreakdown: {
      essentialPct: (essentialAmt / safeTotal) * 100,
      lifestylePct: (lifestyleAmt / safeTotal) * 100,
      regretPct,
      essentialAmt,
      lifestyleAmt,
      regretAmt,
      topRegretMerchant: topRegretEntry
        ? { name: topRegretEntry[0], amount: topRegretEntry[1].amount, count: topRegretEntry[1].count }
        : undefined,
    },
    velocity: {
      longestSpendStreakDays,
      zeroSpendDays,
      avgSwipesPerWeek,
      busiestMonth: busiestMonthItem
        ? { label: busiestMonthItem.label, spend: busiestMonthItem.spend, count: busiestMonthItem.count }
        : { label: periodLabel, spend: 0, count: 0 },
      quietestMonth: quietestMonthItem
        ? { label: quietestMonthItem.label, spend: quietestMonthItem.spend, count: quietestMonthItem.count }
        : { label: periodLabel, spend: 0, count: 0 },
    },
    quickCom: {
      totalAmt: quickComTotalAmt,
      totalCount: quickComTotalCount,
      avgBasket: quickComTotalCount > 0 ? quickComTotalAmt / quickComTotalCount : 0,
      topApps: quickComTopApps,
    },
    weekendSplit: {
      weekdaySpend,
      weekdayCount,
      weekendSpend,
      weekendCount,
      weekendSharePct,
      weekendDailyMultiplier,
    },
    cashflow: {
      savingsRatePct,
      investmentTotal,
      investmentSharePct,
      netSurplus,
    },
    persona,
  };
}
