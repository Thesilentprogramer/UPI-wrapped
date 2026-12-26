import type {
  ParseDiagnostics,
  ParsedStatementResult,
  StatementSource,
  TransactionRecord,
} from '../types/wrapped';
import { buildTxId, extractUtr, normalizeMerchant } from './merchantNormalizer';
import { parseIndianDate, parseInrAmount } from './dateUtils';
import { computeDateSpan } from './tabularParser';

const FAILED_STATUS_RE = /\b(failed|declined|cancelled|canceled|expired|pending|unredeem\w*|requested)\b/i;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function stripTagsToText(fragment: string): string {
  return decodeHtmlEntities(
    fragment
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:div|p|li|tr|td|th|h[1-6])>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

const DATE_FRAGMENT_RE =
  /([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}(?:,?\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?(?:\s*(?:GMT|UTC|IST)(?:[+-]\d{1,2}:?\d{2})?)?)?|\d{1,2}\s+[A-Za-z]{3,9},?\s+\d{4}(?:,?\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?(?:\s*(?:GMT|UTC|IST)(?:[+-]\d{1,2}:?\d{2})?)?)?|\d{4}[-/.]\d{1,2}[-/.]\d{1,2}(?:[T\s]\d{1,2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:?\d{2})?)?|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?)?)/i;

const ACTION_WITH_COUNTERPARTY_RE =
  /\b(Paid|Sent|Received)\s+(?:₹|INR|Rs\.?)\s*([\d,]+(?:\.\d{1,2})?)\s+(to|from)\s+([^\n]+)/i;

const ACTION_NO_COUNTERPARTY_RE =
  /\b(Paid|Sent|Received)\s+(?:₹|INR|Rs\.?)\s*([\d,]+(?:\.\d{1,2})?)\b/i;

function cleanCounterparty(raw: string): string {
  return raw
    .replace(/\s+\b(?:using|on|via|through)\b.*$/i, '')
    .replace(/\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4}.*$/i, '')
    .replace(/\s+\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*,?\s+\d{4}.*$/i, '')
    .replace(/\s+\b(?:Details|Status|Products?|Why is this here)\b.*$/i, '')
    .replace(/[.:\s]+$/, '')
    .trim();
}

export function parseTakeoutHtml(html: string, fileName: string): ParsedStatementResult {
  const transactions: TransactionRecord[] = [];
  const blocks: string[] = [];

  // 1. Split cleanly into outer-cell / content-cell blocks (works inside Web Workers without DOMParser)
  const outerParts = html.split(/<div[^>]*class="[^"]*\bouter-cell\b[^"]*"[^>]*>/i);
  if (outerParts.length > 1) {
    for (let i = 1; i < outerParts.length; i++) {
      const text = stripTagsToText(outerParts[i]);
      if (text) blocks.push(text);
    }
  } else {
    const contentParts = html.split(/<div[^>]*class="[^"]*\bcontent-cell\b[^"]*"[^>]*>/i);
    if (contentParts.length > 1) {
      for (let i = 1; i < contentParts.length; i++) {
        const text = stripTagsToText(contentParts[i]);
        if (text) blocks.push(text);
      }
    }
  }

  // 2. Fallback: sliding window over plain lines for minimal/custom HTML snippets
  if (blocks.length === 0) {
    const plainLines = stripTagsToText(html)
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    for (let i = 0; i < plainLines.length; i++) {
      if (ACTION_NO_COUNTERPARTY_RE.test(plainLines[i])) {
        const pair = plainLines.slice(i, i + 3).join('\n');
        blocks.push(pair);
      }
    }
  }

  const seen = new Set<string>();
  let totalRowsScanned = 0;
  let skippedCount = 0;
  const skippedSamples: string[] = [];

  const recordSkip = (text: string) => {
    skippedCount++;
    if (skippedSamples.length < 5) {
      const compact = text.replace(/\s+/g, ' ').trim();
      if (compact) skippedSamples.push(compact.length > 90 ? `${compact.slice(0, 89)}…` : compact);
    }
  };

  for (const block of blocks) {
    const actionMatch =
      block.match(ACTION_WITH_COUNTERPARTY_RE) || block.match(ACTION_NO_COUNTERPARTY_RE);
    if (!actionMatch) continue;
    totalRowsScanned++;

    // Skip explicitly failed / declined / cancelled activity entries
    if (/\bStatus\s*:\s*(?:Failed|Declined|Cancelled|Canceled|Expired)\b/i.test(block)) {
      recordSkip(block);
      continue;
    }

    const action = actionMatch[1].toLowerCase();
    const amount = Math.abs(parseInrAmount(actionMatch[2]));
    const dirWord = actionMatch[3] || (action === 'received' ? 'from' : 'to');
    const counterparty = actionMatch[4]
      ? cleanCounterparty(actionMatch[4]) || 'Google Pay Transfer'
      : 'Google Pay Transfer';

    // Look for date anywhere in the block (often on the line immediately after <br>)
    const dateMatch = block.match(DATE_FRAGMENT_RE);
    const parsedDate = dateMatch ? parseIndianDate(dateMatch[1]) : null;
    if (!parsedDate || amount <= 0) {
      recordSkip(block);
      continue;
    }

    const key = `${action}-${amount}-${counterparty}-${parsedDate.iso}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const type: 'DEBIT' | 'CREDIT' = action === 'received' ? 'CREDIT' : 'DEBIT';
    const norm = normalizeMerchant(counterparty);
    const utr = extractUtr(block);

    transactions.push({
      id: buildTxId('takeout', transactions.length, key),
      utr,
      date: parsedDate.iso,
      hasTime: parsedDate.hasTime,
      rawDescription: `${actionMatch[1]} ₹${amount} ${dirWord} ${counterparty}`,
      cleanMerchant: norm.cleanMerchant,
      vpa: norm.vpa,
      amount,
      type,
      category: norm.category,
      source: 'takeout',
      sourceFile: fileName,
      isSelfTransfer: norm.isSelfTransfer,
      isRecurring: norm.isLikelySubscription,
    });
  }

  const diagnostics: ParseDiagnostics = {
    totalRowsScanned,
    parsedCount: transactions.length,
    skippedCount,
    skippedSamples,
    dateSpan: computeDateSpan(transactions),
  };

  return {
    transactions,
    detectedSource: 'takeout',
    diagnostics,
    warnings:
      transactions.length === 0
        ? [
            totalRowsScanned > 0
              ? `Found ${totalRowsScanned} activity entries, but none were completed ₹ payments with valid dates.`
              : 'Could not find Google Pay activity entries in this HTML file.',
          ]
        : [],
  };
}

function parseFlexibleJson(rawText: string): { ok: true; data: unknown } | { ok: false } {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return { ok: false };

  // 1. Standard JSON
  try {
    return { ok: true, data: JSON.parse(cleaned) };
  } catch {
    // continue
  }

  // 2. Trailing commas tolerance
  try {
    const noTrailing = cleaned.replace(/,\s*([}\]])/g, '$1');
    return { ok: true, data: JSON.parse(noTrailing) };
  } catch {
    // continue
  }

  // 3. NDJSON (one JSON object per line)
  const lines = cleaned.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > 0) {
    const items: unknown[] = [];
    let parsedLines = 0;
    for (const line of lines) {
      try {
        items.push(JSON.parse(line));
        parsedLines++;
      } catch {
        // ignore unparseable line
      }
    }
    if (parsedLines > 0 && parsedLines >= Math.ceil(lines.length * 0.5)) {
      return { ok: true, data: items };
    }
  }

  // 4. Concatenated top-level JSON objects: { ... }{ ... }
  const objects: unknown[] = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escape = false;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === '\\') {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0 && start !== -1) {
        try {
          objects.push(JSON.parse(cleaned.slice(start, i + 1)));
        } catch {
          // ignore invalid slice
        }
        start = -1;
      }
    }
  }
  if (objects.length > 0) return { ok: true, data: objects };

  return { ok: false };
}

const PRIORITY_ARRAY_KEYS = [
  'transactions',
  'group_expenses',
  'expenses',
  'voucher_rewards',
  'rewards',
  'activities',
  'entries',
  'records',
  'payments',
  'items',
  'data',
  'transaction',
];

function extractRecordObjects(root: unknown): Array<Record<string, unknown>> {
  const results: Array<Record<string, unknown>> = [];

  const isPlainObj = (v: unknown): v is Record<string, unknown> =>
    Boolean(v && typeof v === 'object' && !Array.isArray(v));

  const collect = (node: unknown, depth: number) => {
    if (depth > 5 || node == null) return;
    if (Array.isArray(node)) {
      const objItems = node.filter(isPlainObj);
      if (objItems.length > 0) {
        results.push(...objItems);
      } else {
        for (const el of node) collect(el, depth + 1);
      }
      return;
    }
    if (!isPlainObj(node)) return;

    const entries = Object.entries(node);
    const prioritized = entries.sort(([a], [b]) => {
      const ai = PRIORITY_ARRAY_KEYS.indexOf(a.toLowerCase());
      const bi = PRIORITY_ARRAY_KEYS.indexOf(b.toLowerCase());
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    });

    let foundArray = false;
    for (const [, val] of prioritized) {
      if (Array.isArray(val) && val.some(isPlainObj)) {
        results.push(...val.filter(isPlainObj));
        foundArray = true;
      }
    }
    if (!foundArray) {
      for (const [, val] of prioritized) {
        if (isPlainObj(val) || Array.isArray(val)) {
          collect(val, depth + 1);
        }
      }
    }
  };

  if (isPlainObj(root)) {
    collect(root, 0);
    if (results.length === 0) results.push(root);
  } else {
    collect(root, 0);
  }

  return results;
}

function getField(rec: Record<string, unknown>, keys: string[]): unknown {
  for (const k of keys) {
    if (rec[k] !== undefined && rec[k] !== null && rec[k] !== '') return rec[k];
  }
  const lowerMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(rec)) {
    if (v !== undefined && v !== null && v !== '') {
      lowerMap.set(k.toLowerCase(), v);
    }
  }
  for (const k of keys) {
    const val = lowerMap.get(k.toLowerCase());
    if (val !== undefined) return val;
  }
  return undefined;
}

function extractAmountFromMoneyField(val: unknown): number {
  if (val == null) return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string') return parseInrAmount(val);
  if (typeof val === 'object' && !Array.isArray(val)) {
    const obj = val as Record<string, unknown>;
    if (obj.units !== undefined || obj.nanos !== undefined) {
      const units = Number(obj.units ?? 0);
      const nanos = Number(obj.nanos ?? 0);
      return Number.isFinite(units + nanos / 1e9) ? units + nanos / 1e9 : 0;
    }
    const inner = getField(obj, ['amount', 'value', 'amountInr', 'amount_inr']);
    if (inner !== undefined) return extractAmountFromMoneyField(inner);
  }
  return 0;
}

function extractDateFromRecord(rec: Record<string, unknown>): string | number | undefined {
  const raw = getField(rec, [
    'time',
    'date',
    'timestamp',
    'creationTimestamp',
    'creation_timestamp',
    'creation_time',
    'creationTime',
    'createdAt',
    'created_at',
    'earnedTimestamp',
    'earned_timestamp',
    'earned_time',
    'transactionDate',
    'txnDate',
    'valueDate',
    'dateTime',
    'updated_time',
  ]);
  if (raw == null) return undefined;
  if (typeof raw === 'string' || typeof raw === 'number') return raw;
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.seconds === 'number' || typeof obj.seconds === 'string') {
      return Number(obj.seconds);
    }
    const nested = getField(obj, ['iso', 'date', 'time', 'value']);
    if (typeof nested === 'string' || typeof nested === 'number') return nested;
  }
  return undefined;
}

export function parseTakeoutJson(jsonText: string, fileName: string): ParsedStatementResult {
  const parsed = parseFlexibleJson(jsonText);
  if (!parsed.ok) {
    return {
      transactions: [],
      detectedSource: 'takeout',
      warnings: ['Invalid JSON file format.'],
    };
  }

  const list = extractRecordObjects(parsed.data);
  if (list.length === 0) {
    return {
      transactions: [],
      detectedSource: 'takeout',
      warnings: ['JSON file does not contain a recognizable transactions array.'],
    };
  }

  const lowerName = fileName.toLowerCase();
  const isGPayTakeout =
    /group[\s_-]*expenses|voucher[\s_-]*rewards|cashback|my[\s_-]*activity|transactions_/.test(
      lowerName
    );
  const detectedSource: StatementSource = isGPayTakeout ? 'gpay' : 'takeout';

  const transactions: TransactionRecord[] = [];
  let totalRowsScanned = 0;
  let skippedCount = 0;
  const skippedSamples: string[] = [];

  const recordSkip = (rec: Record<string, unknown>) => {
    skippedCount++;
    if (skippedSamples.length < 5) {
      const label = String(
        getField(rec, ['title', 'description', 'groupName', 'merchantName', 'campaignSource', 'status']) ?? ''
      ).trim();
      const compact = label || JSON.stringify(rec);
      skippedSamples.push(compact.length > 90 ? `${compact.slice(0, 89)}…` : compact);
    }
  };

  for (const rec of list) {
    totalRowsScanned++;

    const statusStr = String(getField(rec, ['status', 'state']) ?? '');
    if (statusStr && FAILED_STATUS_RE.test(statusStr)) {
      recordSkip(rec);
      continue;
    }

    const title = String(
      getField(rec, ['title', 'description', 'narration', 'summary', 'campaignSource']) ?? ''
    );

    const debitField = extractAmountFromMoneyField(getField(rec, ['debit', 'withdrawal', 'drAmount']));
    const creditField = extractAmountFromMoneyField(getField(rec, ['credit', 'deposit', 'crAmount']));
    const microsRaw = getField(rec, ['amountMicros', 'amount_micros']);
    const microsAmt = microsRaw !== undefined ? Number(microsRaw) / 1_000_000 : 0;

    const explicitAmt = extractAmountFromMoneyField(
      getField(rec, [
        'amount',
        'totalAmount',
        'total_amount',
        'amountInr',
        'amount_inr',
        'value',
        'cashbackAmount',
        'cashback_amount',
        'rewardAmount',
        'reward_amount',
      ])
    );

    const titleAmtMatch = title.match(/(?:₹|INR|Rs\.?)\s*([\d,]+(?:\.\d{1,2})?)/i);
    const titleAmt = titleAmtMatch ? Math.abs(parseInrAmount(titleAmtMatch[1])) : 0;

    let amount = 0;
    let forceCredit = false;
    if (creditField > 0) {
      amount = Math.abs(creditField);
      forceCredit = true;
    } else if (debitField > 0) {
      amount = Math.abs(debitField);
    } else if (Math.abs(explicitAmt) > 0) {
      amount = Math.abs(explicitAmt);
    } else if (Math.abs(microsAmt) > 0) {
      amount = Math.abs(microsAmt);
    } else {
      amount = titleAmt;
    }

    const dateRaw = extractDateFromRecord(rec);
    const parsedDate = parseIndianDate(dateRaw);
    if (!parsedDate || amount <= 0) {
      recordSkip(rec);
      continue;
    }

    const typeField = String(getField(rec, ['type', 'direction', 'rewardType', 'action']) ?? '');
    const isCredit =
      forceCredit ||
      /\b(credit|cr|receive|received|refund|cashback|reward|in)\b/i.test(typeField) ||
      /\b(received|refund|cashback|reward|credited)\b/i.test(title);

    const rawDesc = String(
      getField(rec, [
        'merchant',
        'merchantName',
        'merchant_name',
        'payee',
        'counterparty',
        'recipient',
        'sender',
        'paidBy',
        'paid_by',
        'creator',
        'groupName',
        'group_name',
        'title',
        'description',
        'narration',
        'campaignSource',
        'memo',
        'product',
      ]) ?? 'Google Pay Entry'
    ).trim();

    const norm = normalizeMerchant(rawDesc);
    const utr = extractUtr(JSON.stringify(rec));

    transactions.push({
      id: buildTxId(detectedSource, transactions.length, `${parsedDate.iso}-${amount}-${rawDesc}`),
      utr,
      date: parsedDate.iso,
      hasTime: parsedDate.hasTime,
      rawDescription: rawDesc,
      cleanMerchant: norm.cleanMerchant,
      vpa: norm.vpa,
      amount,
      type: isCredit ? 'CREDIT' : 'DEBIT',
      category: norm.category,
      source: detectedSource,
      sourceFile: fileName,
      isSelfTransfer: norm.isSelfTransfer,
      isRecurring: norm.isLikelySubscription,
    });
  }

  const diagnostics: ParseDiagnostics = {
    totalRowsScanned,
    parsedCount: transactions.length,
    skippedCount,
    skippedSamples,
    dateSpan: computeDateSpan(transactions),
  };

  return {
    transactions,
    detectedSource,
    diagnostics,
    warnings:
      transactions.length === 0
        ? [
            `Scanned ${totalRowsScanned} JSON entries, but found 0 completed ₹ money transfers (e.g., promo vouchers or unsettled requests).`,
          ]
        : [],
  };
}

export async function parseTakeoutFile(file: File): Promise<ParsedStatementResult> {
  const text = await file.text();
  if (file.name.toLowerCase().endsWith('.json')) {
    return parseTakeoutJson(text, file.name);
  }
  return parseTakeoutHtml(text, file.name);
}
