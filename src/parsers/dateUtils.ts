const MONTHS: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

export interface ParsedDateResult {
  iso: string;
  hasTime: boolean;
}

function makeIso(
  year: number,
  monthIdx: number,
  day: number,
  hour = 12,
  minute = 0,
  second = 0,
  hasTime = false
): ParsedDateResult | null {
  const fullYear = year < 100 ? (year >= 70 ? 1900 + year : 2000 + year) : year;
  if (fullYear < 2015 || fullYear > 2035) return null;
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return null;
  const dt = new Date(fullYear, monthIdx, day, hour, minute, second);
  if (Number.isNaN(dt.getTime())) return null;
  return { iso: dt.toISOString(), hasTime };
}

function parseEpoch(num: number): ParsedDateResult | null {
  if (!Number.isFinite(num)) return null;
  let ms: number | null = null;
  if (num >= 1_420_070_400 && num <= 2_100_000_000) {
    // 10-digit Unix epoch seconds (2015..2036)
    ms = num * 1000;
  } else if (num >= 1_420_070_400_000 && num <= 2_100_000_000_000) {
    // 13-digit Unix epoch milliseconds
    ms = num;
  }
  if (ms === null) return null;
  const dt = new Date(ms);
  if (Number.isNaN(dt.getTime())) return null;
  const yr = dt.getFullYear();
  if (yr < 2015 || yr > 2035) return null;
  return { iso: dt.toISOString(), hasTime: true };
}

export function parseTimeToken(timeStr?: string): { hour: number; minute: number; second: number } | null {
  if (!timeStr) return null;
  const m = timeStr.trim().match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!m) return null;
  let hour = parseInt(m[1], 10);
  const minute = parseInt(m[2], 10);
  const second = m[3] ? parseInt(m[3], 10) : 0;
  const meridiem = m[4]?.toLowerCase();
  if (meridiem === 'pm' && hour < 12) hour += 12;
  if (meridiem === 'am' && hour === 12) hour = 0;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute, second };
}

export function parseIndianDate(raw: string | number | Date | null | undefined, explicitTime?: string): ParsedDateResult | null {
  if (raw == null || raw === '') return null;

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const hasTime = raw.getHours() !== 0 || raw.getMinutes() !== 0;
    return { iso: raw.toISOString(), hasTime };
  }

  if (typeof raw === 'number') {
    const epochRes = parseEpoch(raw);
    if (epochRes) return epochRes;
    // Excel serial date number
    if (raw > 35000 && raw < 65000) {
      const utcDays = Math.floor(raw - 25569);
      const fracDay = raw - Math.floor(raw);
      const baseMs = utcDays * 86400 * 1000;
      const d = new Date(baseMs);
      const totalSeconds = Math.round(fracDay * 86400);
      const hour = Math.floor(totalSeconds / 3600);
      const minute = Math.floor((totalSeconds % 3600) / 60);
      const second = totalSeconds % 60;
      const hasTime = fracDay > 0.0001;
      return makeIso(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hasTime ? hour : 12, hasTime ? minute : 0, hasTime ? second : 0, hasTime);
    }
    return null;
  }

  const str = String(raw).replace(/\s+/g, ' ').trim();
  if (!str) return null;

  // Numeric string epoch timestamp
  if (/^\d{10}(?:\.\d+)?$/.test(str) || /^\d{13}$/.test(str)) {
    const epochRes = parseEpoch(Number(str));
    if (epochRes) return epochRes;
  }

  // Timezone-aware ISO-8601 timestamp (e.g. "2025-10-04T16:12:18Z" or "+05:30")
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
    const dt = new Date(str);
    if (!Number.isNaN(dt.getTime())) {
      const yr = dt.getFullYear();
      if (yr >= 2015 && yr <= 2035) {
        return { iso: dt.toISOString(), hasTime: true };
      }
    }
  }

  // Check if time is embedded in the same string
  const embeddedTimeMatch = str.match(/(\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?)/i);
  const parsedTime = parseTimeToken(explicitTime || embeddedTimeMatch?.[1]);
  const hour = parsedTime?.hour ?? 12;
  const minute = parsedTime?.minute ?? 0;
  const second = parsedTime?.second ?? 0;
  const hasTime = Boolean(parsedTime);

  // Format 1: YYYY-MM-DD / YYYY/MM/DD / YYYY.MM.DD (unanchored for verbose strings)
  let m = str.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) {
    return makeIso(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10), hour, minute, second, hasTime);
  }

  // Format 2: DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY
  m = str.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (m) {
    const day = parseInt(m[1], 10);
    const month = parseInt(m[2], 10);
    const year = parseInt(m[3], 10);
    // Indian statements are DD/MM/YYYY; swap only if month > 12
    if (month > 12 && day <= 12) {
      return makeIso(year, day - 1, month, hour, minute, second, hasTime);
    }
    return makeIso(year, month - 1, day, hour, minute, second, hasTime);
  }

  // Format 3: "Jan 14, 2026" / "January 14 2026"
  m = str.match(/([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})/);
  if (m) {
    const monthIdx = MONTHS[m[1].toLowerCase()];
    if (monthIdx !== undefined) {
      return makeIso(parseInt(m[3], 10), monthIdx, parseInt(m[2], 10), hour, minute, second, hasTime);
    }
  }

  // Format 4: "14 Jan 2026" / "14-Jan-26" / "14 Jan, 2026"
  m = str.match(/(\d{1,2})[-\s]+([A-Za-z]{3,9}),?[-\s]+(\d{2,4})/);
  if (m) {
    const monthIdx = MONTHS[m[2].toLowerCase()];
    if (monthIdx !== undefined) {
      return makeIso(parseInt(m[3], 10), monthIdx, parseInt(m[1], 10), hour, minute, second, hasTime);
    }
  }

  // Fallback: RFC-2822 / Google Takeout verbose timestamps (e.g. "Sat, 04 Oct 2025 16:12:18 GMT")
  const normalized = str.replace(/\bIST\b/i, 'GMT+0530');
  const parsedMs = Date.parse(normalized);
  if (Number.isFinite(parsedMs)) {
    const dt = new Date(parsedMs);
    const yr = dt.getFullYear();
    if (yr >= 2015 && yr <= 2035) {
      return { iso: dt.toISOString(), hasTime };
    }
  }

  return null;
}

export function parseInrAmount(raw: string | number | Date | null | undefined): number {
  if (raw == null || raw === '' || raw instanceof Date) return 0;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  let cleaned = String(raw)
    .replace(/[₹,]/g, '')
    .replace(/\(\s*(?:inr|rs\.?|usd|eur)\s*\)/gi, '')
    .replace(/(?:inr|rs\.?)/gi, '')
    .replace(/\s*(?:cr|dr)\.?$/i, '')
    .replace(/\s+/g, '')
    .trim();
  cleaned = cleaned.replace(/^\(([\d.]+)\)$/, '-$1');
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : 0;
}
