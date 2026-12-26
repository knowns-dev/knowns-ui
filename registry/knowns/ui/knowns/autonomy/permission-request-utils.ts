/** @registry part-of="permission-request" */
/**
 * The words and the keys of a permission request, kept apart from the autonomy dial's own copy so this card can ship
 * Free while the dial stays Pro: same decisions, no shared file across the split.
 */

/** How risky the call is, as the dial and this card read it. */
export type Risk = "low" | "medium" | "high";
export type PermissionScope = "once" | "session" | "always";
export type PermissionDecision = "allow" | "deny";

/** One allowance offered under the card: its label and what it means. */
export interface LevelCopy {
  label: string;
  explain: string;
}

export const SCOPE_COPY: Record<PermissionScope, LevelCopy> = {
  once: { label: "Once", explain: "Just this call. It asks again next time." },
  session: { label: "This session", explain: "Allowed until this run ends." },
  always: { label: "Always", explain: "Allowed from now on. Change it any time in the autonomy settings." },
};

/**
 * The same three allowances, but the session and always chips name the pattern they store: "Allow pnpm install this
 * session" says what it keeps, where "This session" does not. Without a pattern the plain labels still read.
 */
export function scopeCopy(scope: PermissionScope, pattern?: string): LevelCopy {
  if (!pattern) return SCOPE_COPY[scope];
  if (scope === "session") return { label: `Allow ${pattern} this session`, explain: `${pattern} is allowed until this run ends.` };
  if (scope === "always") return { label: `Always allow ${pattern}`, explain: `${pattern} is allowed from now on, and waits in the autonomy settings.` };
  return { label: `Run once`, explain: SCOPE_COPY.once.explain };
}

/**
 * The leading words of a command, the shape an allow pattern stores: "pnpm install" from "pnpm install -w && pnpm build".
 * Only the first segment counts, and flags, paths and shell punctuation are left out.
 */
export function commandPattern(command: string): string {
  const head = command.trim().split(/\s*(?:&&|\|\||;|\|)\s*/)[0] ?? "";
  const words = head.split(/\s+/).filter((w) => /^[a-z][a-z0-9:_-]*$/i.test(w));
  const pattern = words.slice(0, 2).join(" ");
  return pattern || command.trim() || "this command";
}

/** The command cut after its pattern, so those words can be marked in place: ["pnpm install", " -w"]. No match: ["", command]. */
export function splitPattern(command: string, pattern: string): [kept: string, rest: string] {
  const next = command.charAt(pattern.length);
  return pattern && command.startsWith(pattern) && (next === "" || /\s/.test(next)) ? [pattern, command.slice(pattern.length)] : ["", command];
}

/** The risk pill, in the one vocabulary the card and its demos share: needs review, destructive, allowed by pattern. */
export const RISK_LABEL: Record<Risk, string> = { low: "Allowed by pattern", medium: "Needs review", high: "Destructive" };

/** Enter allows, Escape denies, and 1 to 3 pick a scope. Null for a key that does nothing. */
export function permissionKey(key: string, scopes: PermissionScope[]): { decide: PermissionDecision } | { scope: PermissionScope } | null {
  if (key === "Enter") return { decide: "allow" };
  if (key === "Escape") return { decide: "deny" };
  const n = Number(key);
  const picked = scopes[n - 1];
  if (Number.isInteger(n) && n >= 1 && n <= scopes.length && picked) return { scope: picked };
  return null;
}

/** "Allowed once", "Allowed for this session", "Always allowed", or "Denied". */
export function decisionText(decision: PermissionDecision, scope: PermissionScope): string {
  if (decision === "deny") return "Denied";
  return scope === "once" ? "Allowed once" : scope === "session" ? "Allowed for this session" : "Always allowed";
}
