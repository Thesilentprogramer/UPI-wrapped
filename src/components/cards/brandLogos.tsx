import type { ReactNode } from 'react';
import type { Category } from '../../types/wrapped';

export const CATEGORY_EMOJI: Record<Category, string> = {
  'Food Delivery': '🍜',
  'Groceries & Quick-Com': '🛒',
  'Commute & Travel': '🛺',
  Shopping: '🛍️',
  'Bills & Utilities': '⚡',
  Subscriptions: '🎬',
  Investments: '📈',
  'Friends & P2P': '🤝',
  'Local & Misc': '☕',
  'Self Transfer': '🔁',
};

export interface BrandSpec {
  id: string;
  label: string;
  bgHex: string;
  fgHex: string;
  isBrandMatch: boolean;
  emoji: string;
  glyph?: ReactNode;
}

interface BrandRule {
  id: string;
  label: string;
  patterns: RegExp[];
  bgHex: string;
  fgHex: string;
  emoji: string;
  glyph: ReactNode;
}

const BRAND_RULES: BrandRule[] = [
  {
    id: 'swiggy',
    label: 'Swiggy',
    patterns: [/swiggy/i, /bundltech/i],
    bgHex: '#FC8019',
    fgHex: '#FFFFFF',
    emoji: '🛵',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[65%] h-[65%]" fill="currentColor" aria-hidden="true">
        <path d="M12 2.2c-4 0-7.2 3.1-7.2 7 0 4.5 5.6 10.9 6.6 12 .3.3.9.3 1.2 0 1-1.1 6.6-7.5 6.6-12 0-3.9-3.2-7-7.2-7zm1.5 11.4c-.7.6-1.8.8-2.6.4-.4-.2-.5-.8-.1-1.1.3-.3.7-.3 1.1-.1.4.2.9.1 1.2-.2.4-.4.2-1-.4-1.2l-1.5-.5c-1.4-.5-2-2.1-1.1-3.3.8-1 2.2-1.4 3.4-.9.4.2.6.7.2 1.1-.3.3-.7.3-1.1.1-.5-.2-1-.1-1.3.3-.3.4-.1.9.4 1.1l1.5.5c1.5.5 2 2.4.3 3.8z" />
      </svg>
    ),
  },
  {
    id: 'zomato',
    label: 'Zomato',
    patterns: [/zomato/i],
    bgHex: '#E23744',
    fgHex: '#FFFFFF',
    emoji: '🍕',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[68%] h-[68%]" fill="currentColor" aria-hidden="true">
        <path d="M5 6.5h14v2.6l-9.2 7.2H19v2.7H5v-2.6l9.2-7.2H5z" />
      </svg>
    ),
  },
  {
    id: 'blinkit',
    label: 'Blinkit',
    patterns: [/blinkit/i, /grofers/i],
    bgHex: '#F8CB46',
    fgHex: '#121413',
    emoji: '⚡',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[66%] h-[66%]" fill="currentColor" aria-hidden="true">
        <path d="M13.6 2 5 13.4h6.1L10.4 22 19 10.6h-6.1z" />
      </svg>
    ),
  },
  {
    id: 'zepto',
    label: 'Zepto',
    patterns: [/zepto/i, /kiranakart/i],
    bgHex: '#4B1D7E',
    fgHex: '#FF4F7B',
    emoji: '🚀',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[68%] h-[68%]" fill="currentColor" aria-hidden="true">
        <path d="M4.5 6h15l-2 3.2-6.8 6.8h8.8L18 19H4.5l2-3.2 6.8-6.8H4.5z" />
      </svg>
    ),
  },
  {
    id: 'instamart',
    label: 'Instamart',
    patterns: [/instamart/i],
    bgHex: '#FF5200',
    fgHex: '#FFFFFF',
    emoji: '🧺',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[66%] h-[66%]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 10h14l-1.5 9h-11z" />
        <path d="M8.5 10a3.5 3.5 0 0 1 7 0" />
      </svg>
    ),
  },
  {
    id: 'bigbasket',
    label: 'BigBasket',
    patterns: [/big\s*basket/i, /bbdaily/i],
    bgHex: '#689F38',
    fgHex: '#FFFFFF',
    emoji: '🥦',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[68%] h-[68%]" fill="currentColor" aria-hidden="true">
        <path d="M6.5 6h3v5.1c.6-.5 1.3-.8 2.1-.8 1.9 0 3.4 1.5 3.4 3.5s-1.5 3.7-3.4 3.7c-.9 0-1.6-.3-2.1-.9v.7h-3V6zm4.7 6.8c-.9 0-1.7.7-1.7 1.7s.8 1.7 1.7 1.7 1.7-.7 1.7-1.7-.8-1.7-1.7-1.7z" />
        <circle cx="17.5" cy="15.8" r="2.2" />
      </svg>
    ),
  },
  {
    id: 'uber',
    label: 'Uber',
    patterns: [/\buber\b/i],
    bgHex: '#0D0F0E',
    fgHex: '#FFFFFF',
    emoji: '🚗',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[66%] h-[66%]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="8" />
        <rect x="9.5" y="9.5" width="5" height="5" rx="0.8" fill="currentColor" stroke="none" />
        <path d="M4 12h5.5" />
      </svg>
    ),
  },
  {
    id: 'ola',
    label: 'Ola',
    patterns: [/\bola\b/i, /ani technologies/i],
    bgHex: '#171C19',
    fgHex: '#C5F72E',
    emoji: '🚕',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[66%] h-[66%]" fill="none" stroke="currentColor" strokeWidth="3.2" aria-hidden="true">
        <circle cx="12" cy="12" r="6.8" />
      </svg>
    ),
  },
  {
    id: 'rapido',
    label: 'Rapido',
    patterns: [/rapido/i],
    bgHex: '#F9C935',
    fgHex: '#121413',
    emoji: '🏍️',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[68%] h-[68%]" fill="currentColor" aria-hidden="true">
        <path d="M6 5h7.2c2.8 0 4.8 1.6 4.8 4.2 0 1.8-1 3.2-2.6 3.8L18.5 19h-3.4l-2.7-5.4H9V19H6V5zm3 6.2h3.9c1.2 0 2-.7 2-1.8s-.8-1.8-2-1.8H9v3.6z" />
      </svg>
    ),
  },
  {
    id: 'irctc',
    label: 'IRCTC',
    patterns: [/irctc/i, /rail/i],
    bgHex: '#1E4C9A',
    fgHex: '#FFFFFF',
    emoji: '🚆',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[64%] h-[64%]" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="6" y="3.5" width="12" height="13" rx="2.5" />
        <path d="M6 11h12M9 19l-2 2M15 19l2 2" />
        <circle cx="9.5" cy="14" r="1" fill="currentColor" stroke="none" />
        <circle cx="14.5" cy="14" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    id: 'metro',
    label: 'Metro',
    patterns: [/metro/i, /dmrc/i, /bmrcl/i, /mmrcl/i],
    bgHex: '#0077B6',
    fgHex: '#FFFFFF',
    emoji: '🚇',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[64%] h-[64%]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 17V7l7 6 7-6v10" />
      </svg>
    ),
  },
  {
    id: 'indigo',
    label: 'IndiGo',
    patterns: [/indigo/i, /interglobe/i, /makemytrip/i, /cleartrip/i, /airbnb/i],
    bgHex: '#001B94',
    fgHex: '#A5EAFF',
    emoji: '✈️',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[66%] h-[66%]" fill="currentColor" aria-hidden="true">
        <path d="M21 15.5v-2l-8-5V3.8c0-.8-.7-1.5-1.5-1.5S10 3 10 3.8v4.7l-8 5v2l8-2.5v5.3L8 19.8v1.4l3.5-1 3.5 1v-1.4l-2-1.5V13l8 2.5z" />
      </svg>
    ),
  },
  {
    id: 'netflix',
    label: 'Netflix',
    patterns: [/netflix/i],
    bgHex: '#0D0F0E',
    fgHex: '#E50914',
    emoji: '🎬',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[64%] h-[64%]" fill="currentColor" aria-hidden="true">
        <path d="M6.5 3h3.2l4.6 12.6V3h3.2v18h-3.2L9.7 8.4V21H6.5z" />
      </svg>
    ),
  },
  {
    id: 'spotify',
    label: 'Spotify',
    patterns: [/spotify/i],
    bgHex: '#1DB954',
    fgHex: '#0D0F0E',
    emoji: '🎵',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[68%] h-[68%]" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true">
        <path d="M5.5 9.2c4.4-1.2 9.2-.9 13 1" />
        <path d="M6.5 13c3.6-1 7.6-.7 10.7.9" />
        <path d="M7.6 16.5c2.8-.7 5.9-.5 8.3.7" />
      </svg>
    ),
  },
  {
    id: 'apple',
    label: 'Apple',
    patterns: [/\bapple\b/i, /icloud/i, /app\s*store/i],
    bgHex: '#1E201F',
    fgHex: '#F1F1EF',
    emoji: '🍎',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[62%] h-[62%]" fill="currentColor" aria-hidden="true">
        <path d="M16.4 12.8c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.6-1.3-.1-2.5.8-3.1.8-.6 0-1.6-.7-2.7-.7-1.4 0-2.7.8-3.4 2-1.5 2.5-.4 6.2 1 8.2.7 1 1.5 2.1 2.6 2 1 0 1.4-.7 2.7-.7 1.2 0 1.6.7 2.7.6 1.1 0 1.8-1 2.5-2 .8-1.1 1.1-2.2 1.1-2.3-.1 0-2.2-.8-2.2-3.1zM14.3 6.5c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 2-.5 2.5-1.2z" />
      </svg>
    ),
  },
  {
    id: 'youtube',
    label: 'YouTube',
    patterns: [/youtube/i, /google\s*one/i],
    bgHex: '#FF0033',
    fgHex: '#FFFFFF',
    emoji: '▶️',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[62%] h-[62%]" fill="currentColor" aria-hidden="true">
        <path d="M8.5 6.5l10 5.5-10 5.5z" />
      </svg>
    ),
  },
  {
    id: 'jio',
    label: 'Jio',
    patterns: [/\bjio\b/i, /reliance\s*jio/i],
    bgHex: '#0A2885',
    fgHex: '#FFFFFF',
    emoji: '📶',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[70%] h-[70%]" fill="currentColor" aria-hidden="true">
        <text x="12" y="16" textAnchor="middle" fontSize="10" fontWeight="800" fontFamily="sans-serif">
          Jio
        </text>
      </svg>
    ),
  },
  {
    id: 'airtel',
    label: 'Airtel',
    patterns: [/airtel/i, /bharti/i],
    bgHex: '#ED1C24',
    fgHex: '#FFFFFF',
    emoji: '📡',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[66%] h-[66%]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
        <path d="M6.5 17.5c1.5 2 5 2 7.5 0 3.2-2.6 4.2-7.5 2-10-2-2.3-6.5-1.4-8.5 1.7-1.2 1.8-.4 4.2 1.6 4.5 1.8.2 3.2-1.4 3.4-3.1" />
      </svg>
    ),
  },
  {
    id: 'amazon',
    label: 'Amazon',
    patterns: [/amazon/i, /amzn/i],
    bgHex: '#232F3E',
    fgHex: '#FF9900',
    emoji: '📦',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[68%] h-[68%]" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 14c4 3.4 10 3.4 14 0" />
        <path d="M16.5 13l3 .8-1 3" />
        <path d="M8.5 10.5a3.5 3.5 0 1 1 7 0" stroke="#FFFFFF" />
      </svg>
    ),
  },
  {
    id: 'flipkart',
    label: 'Flipkart',
    patterns: [/flipkart/i],
    bgHex: '#2874F0',
    fgHex: '#FFE500',
    emoji: '🛒',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[64%] h-[64%]" fill="currentColor" aria-hidden="true">
        <path d="M7.5 5h9.5l-.8 3h-5.8l-.6 2.8h5l-.8 2.9H9.2L7.9 19H4.8z" />
      </svg>
    ),
  },
  {
    id: 'myntra',
    label: 'Myntra',
    patterns: [/myntra/i, /ajio/i],
    bgHex: '#FF3F6C',
    fgHex: '#FFFFFF',
    emoji: '👗',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[66%] h-[66%]" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4.5 17.5L9 7l3 6.5L15 7l4.5 10.5" />
      </svg>
    ),
  },
  {
    id: 'croma',
    label: 'Croma',
    patterns: [/croma/i, /reliance\s*digital/i, /vijay\s*sales/i],
    bgHex: '#00E9BF',
    fgHex: '#0D0F0E',
    emoji: '🎧',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[64%] h-[64%]" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true">
        <path d="M16.5 7.5a6.5 6.5 0 1 0 0 9" />
      </svg>
    ),
  },
  {
    id: 'zerodha',
    label: 'Zerodha',
    patterns: [/zerodha/i, /kite/i, /coin/i],
    bgHex: '#387ED1',
    fgHex: '#FFFFFF',
    emoji: '📈',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[64%] h-[64%]" fill="currentColor" aria-hidden="true">
        <path d="M4 17l7.2-10.5L20 17h-4.2l-4.6-6.2L7.8 17z" />
      </svg>
    ),
  },
  {
    id: 'groww',
    label: 'Groww',
    patterns: [/groww/i, /upstox/i, /kuvera/i],
    bgHex: '#00D09C',
    fgHex: '#0D0F0E',
    emoji: '🌱',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[64%] h-[64%]" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4.5 16.5l5-5 3.5 3.5L19.5 7.5" />
        <path d="M14.5 7.5h5v5" />
      </svg>
    ),
  },
  {
    id: 'starbucks',
    label: 'Starbucks',
    patterns: [/starbucks/i, /third\s*wave/i, /blue\s*tokai/i, /chai/i],
    bgHex: '#00704A',
    fgHex: '#FFFFFF',
    emoji: '☕',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[62%] h-[62%]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 10h11v4a5.5 5.5 0 0 1-11 0v-4z" />
        <path d="M16 11h2a2 2 0 1 1 0 4h-2" />
        <path d="M8.5 6.5c0-1 .8-1.5.8-2.5M12.5 6.5c0-1 .8-1.5.8-2.5" />
      </svg>
    ),
  },
  {
    id: 'phonepe',
    label: 'PhonePe',
    patterns: [/phonepe/i],
    bgHex: '#5F259F',
    fgHex: '#FFFFFF',
    emoji: '💜',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[64%] h-[64%]" fill="currentColor" aria-hidden="true">
        <path d="M8 5h5.2c3 0 5 1.8 5 4.6 0 2.9-2 4.7-5 4.7h-2.1V19H8V5zm3.1 6.7h2c1.2 0 2-.8 2-2s-.8-2-2-2h-2v4z" />
      </svg>
    ),
  },
  {
    id: 'gpay',
    label: 'Google Pay',
    patterns: [/google\s*pay/i, /\bgpay\b/i],
    bgHex: '#1A73E8',
    fgHex: '#FFFFFF',
    emoji: '💳',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[64%] h-[64%]" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17.8 12.2a6 6 0 1 1-1.7-4.3" />
        <path d="M12.5 12h5.3" />
      </svg>
    ),
  },
  {
    id: 'paytm',
    label: 'Paytm',
    patterns: [/paytm/i],
    bgHex: '#00BAF2',
    fgHex: '#002970',
    emoji: '💙',
    glyph: (
      <svg viewBox="0 0 24 24" className="w-[66%] h-[66%]" fill="currentColor" aria-hidden="true">
        <path d="M5.5 6h5.8c2.6 0 4.4 1.6 4.4 4.1s-1.8 4.1-4.4 4.1H8.7V18H5.5V6zm3.2 5.6h2.3c1 0 1.6-.6 1.6-1.5s-.6-1.5-1.6-1.5H8.7v3z" />
      </svg>
    ),
  },
];

export function resolveBrandSpec(merchantName: string, category?: Category): BrandSpec {
  const clean = merchantName || '';
  for (const rule of BRAND_RULES) {
    if (rule.patterns.some((re) => re.test(clean))) {
      return {
        id: rule.id,
        label: rule.label,
        bgHex: rule.bgHex,
        fgHex: rule.fgHex,
        isBrandMatch: true,
        emoji: rule.emoji,
        glyph: rule.glyph,
      };
    }
  }
  const fallbackEmoji = category ? CATEGORY_EMOJI[category] : '💸';
  return {
    id: 'fallback',
    label: clean || 'Merchant',
    bgHex: '#282A29',
    fgHex: '#F1F1EF',
    isBrandMatch: false,
    emoji: fallbackEmoji,
  };
}

export function BrandBadge({
  name,
  category,
  size = 24,
  className = '',
}: {
  name: string;
  category?: Category;
  size?: number;
  className?: string;
}) {
  const spec = resolveBrandSpec(name, category);
  return (
    <span
      title={name}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundColor: spec.bgHex,
        color: spec.fgHex,
        fontSize: `${Math.round(size * 0.56)}px`,
      }}
      className={`inline-flex shrink-0 items-center justify-center rounded-[7px] leading-none shadow-sm ${className}`}
    >
      {spec.glyph ? spec.glyph : <span aria-hidden="true">{spec.emoji}</span>}
    </span>
  );
}
