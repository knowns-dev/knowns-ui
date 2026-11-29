/** @registry part-of="countdown" */
/** Pure parts of Countdown: the time left split into units, the digits of each, which digits changed, the order they move in and what a screen reader reads. No React. */

export type CountdownUnit = "days" | "hours" | "minutes" | "seconds";

export const UNIT_SECONDS: Record<CountdownUnit, number> = { days: 86_400, hours: 3600, minutes: 60, seconds: 1 };
export const ALL_UNITS: CountdownUnit[] = ["days", "hours", "minutes", "seconds"];
export const DEFAULT_LABELS: Record<CountdownUnit, string> = { days: "Days", hours: "Hours", minutes: "Minutes", seconds: "Seconds" };

/** Whole seconds left until `to` (ms since the epoch), never below zero. */
export function secondsLeft(to: number, now: number): number {
  return Math.max(0, Math.ceil((to - now) / 1000));
}

/**
 * The seconds left split into the units asked for, largest first. The largest unit takes everything above it, so with
 * `["hours", "minutes", "seconds"]` three days left is 72 hours. Units come out in the order of ALL_UNITS.
 */
export function splitSeconds(total: number, units: CountdownUnit[] = ALL_UNITS): { unit: CountdownUnit; value: number }[] {
  const wanted = ALL_UNITS.filter((u) => units.includes(u));
  let rest = Math.max(0, Math.floor(total));
  return wanted.map((unit) => {
    const value = Math.floor(rest / UNIT_SECONDS[unit]);
    rest -= value * UNIT_SECONDS[unit];
    return { unit, value };
  });
}

/** A number as digits, padded with zeros to at least `width` (2 by default, so 5 is "05"). */
export function digitsOf(value: number, width = 2): string[] {
  return Array.from(String(Math.max(0, Math.floor(value))).padStart(width, "0"));
}

/**
 * Every digit of the countdown in reading order, as `{ key, digit }`. The key is the unit and the place counted from the
 * right, so a unit that grows a digit (99 to 100 hours) does not reshuffle the ones beside it.
 */
export function flatDigits(parts: { unit: CountdownUnit; value: number }[], width = 2): { key: string; digit: string }[] {
  return parts.flatMap((p) => {
    const d = digitsOf(p.value, width);
    return d.map((digit, i) => ({ key: `${p.unit}-${d.length - 1 - i}`, digit }));
  });
}

/**
 * How long each digit waits before it moves, in ms. Only the digits that changed move; the one furthest right goes first
 * and each digit to its left waits `step` more, so a carry ripples left (seconds 59 to 00 rolls the minutes after it).
 * The wait never passes `max`. Returns a map from key to delay.
 */
export function carryDelays(prev: { key: string; digit: string }[], next: { key: string; digit: string }[], step = 30, max = 40): Map<string, number> {
  const before = new Map(prev.map((d) => [d.key, d.digit]));
  const changed = next.filter((d) => before.has(d.key) && before.get(d.key) !== d.digit);
  const out = new Map<string, number>();
  // Reading order is left to right; the rightmost changed digit has rank 0.
  changed.reverse().forEach((d, rank) => out.set(d.key, Math.min(max, rank * step)));
  return out;
}

/** "3 days, 4 hours and 12 minutes": what a screen reader hears. Units at zero are skipped, except a lone zero. */
export function describeRemaining(parts: { unit: CountdownUnit; value: number }[], labels: Record<CountdownUnit, string> = DEFAULT_LABELS): string {
  const one = (u: CountdownUnit, v: number) => `${v} ${(v === 1 ? labels[u].replace(/s$/, "") : labels[u]).toLowerCase()}`;
  const shown = parts.filter((p) => p.value > 0);
  if (shown.length === 0) {
    const last = parts[parts.length - 1];
    return last ? one(last.unit, 0) : "0 seconds";
  }
  const words = shown.map((p) => one(p.unit, p.value));
  return words.length === 1 ? words[0]! : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/**
 * What a screen reader reads for `total` seconds left: the time to the minute, so the text changes once a minute and not
 * on every tick. The last minute reads "less than a minute". `null` is a countdown whose clock has not started.
 */
export function spokenRemaining(total: number | null, units: CountdownUnit[] = ALL_UNITS, labels: Record<CountdownUnit, string> = DEFAULT_LABELS): string {
  if (total === null) return "Time left";
  if (total > 0 && total < 60) return "less than a minute";
  return describeRemaining(splitSeconds(Math.floor(total / 60) * 60, units), labels);
}

/** The target as ms: a Date, or a number already in ms. */
export const toMillis = (to: Date | number) => (typeof to === "number" ? to : to.getTime());
