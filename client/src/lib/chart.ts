import { asRows, num, str, type Row } from './format';
import { serviceColor } from './orca';

// Pivot long rows [{ x, seriesKey, value }] into wide rows [{ x, s1, s2, ... }].
export function pivot(
  data: unknown,
  xField: string,
  seriesField: string,
  valueField: string,
): { rows: Row[]; series: string[] } {
  const rows = asRows(data);
  const byX = new Map<string, Row>();
  const series = new Set<string>();
  for (const r of rows) {
    const x = str(r[xField]);
    const s = str(r[seriesField]);
    if (!x || !s) continue;
    series.add(s);
    if (!byX.has(x)) byX.set(x, { [xField]: x });
    const entry = byX.get(x)!;
    const v = num(r[valueField]);
    if (v != null) entry[s] = v;
  }
  return { rows: Array.from(byX.values()), series: Array.from(series).sort() };
}

export function serviceColors(series: string[]): string[] {
  return series.map((s) => serviceColor(s));
}
