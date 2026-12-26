import { describe, expect, it } from 'vitest';
import { normalizeMerchant, extractUtr } from '../parsers/merchantNormalizer';
import {
  parsePhonePeTextLines,
  parseGPayTextLines,
  parsePaytmTextLines,
} from '../parsers/pdfParser';
import { parseCsvText } from '../parsers/tabularParser';
import { parseTakeoutHtml } from '../parsers/takeoutParser';
import { deduplicateAndFlagSelfTransfers } from '../engine/deduplicator';
import { computeWrappedSummary, filterTransactionsByPeriod } from '../engine/analyticsEngine';
import { generateDemoTransactions, generateSampleCsvText } from '../data/demoDataset';
import { displayAmount, maskName } from '../components/cards/formatters';
import { parseClipboardText } from '../parsers/clipboardParser';
import { STORY_CARDS } from '../components/cards/cardRegistry';

describe('merchantNormalizer', () => {
  it('normalizes Swiggy, Zomato, and extracts 12-digit UTR', () => {
    const swiggy = normalizeMerchant('UPI/DR/512345678901/SWIGGY/BUNDLTECH/swiggy@icici');
    expect(swiggy.cleanMerchant).toBe('Swiggy');
    expect(swiggy.category).toBe('Food Delivery');
    expect(swiggy.vpa).toBe('swiggy@icici');
    expect(extractUtr('UPI/DR/512345678901/SWIGGY/BUNDLTECH')).toBe('512345678901');
  });

  it('flags self-transfers via keyword or user terms', () => {
    expect(normalizeMerchant('Transfer to self account').isSelfTransfer).toBe(true);
    expect(normalizeMerchant('Paid to arjun@okhdfcbank', ['arjun@okhdfcbank']).isSelfTransfer).toBe(true);
  });
});

describe('PDF & multi-app parsers', () => {
  it('parses PhonePe multi-line transaction blocks with time and UTR', () => {
    const lines = [
      'Transaction Statement for +919876543210',
      'Jan 14, 2026',
      '11:22 pm',
      'Paid to Zomato DEBIT ₹640',
      'Transaction ID T2601142322025322953804',
      'UTR No. 516151014879',
      'Paid by XXXXXX9993',
      'Jan 15, 2026',
      '09:10 am',
      'Received from Rohan Verma CREDIT ₹1,200',
      'UTR No. 516151014880',
    ];
    const txs = parsePhonePeTextLines(lines, 'phonepe.pdf');
    expect(txs).toHaveLength(2);
    expect(txs[0].cleanMerchant).toBe('Zomato');
    expect(txs[0].amount).toBe(640);
    expect(txs[0].type).toBe('DEBIT');
    expect(txs[0].utr).toBe('516151014879');
    expect(txs[0].hasTime).toBe(true);
    expect(txs[1].type).toBe('CREDIT');
    expect(txs[1].amount).toBe(1200);
  });

  it('parses Google Pay PDF lines', () => {
    const lines = [
      'Google Pay Transaction Statement',
      '18 Feb 2026 10:15 PM Paid to Swiggy ₹499',
      'UPI Transaction ID 522345678911',
      '19 Feb 2026 Received from Ananya Nair +₹750',
      'UPI Transaction ID 522345678912',
    ];
    const txs = parseGPayTextLines(lines, 'gpay.pdf');
    expect(txs).toHaveLength(2);
    expect(txs[0].cleanMerchant).toBe('Swiggy');
    expect(txs[0].utr).toBe('522345678911');
    expect(txs[1].type).toBe('CREDIT');
    expect(txs[1].amount).toBe(750);
  });

  it('parses Paytm PDF lines', () => {
    const lines = [
      'Paytm Passbook Statement',
      '12-03-2026 08:30 PM Paid to Blinkit -₹320',
      'UPI Ref No 533445566778',
    ];
    const txs = parsePaytmTextLines(lines, 'paytm.pdf');
    expect(txs).toHaveLength(1);
    expect(txs[0].cleanMerchant).toBe('Blinkit');
    expect(txs[0].amount).toBe(320);
    expect(txs[0].utr).toBe('533445566778');
  });

  it('parses HDFC-style bank CSV with preamble metadata rows', () => {
    const csv = generateSampleCsvText();
    const res = parseCsvText(csv, 'HDFC_2026.csv');
    expect(res.transactions.length).toBeGreaterThanOrEqual(20);
    expect(res.transactions.some((t) => t.cleanMerchant === 'Swiggy')).toBe(true);
    expect(res.transactions.some((t) => t.cleanMerchant === 'Zerodha')).toBe(true);
    expect(res.transactions.some((t) => t.isSelfTransfer)).toBe(true);
  });

  it('parses Google Takeout My Activity HTML entries', () => {
    const html = `
      <div class="content-cell">Paid ₹450.00 to Swiggy using HDFC Bank Jan 10, 2026, 11:45 PM</div>
      <div class="content-cell">Received ₹900.00 from Kabir Mehta Jan 11, 2026, 2:10 PM</div>
    `;
    const res = parseTakeoutHtml(html, 'My Activity.html');
    expect(res.transactions).toHaveLength(2);
    expect(res.transactions[0].cleanMerchant).toBe('Swiggy');
    expect(res.transactions[0].type).toBe('DEBIT');
    expect(res.transactions[1].cleanMerchant).toBe('Kabir Mehta');
    expect(res.transactions[1].type).toBe('CREDIT');
  });
});

describe('deduplicator and analyticsEngine', () => {
  it('deduplicates overlapping UTR entries and prefers rows with timestamps', () => {
    const phonepe = parsePhonePeTextLines(
      ['Jan 14, 2026', '11:22 pm', 'Paid to Zomato DEBIT ₹640', 'UTR No. 516151014879'],
      'phonepe.pdf'
    );
    const bank = parseCsvText(
      'Date,Narration,Withdrawal Amt.,Deposit Amt.\n14/01/2026,UPI/DR/516151014879/ZOMATO,640.00,',
      'hdfc.csv'
    ).transactions;

    const merged = deduplicateAndFlagSelfTransfers([...phonepe, ...bank]);
    expect(merged.transactions).toHaveLength(1);
    expect(merged.duplicatesRemoved).toBe(1);
    expect(merged.transactions[0].hasTime).toBe(true);
  });

  it('computes full WrappedSummary on demo dataset with dedupe & subscriptions', () => {
    const raw = generateDemoTransactions();
    const deduped = deduplicateAndFlagSelfTransfers(raw);
    expect(deduped.duplicatesRemoved).toBe(18);
    expect(deduped.selfTransfersCount).toBe(6);

    const summary = computeWrappedSummary(deduped.transactions, {
      totalFiles: 2,
      rawTxCount: raw.length,
      duplicatesRemoved: deduped.duplicatesRemoved,
      sampleMergedUtr: deduped.sampleMergedUtr,
    });

    expect(summary.totals.trueSpend).toBeGreaterThan(200000);
    expect(summary.totals.microSpendCount).toBeGreaterThan(100);
    expect(summary.rivalry.title).toBe('Swiggy vs. Zomato');
    expect(summary.subscriptions.length).toBeGreaterThanOrEqual(4);
    expect(summary.persona.title.length).toBeGreaterThan(3);

    // Privacy formatters
    expect(displayAmount(142500, true, { sharePct: 24.4 })).toBe('24% share');
    expect(maskName('Rohan Verma', true)).not.toContain('Rohan');
    expect(maskName('Rohan Verma', false)).toBe('Rohan Verma');

    // New 15-card Stitch analytics blocks
    expect(summary.velocity.longestSpendStreakDays).toBeGreaterThanOrEqual(2);
    expect(summary.velocity.busiestMonth.spend).toBeGreaterThan(0);
    expect(summary.quickCom.totalCount).toBeGreaterThan(0);
    expect(summary.quickCom.topApps.length).toBeGreaterThan(0);
    expect(summary.weekendSplit.weekendSharePct).toBeGreaterThan(0);
    expect(summary.cashflow.investmentTotal).toBeGreaterThan(0);
    expect(summary.commute.rideCount).toBeGreaterThan(0);
    expect(summary.commute.flightsAndStaysAmt).toBeGreaterThanOrEqual(14850);
    expect(summary.commute.localCommuteAmt).toBeLessThan(summary.commute.totalAmt);
    expect(summary.commute.estimatedKm).toBe(Math.round(summary.commute.localCommuteAmt / 18.5));
    expect(summary.paydayDrop.bucketAvgs).toHaveLength(5);
    expect(summary.contributionGrid).toHaveLength(96);
    expect(summary.habits.weekdayHeatmap).toHaveLength(3);
    expect(summary.habits.weekdayHeatmap.every((row) => row.length === 7)).toBe(true);
    expect(summary.stats.sampleMergedUtr).toMatch(/^\d{12}$/);
    expect(summary.stats.sourceLabels.length).toBeGreaterThan(0);
    expect(summary.rawVolume).toBeGreaterThan(summary.totals.trueSpend);
    expect(STORY_CARDS).toHaveLength(15);

    // Card 12 Friend Economy privacy masking in savage roast
    const friendCard = STORY_CARDS.find((c) => c.id === '12-friends')!;
    const topFriendName = summary.friends.topPaid[0].name;
    const maskedRoast = friendCard.getSavage(summary, { hideAmounts: false, hideNames: true });
    const unmaskedRoast = friendCard.getSavage(summary, { hideAmounts: true, hideNames: false });
    expect(maskedRoast).not.toContain(topFriendName);
    expect(unmaskedRoast).toContain(topFriendName);
  });

  it('parses clipboard TSV paste and freeform NetBanking lines', () => {
    const tsv = [
      'Date\tNarration\tDebit\tCredit',
      '14/01/2026\tUPI/DR/512345678901/SWIGGY\t485.00\t',
      '15/01/2026\tUPI/DR/512345678902/BLINKIT\t320.00\t',
    ].join('\n');
    const tsvRes = parseClipboardText(tsv);
    expect(tsvRes.detectedSource).toBe('clipboard');
    expect(tsvRes.transactions).toHaveLength(2);
    expect(tsvRes.transactions[0].cleanMerchant).toBe('Swiggy');
    expect(tsvRes.transactions[1].cleanMerchant).toBe('Blinkit');

    const freeform = [
      '16 Jan 2026 Paid to Zomato ₹590.00',
      '17 Jan 2026 Received from Kabir Mehta +₹400',
    ].join('\n');
    const freeRes = parseClipboardText(freeform);
    expect(freeRes.transactions).toHaveLength(2);
    expect(freeRes.transactions[0].type).toBe('DEBIT');
    expect(freeRes.transactions[1].type).toBe('CREDIT');
  });

  it('tiers Card 02 micro-spend savage roasts by rupee total', () => {
    const raw = generateDemoTransactions();
    const deduped = deduplicateAndFlagSelfTransfers(raw);
    const base = computeWrappedSummary(deduped.transactions, {
      totalFiles: 2,
      rawTxCount: raw.length,
      duplicatesRemoved: deduped.duplicatesRemoved,
    });
    const microCard = STORY_CARDS.find((c) => c.id === '02-micro')!;

    const low = microCard.getSavage(
      { ...base, totals: { ...base.totals, microSpendTotal: 950 } },
      { hideAmounts: false, hideNames: false }
    );
    const mid = microCard.getSavage(
      { ...base, totals: { ...base.totals, microSpendTotal: 4200 } },
      { hideAmounts: false, hideNames: false }
    );
    const high = microCard.getSavage(
      { ...base, totals: { ...base.totals, microSpendTotal: 11500 } },
      { hideAmounts: false, hideNames: false }
    );

    expect(low).not.toContain('Goa');
    expect(mid).toContain('weekend getaway');
    expect(high).toContain('Goa');
  });

  it('renders dynamic periodLabel in Card 14 kicker', () => {
    const raw = generateDemoTransactions();
    const deduped = deduplicateAndFlagSelfTransfers(raw);
    const base = computeWrappedSummary(deduped.transactions, {
      totalFiles: 2,
      rawTxCount: raw.length,
      duplicatesRemoved: deduped.duplicatesRemoved,
    });
    const verdictCard = STORY_CARDS.find((c) => c.id === '14-verdict')!;
    expect(verdictCard.getKicker?.({ ...base, periodLabel: '2025' })).toBe(
      'YOUR 2025 MONEY ARCHETYPE'
    );
    expect(verdictCard.getKicker?.({ ...base, periodLabel: 'FY 2024–25' })).toBe(
      'YOUR FY 2024–25 MONEY ARCHETYPE'
    );
  });

  it('filters transactions accurately by ALL, LAST_12M, and explicit year', () => {
    const sample = [
      ...parseCsvText(
        'Date,Narration,Withdrawal Amt.\n15/06/2024,Swiggy,300.00\n15/06/2025,Zomato,450.00\n15/06/2026,Blinkit,500.00',
        'multi-year.csv'
      ).transactions,
    ];
    expect(filterTransactionsByPeriod(sample, 'ALL')).toHaveLength(3);
    expect(filterTransactionsByPeriod(sample, '2025')).toHaveLength(1);
    expect(filterTransactionsByPeriod(sample, '2025')[0].cleanMerchant).toBe('Zomato');
    expect(filterTransactionsByPeriod(sample, '2026')).toHaveLength(1);
    expect(filterTransactionsByPeriod(sample, 'LAST_12M')).toHaveLength(2);
  });
});
