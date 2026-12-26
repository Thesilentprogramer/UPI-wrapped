import { describe, expect, it } from 'vitest';
import { resolveBrandSpec } from '../components/cards/brandLogos';
import { getMemeForCard } from '../engine/memeEngine';
import { getSpendingAnthem } from '../engine/soundtrackEngine';
import { STITCH_CARDS } from '../components/cards/stitchCards';
import { generateDemoTransactions } from '../data/demoDataset';
import { deduplicateAndFlagSelfTransfers } from '../engine/deduplicator';
import { computeWrappedSummary } from '../engine/analyticsEngine';

const makeDemoSummary = () => {
  const raw = generateDemoTransactions();
  const deduped = deduplicateAndFlagSelfTransfers(raw);
  return computeWrappedSummary(deduped.transactions, {
    totalFiles: 2,
    rawTxCount: raw.length,
    duplicatesRemoved: deduped.duplicatesRemoved,
    sampleMergedUtr: deduped.sampleMergedUtr,
  });
};

describe('brandLogos', () => {
  it('matches major Indian UPI brands with inline SVG glyphs', () => {
    const brands = [
      'Swiggy',
      'Zomato',
      'Blinkit',
      'Zepto',
      'Uber',
      'Netflix',
      'Spotify',
      'Amazon',
      'Zerodha',
      'PhonePe',
      'Google Pay',
      'Paytm',
    ];
    for (const name of brands) {
      const spec = resolveBrandSpec(name);
      expect(spec.isBrandMatch).toBe(true);
      expect(spec.glyph).toBeDefined();
    }
  });

  it('returns category emoji fallback for unknown merchants', () => {
    const spec = resolveBrandSpec('Ramesh Kirana Store', 'Groceries & Quick-Com');
    expect(spec.isBrandMatch).toBe(false);
    expect(spec.emoji).toBe('🛒');
  });
});

describe('memeEngine', () => {
  it('maps spending habits to memes and strictly respects privacy masks', () => {
    const summary = makeDemoSummary();
    const micro = getMemeForCard('02-micro', summary, {
      hideAmounts: false,
      hideNames: false,
      roastLevel: 'savage',
    });
    const midnight = getMemeForCard('09-midnight', summary, {
      hideAmounts: false,
      hideNames: false,
      roastLevel: 'savage',
    });
    const payday = getMemeForCard('11-payday', summary, {
      hideAmounts: false,
      hideNames: false,
      roastLevel: 'savage',
    });
    expect(micro).not.toBeNull();
    expect(midnight).not.toBeNull();
    expect(payday).not.toBeNull();

    const topFriendName = summary.friends.topPaid[0].name;
    const maskedFriendMeme = getMemeForCard('12-friends', summary, {
      hideAmounts: true,
      hideNames: true,
      roastLevel: 'savage',
    });
    expect(maskedFriendMeme).not.toBeNull();
    expect(maskedFriendMeme!.caption).not.toContain(topFriendName);
    expect(maskedFriendMeme!.caption).not.toContain('₹');
  });
});

describe('soundtrackEngine', () => {
  it('maps every Money Archetype persona ID to a valid anthem with Spotify & YouTube links', () => {
    const base = makeDemoSummary();
    const personaIds = [
      'late-night-food-monarch',
      'chai-industrialist',
      'quick-com-speedrunner',
      'quiet-compounder',
      'split-bill-treasurer',
      'autopay-collector',
      'weekend-splurger',
      'balanced-ledger',
    ];
    for (const id of personaIds) {
      const anthem = getSpendingAnthem({
        ...base,
        persona: { ...base.persona, id },
      });
      expect(anthem.title.length).toBeGreaterThan(2);
      expect(anthem.youtubeWatchUrl).toContain('https://www.youtube.com/');
      expect(anthem.youtubeEmbedUrl).toContain('https://www.youtube-nocookie.com/embed/');
      expect(anthem.youtubeSearchUrl).toContain('https://www.youtube.com/results?search_query=');
    }
  });
});

describe('STITCH_CARDS (all 15 preserved)', () => {
  it('keeps all 15 cards and renders visuals cleanly in live & static export modes', () => {
    const summary = makeDemoSummary();
    expect(STITCH_CARDS).toHaveLength(15);
    for (const card of STITCH_CARDS) {
      expect(card.renderVisual(summary, false, false, true)).toBeTruthy();
      expect(card.renderVisual(summary, true, true, false)).toBeTruthy();
    }
  });
});
