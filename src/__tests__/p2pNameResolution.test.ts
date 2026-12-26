import { describe, expect, it } from 'vitest';
import { extractVpa, nameFromVpa, normalizeMerchant } from '../parsers/merchantNormalizer';
import { buildCloseCircle, p2pIdentityKey } from '../engine/closeCircle';
import type { TransactionRecord } from '../types/wrapped';

const tx = (raw: string, type: 'DEBIT' | 'CREDIT' = 'CREDIT', amount = 5000, date = '2026-04-10T10:00:00.000Z'): TransactionRecord => {
  const n = normalizeMerchant(raw);
  return {
    id: raw.slice(0, 12) + amount + date,
    date,
    hasTime: true,
    rawDescription: raw,
    cleanMerchant: n.cleanMerchant,
    vpa: n.vpa,
    amount,
    type,
    category: n.category,
    source: 'bank_csv',
    sourceFile: 'f.csv',
    isSelfTransfer: n.isSelfTransfer,
    isRecurring: false,
  };
};

describe('extractVpa', () => {
  it('does not absorb the narration prefix or the reference tail', () => {
    expect(extractVpa('UPI-INDULKARVIVEK17@OKSBI-412345678901-PAYMENT FROM PHONE')).toBe('indulkarvivek17@oksbi');
    expect(extractVpa('UPI/CR/412345678901/vivek.indulkar@okhdfcbank/VIVEK')).toBe('vivek.indulkar@okhdfcbank');
  });

  it('does not absorb a payee name glued on with a hyphen', () => {
    expect(extractVpa('UPI-SHUBHAM INDULKAR-shubham99@okaxis-412345678901')).toBe('shubham99@okaxis');
  });
});

describe('nameFromVpa', () => {
  it('recovers a person from the handle', () => {
    expect(nameFromVpa('indulkarvivek17@oksbi')).toBe('Indulkarvivek');
    expect(nameFromVpa('vivek.indulkar@okhdfcbank')).toBe('Vivek Indulkar');
    expect(nameFromVpa('rohan9823@ybl')).toBe('Rohan');
  });

  it('refuses merchant QR handles', () => {
    expect(nameFromVpa('paytmqr281005050101v2g7uuoyyn3t@paytm')).toBeUndefined();
    expect(nameFromVpa('bharatpe90123456@yesbankltd')).toBeUndefined();
    expect(nameFromVpa('q74839201@ybl')).toBeUndefined();
  });
});

describe('normalizeMerchant for person-to-person narrations', () => {
  const cases: Array<[string, string]> = [
    ['indulkarvivek17@oksbi/VIVEK', 'Vivek'],
    ['UPI/CR/412345678901/indulkarvivek17@oksbi/VIVEK', 'Vivek'],
    ['UPI-INDULKARVIVEK17@OKSBI-412345678901-PAYMENT FROM PHONE', 'Indulkarvivek'],
    ['UPI/DR/412345678901/VIVEK INDULKAR/SBIN/indulkarvivek17@oksbi', 'Vivek Indulkar'],
    ['Received from indulkarvivek17@oksbi', 'Indulkarvivek'],
    ['UPI/412345678901/indulkarvivek17@oksbi', 'Indulkarvivek'],
    ['NEFT-SBIN0001234-VIVEK INDULKAR-412345678901', 'Vivek Indulkar'],
    ['UPI-SHUBHAM INDULKAR-shubham99@okaxis-412345678901', 'Shubham Indulkar'],
  ];

  it.each(cases)('names the person in %s', (raw, expected) => {
    const n = normalizeMerchant(raw);
    expect(n.cleanMerchant).toBe(expected);
    expect(n.category).toBe('Friends & P2P');
  });

  it('never invents a person out of a merchant QR code', () => {
    const n = normalizeMerchant('UPI/DR/412345678901/bharatpe90123456@yesbankltd');
    expect(n.category).toBe('Local & Misc');
  });

  it('keeps a relative with a shared surname out of self-transfers', () => {
    const self = normalizeMerchant('UPI/CR/412345678901/indulkarvivek17@oksbi/VIVEK', ['indulkar']);
    expect(self.isSelfTransfer).toBe(false);
    const mine = normalizeMerchant('UPI/DR/412345678901/shubham99@okaxis', ['shubham99@okaxis']);
    expect(mine.isSelfTransfer).toBe(true);
  });
});

describe('close circle identity', () => {
  it('merges one person across narration spellings and shows the fullest name', () => {
    const txs = [
      tx('UPI/CR/412345678901/indulkarvivek17@oksbi/VIVEK', 'CREDIT', 20000, '2026-01-05T10:00:00.000Z'),
      tx('UPI/412345678901/indulkarvivek17@oksbi', 'CREDIT', 15000, '2026-02-05T10:00:00.000Z'),
      tx('UPI/DR/412345678901/VIVEK INDULKAR/SBIN/indulkarvivek17@oksbi', 'DEBIT', 500, '2026-03-05T10:00:00.000Z'),
    ];
    expect(new Set(txs.map(p2pIdentityKey)).size).toBe(1);
    const circle = buildCloseCircle(txs);
    expect(circle).toHaveLength(1);
    expect(circle[0].name).toBe('Vivek Indulkar');
    expect(circle[0].receivedAmount).toBe(35000);
    expect(circle[0].sentAmount).toBe(500);
    expect(circle[0].activeMonths).toBe(3);
    expect(circle[0].role).toBe('ride-or-die');
  });

  it('surfaces the person who sends you the most as the banker', () => {
    const circle = buildCloseCircle([
      tx('UPI/CR/412345678901/indulkarvivek17@oksbi/VIVEK', 'CREDIT', 50000, '2026-01-05T10:00:00.000Z'),
      tx('UPI/CR/412345678902/indulkarvivek17@oksbi/VIVEK', 'CREDIT', 40000, '2026-02-05T10:00:00.000Z'),
      tx('UPI/DR/412345678903/rohan9823@ybl', 'DEBIT', 900, '2026-01-06T10:00:00.000Z'),
      tx('UPI/DR/412345678904/rohan9823@ybl', 'DEBIT', 900, '2026-02-06T10:00:00.000Z'),
      tx('UPI/DR/412345678905/rohan9823@ybl', 'DEBIT', 900, '2026-03-06T10:00:00.000Z'),
      tx('UPI/CR/412345678906/rohan9823@ybl', 'CREDIT', 400, '2026-03-07T10:00:00.000Z'),
    ]);
    const vivek = circle.find((m) => m.name === 'Vivek')!;
    expect(vivek.role).toBe('banker');
    expect(vivek.receivedAmount).toBe(90000);
  });
});
