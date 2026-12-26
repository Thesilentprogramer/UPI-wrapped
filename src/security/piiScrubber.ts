import type { TransactionRecord } from '../types/wrapped';

const PAN_RE = /(?<![A-Za-z0-9])[A-Z]{5}[0-9]{4}[A-Z](?![A-Za-z0-9])/g;
const IFSC_RE = /(?<![A-Za-z0-9])[A-Z]{4}0[A-Z0-9]{6}(?![A-Za-z0-9])/g;
const EMAIL_RE = /(?<![A-Za-z0-9._%+-])[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}(?![A-Za-z0-9.-])/gi;
const PHONE_RE = /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{9}(?!\d)/g;
const MASKED_ACCT_RE = /(?<![A-Za-z0-9])(?:X{2,}|x{2,}|\*{2,})\d{3,6}(?![A-Za-z0-9])/g;
const LONG_DIGITS_RE = /(?<!\d)\d{9,18}(?!\d)/g;

export async function sha256Hex(input: string): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto API (subtle.digest) is unavailable in this environment.');
  }
  const encoded = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function scrubFreeTextPii(text: string): string {
  if (!text) return text;
  return text
    .replace(PAN_RE, '[PAN]')
    .replace(IFSC_RE, '[IFSC]')
    .replace(EMAIL_RE, '[EMAIL]')
    .replace(PHONE_RE, '[PHONE]')
    .replace(MASKED_ACCT_RE, '[ACCT]')
    .replace(LONG_DIGITS_RE, '[ACCT]');
}

export async function attachUtrHashes(transactions: TransactionRecord[]): Promise<TransactionRecord[]> {
  return Promise.all(
    transactions.map(async (tx) => {
      if (!tx.utr || tx.utrHash) return tx;
      const utrHash = await sha256Hex(tx.utr.trim());
      return { ...tx, utrHash };
    })
  );
}

export async function scrubTransactionForVault(tx: TransactionRecord): Promise<TransactionRecord> {
  const utrHash = tx.utrHash || (tx.utr ? await sha256Hex(tx.utr.trim()) : undefined);
  const cleanMerchant = scrubFreeTextPii(tx.cleanMerchant);
  const sourceFile = scrubFreeTextPii(tx.sourceFile);
  return {
    ...tx,
    utr: undefined,
    vpa: undefined,
    utrHash,
    cleanMerchant,
    rawDescription: cleanMerchant,
    sourceFile,
  };
}

export async function scrubTransactionsForVault(
  transactions: TransactionRecord[]
): Promise<TransactionRecord[]> {
  return Promise.all(transactions.map((tx) => scrubTransactionForVault(tx)));
}
