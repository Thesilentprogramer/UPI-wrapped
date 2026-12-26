import { looksLikePersonName } from '../parsers/merchantNormalizer';
import type { CircleMember, CircleRole, TransactionRecord } from '../types/wrapped';

export const CIRCLE_MAX_MEMBERS = 8;

/**
 * One person can appear under several narration spellings ("VIVEK", "Vivek
 * Indulkar", "Indulkarvivek"). The VPA is the stable identity, so group on it
 * and show the fullest name seen.
 */
export function p2pIdentityKey(tx: TransactionRecord): string {
  return tx.vpa ? `vpa:${tx.vpa}` : `name:${tx.cleanMerchant.toLowerCase()}`;
}

/** Fullest name wins: a two-word person name beats a one-word handle. */
function betterName(a: string, b: string): string {
  const aPerson = looksLikePersonName(a);
  const bPerson = looksLikePersonName(b);
  if (aPerson !== bPerson) return aPerson ? a : b;
  const aWords = a.trim().split(/\s+/).length;
  const bWords = b.trim().split(/\s+/).length;
  if (aWords !== bWords) return aWords > bWords ? a : b;
  return b.length > a.length ? b : a;
}

interface Acc {
  name: string;
  sentAmount: number;
  sentCount: number;
  receivedAmount: number;
  receivedCount: number;
  months: Set<string>;
  lastDate: string;
}

/**
 * Builds the "Close Circle": the people you exchange money with most, ranked by how
 * often and how consistently you transact rather than by one big transfer.
 */
export function buildCloseCircle(txs: TransactionRecord[], max = CIRCLE_MAX_MEMBERS): CircleMember[] {
  const map = new Map<string, Acc>();

  for (const tx of txs) {
    if (tx.category !== 'Friends & P2P' || tx.isSelfTransfer) continue;
    const key = p2pIdentityKey(tx);
    let acc = map.get(key);
    if (!acc) {
      acc = { name: tx.cleanMerchant, sentAmount: 0, sentCount: 0, receivedAmount: 0, receivedCount: 0, months: new Set(), lastDate: tx.date };
      map.set(key, acc);
    } else {
      acc.name = betterName(acc.name, tx.cleanMerchant);
    }
    if (tx.type === 'DEBIT') {
      acc.sentAmount += tx.amount;
      acc.sentCount += 1;
    } else {
      acc.receivedAmount += tx.amount;
      acc.receivedCount += 1;
    }
    acc.months.add(tx.date.slice(0, 7));
    if (tx.date > acc.lastDate) acc.lastDate = tx.date;
  }

  const members: CircleMember[] = [...map.values()].map((a) => {
    const interactions = a.sentCount + a.receivedCount;
    const total = a.sentAmount + a.receivedAmount;
    const closeness = interactions + a.months.size * 2 + Math.log10(Math.max(1, total));
    return {
      name: a.name,
      sentAmount: a.sentAmount,
      sentCount: a.sentCount,
      receivedAmount: a.receivedAmount,
      receivedCount: a.receivedCount,
      interactions,
      activeMonths: a.months.size,
      lastDate: a.lastDate,
      closeness: Math.round(closeness * 100) / 100,
      role: 'regular' as CircleRole,
    };
  });

  members.sort((a, b) => b.closeness - a.closeness || a.name.localeCompare(b.name));
  const circle = members.slice(0, max);
  assignRoles(circle);
  return circle;
}

function assignRoles(circle: CircleMember[]) {
  if (circle.length === 0) return;
  const taken = new Set<CircleMember>();
  const give = (m: CircleMember | undefined, role: CircleRole) => {
    if (!m) return;
    m.role = role;
    taken.add(m);
  };

  give(circle[0], 'ride-or-die');

  const free = () => circle.filter((m) => !taken.has(m));

  const banker = free()
    .filter((m) => m.receivedAmount > m.sentAmount * 1.5)
    .sort((a, b) => b.receivedAmount - b.sentAmount - (a.receivedAmount - a.sentAmount))[0];
  give(banker, 'banker');

  const payer = free()
    .filter((m) => m.sentAmount > m.receivedAmount * 1.5)
    .sort((a, b) => b.sentAmount - b.receivedAmount - (a.sentAmount - a.receivedAmount))[0];
  give(payer, 'always-paying');

  const even = free()
    .filter((m) => m.sentAmount > 0 && m.receivedAmount > 0)
    .filter((m) => {
      const r = m.sentAmount / m.receivedAmount;
      return r >= 0.75 && r <= 1.33;
    })
    .sort((a, b) => b.interactions - a.interactions)[0];
  give(even, 'even-steven');
}

export const ROLE_LABELS: Record<CircleRole, string> = {
  'ride-or-die': 'Ride or Die',
  banker: 'The Banker',
  'always-paying': 'Always Paying',
  'even-steven': 'Even Steven',
  regular: 'Regular',
};
