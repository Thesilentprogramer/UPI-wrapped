import Papa from 'papaparse';
import type {
  ManualColumnMapping,
  ParseDiagnostics,
  ParsedStatementResult,
  StatementSource,
  TransactionRecord,
} from '../types/wrapped';
import { buildTxId, extractUtr, normalizeMerchant } from './merchantNormalizer';
import { parseIndianDate, parseInrAmount } from './dateUtils';

export type RowArray = Array<string | number | Date | null | undefined>;

interface ColumnMap {
  headerIndex: number;
  dateCol: number;
  timeCol: number;
  descCol: number;
  debitCol: number;
  creditCol: number;
  amountCol: number;
  typeCol: number;
  utrCol: number;
  statusCol: number;
  productCol: number;
}

const SKIP_STATUS_RE = /\b(failed|declined|cancelled|canceled|expired|pending|requested|unclaimed)\b/i;

function normCell(v: unknown): string {
  return String(v ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s/()._-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function serializePreviewRows(
  rows: RowArray[],
  maxRows = 40
): Array<Array<string | number | null>> {
  return rows.slice(0, maxRows).map((row) =>
    (row || []).slice(0, 20).map((cell) => {
      if (cell === null || cell === undefined) return null;
      if (cell instanceof Date) {
        return Number.isNaN(cell.getTime()) ? '' : cell.toISOString().slice(0, 10);
      }
      if (typeof cell === 'number') return Number.isFinite(cell) ? cell : null;
      return String(cell).trim();
    })
  );
}

export function computeDateSpan(
  txs: TransactionRecord[]
): { start: string; end: string } | undefined {
  if (txs.length === 0) return undefined;
  let minMs = Infinity;
  let maxMs = -Infinity;
  let start = txs[0].date;
  let end = txs[0].date;
  for (const tx of txs) {
    const ms = new Date(tx.date).getTime();
    if (!Number.isFinite(ms)) continue;
    if (ms < minMs) {
      minMs = ms;
      start = tx.date;
    }
    if (ms > maxMs) {
      maxMs = ms;
      end = tx.date;
    }
  }
  if (!Number.isFinite(minMs)) return undefined;
  return { start, end };
}

function formatSkippedSample(row: RowArray): string {
  const compact = row
    .map((c) => (c instanceof Date ? c.toISOString().slice(0, 10) : String(c ?? '').trim()))
    .filter(Boolean)
    .join(' | ');
  return compact.length > 90 ? `${compact.slice(0, 89)}…` : compact;
}

function detectColumnMap(rows: RowArray[]): ColumnMap | null {
  const maxScan = Math.min(rows.length, 45);
  for (let r = 0; r < maxScan; r++) {
    const row = rows[r];
    if (!row || row.length < 3) continue;
    const headers = row.map(normCell);

    const dateCol = headers.findIndex(
      (h) =>
        (/\b(txn\s*date|transaction\s*date|value\s*date|posting\s*date|date\s*&\s*time|creation\s*time|timestamp|created\s*at|earned\s*time|date)\b/.test(
          h
        ) ||
          h === 'time') &&
        !/birth|from|to\s*date|generated|print/.test(h)
    );
    const descCol = headers.findIndex((h) =>
      /\b(narration|transaction\s*details|particulars|description|remarks|merchant|payee|details|transaction\s*remarks|counterparty|recipient|sender|memo|note|product|title|payment\s*method|category|reward|campaign)\b/.test(
        h
      )
    );

    const debitCol = headers.findIndex(
      (h) =>
        /\b(debit|withdrawal|dr\s*amount|paid\s*amount|money\s*out|spent)\b/.test(h) &&
        !h.includes('credit')
    );
    const creditCol = headers.findIndex((h) =>
      /\b(credit|deposit|cr\s*amount|received\s*amount|money\s*in)\b/.test(h)
    );
    const amountCol = headers.findIndex(
      (h) =>
        /\b(amount|amt|inr|rs)\b/.test(h) &&
        !/balance|closing|opening|debit|credit|withdrawal|deposit/.test(h)
    );
    const typeCol = headers.findIndex((h) =>
      /\b(type|dr\/cr|txn\s*type|indicator|direction|action)\b/.test(h)
    );
    const timeCol = headers.findIndex(
      (h, idx) => /\b(time|txn\s*time)\b/.test(h) && idx !== dateCol
    );
    const utrCol = headers.findIndex((h) =>
      /\b(utr|upi\s*ref|chq|ref\s*no|reference|transaction\s*id)\b/.test(h)
    );
    const statusCol = headers.findIndex((h) => /\b(status|state)\b/.test(h));
    const productCol = headers.findIndex(
      (h, idx) =>
        idx !== descCol &&
        /\b(product|category|payment\s*method|counterparty|recipient|sender|memo)\b/.test(h)
    );

    if (dateCol === -1) continue;
    if (descCol === -1 && productCol === -1 && typeCol === -1) continue;

    if (debitCol !== -1 || creditCol !== -1 || amountCol !== -1) {
      return {
        headerIndex: r,
        dateCol,
        timeCol,
        descCol,
        debitCol,
        creditCol,
        amountCol,
        typeCol,
        utrCol,
        statusCol,
        productCol,
      };
    }
  }
  return null;
}

function detectTabularSource(preambleText: string, fileName: string): StatementSource {
  const combined = `${preambleText} ${fileName}`.toLowerCase();
  if (combined.includes('paytm')) return 'paytm';
  if (combined.includes('phonepe')) return 'phonepe';
  if (combined.includes('gpay') || combined.includes('google pay') || /transactions_\d+/.test(combined)) {
    return 'gpay';
  }
  return 'bank_csv';
}

export function parseTabularRows(
  rows: RowArray[],
  fileName: string,
  manualMapping?: ManualColumnMapping
): ParsedStatementResult {
  const colMap: ColumnMap | null = manualMapping
    ? {
        headerIndex: manualMapping.headerIndex,
        dateCol: manualMapping.dateCol,
        descCol: manualMapping.descCol,
        debitCol: manualMapping.debitCol,
        creditCol: manualMapping.creditCol,
        amountCol: manualMapping.amountCol,
        typeCol: manualMapping.typeCol ?? -1,
        timeCol: manualMapping.timeCol ?? -1,
        utrCol: manualMapping.utrCol ?? -1,
        statusCol: -1,
        productCol: -1,
      }
    : detectColumnMap(rows);

  if (!colMap) {
    return {
      transactions: [],
      detectedSource: 'bank_csv',
      warnings: [
        'Could not auto-detect Date, Description, and Amount columns. Use Map Columns to pick them manually.',
      ],
      needsColumnMapping: true,
      previewRows: serializePreviewRows(rows),
    };
  }

  const preambleText = rows
    .slice(0, colMap.headerIndex)
    .map((r) => (r || []).join(' '))
    .join(' ');
  const detectedSource = detectTabularSource(preambleText, fileName);

  const transactions: TransactionRecord[] = [];
  let totalRowsScanned = 0;
  let skippedCount = 0;
  const skippedSamples: string[] = [];

  const recordSkip = (row: RowArray) => {
    skippedCount++;
    if (skippedSamples.length < 5) {
      const sample = formatSkippedSample(row);
      if (sample) skippedSamples.push(sample);
    }
  };

  for (let r = colMap.headerIndex + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const hasAnyValue = row.some((c) => String(c ?? '').trim() !== '');
    if (!hasAnyValue) continue;
    totalRowsScanned++;

    // Skip explicitly failed/pending/cancelled/requested status rows
    if (colMap.statusCol !== -1) {
      const statusCell = String(row[colMap.statusCol] ?? '').trim();
      if (statusCell && SKIP_STATUS_RE.test(statusCell)) {
        recordSkip(row);
        continue;
      }
    }

    const typeCell =
      colMap.typeCol !== -1 ? String(row[colMap.typeCol] ?? '').trim().toLowerCase() : '';
    // Pure payment request rows do not represent settled money movement
    if (/\brequest(?:_sent|_received)?\b/.test(typeCell)) {
      recordSkip(row);
      continue;
    }

    const rawDate = row[colMap.dateCol];
    const rawTime = colMap.timeCol !== -1 ? String(row[colMap.timeCol] ?? '') : undefined;
    const parsedDate = parseIndianDate(rawDate, rawTime);
    if (!parsedDate) {
      recordSkip(row);
      continue;
    }

    const primaryDesc =
      colMap.descCol !== -1 ? String(row[colMap.descCol] ?? '').replace(/\s+/g, ' ').trim() : '';
    const productFallback =
      colMap.productCol !== -1
        ? String(row[colMap.productCol] ?? '').replace(/\s+/g, ' ').trim()
        : '';
    const rawDesc =
      primaryDesc ||
      [productFallback, typeCell ? typeCell.toUpperCase() : ''].filter(Boolean).join(' • ') ||
      (detectedSource === 'gpay' ? 'Google Pay Transaction' : '');

    if (!rawDesc || /opening balance|closing balance|total\s*:/i.test(rawDesc)) {
      recordSkip(row);
      continue;
    }

    let amount = 0;
    let type: 'DEBIT' | 'CREDIT' = 'DEBIT';

    if (colMap.debitCol !== -1 || colMap.creditCol !== -1) {
      const debitVal = colMap.debitCol !== -1 ? Math.abs(parseInrAmount(row[colMap.debitCol])) : 0;
      const creditVal = colMap.creditCol !== -1 ? Math.abs(parseInrAmount(row[colMap.creditCol])) : 0;
      if (debitVal > 0) {
        amount = debitVal;
        type = 'DEBIT';
      } else if (creditVal > 0) {
        amount = creditVal;
        type = 'CREDIT';
      }
    }

    if (amount === 0 && colMap.amountCol !== -1) {
      const signed = parseInrAmount(row[colMap.amountCol]);
      amount = Math.abs(signed);
      if (/\b(cr|credit|receive|received|deposit|cashback|reward|in)\b/.test(typeCell)) {
        type = 'CREDIT';
      } else if (/\b(dr|debit|paid|withdrawal|send|sent|out)\b/.test(typeCell)) {
        type = 'DEBIT';
      } else if (signed > 0 && String(row[colMap.amountCol] ?? '').trim().startsWith('+')) {
        type = 'CREDIT';
      } else if (signed < 0) {
        type = 'DEBIT';
      } else {
        type = /\b(received|refund|cashback|reward|salary|credit|cr)\b/i.test(rawDesc)
          ? 'CREDIT'
          : 'DEBIT';
      }
    }

    if (amount <= 0) {
      recordSkip(row);
      continue;
    }

    const explicitUtr = colMap.utrCol !== -1 ? String(row[colMap.utrCol] ?? '') : '';
    const utr = extractUtr(`${explicitUtr} ${rawDesc}`);
    const norm = normalizeMerchant(rawDesc);

    transactions.push({
      id: buildTxId(detectedSource, transactions.length, `${parsedDate.iso}-${amount}-${utr || rawDesc}`),
      utr,
      date: parsedDate.iso,
      hasTime: parsedDate.hasTime,
      rawDescription: rawDesc,
      cleanMerchant: norm.cleanMerchant,
      vpa: norm.vpa,
      amount,
      type,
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
    previewRows: !manualMapping && transactions.length === 0 && rows.length >= 2
      ? serializePreviewRows(rows)
      : undefined,
    warnings:
      transactions.length === 0
        ? ['Header row was detected, but no valid transactions were found.']
        : [],
  };
}

export function parseCsvText(
  csvText: string,
  fileName: string,
  manualMapping?: ManualColumnMapping
): ParsedStatementResult {
  const result = Papa.parse<string[]>(csvText, {
    skipEmptyLines: true,
    dynamicTyping: false,
  });
  return parseTabularRows(result.data, fileName, manualMapping);
}

export async function parseCsvFile(
  file: File,
  manualMapping?: ManualColumnMapping
): Promise<ParsedStatementResult> {
  const text = await file.text();
  return parseCsvText(text, file.name, manualMapping);
}
