/** Pure helpers for AppCard: initials for a missing icon, the rating line and the spoken labels. */

/** Letters for an app without an icon: "Tidy Pack" -> "TP", "ledgerly" -> "L", "  " -> "?". */
export function appInitials(name: string): string {
  const words = name.trim().split(/[\s\-_.]+/).filter(Boolean);
  const first = words[0];
  if (!first) return "?";
  const second = words[1];
  const letters = second ? first.charAt(0) + second.charAt(0) : first.charAt(0);
  return letters.toUpperCase();
}

/**
 * A count people can read at a glance, in the given locale: 212 -> "212", 1840 -> "1.8K", 12480 -> "12.4K", 2300000 -> "2.3M".
 * Rounds down, so a count never reads as more than it is.
 */
export function compactCount(n: number, locale = "en-US"): string {
  if (!Number.isFinite(n) || n < 0) return "0";
  const whole = Math.round(n);
  try {
    return new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1, roundingMode: "floor" } as Intl.NumberFormatOptions).format(whole);
  } catch {
    return String(whole);
  }
}

export interface AppRating {
  /** 0 to 5. */
  value: number;
  /** How many ratings it is built from. */
  count?: number;
}

/**
 * What a rating shows and says, in the given locale: { value: "4.6", count: "212", label: "Rated 4.6 out of 5 from 212 ratings" }.
 * Null when there is nothing to show (no value, or no ratings yet: an app with 0 ratings is unrated, not rated 0).
 */
export function ratingParts(rating: AppRating | undefined, locale = "en-US"): { value: string; count?: string; label: string } | null {
  if (!rating || !Number.isFinite(rating.value)) return null;
  const v = Math.min(5, Math.max(0, rating.value));
  let value: string;
  try {
    value = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v);
  } catch {
    value = v.toFixed(1);
  }
  if (rating.count === undefined) return { value, label: `Rated ${value} out of 5` };
  const c = Math.max(0, Math.round(rating.count));
  if (c === 0) return null;
  let full: string;
  try {
    full = new Intl.NumberFormat(locale).format(c);
  } catch {
    full = String(c);
  }
  return { value, count: compactCount(c, locale), label: `Rated ${value} out of 5 from ${full} ${c === 1 ? "rating" : "ratings"}` };
}

/** Who picked it: true -> "Staff pick", { by: "Mira" } -> "Picked by Mira", { label } wins over both. */
export type AppPick = boolean | { by?: string; label?: string };

export function pickLabel(pick: AppPick | undefined): string | null {
  if (!pick) return null;
  if (pick === true) return "Staff pick";
  if (pick.label?.trim()) return pick.label.trim();
  if (pick.by?.trim()) return `Picked by ${pick.by.trim()}`;
  return "Staff pick";
}

/** The paid-placement label: true -> "Promoted", a string replaces the word ("Sponsored", "Ad"). */
export function promotedLabel(promoted: boolean | string | undefined): string | null {
  if (!promoted) return null;
  if (promoted === true) return "Promoted";
  return promoted.trim() || "Promoted";
}
