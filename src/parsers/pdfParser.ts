import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ParsedStatementResult, StatementSource, TransactionRecord } from '../types/wrapped';
import { buildTxId, extractUtr, normalizeMerchant } from './merchantNormalizer';
import { parseIndianDate, parseInrAmount, parseTimeToken } from './dateUtils';
import { PdfPasswordRequiredError } from './errors';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export { PdfPasswordRequiredError };

interface TextItemLike {
  str: string;
  transform: number[];
}

function groupPageItemsIntoLines(items: TextItemLike[]): string[] {
  const rows: Array<{ y: number; items: Array<{ x: number; text: string }> }> = [];
  const yTolerance = 3.5;

  for (const item of items) {
    const text = (item.str || '').trim();
    if (!text) continue;
    const x = item.transform[4] ?? 0;
    const y = item.transform[5] ?? 0;

    let row = rows.find((r) => Math.abs(r.y - y) <= yTolerance);
    if (!row) {
      row = { y, items: [] };
      rows.push(row);
    }
    row.items.push({ x, text });
  }

  // Sort top-to-bottom (descending PDF Y), then left-to-right (ascending X)
  rows.sort((a, b) => b.y - a.y);
  return rows.map((row) => {
    row.items.sort((a, b) => a.x - b.x);
    return row.items.map((it) => it.text).join(' ').replace(/\s+/g, ' ').trim();
  });
}

export function detectPdfSource(fullText: string): StatementSource {
  const sample = fullText.slice(0, 3500).toLowerCase();
  if (sample.includes('phonepe') || (sample.includes('transaction statement') && sample.includes('utr no.'))) {
    return 'phonepe';
  }
  if (sample.includes('google pay') || sample.includes('gpay') || sample.includes('upi transaction id')) {
    return 'gpay';
  }
  if (sample.includes('paytm') || sample.includes('upi ref no') || sample.includes('one97')) {
    return 'paytm';
  }
  return 'bank_pdf';
}

export function parsePhonePeTextLines(lines: string[], fileName: string): TransactionRecord[] {
  const transactions: TransactionRecord[] = [];
  const dateStartRe = /^([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}|\d{1,2}\s+[A-Za-z]{3,9},?\s+\d{4})/;
  const amountRe = /(?:₹|INR|Rs\.?)\s*([\d,]+(?:\.\d{1,2})?)/i;

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const dateMatch = line.match(dateStartRe);
    if (!dateMatch) {
      i++;
      continue;
    }

    // Collect block lines belonging to this transaction until next date line
    const block: string[] = [line];
    let j = i + 1;
    while (j < lines.length && j < i + 7 && !dateStartRe.test(lines[j])) {
      if (/page\s+\d+\s+of\s+\d+|system-generated statement|disclaimer/i.test(lines[j])) {
        break;
      }
      block.push(lines[j]);
      j++;
    }

    const joined = block.join(' ');
    const isDebit = /\bDEBIT\b|\bPaid\s+to\b|\bSent\s+to\b/i.test(joined) && !/\bCREDIT\b/i.test(joined);
    const isCredit = /\bCREDIT\b|\bReceived\s+from\b|\bRefund\s+from\b/i.test(joined);
    const amtMatch = joined.match(amountRe);

    if (amtMatch && (isDebit || isCredit)) {
      const timeMatch = joined.match(/\b(\d{1,2}:\d{2}\s*(?:am|pm))\b/i);
      const parsedDate = parseIndianDate(dateMatch[1], timeMatch?.[1]);
      const amount = Math.abs(parseInrAmount(amtMatch[1]));

      if (parsedDate && amount > 0) {
        // Extract merchant line text
        const merchantMatch =
          joined.match(/((?:Paid\s+to|Received\s+from|Refund\s+from|Payment\s+to|Money\s+sent\s+to)\s+[^|]+?)(?=\s+(?:DEBIT|CREDIT|Transaction\s*ID|UTR|₹|INR|Rs\.)|$)/i) ||
          joined.match(new RegExp(`${dateMatch[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+(?:\\d{1,2}:\\d{2}\\s*(?:am|pm)\\s+)?(.+?)(?=\\s+(?:DEBIT|CREDIT|Transaction\\s*ID|UTR|₹|INR|Rs\\.)|$)`, 'i'));

        const rawDesc = (merchantMatch?.[1] || joined).trim();
        const utr = extractUtr(joined);
        const norm = normalizeMerchant(rawDesc);

        transactions.push({
          id: buildTxId('phonepe', transactions.length, `${parsedDate.iso}-${amount}-${utr || rawDesc}`),
          utr,
          date: parsedDate.iso,
          hasTime: parsedDate.hasTime,
          rawDescription: rawDesc,
          cleanMerchant: norm.cleanMerchant,
          vpa: norm.vpa,
          amount,
          type: isCredit ? 'CREDIT' : 'DEBIT',
          category: norm.category,
          source: 'phonepe',
          sourceFile: fileName,
          isSelfTransfer: norm.isSelfTransfer,
          isRecurring: norm.isLikelySubscription,
        });
      }
    }
    i = j;
  }

  return transactions;
}

export function parseGPayTextLines(lines: string[], fileName: string): TransactionRecord[] {
  const transactions: TransactionRecord[] = [];
  const dateStartRe = /^(\d{1,2}\s+[A-Za-z]{3,9},?\s+\d{4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})/;
  const amountRe = /([+-]?)\s*(?:₹|INR|Rs\.?)\s*([\d,]+(?:\.\d{1,2})?)/i;

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const dateMatch = line.match(dateStartRe);
    if (!dateMatch) {
      i++;
      continue;
    }

    const block: string[] = [line];
    let j = i + 1;
    while (j < lines.length && j < i + 6 && !dateStartRe.test(lines[j])) {
      if (/page\s+\d+\s+of\s+\d+|self-transfer transactions|statement period/i.test(lines[j])) {
        break;
      }
      block.push(lines[j]);
      j++;
    }

    const joined = block.join(' ');
    const amtMatch = joined.match(amountRe);
    if (amtMatch) {
      const timeMatch = joined.match(/\b(\d{1,2}:\d{2}\s*(?:am|pm)?)\b/i);
      const parsedDate = parseIndianDate(dateMatch[1], timeMatch?.[1]);
      const amount = Math.abs(parseInrAmount(amtMatch[2]));
      const isCredit =
        amtMatch[1] === '+' ||
        /\bReceived\s+from\b|\bRefund\b|\bCashback\b|\bCREDIT\b/i.test(joined);

      if (parsedDate && amount > 0) {
        const merchantMatch = joined.match(
          /((?:Paid\s+to|Sent\s+to|Received\s+from|Refund\s+from)\s+.+?)(?=\s+(?:UPI\s+Transaction\s+ID|Paid\s+by|Paid\s+to\s+bank|₹|INR|Rs\.|[+-]\s*₹)|$)/i
        );
        const rawDesc = (merchantMatch?.[1] || joined).trim();
        const utr = extractUtr(joined);
        const norm = normalizeMerchant(rawDesc);

        transactions.push({
          id: buildTxId('gpay', transactions.length, `${parsedDate.iso}-${amount}-${utr || rawDesc}`),
          utr,
          date: parsedDate.iso,
          hasTime: parsedDate.hasTime,
          rawDescription: rawDesc,
          cleanMerchant: norm.cleanMerchant,
          vpa: norm.vpa,
          amount,
          type: isCredit ? 'CREDIT' : 'DEBIT',
          category: norm.category,
          source: 'gpay',
          sourceFile: fileName,
          isSelfTransfer: norm.isSelfTransfer,
          isRecurring: norm.isLikelySubscription,
        });
      }
    }
    i = j;
  }

  return transactions;
}

export function parsePaytmTextLines(lines: string[], fileName: string): TransactionRecord[] {
  const transactions: TransactionRecord[] = [];
  const dateStartRe = /^(\d{1,2}\s+[A-Za-z]{3,9}(?:,?\s+\d{4})?|\d{2}[-/]\d{2}[-/]\d{2,4})/;
  const amountRe = /([+-]?)\s*(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d{1,2})?)/i;

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const dateMatch = line.match(dateStartRe);
    if (!dateMatch) {
      i++;
      continue;
    }

    const block: string[] = [line];
    let j = i + 1;
    while (j < lines.length && j < i + 6 && !dateStartRe.test(lines[j])) {
      if (/page\s+\d+|total money paid|total money received/i.test(lines[j])) break;
      block.push(lines[j]);
      j++;
    }

    const joined = block.join(' ');
    const amtMatch = joined.match(amountRe);
    if (amtMatch) {
      const timeMatch = joined.match(/\b(\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?)\b/i);
      // Ignore false matches where time was matched as date without year
      const hasYear = /\d{4}|\d{2}[-/]\d{2}[-/]\d{2}/.test(dateMatch[1]);
      if (!hasYear) {
        i = j;
        continue;
      }

      const parsedDate = parseIndianDate(dateMatch[1], timeMatch?.[1]);
      const amount = Math.abs(parseInrAmount(amtMatch[2]));
      const isCredit =
        amtMatch[1] === '+' ||
        /\bReceived\s+from\b|\bCashback\b|\bRefund\b|\bMoney\s+Added\b/i.test(joined);

      if (parsedDate && amount > 0) {
        const merchantMatch = joined.match(
          /((?:Paid\s+to|Money\s+sent\s+to|Received\s+from|Payment\s+to|Bill\s+Payment)\s+.+?)(?=\s+(?:UPI\s+Ref|Tag:|Note:|[+-]?\s*(?:₹|Rs\.?|INR))|$)/i
        );
        const rawDesc = (merchantMatch?.[1] || joined).trim();
        const utr = extractUtr(joined);
        const norm = normalizeMerchant(rawDesc);

        transactions.push({
          id: buildTxId('paytm', transactions.length, `${parsedDate.iso}-${amount}-${utr || rawDesc}`),
          utr,
          date: parsedDate.iso,
          hasTime: parsedDate.hasTime,
          rawDescription: rawDesc,
          cleanMerchant: norm.cleanMerchant,
          vpa: norm.vpa,
          amount,
          type: isCredit ? 'CREDIT' : 'DEBIT',
          category: norm.category,
          source: 'paytm',
          sourceFile: fileName,
          isSelfTransfer: norm.isSelfTransfer,
          isRecurring: norm.isLikelySubscription,
        });
      }
    }
    i = j;
  }

  return transactions;
}

export function parseBankPdfTextLines(lines: string[], fileName: string): TransactionRecord[] {
  const transactions: TransactionRecord[] = [];
  const dateStartRe = /^(\d{2}[-/]\d{2}[-/]\d{2,4}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{2,4}|\d{4}-\d{2}-\d{2})\b/;
  const decimalAmountRe = /([\d,]+\.\d{2})/g;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const dateMatch = line.match(dateStartRe);
    if (!dateMatch) continue;

    // Look ahead 1 line if description wraps without a date prefix
    let combined = line;
    if (i + 1 < lines.length && !dateStartRe.test(lines[i + 1]) && lines[i + 1].length < 120) {
      if (!/opening balance|closing balance|statement summary|total/i.test(lines[i + 1])) {
        combined = `${line} ${lines[i + 1]}`;
      }
    }

    if (/opening balance|closing balance|brought forward|carried forward/i.test(combined)) continue;

    const amtMatches = [...combined.matchAll(decimalAmountRe)].map((m) => parseInrAmount(m[1])).filter((n) => n > 0);
    if (amtMatches.length === 0) continue;

    // In Indian bank PDFs, the last number is usually closing balance when >= 2 decimals appear
    const txAmount = amtMatches.length >= 2 ? amtMatches[amtMatches.length - 2] : amtMatches[0];
    if (txAmount <= 0 || txAmount > 50_000_000) continue;

    const parsedDate = parseIndianDate(dateMatch[1]);
    if (!parsedDate) continue;

    const timeMatch = combined.match(/\b(\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?)\b/i);
    const hasTime = Boolean(parseTimeToken(timeMatch?.[1]));

    const isCredit = /\bCR\b|\bCREDIT\b|\bUPI\/CR\b|\bRECEIVED\b|\bREFUND\b|\bSALARY\b/i.test(combined) &&
      !/\bDR\b|\bUPI\/DR\b|\bDEBIT\b/i.test(combined);

    const rawDesc = combined
      .replace(dateStartRe, '')
      .replace(decimalAmountRe, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const utr = extractUtr(combined);
    const norm = normalizeMerchant(rawDesc);

    transactions.push({
      id: buildTxId('bank_pdf', transactions.length, `${parsedDate.iso}-${txAmount}-${utr || rawDesc}`),
      utr,
      date: parsedDate.iso,
      hasTime,
      rawDescription: rawDesc,
      cleanMerchant: norm.cleanMerchant,
      vpa: norm.vpa,
      amount: txAmount,
      type: isCredit ? 'CREDIT' : 'DEBIT',
      category: norm.category,
      source: 'bank_pdf',
      sourceFile: fileName,
      isSelfTransfer: norm.isSelfTransfer,
      isRecurring: norm.isLikelySubscription,
    });
  }

  return transactions;
}

export function parsePdfLinesAuto(
  lines: string[],
  fileName: string
): { transactions: TransactionRecord[]; detectedSource: StatementSource } {
  const fullText = lines.join('\n');
  const detected = detectPdfSource(fullText);

  let txs: TransactionRecord[] = [];
  if (detected === 'phonepe') txs = parsePhonePeTextLines(lines, fileName);
  else if (detected === 'gpay') txs = parseGPayTextLines(lines, fileName);
  else if (detected === 'paytm') txs = parsePaytmTextLines(lines, fileName);
  else txs = parseBankPdfTextLines(lines, fileName);

  // Fallback chain if the primary template extracted nothing
  if (txs.length === 0) {
    const candidates: Array<[StatementSource, TransactionRecord[]]> = [
      ['phonepe', parsePhonePeTextLines(lines, fileName)],
      ['gpay', parseGPayTextLines(lines, fileName)],
      ['paytm', parsePaytmTextLines(lines, fileName)],
      ['bank_pdf', parseBankPdfTextLines(lines, fileName)],
    ];
    candidates.sort((a, b) => b[1].length - a[1].length);
    if (candidates[0][1].length > 0) {
      return { transactions: candidates[0][1], detectedSource: candidates[0][0] };
    }
  }

  return { transactions: txs, detectedSource: detected };
}

export async function parsePdfFile(file: File, password?: string): Promise<ParsedStatementResult> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: buffer,
    password: password || undefined,
    isEvalSupported: false,
  });

  let pdf: pdfjsLib.PDFDocumentProxy;
  try {
    pdf = await loadingTask.promise;
  } catch (err: unknown) {
    const e = err as { name?: string; code?: number; message?: string };
    if (e?.name === 'PasswordException') {
      throw new PdfPasswordRequiredError(e.code ?? 1);
    }
    throw new Error(e?.message || 'Unable to read PDF file. Make sure it is not corrupted.');
  }

  const allLines: string[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const pageLines = groupPageItemsIntoLines(content.items as TextItemLike[]);
    allLines.push(...pageLines);
  }

  const { transactions, detectedSource } = parsePdfLinesAuto(allLines, file.name);
  const warnings: string[] = [];
  if (transactions.length === 0) {
    warnings.push('No UPI transactions matched automatically. Try exporting a CSV/Excel statement from your bank or app.');
  }

  return { transactions, detectedSource, warnings };
}
