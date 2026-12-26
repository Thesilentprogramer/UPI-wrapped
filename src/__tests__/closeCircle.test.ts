import { describe, expect, it } from 'vitest';
import { buildCloseCircle } from '../engine/closeCircle';
import { blobPath, layoutCircle, CIRCLE_H, CIRCLE_W } from '../components/cards/CloseCircle';
import { getMemeForCard } from '../engine/memeEngine';
import { generateDemoTransactions } from '../data/demoDataset';
import { deduplicateAndFlagSelfTransfers } from '../engine/deduplicator';
import { computeWrappedSummary } from '../engine/analyticsEngine';
import type { TransactionRecord } from '../types/wrapped';

let seq = 0;
const p2p = (name: string, type: 'DEBIT' | 'CREDIT', amount: number, date: string): TransactionRecord => ({
  id: `t${seq++}`,
  date,
  hasTime: true,
  rawDescription: `UPI/${name}`,
  cleanMerchant: name,
  amount,
  type,
  category: 'Friends & P2P',
  source: 'gpay',
  sourceFile: 'test.csv',
  isSelfTransfer: false,
  isRecurring: false,
});

const months = (n: number) => Array.from({ length: n }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}-10T20:00:00.000Z`);

describe('buildCloseCircle', () => {
  const txs: TransactionRecord[] = [
    // Rohan: frequent, both ways, every month → ride or die
    ...months(10).flatMap((d) => [p2p('Rohan', 'DEBIT', 400, d), p2p('Rohan', 'CREDIT', 350, d)]),
    // Ananya: mostly sends to you → banker
    ...months(4).map((d) => p2p('Ananya', 'CREDIT', 3000, d)),
    p2p('Ananya', 'DEBIT', 200, months(1)[0]),
    // Kabir: you mostly pay → always paying
    ...months(4).map((d) => p2p('Kabir', 'DEBIT', 2500, d)),
    // Sneha: balanced → even steven
    ...months(3).flatMap((d) => [p2p('Sneha', 'DEBIT', 500, d), p2p('Sneha', 'CREDIT', 520, d)]),
    // One-off
    p2p('Vikram', 'DEBIT', 9000, '2026-03-01T10:00:00.000Z'),
    // Non-P2P and self-transfers are ignored
    { ...p2p('Swiggy', 'DEBIT', 300, '2026-03-01T10:00:00.000Z'), category: 'Food Delivery' },
    { ...p2p('Me', 'DEBIT', 50000, '2026-03-01T10:00:00.000Z'), isSelfTransfer: true },
  ];

  it('ranks by frequency and consistency, not one big transfer', () => {
    const circle = buildCloseCircle(txs);
    expect(circle.map((m) => m.name)).not.toContain('Swiggy');
    expect(circle.map((m) => m.name)).not.toContain('Me');
    expect(circle[0].name).toBe('Rohan');
    expect(circle[circle.length - 1].name).toBe('Vikram');
    for (let i = 1; i < circle.length; i++) {
      expect(circle[i - 1].closeness).toBeGreaterThanOrEqual(circle[i].closeness);
    }
  });

  it('assigns each role at most once, from payment direction', () => {
    const circle = buildCloseCircle(txs);
    const roleOf = (n: string) => circle.find((m) => m.name === n)?.role;
    expect(roleOf('Rohan')).toBe('ride-or-die');
    expect(roleOf('Ananya')).toBe('banker');
    expect(roleOf('Kabir')).toBe('always-paying');
    expect(roleOf('Sneha')).toBe('even-steven');
    const special = circle.filter((m) => m.role !== 'regular').map((m) => m.role);
    expect(new Set(special).size).toBe(special.length);
  });

  it('counts both directions and active months', () => {
    const rohan = buildCloseCircle(txs).find((m) => m.name === 'Rohan')!;
    expect(rohan.sentCount).toBe(10);
    expect(rohan.receivedCount).toBe(10);
    expect(rohan.interactions).toBe(20);
    expect(rohan.activeMonths).toBe(10);
  });

  it('caps at 8 members and handles empty input', () => {
    const many = Array.from({ length: 14 }, (_, i) => p2p(`P${i}`, 'DEBIT', 100 + i, '2026-01-01T00:00:00.000Z'));
    expect(buildCloseCircle(many)).toHaveLength(8);
    expect(buildCloseCircle([])).toEqual([]);
  });
});

describe('layoutCircle', () => {
  const circle = buildCloseCircle(
    ['Rohan', 'Ananya', 'Kabir', 'Sneha', 'Vikram', 'Isha', 'Dev', 'Meera'].flatMap((n, i) =>
      Array.from({ length: 9 - i }, (_, k) => p2p(n, k % 2 ? 'CREDIT' : 'DEBIT', 300 + i * 50, months(9)[k]))
    )
  );

  it('is deterministic for the same data', () => {
    const a = layoutCircle(circle).map((n) => [n.x, n.y, n.r]);
    const b = layoutCircle(circle).map((n) => [n.x, n.y, n.r]);
    expect(a).toEqual(b);
  });

  it('keeps every node inside the canvas without overlapping', () => {
    const nodes = layoutCircle(circle);
    for (const n of nodes) {
      expect(n.x - n.r).toBeGreaterThanOrEqual(0);
      expect(n.x + n.r).toBeLessThanOrEqual(CIRCLE_W);
      expect(n.y - n.r).toBeGreaterThanOrEqual(0);
      expect(n.y + n.r).toBeLessThanOrEqual(CIRCLE_H);
    }
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
        expect(d).toBeGreaterThan(nodes[i].r + nodes[j].r);
      }
    }
  });

  it('draws a closed blob only with 3+ points', () => {
    expect(blobPath([{ x: 0, y: 0 }, { x: 1, y: 1 }])).toBe('');
    expect(blobPath([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 8 }])).toMatch(/^M.*Z$/);
  });
});

describe('friends card integration', () => {
  it('builds the circle from the demo dataset and masks names in the meme', () => {
    const raw = generateDemoTransactions();
    const deduped = deduplicateAndFlagSelfTransfers(raw);
    const summary = computeWrappedSummary(deduped.transactions, {
      totalFiles: 1,
      rawTxCount: raw.length,
      duplicatesRemoved: deduped.duplicatesRemoved,
    });
    expect(summary.friends.circle.length).toBeGreaterThan(0);
    expect(summary.friends.circle[0].role).toBe('ride-or-die');
    const meme = getMemeForCard('12-friends', summary, { hideAmounts: true, hideNames: true, roastLevel: 'savage' });
    for (const m of summary.friends.circle) expect(meme!.caption).not.toContain(m.name);
  });
});
