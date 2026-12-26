import type { ParsedStatementResult, TransactionRecord } from '../types/wrapped';
import { buildTxId, extractUtr, normalizeMerchant } from './merchantNormalizer';
import { parseIndianDate, parseInrAmount } from './dateUtils';
import { parseTabularRows } from './tabularParser';

export function parseClipboardText(rawText: string, fileName = 'Pasted Statement'): ParsedStatementResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      transactions: [],
      detectedSource: 'clipboard',
      warnings: ['Paste transaction rows copied from NetBanking, Excel, Paytm, or PhonePe.'],
    };
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Detect tab-separated or comma-separated tabular paste
  const tabLines = lines.filter((l) => l.includes('\t')).length;
  if (tabLines >= 2) {
    const rows = lines.map((l) => l.split('\t').map((c) => c.trim()));
    const result = parseTabularRows(rows, fileName);
    if (result.transactions.length > 0) {
      return {
        transactions: result.transactions.map((t) => ({ ...t, source: 'clipboard' })),
        detectedSource: 'clipboard',
        warnings: result.warnings,
      };
    }
  }

  const commaLines = lines.filter((l) => l.split(',').length >= 3).length;
  if (commaLines >= 2) {
    const rows = lines.map((l) => l.split(',').map((c) => c.trim().replace(/^"|"$/g, '')));
    const result = parseTabularRows(rows, fileName);
    if (result.transactions.length > 0) {
      return {
        transactions: result.transactions.map((t) => ({ ...t, source: 'clipboard' })),
        detectedSource: 'clipboard',
        warnings: result.warnings,
      };
    }
  }

  // 2. Fallback: freeform line-by-line NetBanking / UPI app / SMS text extraction
  const transactions: TransactionRecord[] = [];
  const dateRe =
    /(\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}\s+[A-Za-z]{3,9},?\s+\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})/;
  const amountRe = /([+-]?)\s*(?:₹|INR|Rs\.?)\s*([\d,]+(?:\.\d{1,2})?)/i;
  const trailingAmtRe = /([\d,]+\.\d{2})\s*(DR|CR)?$/i;

  for (const line of lines) {
    const dateMatch = line.match(dateRe);
    if (!dateMatch) continue;

    const parsedDate = parseIndianDate(dateMatch[1], line.match(/\b(\d{1,2}:\d{2}\s*(?:am|pm)?)\b/i)?.[1]);
    if (!parsedDate) continue;

    let amount = 0;
    let explicitSign = '';
    let explicitType = '';

    const amtMatch = line.match(amountRe);
    if (amtMatch) {
      explicitSign = amtMatch[1] || '';
      amount = Math.abs(parseInrAmount(amtMatch[2]));
    } else {
      const trMatch = line.match(trailingAmtRe);
      if (trMatch) {
        amount = Math.abs(parseInrAmount(trMatch[1]));
        explicitType = (trMatch[2] || '').toUpperCase();
      }
    }

    if (amount <= 0) continue;

    const isCredit =
      explicitSign === '+' ||
      explicitType === 'CR' ||
      (/\b(received|credit|refund|cashback|salary|cr|credited)\b/i.test(line) &&
        !/\b(debit|debited|paid|sent|dr)\b/i.test(line));

    const cleanedDesc = line
      .replace(dateMatch[0], ' ')
      .replace(amountRe, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const utr = extractUtr(line);
    const norm = normalizeMerchant(cleanedDesc || line);

    transactions.push({
      id: buildTxId('clipboard', transactions.length, `${parsedDate.iso}-${amount}-${utr || cleanedDesc}`),
      utr,
      date: parsedDate.iso,
      hasTime: parsedDate.hasTime,
      rawDescription: cleanedDesc || line,
      cleanMerchant: norm.cleanMerchant,
      vpa: norm.vpa,
      amount,
      type: isCredit ? 'CREDIT' : 'DEBIT',
      category: norm.category,
      source: 'clipboard',
      sourceFile: fileName,
      isSelfTransfer: norm.isSelfTransfer,
      isRecurring: norm.isLikelySubscription,
    });
  }

  return {
    transactions,
    detectedSource: 'clipboard',
    warnings:
      transactions.length === 0
        ? ['No recognizable rows found. Include at least a date, merchant description, and amount per line.']
        : [],
  };
}
