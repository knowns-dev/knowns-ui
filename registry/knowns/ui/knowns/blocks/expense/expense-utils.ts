/** @registry part-of="expense-core" */
/* Shared by the expense blocks: money and date labels, day groups and filters for a transaction list, budget pace,
   report policy checks and subscription dates. Dates are plain calendar days ("2026-12-03"), so a list reads the same
   in every time zone. No React. */

/** A calendar day, "YYYY-MM-DD". */
export type Day = string;

export interface Transaction {
  id: string;
  merchant: string;
  /** The day it was charged. */
  date: Day;
  /** Optional clock time shown after the day, "12:40". */
  time?: string;
  /** Negative is money out, positive a refund or income. In the list's currency. */
  amount: number;
  /** When it was charged in another currency: the original amount and its code. */
  original?: { amount: number; currency: string };
  /** A category id from your category list. */
  category: string;
  /** Card or account label, "Visa 4821". */
  account?: string;
  note?: string;
  /** A receipt is attached. */
  receipt?: boolean;
  pending?: boolean;
}

/* ── Money and dates ── */

const moneyCache = new Map<string, Intl.NumberFormat>();
function moneyFormat(currency: string, locale: string): Intl.NumberFormat {
  const key = `${locale}|${currency}`;
  let f = moneyCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol" });
    moneyCache.set(key, f);
  }
  return f;
}

/** "$1,554.80", "-$18.40", "+$64.00" with `signed`. VND and other zero-decimal currencies follow Intl. */
export function formatMoney(amount: number, currency = "USD", { locale = "en-US", signed = false }: { locale?: string; signed?: boolean } = {}): string {
  const text = moneyFormat(currency, locale).format(Math.abs(amount));
  if (amount < 0) return `-${text}`;
  return signed && amount > 0 ? `+${text}` : text;
}

/** Whole units with no cents, for limits and totals in a heading: "$5,850". */
export function formatWhole(amount: number, currency = "USD", locale = "en-US"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).format(Math.round(amount));
}

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The day as a UTC date at midnight, so arithmetic never crosses a daylight saving change. */
export function dayDate(day: Day): Date {
  const m = DAY_RE.exec(day);
  if (!m) return new Date(Number.NaN);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

export function dayKey(d: Date): Day {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export const addDays = (day: Day, n: number): Day => dayKey(new Date(dayDate(day).getTime() + n * 86_400_000));

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export const daysBetween = (from: Day, to: Day): number => Math.round((dayDate(to).getTime() - dayDate(from).getTime()) / 86_400_000);

/** "Today", "Yesterday", then "Tuesday, Dec 1"; another year adds the year. */
export function dayHeading(day: Day, today: Day, locale = "en-US"): string {
  const diff = daysBetween(day, today);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  const d = dayDate(day);
  const sameYear = d.getUTCFullYear() === dayDate(today).getUTCFullYear();
  return new Intl.DateTimeFormat(locale, { timeZone: "UTC", weekday: "long", month: "short", day: "numeric", year: sameYear ? undefined : "numeric" }).format(d);
}

/** "Dec 3" (or "Dec 3, 2025" in another year). */
export function shortDay(day: Day, today?: Day, locale = "en-US"): string {
  const d = dayDate(day);
  const sameYear = !today || d.getUTCFullYear() === dayDate(today).getUTCFullYear();
  return new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "short", day: "numeric", year: sameYear ? undefined : "numeric" }).format(d);
}

/** "Fri" for a day. */
export const weekdayShort = (day: Day, locale = "en-US"): string => new Intl.DateTimeFormat(locale, { timeZone: "UTC", weekday: "short" }).format(dayDate(day));

/* ── Transactions ── */

export interface DayGroup {
  day: Day;
  /** The sum of the day's amounts. */
  total: number;
  items: Transaction[];
}

/** Newest day first; inside a day, later times first and then the order given. */
export function groupByDay(items: Transaction[]): DayGroup[] {
  const map = new Map<Day, Transaction[]>();
  for (const t of items) {
    const list = map.get(t.date);
    if (list) list.push(t);
    else map.set(t.date, [t]);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([day, list]) => {
      const sorted = list.map((t, i) => ({ t, i })).sort((a, b) => (b.t.time ?? "").localeCompare(a.t.time ?? "") || a.i - b.i).map((x) => x.t);
      return { day, total: round2(sorted.reduce((s, t) => s + t.amount, 0)), items: sorted };
    });
}

export interface TransactionFilter {
  /** Matches merchant, note and account, any case. */
  query?: string;
  categories?: string[];
  accounts?: string[];
  /** Only charges without a receipt. */
  missingReceipt?: boolean;
  /** Bounds on the size of the amount, whatever its sign. */
  min?: number;
  max?: number;
  from?: Day;
  to?: Day;
}

export function filterTransactions(items: Transaction[], f: TransactionFilter): Transaction[] {
  const q = f.query?.trim().toLowerCase();
  return items.filter((t) => {
    if (q && !`${t.merchant} ${t.note ?? ""} ${t.account ?? ""}`.toLowerCase().includes(q)) return false;
    if (f.categories?.length && !f.categories.includes(t.category)) return false;
    if (f.accounts?.length && (!t.account || !f.accounts.includes(t.account))) return false;
    if (f.missingReceipt && (t.receipt || t.amount >= 0)) return false;
    const size = Math.abs(t.amount);
    if (f.min != null && size < f.min) return false;
    if (f.max != null && size > f.max) return false;
    if (f.from && t.date < f.from) return false;
    if (f.to && t.date > f.to) return false;
    return true;
  });
}

/** How many filters are set, for the "Filters · 2" button. The search box does not count. */
export function filterCount(f: TransactionFilter): number {
  let n = 0;
  if (f.categories?.length) n++;
  if (f.accounts?.length) n++;
  if (f.missingReceipt) n++;
  if (f.min != null || f.max != null) n++;
  if (f.from || f.to) n++;
  return n;
}

export const round2 = (n: number): number => Math.round(n * 100) / 100;

/* ── Budgets ── */

export interface BudgetLine {
  category: string;
  spent: number;
  limit: number;
  /** Alert when spending passes this share of the limit, 0 to 1. Default 0.8. */
  alertAt?: number;
  /** Carry unused budget into next month, up to this much. */
  rollover?: number;
}

export type PaceState = "under" | "on" | "ahead" | "over";

export interface PaceInfo {
  /** Spent over limit, 0 and up. */
  ratio: number;
  /** Share of the period gone, 0 to 1: where the pace marker sits. */
  pace: number;
  /** What the spending would be today at an even rate. */
  expected: number;
  left: number;
  state: PaceState;
  /** The day of the period the limit runs out at the current daily rate, when that is before the end. */
  runsOutDay: number | null;
}

/**
 * Where a budget line stands on day `day` of a `days`-long period. "over" is past the limit, "ahead" is more than 5% of
 * the limit over the even pace, "on" is close to it, "under" is well below.
 */
export function budgetPace(spent: number, limit: number, day: number, days: number): PaceInfo {
  const pace = days > 0 ? Math.min(1, Math.max(0, day / days)) : 0;
  const expected = limit * pace;
  const ratio = limit > 0 ? spent / limit : spent > 0 ? Infinity : 0;
  const left = round2(limit - spent);
  let state: PaceState;
  if (spent > limit) state = "over";
  else if (spent - expected > limit * 0.05) state = "ahead";
  else if (expected - spent > limit * 0.15) state = "under";
  else state = "on";
  let runsOutDay: number | null = null;
  if (spent > 0 && day > 0 && spent <= limit) {
    const perDay = spent / day;
    const at = Math.ceil(limit / perDay);
    if (at < days) runsOutDay = at;
  }
  return { ratio, pace, expected: round2(expected), left, state, runsOutDay };
}

/** The whole month: totals and how far over (positive) or under (negative) the even pace it is. */
export function budgetTotals(lines: BudgetLine[], day: number, days: number) {
  const spent = round2(lines.reduce((s, l) => s + l.spent, 0));
  const limit = round2(lines.reduce((s, l) => s + l.limit, 0));
  const p = budgetPace(spent, limit, day, days);
  return { spent, limit, expected: p.expected, overPace: round2(spent - p.expected), ratio: p.ratio, state: p.state };
}

/** True when the line has crossed its alert share and is not yet over the limit. */
export const alertTripped = (l: BudgetLine): boolean => l.limit > 0 && l.spent / l.limit >= (l.alertAt ?? 0.8) && l.spent <= l.limit;

/** Quick limit choices around a value: half, three quarters, the value, and a third more, rounded to tens. */
export function limitChoices(limit: number): number[] {
  const r = (n: number) => Math.max(10, Math.round(n / 10) * 10);
  return [...new Set([r(limit * 0.5), r(limit * 0.75), r(limit), r(limit * 1.33)])].sort((a, b) => a - b);
}

/* ── Expense report ── */

export interface ReportItem {
  id: string;
  merchant: string;
  date: Day;
  category: string;
  amount: number;
  /** One line under the merchant: "dinner for 1". */
  note?: string;
  receipt?: boolean;
  /** Why it is over a limit, written by the employee. */
  reason?: string;
}

export interface ReportPolicy {
  /** Most a meal may cost per person. */
  mealLimit?: number;
  /** The category id that `mealLimit` applies to. Default "meals". */
  mealCategory?: string;
  /** A receipt is required above this amount. */
  receiptOver?: number;
}

export type PolicyFlag = { kind: "over-limit"; over: number; limit: number } | { kind: "no-receipt"; threshold: number };

/** The policy problems of one item. A reason clears an over-limit flag for the employee, not for the manager. */
export function policyFlags(item: ReportItem, policy: ReportPolicy): PolicyFlag[] {
  const flags: PolicyFlag[] = [];
  const meal = policy.mealCategory ?? "meals";
  if (policy.mealLimit != null && item.category === meal && item.amount > policy.mealLimit) flags.push({ kind: "over-limit", over: round2(item.amount - policy.mealLimit), limit: policy.mealLimit });
  if (policy.receiptOver != null && !item.receipt && item.amount > policy.receiptOver) flags.push({ kind: "no-receipt", threshold: policy.receiptOver });
  return flags;
}

/** What still blocks a submit: an over-limit item with no reason, or a missing receipt. */
export const blocksSubmit = (item: ReportItem, policy: ReportPolicy): boolean =>
  policyFlags(item, policy).some((f) => f.kind === "no-receipt" || (f.kind === "over-limit" && !item.reason?.trim()));

export function flagText(f: PolicyFlag, currency = "USD", locale?: string): string {
  return f.kind === "over-limit" ? `${formatMoney(f.over, currency, { locale })} over the ${formatWhole(f.limit, currency, locale)} meal limit` : `No receipt, required over ${formatWhole(f.threshold, currency, locale)}`;
}

/** The report total and what an approval pays once the returned items are taken out. */
export function reportTotals(items: ReportItem[], returned: Iterable<string> = []) {
  const out = new Set(returned);
  const total = round2(items.reduce((s, i) => s + i.amount, 0));
  const approved = round2(items.filter((i) => !out.has(i.id)).reduce((s, i) => s + i.amount, 0));
  return { total, approved, returned: round2(total - approved), count: items.length - out.size };
}

/* ── Subscriptions ── */

export type Cadence = "monthly" | "yearly" | "weekly";

export interface Subscription {
  id: string;
  name: string;
  category: string;
  amount: number;
  cadence: Cadence;
  /** The next charge. */
  next: Day;
  account?: string;
  /** Past charges, oldest first, for the trend. */
  history?: number[];
  /** The last day it was used, when the app knows. */
  lastUsed?: Day;
  /** First seen this period. */
  isNew?: boolean;
}

/** The cost of one month: a yearly plan divided by 12, a weekly one times 52 over 12. */
export const monthlyCost = (s: Pick<Subscription, "amount" | "cadence">): number =>
  round2(s.cadence === "yearly" ? s.amount / 12 : s.cadence === "weekly" ? (s.amount * 52) / 12 : s.amount);

export const yearlyCost = (s: Pick<Subscription, "amount" | "cadence">): number =>
  round2(s.cadence === "yearly" ? s.amount : s.cadence === "weekly" ? s.amount * 52 : s.amount * 12);

/** Change of the latest charge against the one before, as a share: 0.22 for up 22%. Null without two charges. */
export function priceChange(history: number[] | undefined): number | null {
  if (!history || history.length < 2) return null;
  const prev = history[history.length - 2];
  const last = history[history.length - 1];
  if (prev == null || last == null) return null;
  return prev > 0 ? Math.round(((last - prev) / prev) * 100) / 100 : null;
}

/** Charges due in the `days` days from `from` (that day included), soonest first. */
export function dueWithin(subs: Subscription[], from: Day, days: number): Subscription[] {
  const end = addDays(from, days - 1);
  return subs.filter((s) => s.next >= from && s.next <= end).sort((a, b) => a.next.localeCompare(b.next));
}

/** Days since the last use, when it is at least `after` days: the cue for "Unused 60 days". */
export function unusedDays(s: Subscription, today: Day, after = 30): number | null {
  if (!s.lastUsed) return null;
  const d = daysBetween(s.lastUsed, today);
  return d >= after ? d : null;
}

/* ── Swipe row ── */

/** How far the row sits, in px (0 closed, negative open to the left), while a finger drags it `dx` from where it started. Past the actions it moves at a third of the speed. */
export function swipeOffset(start: number, dx: number, actionsWidth: number): number {
  const raw = start + dx;
  if (raw > 0) return raw / 3;
  if (raw < -actionsWidth) return -actionsWidth + (raw + actionsWidth) / 3;
  return raw;
}

/** Whether a released row stays open: past half its actions, or flicked left faster than 0.4 px per ms (and not flicked right). */
export function swipeSettles(offset: number, vx: number, actionsWidth: number): boolean {
  if (vx > 0.4) return false;
  if (vx < -0.4) return true;
  return -offset > actionsWidth / 2;
}
