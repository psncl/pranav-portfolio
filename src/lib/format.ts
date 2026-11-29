// Pure formatting helpers. No content access here, so they're easy to reuse in components.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2025-07" -> "Jul 2025", "2024" -> "2024" */
export function formatYearMonth(value: string): string {
  const [y, m] = value.split('-');
  return m ? `${MONTHS[Number(m) - 1]} ${y}` : y;
}

/** ("2025-07", null) -> "Jul 2025 – Present"; ("2023", "2024") -> "2023 – 2024" */
export function formatPeriod(start: string, end: string | null): string {
  return `${formatYearMonth(start)} – ${end ? formatYearMonth(end) : 'Present'}`;
}

/** "2025-07" -> "2025" */
export function yearOf(value: string): string {
  return value.slice(0, 4);
}

/** 45 -> "45 MB", 1000 -> "1 GB", 1500 -> "1.5 GB" (decimal units, as app stores report them). */
export function formatMB(mb: number): string {
  if (mb >= 1000) return `${trim(mb / 1000)} GB`;
  return `${trim(mb)} MB`;
}

/** Percentage reduction, rounded: (1000, 45) -> "95%"; uses floor so we never overstate. */
export function percentSmaller(before: number, after: number): string {
  return `${Math.floor((1 - after / before) * 100)}%`;
}

function trim(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '');
}

/** "2026-11-17" -> "17 Nov 2026" */
export function formatDate(value: string): string {
  const [y, m, d] = value.split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`;
}
