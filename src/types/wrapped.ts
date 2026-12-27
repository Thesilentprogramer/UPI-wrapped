export type StatementSource =
  | 'phonepe'
  | 'gpay'
  | 'paytm'
  | 'bank_csv'
  | 'bank_pdf'
  | 'takeout'
  | 'clipboard'
  | 'gmail'
  | 'share_target'
  | 'demo';

export type Category =
  | 'Food Delivery'
  | 'Groceries & Quick-Com'
  | 'Commute & Travel'
  | 'Shopping'
  | 'Bills & Utilities'
  | 'Subscriptions'
  | 'Investments'
  | 'Friends & P2P'
  | 'Local & Misc'
  | 'Self Transfer';

export type MerchantTag = 'Essential' | 'Lifestyle' | 'Regret';

export interface TransactionRecord {
  id: string;
  utr?: string; // 12-digit UPI Ref No
  utrHash?: string; // SHA-256 hex digest of 12-digit UTR for zero-PII vault dedupe
  date: string; // ISO timestamp
  hasTime: boolean;
  rawDescription: string;
  cleanMerchant: string;
  vpa?: string;
  amount: number; // Always positive INR
  type: 'DEBIT' | 'CREDIT';
  category: Category;
  source: StatementSource;
  sourceFile: string;
  isSelfTransfer: boolean;
  isRecurring: boolean;
}

export interface ManualColumnMapping {
  headerIndex: number;
  dateCol: number;
  descCol: number;
  debitCol: number;
  creditCol: number;
  amountCol: number;
  typeCol?: number;
  timeCol?: number;
  utrCol?: number;
}

export interface ParseDiagnostics {
  totalRowsScanned: number;
  parsedCount: number;
  skippedCount: number;
  skippedSamples: string[]; // up to 5 compact skipped row previews
  dateSpan?: { start: string; end: string };
}

export interface UploadedFileStatus {
  id: string;
  fileName: string;
  fileSize: number;
  status: 'parsing' | 'needs_password' | 'needs_mapping' | 'parsed' | 'error';
  detectedSource?: StatementSource;
  txCount?: number;
  error?: string;
  passwordHint?: string;
  // True once a supplied password was rejected, so the form can say so.
  passwordAttemptFailed?: boolean;
  diagnostics?: ParseDiagnostics;
  previewRows?: Array<Array<string | number | null>>;
  rawFile: File;
}

export interface ParsedStatementResult {
  transactions: TransactionRecord[];
  detectedSource: StatementSource;
  warnings: string[];
  diagnostics?: ParseDiagnostics;
  needsColumnMapping?: boolean;
  previewRows?: Array<Array<string | number | null>>;
}

export interface DeduplicationResult {
  transactions: TransactionRecord[];
  duplicatesRemoved: number;
  selfTransfersCount: number;
  selfTransfersAmount: number;
  sampleMergedUtr?: string;
}

export interface CategoryBreakdownItem {
  category: Category;
  amount: number;
  count: number;
  sharePct: number;
}

export interface RivalryInsight {
  title: string;
  leftName: string;
  leftAmount: number;
  leftCount: number;
  rightName: string;
  rightAmount: number;
  rightCount: number;
  combinedAmount: number;
  combinedCount: number;
  cadenceText: string;
}

export interface TopMerchantItem {
  cleanName: string;
  category: Category;
  amount: number;
  count: number;
  sharePct: number;
  defaultTag: MerchantTag;
}

export interface FriendInsight {
  name: string;
  amount: number;
  count: number;
}

export type CircleRole = 'ride-or-die' | 'banker' | 'always-paying' | 'even-steven' | 'regular';

export interface CircleMember {
  name: string;
  sentAmount: number;
  sentCount: number;
  receivedAmount: number;
  receivedCount: number;
  interactions: number;
  activeMonths: number;
  lastDate: string;
  closeness: number;
  role: CircleRole;
}

export interface SubscriptionItem {
  merchant: string;
  monthlyAmount: number;
  annualizedCost: number;
  occurrences: number;
  typicalDay: number;
}

export interface MonthlyTrendItem {
  monthKey: string; // YYYY-MM
  label: string; // Jan '26
  spend: number;
  inflow: number;
  count: number;
}

export interface WrappedSummary {
  periodLabel: string;
  dateRange: { start: string; end: string };
  stats: {
    totalFiles: number;
    rawTxCount: number;
    duplicatesRemoved: number;
    excludedSelfTransfersCount: number;
    excludedSelfTransfersAmount: number;
    sampleMergedUtr?: string;
    sourceLabels: string[];
  };
  totals: {
    trueSpend: number;
    totalInflow: number;
    netFlow: number;
    totalDebits: number;
    activeDays: number;
    avgDailySpend: number;
    avgTicketSize: number;
    microSpendCount: number;
    microSpendTotal: number;
    smallestSpend: { merchant: string; amount: number; date: string };
  };
  categories: CategoryBreakdownItem[];
  rivalry: RivalryInsight;
  topMerchants: TopMerchantItem[];
  friends: {
    topPaid: FriendInsight[];
    topReceivedFrom?: FriendInsight;
    totalP2POut: number;
    totalP2PIn: number;
    uniqueFriends: number;
    circle: CircleMember[];
  };
  subscriptions: SubscriptionItem[];
  totalAnnualSubscriptions: number;
  habits: {
    hourlySpend: number[]; // length 24
    hourlyCounts: number[]; // length 24
    peakHour: number;
    peakHourLabel: string;
    lateNightCount: number;
    lateNightSpend: number;
    busiestDayOfWeek: string;
    dayOfWeekSpend: Record<string, number>;
    biggestSingleSpend: { merchant: string; amount: number; date: string; utr?: string };
    biggestDay: { date: string; amount: number; count: number };
    busiestDayCount: number;
    latestLateNightTx?: { merchant: string; timeLabel: string; amount: number; hour: number };
    hasReliableTimeData: boolean;
    weekdayHeatmap: number[][]; // 3 rows (Morning/Afternoon/Eve-Night) x 7 cols (Mon..Sun), values 0..3
  };
  commute: {
    totalAmt: number;
    localCommuteAmt: number;
    flightsAndStaysAmt: number;
    rideCount: number;
    estimatedKm: number;
    topApps: string[];
  };
  paydayDrop: {
    week1Avg: number;
    monthEndAvg: number;
    dropMultiplier: number;
    bucketAvgs: number[]; // 5 buckets across day-of-month
  };
  contributionGrid: number[]; // 96 intensity cells (0..3)
  rawVolume: number;
  monthlyTrend: MonthlyTrendItem[];
  guiltBreakdown: {
    essentialPct: number;
    lifestylePct: number;
    regretPct: number;
    essentialAmt: number;
    lifestyleAmt: number;
    regretAmt: number;
    topRegretMerchant?: { name: string; amount: number; count: number };
  };
  velocity: {
    longestSpendStreakDays: number;
    zeroSpendDays: number;
    avgSwipesPerWeek: number;
    busiestMonth: { label: string; spend: number; count: number };
    quietestMonth: { label: string; spend: number; count: number };
  };
  quickCom: {
    totalAmt: number;
    totalCount: number;
    avgBasket: number;
    topApps: Array<{ name: string; amount: number; count: number }>;
  };
  weekendSplit: {
    weekdaySpend: number;
    weekdayCount: number;
    weekendSpend: number;
    weekendCount: number;
    weekendSharePct: number;
    weekendDailyMultiplier: number;
  };
  cashflow: {
    savingsRatePct: number;
    investmentTotal: number;
    investmentSharePct: number;
    netSurplus: number;
  };
  persona: {
    id: string;
    title: string;
    badge: string;
    roastLine: string;
    traits: string[];
  };
}

export const SOURCE_LABELS: Record<StatementSource, string> = {
  phonepe: 'PhonePe',
  gpay: 'Google Pay',
  paytm: 'Paytm',
  bank_csv: 'Bank CSV/XLS',
  bank_pdf: 'Bank PDF',
  takeout: 'Google Takeout',
  clipboard: 'Smart Paste',
  gmail: 'Gmail Auto-Fetch',
  share_target: 'Share Sheet',
  demo: 'Demo Data',
};

export const ALL_CATEGORIES: Category[] = [
  'Food Delivery',
  'Groceries & Quick-Com',
  'Commute & Travel',
  'Shopping',
  'Bills & Utilities',
  'Subscriptions',
  'Investments',
  'Friends & P2P',
  'Local & Misc',
  'Self Transfer',
];
