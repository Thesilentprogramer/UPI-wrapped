import { useMemo, useState } from 'react';
import NumberFlow from '@number-flow/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Virtuoso } from 'react-virtuoso';
import { Repeat, Search } from 'lucide-react';
import {
  ALL_CATEGORIES,
  SOURCE_LABELS,
  type Category,
  type TransactionRecord,
  type WrappedSummary,
} from '../../types/wrapped';
import { formatINR, formatINRCompact, formatShortDate, maskName } from '../cards/formatters';
import { clayCardVariants, cn } from '../ui/primitives';

interface AnalyticsDashboardProps {
  summary: WrappedSummary;
  transactions: TransactionRecord[];
  hideAmounts: boolean;
  hideNames: boolean;
  onToggleSelfTransfer: (txId: string) => void;
  onChangeCategory: (txId: string, category: Category) => void;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
  hideAmounts: boolean;
}

function MonthlyChartTooltip({ active, payload, label, hideAmounts }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-xs shadow-lg space-y-1">
      <p className="font-mono font-bold text-on-surface">{label}</p>
      {payload.map((entry) => (
        <div key={entry.name} className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
            <span
              className="h-2 w-2 rounded-sm"
              style={{ backgroundColor: entry.color }}
            />
            {entry.name}
          </span>
          <span className="font-mono font-bold text-on-surface tabular-nums">
            {hideAmounts ? 'Hidden' : formatINR(Number(entry.value || 0))}
          </span>
        </div>
      ))}
    </div>
  );
}

const INR_FORMAT = {
  style: 'currency' as const,
  currency: 'INR',
  maximumFractionDigits: 0,
};

export function AnalyticsDashboard({
  summary,
  transactions,
  hideAmounts,
  hideNames,
  onToggleSelfTransfer,
  onChangeCategory,
}: AnalyticsDashboardProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'DEBIT' | 'CREDIT'>('ALL');

  const avgMonthly =
    summary.monthlyTrend.length > 0
      ? summary.totals.trueSpend / summary.monthlyTrend.length
      : summary.totals.trueSpend;

  const filteredTxs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (catFilter !== 'ALL' && tx.category !== catFilter) return false;
      if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
      if (q) {
        const hay = `${tx.cleanMerchant} ${tx.rawDescription} ${tx.utr || ''} ${tx.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, search, catFilter, typeFilter]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6 w-full flex-1 text-on-surface">
      {/* KPI Clay Strip with NumberFlow rolling counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={cn(clayCardVariants({ tone: 'yellow' }), 'rounded-[20px] p-5')}>
          <p className="text-xs font-bold tracking-wide">TRUE SPEND</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tabular-nums">
            {hideAmounts ? (
              `${summary.totals.totalDebits} swipes`
            ) : (
              <NumberFlow value={Math.round(summary.totals.trueSpend)} format={INR_FORMAT} locales="en-IN" />
            )}
          </p>
          <p className="mt-1 text-xs opacity-80 tabular-nums">
            {summary.stats.excludedSelfTransfersCount} self-transfers cut
          </p>
        </div>

        <div className={cn(clayCardVariants({ tone: 'lime' }), 'rounded-[20px] p-5')}>
          <p className="text-xs font-bold tracking-wide">TOTAL INFLOW</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tabular-nums">
            {hideAmounts ? (
              'Hidden'
            ) : (
              <NumberFlow value={Math.round(summary.totals.totalInflow)} format={INR_FORMAT} locales="en-IN" />
            )}
          </p>
          <p className="mt-1 text-xs opacity-80">salary, splits &amp; refunds</p>
        </div>

        <div className={cn(clayCardVariants({ tone: 'obsidian' }), 'rounded-[20px] p-5')}>
          <p className="text-xs font-semibold text-on-surface-variant">NET CASHFLOW</p>
          <p
            className={cn(
              'mt-1 font-display text-2xl sm:text-3xl font-extrabold tabular-nums',
              summary.totals.netFlow >= 0 ? 'text-primary' : 'text-coral'
            )}
          >
            {hideAmounts ? (
              summary.totals.netFlow >= 0 ? 'Positive' : 'Deficit'
            ) : (
              <NumberFlow value={Math.round(summary.totals.netFlow)} format={INR_FORMAT} locales="en-IN" />
            )}
          </p>
          <p className="mt-1 text-xs text-on-surface-variant">{summary.periodLabel}</p>
        </div>

        <div className={cn(clayCardVariants({ tone: 'obsidian' }), 'rounded-[20px] p-5')}>
          <p className="text-xs font-semibold text-on-surface-variant">AVG MONTHLY</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-tertiary tabular-nums">
            {hideAmounts ? (
              `${summary.monthlyTrend.length} mo`
            ) : (
              <NumberFlow value={Math.round(avgMonthly)} format={INR_FORMAT} locales="en-IN" />
            )}
          </p>
          <p className="mt-1 text-xs text-on-surface-variant tabular-nums">
            {summary.monthlyTrend.length} active months
          </p>
        </div>
      </div>

      {/* Interactive Monthly Outflow vs. Inflow Chart (Recharts) */}
      <div className="rounded-[24px] border border-outline-variant bg-surface-container p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="font-display text-xl font-bold text-on-surface">
              Monthly Outflow vs. Inflow
            </h2>
            <p className="text-xs text-on-surface-variant">
              Self-transfers and duplicate UTR rows are already excluded. Hover bars for exact totals.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-on-surface-variant">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-secondary" /> Spend
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-primary" /> Inflow
            </span>
          </div>
        </div>

        <div className="w-full h-[230px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={summary.monthlyTrend} barGap={4} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2F3130" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: '#ABABA9', fontSize: 11, fontFamily: 'Fragment Mono, monospace' }}
                axisLine={{ stroke: '#2F3130' }}
                tickLine={false}
              />
              <YAxis
                hide={hideAmounts}
                tickFormatter={(v) => formatINRCompact(Number(v))}
                tick={{ fill: '#ABABA9', fontSize: 10, fontFamily: 'Fragment Mono, monospace' }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip
                cursor={{ fill: 'rgba(255, 255, 255, 0.04)' }}
                content={<MonthlyChartTooltip hideAmounts={hideAmounts} />}
              />
              <Bar dataKey="spend" name="Spend" fill="#F9E836" radius={[4, 4, 0, 0]} maxBarSize={22} />
              <Bar dataKey="inflow" name="Inflow" fill="#A3F738" radius={[4, 4, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Virtualized Transaction Ledger (React Virtuoso) */}
      <div className="rounded-[24px] border border-outline-variant bg-surface-container overflow-hidden">
        <div className="p-5 border-b border-outline-variant flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-on-surface">Transaction Ledger</h2>
            <p className="text-xs text-on-surface-variant tabular-nums">
              {filteredTxs.length} virtualized rows — edits live-update all 15 cards.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search merchant or UTR…"
                className="rounded-full border border-outline-variant bg-surface-container-lowest pl-9 pr-3.5 py-1.5 text-xs text-on-surface placeholder:text-outline focus:border-primary focus:outline-none w-52"
              />
            </div>

            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="rounded-full border border-outline-variant bg-surface-container-low px-3 py-1.5 text-xs text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="ALL">All Categories</option>
              {ALL_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'DEBIT' | 'CREDIT')}
              className="rounded-full border border-outline-variant bg-surface-container-low px-3 py-1.5 text-xs text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="ALL">Debit + Credit</option>
              <option value="DEBIT">Debits Only</option>
              <option value="CREDIT">Credits Only</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto clean-scroll">
          <div className="min-w-[680px]">
            {/* Sticky column header */}
            <div className="grid grid-cols-[88px_minmax(150px,1.4fr)_180px_140px_110px_56px] items-center bg-surface-container-low text-[11px] font-semibold text-on-surface-variant border-b border-outline-variant px-4 py-3">
              <span>Date</span>
              <span>Merchant</span>
              <span>Category</span>
              <span>Source / UTR</span>
              <span className="text-right">Amount</span>
              <span className="text-right">Self</span>
            </div>

            {filteredTxs.length === 0 ? (
              <div className="py-16 text-center text-sm text-on-surface-variant">
                No transactions match your current search or filters.
              </div>
            ) : (
              <Virtuoso
                style={{ height: 480 }}
                className="clean-scroll"
                data={filteredTxs}
                itemContent={(_, tx) => {
                  const name =
                    tx.category === 'Friends & P2P'
                      ? maskName(tx.cleanMerchant, hideNames)
                      : tx.cleanMerchant;
                  return (
                    <div
                      className={cn(
                        'grid grid-cols-[88px_minmax(150px,1.4fr)_180px_140px_110px_56px] items-center border-b border-outline-variant/60 px-4 py-2.5 text-sm hover:bg-surface-container-high/60 transition-colors',
                        tx.isSelfTransfer && 'opacity-50'
                      )}
                    >
                      <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                        {formatShortDate(tx.date)}
                      </span>
                      <span className="font-semibold text-on-surface truncate pr-2">{name}</span>
                      <div>
                        <select
                          value={tx.category}
                          onChange={(e) => onChangeCategory(tx.id, e.target.value as Category)}
                          className="rounded-md border border-outline-variant bg-surface-container-low px-2 py-1 text-xs font-medium text-on-surface focus:border-primary focus:outline-none max-w-[168px]"
                        >
                          {ALL_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                      </div>
                      <div className="text-xs text-on-surface-variant truncate">
                        <span className="font-medium text-on-surface">{SOURCE_LABELS[tx.source]}</span>
                        {tx.utr && (
                          <span className="ml-1.5 font-mono text-[11px] tabular-nums">
                            {tx.utr.slice(-6)}
                          </span>
                        )}
                      </div>
                      <span
                        className={cn(
                          'text-right font-mono text-xs font-bold tabular-nums',
                          tx.type === 'CREDIT' ? 'text-primary' : 'text-on-surface'
                        )}
                      >
                        {hideAmounts
                          ? tx.type === 'CREDIT'
                            ? '+•••'
                            : '-•••'
                          : `${tx.type === 'CREDIT' ? '+' : '-'}${formatINR(tx.amount)}`}
                      </span>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => onToggleSelfTransfer(tx.id)}
                          title={tx.isSelfTransfer ? 'Unmark self-transfer' : 'Mark as self-transfer'}
                          className={cn(
                            'press-scale inline-flex items-center justify-center rounded-md border p-1.5',
                            tx.isSelfTransfer
                              ? 'bg-primary border-primary text-on-primary'
                              : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-white'
                          )}
                        >
                          <Repeat className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
