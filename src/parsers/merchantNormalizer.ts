import type { Category, MerchantTag } from '../types/wrapped';

interface MerchantRule {
  pattern: RegExp;
  name: string;
  category: Category;
  defaultTag: MerchantTag;
  isSubscription?: boolean;
}

const MERCHANT_RULES: MerchantRule[] = [
  // Food Delivery & Cafes
  { pattern: /\bswiggy\b|bundl\s*technolog/i, name: 'Swiggy', category: 'Food Delivery', defaultTag: 'Lifestyle' },
  { pattern: /\bzomato\b|eternal\s*ltd/i, name: 'Zomato', category: 'Food Delivery', defaultTag: 'Lifestyle' },
  { pattern: /\bdominos\b|domino'?s|jubilant\s*food/i, name: "Domino's", category: 'Food Delivery', defaultTag: 'Regret' },
  { pattern: /\bmcdonald|hardcastle\s*rest/i, name: "McDonald's", category: 'Food Delivery', defaultTag: 'Regret' },
  { pattern: /\bburger\s*king\b/i, name: 'Burger King', category: 'Food Delivery', defaultTag: 'Regret' },
  { pattern: /\bkfc\b|devyani\s*int/i, name: 'KFC', category: 'Food Delivery', defaultTag: 'Regret' },
  { pattern: /\bpizza\s*hut\b|sapphire\s*food/i, name: 'Pizza Hut', category: 'Food Delivery', defaultTag: 'Regret' },
  { pattern: /\bsubway\b/i, name: 'Subway', category: 'Food Delivery', defaultTag: 'Lifestyle' },
  { pattern: /\bstarbucks\b|tata\s*starbucks/i, name: 'Starbucks', category: 'Food Delivery', defaultTag: 'Regret' },
  { pattern: /\bthird\s*wave\s*coffee|thirdwave/i, name: 'Third Wave Coffee', category: 'Food Delivery', defaultTag: 'Lifestyle' },
  { pattern: /\bblue\s*tokai\b/i, name: 'Blue Tokai', category: 'Food Delivery', defaultTag: 'Lifestyle' },
  { pattern: /\bcafe\s*coffee\s*day|\bccd\b/i, name: 'Cafe Coffee Day', category: 'Food Delivery', defaultTag: 'Lifestyle' },
  { pattern: /\bchaayos\b/i, name: 'Chaayos', category: 'Food Delivery', defaultTag: 'Lifestyle' },
  { pattern: /\bchai\s*point\b/i, name: 'Chai Point', category: 'Food Delivery', defaultTag: 'Lifestyle' },
  { pattern: /\bevereast|\bbehrouz|\bfassos|\bfassos|\bfaasos|\boven\s*story|\brebel\s*foods/i, name: 'Rebel Foods', category: 'Food Delivery', defaultTag: 'Lifestyle' },
  { pattern: /\beatclub|\bbox8|\bmojo\s*pizza/i, name: 'EatClub', category: 'Food Delivery', defaultTag: 'Lifestyle' },
  { pattern: /\bhaldiram|\bbikanervala/i, name: 'Haldiram’s', category: 'Food Delivery', defaultTag: 'Lifestyle' },
  { pattern: /\bbarista\b/i, name: 'Barista', category: 'Food Delivery', defaultTag: 'Lifestyle' },
  { pattern: /\bnaturals\s*ice|\bbaskin\s*robbins/i, name: 'Dessert & Ice Cream', category: 'Food Delivery', defaultTag: 'Regret' },

  // Groceries & Quick-Commerce
  { pattern: /\bblinkit\b|grofers/i, name: 'Blinkit', category: 'Groceries & Quick-Com', defaultTag: 'Essential' },
  { pattern: /\bzepto\b|kiranakart/i, name: 'Zepto', category: 'Groceries & Quick-Com', defaultTag: 'Essential' },
  { pattern: /\binstamart\b/i, name: 'Swiggy Instamart', category: 'Groceries & Quick-Com', defaultTag: 'Essential' },
  { pattern: /\bbigbasket\b|innovative\s*retail|\bbb\s*daily|\bbbdaily/i, name: 'BigBasket', category: 'Groceries & Quick-Com', defaultTag: 'Essential' },
  { pattern: /\bdmart\b|avenue\s*supermart/i, name: 'DMart', category: 'Groceries & Quick-Com', defaultTag: 'Essential' },
  { pattern: /\breliance\s*smart|\breliance\s*fresh|\bjiomart\b/i, name: 'JioMart', category: 'Groceries & Quick-Com', defaultTag: 'Essential' },
  { pattern: /\bcountry\s*delight/i, name: 'Country Delight', category: 'Groceries & Quick-Com', defaultTag: 'Essential' },
  { pattern: /\bmore\s*retail|\bspencer'?s|\bstar\s*bazaar/i, name: 'Supermarket', category: 'Groceries & Quick-Com', defaultTag: 'Essential' },
  { pattern: /\bmilk\s*basket|\bmilkbasket/i, name: 'Milkbasket', category: 'Groceries & Quick-Com', defaultTag: 'Essential' },
  { pattern: /\bapollopharmacy|\bapollo\s*pharm|\bpharmeasy|\b1mg\b|\btata\s*1mg|\bnetmeds|\bmedplus/i, name: 'Pharmacy & Meds', category: 'Groceries & Quick-Com', defaultTag: 'Essential' },

  // Commute & Travel
  { pattern: /\buber\b/i, name: 'Uber', category: 'Commute & Travel', defaultTag: 'Essential' },
  { pattern: /\bola\s*cabs|\bola\b|ani\s*technolog/i, name: 'Ola', category: 'Commute & Travel', defaultTag: 'Essential' },
  { pattern: /\brapido\b|roppen\s*trans/i, name: 'Rapido', category: 'Commute & Travel', defaultTag: 'Essential' },
  { pattern: /\bnamma\s*yatri|\bblu\s*smart|\bblusmart/i, name: 'Namma Yatri / BluSmart', category: 'Commute & Travel', defaultTag: 'Essential' },
  { pattern: /\birctc\b/i, name: 'IRCTC', category: 'Commute & Travel', defaultTag: 'Essential' },
  { pattern: /\bmetro\b|dmrc|bmrcl|mmrc|cmrl/i, name: 'Metro Rail', category: 'Commute & Travel', defaultTag: 'Essential' },
  { pattern: /\bindigo\b|interglobe/i, name: 'IndiGo', category: 'Commute & Travel', defaultTag: 'Lifestyle' },
  { pattern: /\bair\s*india|\bvistara|\bakasa|\bspicejet/i, name: 'Airlines', category: 'Commute & Travel', defaultTag: 'Lifestyle' },
  { pattern: /\bmakemytrip|\bmmt\b/i, name: 'MakeMyTrip', category: 'Commute & Travel', defaultTag: 'Lifestyle' },
  { pattern: /\bgoibibo|\bcleartrip|\beasemytrip|\byatra|\bixigo/i, name: 'Travel Booking', category: 'Commute & Travel', defaultTag: 'Lifestyle' },
  { pattern: /\bredbus\b|\babhibus\b/i, name: 'redBus', category: 'Commute & Travel', defaultTag: 'Essential' },
  { pattern: /\bairbnb\b|\boyo\b/i, name: 'Stays & Hotels', category: 'Commute & Travel', defaultTag: 'Lifestyle' },
  { pattern: /\bfastag\b|\bnhai\b|\bpark\+|\bpetrol|\bhpcl\b|\bbpcl\b|\biocl\b|\bindian\s*oil|\bbharat\s*petrol|\bshell\b|\bfuel\b/i, name: 'Fuel & Tolls', category: 'Commute & Travel', defaultTag: 'Essential' },

  // Shopping & Retail
  { pattern: /\bamazon\b|amzn/i, name: 'Amazon', category: 'Shopping', defaultTag: 'Lifestyle' },
  { pattern: /\bflipkart\b/i, name: 'Flipkart', category: 'Shopping', defaultTag: 'Lifestyle' },
  { pattern: /\bmyntra\b/i, name: 'Myntra', category: 'Shopping', defaultTag: 'Regret' },
  { pattern: /\bajio\b/i, name: 'AJIO', category: 'Shopping', defaultTag: 'Regret' },
  { pattern: /\bnykaa\b/i, name: 'Nykaa', category: 'Shopping', defaultTag: 'Lifestyle' },
  { pattern: /\bmeesho\b/i, name: 'Meesho', category: 'Shopping', defaultTag: 'Lifestyle' },
  { pattern: /\buniqlo\b/i, name: 'Uniqlo', category: 'Shopping', defaultTag: 'Lifestyle' },
  { pattern: /\bzara\b/i, name: 'Zara', category: 'Shopping', defaultTag: 'Regret' },
  { pattern: /\bh\s*&\s*m\b|\bhm\s*india/i, name: 'H&M', category: 'Shopping', defaultTag: 'Lifestyle' },
  { pattern: /\bwestside|\btrent\b|\bzudio\b/i, name: 'Westside / Zudio', category: 'Shopping', defaultTag: 'Lifestyle' },
  { pattern: /\bdecathlon\b/i, name: 'Decathlon', category: 'Shopping', defaultTag: 'Essential' },
  { pattern: /\bcroma\b|\breliance\s*digital|\bvijay\s*sales|\bapple\s*india|\bapple\s*store/i, name: 'Electronics', category: 'Shopping', defaultTag: 'Lifestyle' },
  { pattern: /\bikea\b|\bpepperfry|\burban\s*ladder/i, name: 'Home & Living', category: 'Shopping', defaultTag: 'Lifestyle' },
  { pattern: /\blenskart\b/i, name: 'Lenskart', category: 'Shopping', defaultTag: 'Essential' },
  { pattern: /\bbookmyshow\b|\bdistrict\s*by\s*zomato|\binsider\.in|\bpvr\b|\binox\b/i, name: 'BookMyShow / Movies', category: 'Shopping', defaultTag: 'Lifestyle' },
  { pattern: /\bsteam\b|\bplaystation|\bepic\s*games/i, name: 'Gaming', category: 'Shopping', defaultTag: 'Regret' },

  // Subscriptions & Digital Services
  { pattern: /\bnetflix\b/i, name: 'Netflix', category: 'Subscriptions', defaultTag: 'Lifestyle', isSubscription: true },
  { pattern: /\bspotify\b/i, name: 'Spotify', category: 'Subscriptions', defaultTag: 'Lifestyle', isSubscription: true },
  { pattern: /\bapple\s*services|\bapple\s*media|\bicloud\b|\bitunes/i, name: 'Apple One / iCloud', category: 'Subscriptions', defaultTag: 'Lifestyle', isSubscription: true },
  { pattern: /\bgoogle\s*one|\bgoogle\s*play|\bgoogle\s*cloud|\byoutube\s*premium|\byoutube\b/i, name: 'Google / YouTube', category: 'Subscriptions', defaultTag: 'Lifestyle', isSubscription: true },
  { pattern: /\bhotstar\b|\bjiohotstar\b|\bdisney\+/i, name: 'JioHotstar', category: 'Subscriptions', defaultTag: 'Lifestyle', isSubscription: true },
  { pattern: /\bprime\s*video|\bamazon\s*prime/i, name: 'Amazon Prime', category: 'Subscriptions', defaultTag: 'Lifestyle', isSubscription: true },
  { pattern: /\bsony\s*liv|\bsonylib|\bzee5|\bmubi\b/i, name: 'Streaming OTT', category: 'Subscriptions', defaultTag: 'Lifestyle', isSubscription: true },
  { pattern: /\bopenai\b|\bchatgpt\b|\banthropic\b|\bclaude\b|\bnotion\b|\bgithub\b|\bcursor\b|\bfigma\b/i, name: 'SaaS & AI Tools', category: 'Subscriptions', defaultTag: 'Essential', isSubscription: true },
  { pattern: /\bcult\.?fit|\bcure\.?fit|\bgym\b|\bfitness/i, name: 'Cult.fit / Gym', category: 'Subscriptions', defaultTag: 'Essential', isSubscription: true },

  // Bills, Telecom, Rent & Utilities
  { pattern: /\bcred\b/i, name: 'CRED', category: 'Bills & Utilities', defaultTag: 'Essential' },
  { pattern: /\bairtel\b/i, name: 'Airtel', category: 'Bills & Utilities', defaultTag: 'Essential' },
  { pattern: /\bjio\b|\breliance\s*jio/i, name: 'Jio', category: 'Bills & Utilities', defaultTag: 'Essential' },
  { pattern: /\bvi\b\s*postpaid|\bvodafone\b|\bidea\b|\bbsnl\b/i, name: 'Vi / Telecom', category: 'Bills & Utilities', defaultTag: 'Essential' },
  { pattern: /\bact\s*fibernet|\bhathway\b|\btata\s*play|\bbroadband\b|\bwifi\b/i, name: 'Broadband / Fiber', category: 'Bills & Utilities', defaultTag: 'Essential' },
  { pattern: /\belectricity|\bbescom\b|\bmsedcl\b|\btata\s*power|\badani\s*elec|\bbses\b|\btneb\b|\bcesc\b|\buppcl\b|\bpower\s*bill/i, name: 'Electricity Bill', category: 'Bills & Utilities', defaultTag: 'Essential' },
  { pattern: /\bwater\s*bill|\bmgl\b|\biglb|\bindraprastha\s*gas|\bmahanagar\s*gas|\bgas\s*bill|\bindane\b|\bbharatgas|\bhp\s*gas/i, name: 'Gas & Water', category: 'Bills & Utilities', defaultTag: 'Essential' },
  { pattern: /\brent\b|\bhouse\s*rent|\bnobroker\b|\bmygate\b|\bsociety\s*maint|\bmaintenance\b/i, name: 'Rent & Maintenance', category: 'Bills & Utilities', defaultTag: 'Essential' },
  { pattern: /\bcredit\s*card\b|\bhdfc\s*card|\bicici\s*card|\bsbi\s*card|\baxis\s*card|\bcheq\b/i, name: 'Credit Card Bill', category: 'Bills & Utilities', defaultTag: 'Essential' },
  { pattern: /\binsurance\b|\blic\b|\backo\b|\bpolicybazaar|\bdigit\s*ins/i, name: 'Insurance', category: 'Bills & Utilities', defaultTag: 'Essential' },

  // Investments
  { pattern: /\bzerodha\b|\bcoin\s*by\s*zerodha|\biccl\b|\bbse\s*star/i, name: 'Zerodha', category: 'Investments', defaultTag: 'Essential' },
  { pattern: /\bgroww\b/i, name: 'Groww', category: 'Investments', defaultTag: 'Essential' },
  { pattern: /\bkuvera\b|\bindmoney\b|\bupstox\b|\bangel\s*one|\bmutual\s*fund|\bsip\b|\bnps\b|\bppf\b|\bsmallcase\b/i, name: 'Investments / SIP', category: 'Investments', defaultTag: 'Essential' },
];

const SELF_TRANSFER_PATTERNS = [
  /\bself\s*transfer\b/i,
  /\btransfer\s*to\s*self\b/i,
  /\bown\s*account\b/i,
  /\bown\s*a\/?c\b/i,
  /\bto\s*self\b/i,
  /\bself\s*a\/?c\b/i,
];

const LOCAL_MERCHANT_HINTS =
  /\b(chai|tea|coffee|pan|paan|bakery|bakers|sweet|sweets|juice|snacks|tiffin|mess|canteen|dhaba|hotel|restaurant|cafe|bistro|kitchen|foods?|biryani|dosa|idli|momos|shawarma|roll|burger|kirana|store|stores|mart|super|traders|enterprise|medical|pharmacy|chemist|clinic|hospital|diagnostic|auto|cab|taxi|travels|petrol|pump|fuels?|salon|barber|spa|laundry|dry\s*clean|xerox|print|stationer|hardware|electrical|mobile|telecom|fruit|veg|vegetable|dairy|milk|egg|chicken|meat|fish|poultry|flower|gift|opticals|tailor)\b/i;

const GENERIC_SKIP_TOKENS = new Set([
  'upi',
  'dr',
  'cr',
  'pay',
  'payment',
  'sent',
  'received',
  'paid',
  'to',
  'from',
  'transfer',
  'by',
  'for',
  'using',
  'via',
  'bank',
  'neft',
  'imps',
  'pos',
  'na',
  'n/a',
  'yesb',
  'hdfc',
  'icic',
  'sbin',
  'utib',
  'kkbk',
  'pytm',
  'ibl',
  'ybl',
  'okaxis',
  'okhdfcbank',
  'okicici',
  'oksbi',
  'axl',
  'apl',
]);

export function extractVpa(text: string): string | undefined {
  // Handles are alphanumeric (okhdfcbank, ybl, paytm); the local part may carry
  // dots, hyphens and underscores but must not absorb the narration prefix
  // ("UPI-name@oksbi") or the trailing "-412345678901-PAYMENT" tail.
  const match = text.match(/([a-zA-Z0-9._-]{2,64})@([a-zA-Z][a-zA-Z0-9]{1,31})(?![a-zA-Z0-9.])/);
  if (!match) return undefined;
  let local = match[1];
  // Drop a leading narration token glued on with - or / (UPI-, UPI/DR-, IMPS-)
  local = local.replace(/^(?:upi|imps|neft|rtgs|dr|cr|rev|pay|payment|to|from)[-_/]+/i, '');
  // Drop a leading reference number ("412345678901-name@oksbi")
  local = local.replace(/^\d{6,}[-_]/, '');
  // Bank narrations glue the payee name on with a hyphen; keep the real handle.
  if (local.includes('-')) {
    const tail = local.slice(local.lastIndexOf('-') + 1);
    if (tail.length >= 3) local = tail;
  }
  if (local.length < 2) return undefined;
  return `${local}@${match[2]}`.toLowerCase();
}

/** IFSC-shaped bank codes (SBIN0001234) are never a payee name. */
const IFSC_LIKE = /^[A-Za-z]{4}0[A-Za-z0-9]{6}$/;

const BUSINESS_WORDS =
  /\b(pvt|ltd|llp|inc|corp|india|tech|services|solutions|global|retail|online|pay|wallet|digital|store|mart|shop|enterprises|traders|agency|agencies|hospital|clinic|college|school|petrol|fuel|medical|hotel|restaurant|cafe|foods?|supermarket|kirana|general|stores)\b/i;

/** Narration filler that reads like a name but never is one. */
const NAME_NOISE = new Set([
  'from', 'to', 'phone', 'mobile', 'number', 'payment', 'paid', 'sent', 'send',
  'received', 'receive', 'transfer', 'transferred', 'upi', 'bank', 'account',
  'acct', 'ref', 'txn', 'cash', 'self', 'other', 'others', 'collect', 'request',
  'money', 'amount', 'credit', 'debit', 'app', 'user', 'customer', 'via', 'by',
  'unknown', 'payee', 'merchant', 'store', 'shop',
]);

export function looksLikePersonName(value: string): boolean {
  const words = value.trim().split(/\s+/);
  if (words.length < 1 || words.length > 4) return false;
  if (!words.every((w) => /^[A-Za-z][A-Za-z'.]{1,}$/.test(w))) return false;
  if (words.some((w) => NAME_NOISE.has(w.toLowerCase().replace(/[.']/g, '')))) return false;
  return !BUSINESS_WORDS.test(value);
}

const NON_NAME_HANDLES = new Set([
  'pay', 'upi', 'support', 'help', 'info', 'noreply', 'billdesk', 'razorpay',
  'payu', 'merchant', 'order', 'orders', 'refund', 'care', 'service', 'admin',
]);

/**
 * Recovers a human name from the VPA when the narration carries no name of its
 * own: "indulkarvivek17@oksbi" -> "Indulkarvivek", "vivek.indulkar@ok..." ->
 * "Vivek Indulkar".
 */
export function nameFromVpa(vpa: string | undefined): string | undefined {
  if (!vpa) return undefined;
  const local = vpa.split('@')[0];
  if (!local) return undefined;
  // Merchant QR handles (paytmqr28100505…, bharatpe9…) are not names.
  if (/^(paytmqr|bharatpe|qr|merchant|mab|razorpay|payu|q\d)/i.test(local)) return undefined;
  const words = local
    .replace(/\d+/g, ' ')
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (words.length < 3) return undefined;
  const parts = words.split(/\s+/);
  if (parts.length > 3) return undefined;
  // Every part must be a pronounceable word, not a random QR token.
  if (!parts.every((w) => w.length >= 3 && w.length <= 14 && /[aeiou]/i.test(w))) return undefined;
  if (parts.some((w) => NON_NAME_HANDLES.has(w.toLowerCase()))) return undefined;
  if (BUSINESS_WORDS.test(words)) return undefined;
  return titleCase(words);
}

export function extractUtr(text: string): string | undefined {
  // Prefer explicit UTR / UPI Ref markers first
  const labeled = text.match(/(?:utr|upi\s*ref(?:\s*no\.?)?|upi\s*transaction\s*id|ref(?:erence)?\s*(?:no\.?|id)?|txn\s*ref)[:\s#/-]*(\d{12})\b/i);
  if (labeled) return labeled[1];
  // HDFC/ICICI/SBI style UPI/DR/123456789012/...
  const slash = text.match(/UPI[/-](?:DR|CR|REV)?[/-]?(\d{12})\b/i);
  if (slash) return slash[1];
  // Standalone 12-digit number (avoiding 10-digit phones or longer transaction IDs)
  const generic = text.match(/(?<!\d)(\d{12})(?!\d)/);
  return generic ? generic[1] : undefined;
}

function titleCase(str: string): string {
  return str
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      if (word.length <= 2 && /^[a-z]+$/.test(word)) {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

function cleanRawName(raw: string): string {
  let s = raw
    // Strip common prefixes
    .replace(/^(paid\s+to|money\s+sent\s+to|sent\s+to|received\s+from|money\s+received\s+from|payment\s+to|refund\s+from|cashback\s+from|to\s+transfer-?upi\/(?:dr|cr)\/)/i, '')
    .replace(/^upi\/(?:dr|cr|rev)?\/?\d*\/?/i, '')
    .replace(/^upi[-/]/i, '')
    .replace(/^pay\s+to\s+/i, '')
    // Remove UTR/Transaction ID/account suffixes
    .replace(/transaction\s*id\s*[a-z0-9]+/gi, ' ')
    .replace(/utr\s*(?:no\.?)?\s*\d+/gi, ' ')
    .replace(/upi\s*ref(?:\s*no\.?)?\s*\d+/gi, ' ')
    .replace(/paid\s+by\s+[x*\d]+/gi, ' ')
    .replace(/credited\s+to\s+[x*\d]+/gi, ' ')
    .replace(/debited\s+from\s+[x*\d]+/gi, ' ')
    .replace(/x{2,}\d{2,}/gi, ' ')
    .replace(/[a-zA-Z0-9._]+@[a-zA-Z][a-zA-Z0-9]{1,31}(?![a-zA-Z0-9.])/g, ' ')
    .trim();

  // If slash-delimited bank narration (e.g. "ZOMATO/YESB/Zomato Ltd/Pay"), pick the most informative segment
  if (s.includes('/') || s.includes('-')) {
    const parts = s
      .split(/[/-]/)
      .map((p) => p.trim())
      .filter(
        (p) =>
          p.length > 1 &&
          !/^\d+$/.test(p) &&
          !IFSC_LIKE.test(p) &&
          !GENERIC_SKIP_TOKENS.has(p.toLowerCase())
      );
    if (parts.length > 0) {
      // A segment that reads like a person wins over a bank or routing code.
      s = parts.find((p) => looksLikePersonName(p)) ?? parts[0];
    }
  }

  s = s
    .replace(/[_|]+/g, ' ')
    .replace(/\b\d{6,}\b/g, ' ')
    .replace(/[^\w\s&'.+-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!s || s.length < 2) return 'Unknown Payee';
  return titleCase(s.slice(0, 36).trim());
}

export interface NormalizedMerchant {
  cleanMerchant: string;
  category: Category;
  defaultTag: MerchantTag;
  vpa?: string;
  isSelfTransfer: boolean;
  isLikelySubscription: boolean;
}

export function normalizeMerchant(
  rawDescription: string,
  userSelfTerms: string[] = []
): NormalizedMerchant {
  const vpa = extractVpa(rawDescription);
  const lower = rawDescription.toLowerCase();

  // Check self-transfer terms (built-in + user provided names/VPAs)
  const matchesBuiltInSelf = SELF_TRANSFER_PATTERNS.some((re) => re.test(rawDescription));
  // Whole-word (or exact VPA) match only: a shared surname must not turn a
  // family member's transfer into a self-transfer.
  const matchesUserSelf = userSelfTerms.some((term) => {
    const t = term.trim().toLowerCase();
    if (t.length < 2) return false;
    if (t.includes('@')) return vpa === t;
    const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:[^a-z0-9]|$)`, 'i').test(lower);
  });

  if (matchesBuiltInSelf || matchesUserSelf) {
    return {
      cleanMerchant: 'Self Transfer',
      category: 'Self Transfer',
      defaultTag: 'Essential',
      vpa,
      isSelfTransfer: true,
      isLikelySubscription: false,
    };
  }

  // Match known Indian merchants & brands
  for (const rule of MERCHANT_RULES) {
    if (rule.pattern.test(rawDescription) || (vpa && rule.pattern.test(vpa))) {
      return {
        cleanMerchant: rule.name,
        category: rule.category,
        defaultTag: rule.defaultTag,
        vpa,
        isSelfTransfer: false,
        isLikelySubscription: Boolean(rule.isSubscription || /\b(autopay|mandate|si\s*hub|recurring)\b/i.test(rawDescription)),
      };
    }
  }

  let clean = cleanRawName(rawDescription);
  const fromVpa = nameFromVpa(vpa);
  // "UPI/412345678901/indulkarvivek17@oksbi" -> Indulkarvivek, not Unknown Payee
  if (fromVpa && !looksLikePersonName(clean)) clean = fromVpa;
  const isLocal = LOCAL_MERCHANT_HINTS.test(clean) || LOCAL_MERCHANT_HINTS.test(rawDescription);
  const isAutopay = /\b(autopay|mandate|recurring|subscription|membership)\b/i.test(rawDescription);

  if (isAutopay) {
    return {
      cleanMerchant: clean,
      category: 'Subscriptions',
      defaultTag: 'Lifestyle',
      vpa,
      isSelfTransfer: false,
      isLikelySubscription: true,
    };
  }

  if (isLocal) {
    return {
      cleanMerchant: clean,
      category: 'Local & Misc',
      defaultTag: 'Essential',
      vpa,
      isSelfTransfer: false,
      isLikelySubscription: false,
    };
  }

  // Heuristic: 2-3 alphabetic words without business suffixes look like a person (Friends & P2P)
  const looksLikePerson = looksLikePersonName(clean) || (Boolean(fromVpa) && clean === fromVpa);

  return {
    cleanMerchant: clean,
    category: looksLikePerson ? 'Friends & P2P' : 'Local & Misc',
    defaultTag: looksLikePerson ? 'Lifestyle' : 'Essential',
    vpa,
    isSelfTransfer: false,
    isLikelySubscription: false,
  };
}

export function getDefaultTagForCategory(category: Category): MerchantTag {
  switch (category) {
    case 'Groceries & Quick-Com':
    case 'Commute & Travel':
    case 'Bills & Utilities':
    case 'Investments':
    case 'Self Transfer':
      return 'Essential';
    case 'Food Delivery':
    case 'Shopping':
    case 'Subscriptions':
    case 'Friends & P2P':
    case 'Local & Misc':
    default:
      return 'Lifestyle';
  }
}

export function buildTxId(source: string, index: number, seed: string): string {
  let hash = 2166136261;
  const input = `${source}:${index}:${seed}`;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `tx_${(hash >>> 0).toString(36)}_${index}`;
}
