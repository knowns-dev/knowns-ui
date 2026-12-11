/** @registry part-of="release-path" */
/**
 * The geometry of Release Path, kept pure. The path is one straight line from the first release to the last; each
 * release sits on it by its date, and a mile marker stands at the start of every month in between. Positions are
 * fractions of the line (0 at the first release, 1 at the last), so the stage and the list share them.
 */

/** The share of the pinned scroll before the line starts drawing and after it has finished (a short hold at each end). */
export const DRAW_FROM = 0.04;
export const DRAW_TO = 0.9;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY = 86_400_000;

const toMs = (d: string | number | Date) => (d instanceof Date ? d.getTime() : typeof d === "number" ? d : Date.parse(d));

/**
 * Where each release sits on the line, from its date. Releases without a usable date, or all on one day, are spread
 * evenly. A release never sits closer than `minGap` to the one before, so two releases a day apart stay readable.
 */
export function stopFractions(dates: Array<string | number | Date>, minGap = 0.1): number[] {
  const n = dates.length;
  if (n === 0) return [];
  if (n === 1) return [0];
  const ms = dates.map(toMs);
  const even = ms.map((_, i) => i / (n - 1));
  if (ms.some((t) => !Number.isFinite(t))) return even;
  const first = ms[0]!;
  const last = ms[n - 1]!;
  if (!(last > first)) return even;
  const raw = ms.map((t) => Math.min(1, Math.max(0, (t - first) / (last - first))));
  // Push forward where releases crowd, then pull back from the end the same way, so the line still ends at 1.
  const gap = Math.min(minGap, 1 / (n - 1));
  const out = [...raw];
  for (let i = 1; i < n; i++) out[i] = Math.max(out[i]!, out[i - 1]! + gap);
  out[n - 1] = 1;
  for (let i = n - 2; i >= 0; i--) out[i] = Math.min(out[i]!, out[i + 1]! - gap);
  out[0] = 0;
  return out.map((f) => Math.round(f * 10_000) / 10_000);
}

export interface MileMarker {
  /** Position on the line, 0..1. */
  at: number;
  /** "Jun", or "Jan 27" when the year turns. */
  label: string;
}

/** A marker at the first of every month strictly between the first and the last release (UTC), by date. */
export function mileMarkers(dates: Array<string | number | Date>): MileMarker[] {
  if (dates.length < 2) return [];
  const first = toMs(dates[0]!);
  const last = toMs(dates[dates.length - 1]!);
  if (!Number.isFinite(first) || !Number.isFinite(last) || last - first < DAY) return [];
  const out: MileMarker[] = [];
  const d = new Date(first);
  let y = d.getUTCFullYear();
  let m = d.getUTCMonth() + 1;
  for (let guard = 0; guard < 120; guard++) {
    if (m > 11) {
      m = 0;
      y++;
    }
    const t = Date.UTC(y, m, 1);
    if (t >= last) break;
    if (t > first) out.push({ at: Math.round(((t - first) / (last - first)) * 10_000) / 10_000, label: m === 0 ? `${MONTHS[0]} ${String(y).slice(2)}` : MONTHS[m]! });
    m++;
  }
  return out;
}

/** Map the stage’s scroll progress to the drawn fraction of the line. */
export const drawnAt = (progress: number) => (progress <= DRAW_FROM ? 0 : progress >= DRAW_TO ? 1 : (progress - DRAW_FROM) / (DRAW_TO - DRAW_FROM));

/** The scroll progress at which the line reaches each fraction. */
export const reachThresholds = (fractions: number[]) => fractions.map((f) => DRAW_FROM + f * (DRAW_TO - DRAW_FROM));

/** How many releases the drawn line has reached. The first release is where the line starts, so it is always reached. */
export const reachedCount = (drawn: number, fractions: number[]) => Math.max(fractions.length ? 1 : 0, fractions.filter((f) => drawn >= f - 1e-6).length);

/** The scroll progress to jump to for release i: just past where the line reaches it, so its exhibit is the one shown. */
export function jumpProgress(i: number, fractions: number[]): number {
  if (i <= 0) return 0;
  const th = reachThresholds(fractions);
  const at = th[i] ?? 1;
  const next = th[i + 1] ?? 1;
  return Math.min(1, at + Math.min(0.02, (next - at) / 3));
}

/** Bar widths for a before/after number, as fractions of the larger one (the larger is 1). */
export function compareWidths(before: number, after: number): [number, number] {
  const max = Math.max(Math.abs(before), Math.abs(after));
  if (!max) return [0, 0];
  return [Math.abs(before) / max, Math.abs(after) / max];
}
