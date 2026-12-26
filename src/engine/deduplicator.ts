import type { DeduplicationResult, TransactionRecord } from '../types/wrapped';

function dateDayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function richnessScore(tx: TransactionRecord): number {
  let score = 0;
  if (tx.hasTime) score += 10;
  if (tx.utr || tx.utrHash) score += 5;
  if (tx.vpa) score += 3;
  if (tx.source === 'phonepe' || tx.source === 'paytm' || tx.source === 'gpay') score += 4;
  if (tx.cleanMerchant !== 'Unknown Payee' && tx.cleanMerchant.length >= 3) score += 2;
  if (tx.category !== 'Local & Misc') score += 2;
  return score;
}

function mergeTwo(a: TransactionRecord, b: TransactionRecord): TransactionRecord {
  const primary = richnessScore(a) >= richnessScore(b) ? a : b;
  const secondary = primary === a ? b : a;
  return {
    ...primary,
    utr: primary.utr || secondary.utr,
    utrHash: primary.utrHash || secondary.utrHash,
    vpa: primary.vpa || secondary.vpa,
    date: primary.hasTime ? primary.date : secondary.hasTime ? secondary.date : primary.date,
    hasTime: primary.hasTime || secondary.hasTime,
    isSelfTransfer: primary.isSelfTransfer || secondary.isSelfTransfer,
    isRecurring: primary.isRecurring || secondary.isRecurring,
  };
}

export function deduplicateAndFlagSelfTransfers(
  rawTransactions: TransactionRecord[],
  userSelfTerms: string[] = [],
  manualSelfIds: Set<string> = new Set()
): DeduplicationResult {
  const cleanTerms = userSelfTerms.map((t) => t.trim().toLowerCase()).filter((t) => t.length >= 2);

  // 1. Primary dedupe by exact 12-digit UTR + type
  const utrMap = new Map<string, TransactionRecord>();
  const noUtr: TransactionRecord[] = [];
  let duplicatesRemoved = 0;
  let sampleMergedUtr: string | undefined;

  for (const tx of rawTransactions) {
    const dedupeToken = tx.utrHash ? `h:${tx.utrHash}` : tx.utr ? `u:${tx.utr}` : null;
    if (dedupeToken) {
      const key = `${dedupeToken}:${tx.type}`;
      const existing = utrMap.get(key);
      if (existing) {
        utrMap.set(key, mergeTwo(existing, tx));
        duplicatesRemoved++;
        if (!sampleMergedUtr && tx.utr) sampleMergedUtr = tx.utr;
      } else {
        utrMap.set(key, { ...tx });
      }
    } else {
      noUtr.push({ ...tx });
    }
  }

  // 2. Secondary fuzzy dedupe across records lacking UTR against existing pool
  const combined: TransactionRecord[] = [...utrMap.values()];
  const fuzzyIndex = new Map<string, number>();

  combined.forEach((tx, idx) => {
    const fKey = `${dateDayKey(tx.date)}:${tx.amount.toFixed(2)}:${tx.type}:${tx.cleanMerchant.toLowerCase()}`;
    fuzzyIndex.set(fKey, idx);
  });

  for (const tx of noUtr) {
    const fKey = `${dateDayKey(tx.date)}:${tx.amount.toFixed(2)}:${tx.type}:${tx.cleanMerchant.toLowerCase()}`;
    const existingIdx = fuzzyIndex.get(fKey);
    if (existingIdx !== undefined && combined[existingIdx].sourceFile !== tx.sourceFile) {
      combined[existingIdx] = mergeTwo(combined[existingIdx], tx);
      duplicatesRemoved++;
    } else if (existingIdx !== undefined && combined[existingIdx].hasTime && !tx.hasTime) {
      duplicatesRemoved++;
    } else {
      fuzzyIndex.set(fKey, combined.length);
      combined.push(tx);
    }
  }

  // 3. Flag self-transfers from user terms & manual overrides
  for (const tx of combined) {
    if (manualSelfIds.has(tx.id)) {
      tx.isSelfTransfer = true;
      tx.category = 'Self Transfer';
      continue;
    }
    if (cleanTerms.length > 0) {
      const haystack = `${tx.rawDescription} ${tx.cleanMerchant} ${tx.vpa || ''}`.toLowerCase();
      if (cleanTerms.some((term) => haystack.includes(term))) {
        tx.isSelfTransfer = true;
        tx.category = 'Self Transfer';
      }
    }
  }

  // 4. Cross-account paired DEBIT + CREDIT detection (same day, exact amount >= ₹100, different source files)
  const debitsByAmtDay = new Map<string, TransactionRecord[]>();
  const creditsByAmtDay = new Map<string, TransactionRecord[]>();

  for (const tx of combined) {
    if (tx.isSelfTransfer || tx.amount < 100) continue;
    const key = `${dateDayKey(tx.date)}:${tx.amount.toFixed(2)}`;
    if (tx.type === 'DEBIT') {
      const arr = debitsByAmtDay.get(key) || [];
      arr.push(tx);
      debitsByAmtDay.set(key, arr);
    } else {
      const arr = creditsByAmtDay.get(key) || [];
      arr.push(tx);
      creditsByAmtDay.set(key, arr);
    }
  }

  for (const [key, debits] of debitsByAmtDay.entries()) {
    const credits = creditsByAmtDay.get(key);
    if (!credits) continue;
    for (const d of debits) {
      const dToken = d.utrHash || d.utr;
      const match = credits.find((c) => {
        const cToken = c.utrHash || c.utr;
        const distinctUtr = dToken || cToken ? cToken !== dToken : true;
        return !c.isSelfTransfer && c.sourceFile !== d.sourceFile && distinctUtr;
      });
      if (match) {
        // Also flag if both look like transfers (same person/account or generic bank transfer)
        const sameName = d.cleanMerchant.toLowerCase() === match.cleanMerchant.toLowerCase();
        if (sameName || d.category === 'Friends & P2P') {
          d.isSelfTransfer = true;
          d.category = 'Self Transfer';
          match.isSelfTransfer = true;
          match.category = 'Self Transfer';
        }
      }
    }
  }

  // Sort newest first
  combined.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  let selfTransfersCount = 0;
  let selfTransfersAmount = 0;
  for (const tx of combined) {
    if (tx.isSelfTransfer && tx.type === 'DEBIT') {
      selfTransfersCount++;
      selfTransfersAmount += tx.amount;
    }
  }

  return {
    transactions: combined,
    duplicatesRemoved,
    selfTransfersCount,
    selfTransfersAmount,
    sampleMergedUtr,
  };
}
