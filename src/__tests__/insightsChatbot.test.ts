import { describe, expect, it } from 'vitest';
import {
  answerInstantInsight,
  buildCompactFinancialContext,
} from '../ai/insightsQueryEngine';
import { generateDemoTransactions } from '../data/demoDataset';
import { deduplicateAndFlagSelfTransfers } from '../engine/deduplicator';
import { computeWrappedSummary } from '../engine/analyticsEngine';

const buildDemo = () => {
  const raw = generateDemoTransactions();
  const deduped = deduplicateAndFlagSelfTransfers(raw);
  const summary = computeWrappedSummary(deduped.transactions, {
    totalFiles: 2,
    rawTxCount: raw.length,
    duplicatesRemoved: deduped.duplicatesRemoved,
    sampleMergedUtr: deduped.sampleMergedUtr,
  });
  return { summary, transactions: deduped.transactions };
};

describe('insightsQueryEngine (0ms deterministic local insights)', () => {
  it('answers specific merchant queries accurately', () => {
    const { summary, transactions } = buildDemo();
    const reply = answerInstantInsight('How much did I spend on Swiggy?', summary, transactions, {
      hideAmounts: false,
      hideNames: false,
    });
    expect(reply.matchedIntent).toBe('merchant');
    expect(reply.text).toContain('Swiggy');
    expect(reply.text).toContain('₹');
    expect(reply.bullets?.length).toBeGreaterThanOrEqual(2);
  });

  it('answers subscription, late-night, anthem, and savings queries', () => {
    const { summary, transactions } = buildDemo();

    const subs = answerInstantInsight('Which subscriptions can I cancel?', summary, transactions, {
      hideAmounts: false,
      hideNames: false,
    });
    expect(subs.matchedIntent).toBe('subscriptions');
    expect(subs.bullets?.length).toBeGreaterThanOrEqual(1);

    const late = answerInstantInsight('Show my midnight cravings', summary, transactions, {
      hideAmounts: false,
      hideNames: false,
    });
    expect(late.matchedIntent).toBe('late_night');
    expect(late.text).toContain('11 PM');

    const anthem = answerInstantInsight('What is my spending anthem?', summary, transactions, {
      hideAmounts: false,
      hideNames: false,
    });
    expect(anthem.matchedIntent).toBe('anthem');
    expect(anthem.text).toContain(summary.persona.title);

    const savings = answerInstantInsight('How can I save money?', summary, transactions, {
      hideAmounts: false,
      hideNames: false,
    });
    expect(savings.matchedIntent).toBe('savings');
    expect(savings.bullets?.length).toBe(3);
  });

  it('strictly hides friend names and rupee values when privacy masks are active', () => {
    const { summary, transactions } = buildDemo();
    const topFriendName = summary.friends.topPaid[0].name;

    const reply = answerInstantInsight('Who did I pay among friends?', summary, transactions, {
      hideAmounts: true,
      hideNames: true,
    });
    expect(reply.matchedIntent).toBe('friends');
    const combined = [reply.text, ...(reply.bullets || [])].join(' ');
    expect(combined).not.toContain(topFriendName);
    expect(combined).not.toContain('₹');
  });

  it('buildCompactFinancialContext masks amounts and names when requested', () => {
    const { summary } = buildDemo();
    const topFriendName = summary.friends.topPaid[0].name;
    const topMerchantName = summary.topMerchants[0].cleanName;

    const masked = buildCompactFinancialContext(summary, {
      hideAmounts: true,
      hideNames: true,
    });
    expect(masked).toContain('[masked]');
    expect(masked).not.toContain(topFriendName);
    expect(masked).not.toContain(topMerchantName);
    expect(masked).toContain('True spend: [masked]');
    expect(masked).toContain('Inflow: [masked]');
    expect(masked).not.toMatch(/₹\s*\d+\.\d|₹\s*\d{3,}/);
  });
});
