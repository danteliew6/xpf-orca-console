// Shared formatters. Every formatter returns "—" for null / undefined / NaN.
const guard =
  (f: (n: number) => string) =>
  (v: string | number | null | undefined): string =>
    v == null || v === '' || !Number.isFinite(Number(v)) ? '—' : f(Number(v));

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export const fmt = {
  // Percentages here take a already-scaled value (e.g. 84.54 → "84.5%").
  pct1: guard((n) => `${n.toFixed(1)}%`),
  pct2: guard((n) => `${n.toFixed(2)}%`),
  points: guard((n) => `${n >= 0 ? '+' : ''}${n.toFixed(1)} pp`),
  hours: guard((n) => `${n.toFixed(1)} h`),
  hours2: guard((n) => `${n.toFixed(2)} h`),
  count: guard((n) => compact.format(n)),
  int: guard((n) => whole.format(n)),
  num1: guard((n) => n.toFixed(1)),
  num2: guard((n) => n.toFixed(2)),
  signed1: guard((n) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}`),
};

// Row helpers for loosely-typed analytics results (typegen is offline-degraded).
export type Row = Record<string, unknown>;

export function asRows(data: unknown): Row[] {
  return Array.isArray(data) ? (data as Row[]) : [];
}

export function str(v: unknown): string {
  return v == null ? '' : String(v);
}

export function num(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function bool(v: unknown): boolean {
  return v === true || v === 'true' || v === 't' || v === 1 || v === '1';
}

// A masked customer pseudonym looks like "Customer-a5c090".
export function isPseudonym(v: unknown): boolean {
  return typeof v === 'string' && /^Customer-[0-9a-f]{6}$/i.test(v);
}

export function relativeTime(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '—';
  const mins = Math.round((Date.now() - t) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  return `${Math.round(hrs / 24)} d ago`;
}
