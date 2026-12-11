/** Logic for the analytics landing (Tallow): pure functions, tested in tests/analytics-landing.test.ts. */

/** Words that say nothing about which question was meant. */
const STOP = new Set(["what", "which", "when", "where", "does", "did", "drove", "this", "that", "with", "from", "last", "the", "and", "how", "our", "for", "was", "are", "is"]);

function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
}

/**
 * The question a typed sentence is closest to, by shared words with its ask and its keywords. Ties and no overlap keep
 * `fallback`, so the demo always answers something.
 */
export function matchQuestion<T extends { id: string; ask: string; keywords?: string[] }>(text: string, questions: T[], fallback: string): string {
  const typed = new Set(words(text));
  if (typed.size === 0) return fallback;
  let best = fallback;
  let score = 0;
  for (const q of questions) {
    const pool = new Set([...words(q.ask), ...(q.keywords ?? []).map((k) => k.toLowerCase())]);
    let s = 0;
    for (const w of typed) if (pool.has(w)) s++;
    if (s > score) {
      score = s;
      best = q.id;
    }
  }
  return best;
}

/** "mara@fenwick.example" to "•••@fenwick.example". Anything without an @ is masked whole. */
export function maskEmail(email: string): string {
  const at = email.indexOf("@");
  return at < 0 ? "•••" : `•••${email.slice(at)}`;
}

export interface RuleRow {
  id: string;
  email: string;
  plan: string;
  region: string;
}

/** The rows a teammate sees under the rules: EU only drops the other regions, masking hides the person. */
export function rowsUnderRules<R extends RuleRow>(rows: R[], rules: { mask: boolean; eu: boolean }): R[] {
  return rows.filter((r) => !rules.eu || r.region === "EU").map((r) => (rules.mask ? { ...r, email: maskEmail(r.email) } : r));
}

export interface Receipt {
  seats: number;
  gross: number;
  discount: number;
  total: number;
}

/** Seats times the seat price, less the yearly discount, in cents so the receipt lines add up exactly. */
export function receiptFor(seats: number, seatPrice: number, yearly: boolean, yearlyOff: number): Receipt {
  const n = Math.max(1, Math.round(seats));
  const gross = Math.round(n * seatPrice * 100);
  const discount = yearly ? Math.round(gross * yearlyOff) : 0;
  return { seats: n, gross: gross / 100, discount: discount / 100, total: (gross - discount) / 100 };
}

/** Clamp a stepper value into [min, max]. */
export function clampSeats(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** $1,240.00 style money, or $1,240 with `whole`. */
export function money(v: number, whole = false): string {
  return `$${v.toLocaleString("en-US", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 })}`;
}

/** Bar widths as a share of the largest value, 0 to 1. */
export function barShares(values: number[]): number[] {
  const max = Math.max(0, ...values);
  return values.map((v) => (max > 0 ? Math.max(0, v) / max : 0));
}
