/** @registry part-of="template-desktop-app-landing" */
/** Pure helpers for the desktop app landing page: the statement an edit will run, the licence price, and the OS wording. No React. */

export type Platform = "mac" | "linux";

/** The longest value a cell edit keeps. */
export const MAX_CELL = 24;

/** A cell value as typed: trimmed, inner runs of space collapsed, and cut at MAX_CELL characters. */
export function cleanCell(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, MAX_CELL);
}

/** A SQL string literal: single quotes doubled. */
export const sqlString = (v: string) => `'${v.replace(/'/g, "''")}'`;

/** The exact statement a one-cell edit runs, on three lines, the way the app shows it before Write. */
export function updateStatement(id: string, value: string, column = "status", table = "spans"): string {
  return `UPDATE ${table}\nSET ${column} = ${sqlString(cleanCell(value))}\nWHERE id = ${sqlString(id)};`;
}

/** Whether a draft differs from the saved value (after cleaning). An empty draft is never a change. */
export function isChange(saved: string, draft: string | null): draft is string {
  if (draft == null) return false;
  const next = cleanCell(draft);
  return next !== "" && next !== saved;
}

export interface LicencePrices {
  /** Dollars, paid once, for a personal licence. */
  once: number;
  /** Dollars a month, the same licence as a subscription. */
  monthly: number;
  /** Dollars per seat a month for a team. */
  seat: number;
}

export interface LicenceQuote {
  plan: "free" | "licence" | "team";
  /** The headline amount, e.g. "$189". */
  amount: string;
  /** What it covers, e.g. "once". */
  per: string;
  /** One sentence under the price. */
  note: string;
  /** The button label. */
  cta: string;
}

/** What you pay for what you connect: local files and staging are free, production needs a licence, shared queries need a team. */
export function licenceQuote(connect: { production: boolean; shared: boolean }, p: LicencePrices): LicenceQuote {
  if (connect.shared) return { plan: "team", amount: `$${p.seat}`, per: "a seat a month", note: "Shared queries and an audit log of every write, per person.", cta: "Start a team" };
  if (connect.production) return { plan: "licence", amount: `$${p.once}`, per: "once", note: `Version 2 for good, updates for a year. Or $${p.monthly} a month.`, cta: "Buy a licence" };
  return { plan: "free", amount: "$0", per: "free", note: "Local trace files and staging databases, for good.", cta: "Download free" };
}

/** The download button label for a platform. */
export const downloadLabel = (p: Platform) => (p === "mac" ? "Download for macOS" : "Download for Linux");
