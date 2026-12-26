/** @registry part-of="secret-field" */
/**
 * Pure parts of SecretField: how a key splits into the part we keep (its type prefix and its last characters) and
 * the part we hide, the masked text and its spoken label, and which events put the mask back.
 */

/** How many characters stay visible at the end of a masked secret. */
export const VISIBLE_END = 4;
/** How many dots stand for the hidden part, whatever its length, so the mask never tells how long the secret is. */
export const MASK_DOTS = 8;
/** How long a toggled reveal stays before the mask comes back, ms. */
export const REVEAL_TIMEOUT = 10_000;
/** A type prefix is at most this long ("kn_live_", "whk_test_", "ghx-"). */
const MAX_PREFIX = 12;
/** At least this many characters must stay hidden, or nothing shows but the dots. */
const MIN_HIDDEN = 8;

export interface SecretParts {
  /** The type prefix kept in view, e.g. "kn_live_". Empty when the key has none. */
  head: string;
  /** The hidden middle. Never rendered while masked. */
  hidden: string;
  /** The last characters kept in view, e.g. "38f2". Empty for a short secret. */
  tail: string;
}

/**
 * The type prefix of a key: lowercase words joined and ended by "_" or "-" ("kn_live_", "whk_", "org-"), at most 12
 * characters. A JWT, a hex token or a random string has none.
 */
export function autoPrefix(value: string): string {
  const m = /^(?:[a-z]{2,8}[_-]){1,3}/.exec(value);
  return m && m[0].length <= MAX_PREFIX ? m[0] : "";
}

/**
 * Split a secret into the kept head, the hidden middle and the kept tail. `prefix` is "auto" (see autoPrefix), a
 * number of characters, or a literal prefix the value starts with. When too little would stay hidden, the head and
 * the tail are dropped and the whole value is hidden.
 */
export function splitSecret(value: string, { prefix = "auto", end = VISIBLE_END }: { prefix?: "auto" | number | string; end?: number } = {}): SecretParts {
  const head = prefix === "auto" ? autoPrefix(value) : typeof prefix === "number" ? value.slice(0, Math.max(0, prefix)) : value.startsWith(prefix) ? prefix : "";
  const keep = Math.max(0, Math.floor(end));
  const body = value.slice(head.length);
  if (body.length - keep < MIN_HIDDEN) return body.length < MIN_HIDDEN ? { head: "", hidden: value, tail: "" } : { head, hidden: body, tail: "" };
  return { head, hidden: keep ? body.slice(0, -keep) : body, tail: keep ? body.slice(-keep) : "" };
}

/**
 * A secret about to be shown, cut where its mask is cut, so the head and the tail on screen are the same objects
 * before and after. Parts that do not fit the secret (a stored prefix that changed) are dropped and it opens whole.
 */
export function openParts(secret: string, { head, tail }: Pick<SecretParts, "head" | "tail">): SecretParts {
  const h = secret.startsWith(head) ? head : "";
  const t = secret.endsWith(tail) ? tail : "";
  if (h.length + t.length >= secret.length) return { head: "", hidden: secret, tail: "" };
  return { head: h, hidden: secret.slice(h.length, secret.length - t.length), tail: t };
}

/** The masked text: the head, a fixed run of dots and the tail, e.g. "kn_live_••••••••38f2". */
export function maskedText(parts: SecretParts, dots = MASK_DOTS): string {
  return `${parts.head}${"•".repeat(Math.max(1, dots))}${parts.tail}`;
}

/** What a screen reader hears for the masked value: never the secret, only the kept parts. */
export function maskedLabel(parts: SecretParts): string {
  const head = parts.head ? `${parts.head.replace(/[_-]+$/, "")} key` : "Secret";
  return parts.tail ? `${head}, hidden, ends in ${parts.tail.split("").join(" ")}` : `${head}, hidden`;
}

export type RevealMode = "hold" | "toggle";
/** Why the value was shown, passed to onReveal for an audit log. */
export type RevealCause = "hold" | "toggle";
/** Why the mask came back. */
export type MaskCause = "release" | "toggle" | "copy" | "timeout" | "blur" | "hidden";

/** Whether `event` puts the mask back on a revealed value. Every cause does; this keeps the list in one place for tests and docs. */
export const MASK_CAUSES: readonly MaskCause[] = ["release", "toggle", "copy", "timeout", "blur", "hidden"];

/** The timeout in force: a toggled reveal uses `timeout` (0 or null turns it off); a hold lasts as long as the press. */
export function revealTimeoutFor(mode: RevealMode, timeout: number | null | undefined): number | null {
  if (mode === "hold") return null;
  const t = timeout === undefined ? REVEAL_TIMEOUT : timeout;
  return t && t > 0 ? t : null;
}

/** Keys that start a keyboard hold. A repeat from holding the key down is not a new press. */
export const isRevealKey = (e: { key: string; repeat?: boolean }) => (e.key === " " || e.key === "Enter") && !e.repeat;
