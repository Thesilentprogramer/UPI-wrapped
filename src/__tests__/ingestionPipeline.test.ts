import { describe, expect, it } from 'vitest';
import { parseCsvText } from '../parsers/tabularParser';
import { computeWrappedSummary } from '../engine/analyticsEngine';
import { deduplicateAndFlagSelfTransfers } from '../engine/deduplicator';
import { generateDemoTransactions } from '../data/demoDataset';
import type { TransactionRecord } from '../types/wrapped';

describe('universal column mapper & parse diagnostics', () => {
  const regionalBankCsv = [
    'Saraswat Co-op Bank Statement Export',
    'Branch: Dadar West',
    'ColA,ColB,ColC,ColD,ColE',
    '14/01/2026,UPI/DR/512345678901/SWIGGY,485.00,,512345678901',
    '15/01/2026,UPI/CR/512345678902/KABIR MEHTA,,1200.00,512345678902',
    'INVALID_DATE,Opening Balance Note,,,',
    '16/01/2026,UPI/DR/512345678903/ZOMATO,640.00,,512345678903',
  ].join('\n');

  it('requests manual column mapping when headers are unrecognized', () => {
    const res = parseCsvText(regionalBankCsv, 'saraswat.csv');
    expect(res.transactions).toHaveLength(0);
    expect(res.needsColumnMapping).toBe(true);
    expect(res.previewRows).toBeDefined();
    expect(res.previewRows!.length).toBeGreaterThanOrEqual(5);
  });

  it('parses regional bank CSV with ManualColumnMapping and reports accurate diagnostics', () => {
    const res = parseCsvText(regionalBankCsv, 'saraswat.csv', {
      headerIndex: 2,
      dateCol: 0,
      descCol: 1,
      debitCol: 2,
      creditCol: 3,
      amountCol: -1,
      utrCol: 4,
    });
    expect(res.needsColumnMapping).toBeUndefined();
    expect(res.transactions).toHaveLength(3);
    expect(res.transactions[0].cleanMerchant).toBe('Swiggy');
    expect(res.transactions[0].type).toBe('DEBIT');
    expect(res.transactions[1].type).toBe('CREDIT');
    expect(res.transactions[1].amount).toBe(1200);
    expect(res.diagnostics).toBeDefined();
    expect(res.diagnostics!.totalRowsScanned).toBe(4);
    expect(res.diagnostics!.parsedCount).toBe(3);
    expect(res.diagnostics!.skippedCount).toBe(1);
    expect(res.diagnostics!.skippedSamples).toHaveLength(1);
    expect(res.diagnostics!.skippedSamples[0]).toContain('Opening Balance Note');
    expect(res.diagnostics!.dateSpan).toBeDefined();
  });
});

describe('extra story metrics (latestLateNightTx & busiestDayCount)', () => {
  it('ranks 2:15 AM as later than 11:45 PM and computes exact busiestDayCount', () => {
    const makeTx = (id: string, date: Date, merchant: string, amount: number): TransactionRecord => ({
      id,
      date: date.toISOString(),
      hasTime: true,
      rawDescription: merchant,
      cleanMerchant: merchant,
      amount,
      type: 'DEBIT',
      category: 'Food Delivery',
      source: 'phonepe',
      sourceFile: 'phonepe.pdf',
      isSelfTransfer: false,
      isRecurring: false,
    });

    const txs: TransactionRecord[] = [
      makeTx('1', new Date(2026, 0, 10, 23, 45), 'Zomato', 450),
      makeTx('2', new Date(2026, 0, 11, 2, 15), 'Uber', 320),
      makeTx('3', new Date(2026, 0, 11, 13, 0), 'Swiggy', 280),
      makeTx('4', new Date(2026, 0, 11, 19, 30), 'Blinkit', 510),
    ];

    const summary = computeWrappedSummary(txs, {
      totalFiles: 1,
      rawTxCount: txs.length,
      duplicatesRemoved: 0,
    });

    expect(summary.habits.busiestDayCount).toBe(3);
    expect(summary.habits.latestLateNightTx).toEqual({
      merchant: 'Uber',
      timeLabel: '2:15 AM',
      amount: 320,
      hour: 2,
    });
  });

  it('populates busiestDayCount > 0 on the demo dataset', () => {
    const raw = generateDemoTransactions();
    const deduped = deduplicateAndFlagSelfTransfers(raw);
    const summary = computeWrappedSummary(deduped.transactions, {
      totalFiles: 2,
      rawTxCount: raw.length,
      duplicatesRemoved: deduped.duplicatesRemoved,
    });
    expect(summary.habits.busiestDayCount).toBeGreaterThan(0);
    expect(summary.habits.latestLateNightTx).toBeDefined();
  });
});
