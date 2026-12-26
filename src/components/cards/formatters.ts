const inrFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

export function formatINR(amount: number): string {
  const rounded = Math.round(Math.abs(amount));
  const prefix = amount < 0 ? '-' : '';
  return `${prefix}₹${inrFormatter.format(rounded)}`;
}

export function formatINRCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2)}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(2)}L`;
  if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(1)}k`;
  return `${sign}₹${Math.round(abs)}`;
}

export function displayAmount(
  amount: number,
  hideAmounts: boolean,
  options?: { compact?: boolean; sharePct?: number; label?: string }
): string {
  if (!hideAmounts) {
    return options?.compact ? formatINRCompact(amount) : formatINR(amount);
  }
  if (options?.sharePct !== undefined) {
    return `${Math.round(options.sharePct)}% share`;
  }
  if (options?.label) {
    return options.label;
  }
  return '₹•••';
}

export function maskName(name: string, hideNames: boolean): string {
  if (!hideNames) return name;
  const parts = name.trim().split(/\s+/);
  return parts
    .map((p) => {
      if (p.length <= 1) return p;
      return `${p[0]}${'•'.repeat(Math.min(Math.max(p.length - 1, 2), 4))}`;
    })
    .join(' ');
}

export function getInitials(name: string): string {
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'UP';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
