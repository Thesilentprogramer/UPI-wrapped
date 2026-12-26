import type { WrappedSummary } from '../types/wrapped';

export interface SpendingAnthem {
  id: string;
  title: string;
  artist: string;
  movieOrAlbum: string;
  vibeTag: string;
  emoji: string;
  accentHex: string;
  bpmLabel: string;
  matchReason: string;
  /** Official label upload (verified via YouTube oEmbed), for in-page playback. */
  youtubeId?: string;
  youtubeWatchUrl: string;
  youtubeEmbedUrl?: string;
  youtubeSearchUrl: string;
}

interface AnthemTemplate {
  id: string;
  title: string;
  artist: string;
  movieOrAlbum: string;
  vibeTag: string;
  emoji: string;
  accentHex: string;
  bpmLabel: string;
  matchReason: string;
  youtubeId?: string;
}

const ANTHEMS_BY_PERSONA: Record<string, AnthemTemplate> = {
  'late-night-food-monarch': {
    id: 'khwabon-ke-parindey',
    title: 'Khwabon Ke Parindey',
    youtubeId: 'WL_gR3ePqWU',
    artist: 'Alyssa Mendonsa, Mohit Chauhan',
    movieOrAlbum: 'Zindagi Na Milegi Dobara',
    vibeTag: 'MIDNIGHT CRAVING',
    emoji: '🌙',
    accentHex: '#C9B3FF',
    bpmLabel: '112 BPM',
    matchReason: 'For ordering biryani at 1:30 AM with zero regrets.',
  },
  'chai-industrialist': {
    id: 'chaiyya-chaiyya',
    title: 'Chaiyya Chaiyya',
    youtubeId: '9MX-QejdVaQ',
    artist: 'Sukhwinder Singh, Sapna Awasthi',
    movieOrAlbum: 'Dil Se',
    vibeTag: 'MICRO-SPEND KING',
    emoji: '☕',
    accentHex: '#F9E836',
    bpmLabel: '124 BPM',
    matchReason: 'Powered by ₹15 cutting chai and relentless QR taps.',
  },
  'quick-com-speedrunner': {
    id: 'bhaag-milkha-bhaag',
    title: 'Zinda',
    youtubeId: '9wRDAMr5j4g',
    artist: 'Siddharth Mahadevan',
    movieOrAlbum: 'Bhaag Milkha Bhaag',
    vibeTag: '10-MIN LOGISTICS',
    emoji: '⚡',
    accentHex: '#A3F738',
    bpmLabel: '132 BPM',
    matchReason: 'Delivery ETA faster than your own coffee kettle.',
  },
  'quiet-compounder': {
    id: 'lakshya',
    title: 'Lakshya',
    youtubeId: 'qWDfrVdRS2A',
    artist: 'Shankar Mahadevan',
    movieOrAlbum: 'Lakshya',
    vibeTag: 'SIP DISCIPLINED',
    emoji: '📈',
    accentHex: '#A3F738',
    bpmLabel: '118 BPM',
    matchReason: 'Steady compounding while others chase flash sales.',
  },
  'split-bill-treasurer': {
    id: 'tera-yaar-hoon-main',
    title: 'Tera Yaar Hoon Main',
    youtubeId: 'E8krMF7dPng',
    artist: 'Arijit Singh',
    movieOrAlbum: 'Sonu Ke Titu Ki Sweety',
    vibeTag: 'SQUAD TREASURER',
    emoji: '🤝',
    accentHex: '#A5EAFF',
    bpmLabel: '92 BPM',
    matchReason: 'Because you always cover the bill first.',
  },
  'autopay-collector': {
    id: 'paisa-yeh-paisa',
    title: 'Paisa Yeh Paisa',
    youtubeId: 'QwVEFR2NHPk',
    artist: 'Kishore Kumar',
    movieOrAlbum: 'Karz',
    vibeTag: 'MANDATE COLLECTOR',
    emoji: '🧾',
    accentHex: '#FF7A7A',
    bpmLabel: '128 BPM',
    matchReason: 'Every 1st of the month, AutoPay hits play.',
  },
  'weekend-splurger': {
    id: 'abhi-toh-party',
    title: 'Abhi Toh Party Shuru Hui Hai',
    youtubeId: 'D8I2D6VLQQc',
    artist: 'Badshah, Aastha Gill',
    movieOrAlbum: 'Khoobsurat',
    vibeTag: 'FRI–SUN SURGE',
    emoji: '🪩',
    accentHex: '#FF7A7A',
    bpmLabel: '126 BPM',
    matchReason: 'Your UPI unlocks boss mode every Friday at 7 PM.',
  },
  'balanced-ledger': {
    id: 'apna-time-aayega',
    title: 'Apna Time Aayega',
    youtubeId: 'UBhXquUhomY',
    artist: 'Ranveer Singh, DIVINE',
    movieOrAlbum: 'Gully Boy',
    vibeTag: 'BALANCED OPERATOR',
    emoji: '👑',
    accentHex: '#F9E836',
    bpmLabel: '98 BPM',
    matchReason: 'Calm budget, crisp habits, still living well.',
  },
};

const COMMUTE_ANTHEM: AnthemTemplate = {
  id: 'safarnama',
  title: 'Safarnama',
  artist: 'Lucky Ali',
  movieOrAlbum: 'Tamasha',
  vibeTag: 'ON THE MOVE',
  emoji: '🛺',
  accentHex: '#A5EAFF',
  bpmLabel: '104 BPM',
  matchReason: 'High commute share — your ledger lives on the road.',
};

function buildAnthem(template: AnthemTemplate): SpendingAnthem {
  const query = encodeURIComponent(`${template.title} ${template.artist}`);
  const id = template.youtubeId;
  return {
    ...template,
    youtubeWatchUrl: id
      ? `https://www.youtube.com/watch?v=${id}`
      : `https://www.youtube.com/results?search_query=${query}`,
    // nocookie host + no autoplay: nothing reaches YouTube until the user hits play.
    youtubeEmbedUrl: id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0&autoplay=1` : undefined,
    youtubeSearchUrl: `https://www.youtube.com/results?search_query=${query}`,
  };
}

export function getSpendingAnthem(summary: WrappedSummary): SpendingAnthem {
  const personaId = summary.persona.id;
  if (personaId === 'balanced-ledger' && summary.commute.totalAmt > 0) {
    const commuteShare = summary.totals.trueSpend > 0
      ? (summary.commute.totalAmt / summary.totals.trueSpend) * 100
      : 0;
    if (commuteShare >= 14) {
      return buildAnthem(COMMUTE_ANTHEM);
    }
  }
  const template = ANTHEMS_BY_PERSONA[personaId] || ANTHEMS_BY_PERSONA['balanced-ledger'];
  return buildAnthem(template);
}
