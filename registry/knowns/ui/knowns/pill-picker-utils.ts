/** @registry part-of="pill-picker" */
/** Pure rules of the pill picker: what the pill says, the date presets and the keyboard model of the list. */

export interface PillOption {
  value: string;
  label: string;
  /** Muted text after the label (an issue id, an email). Also searched. */
  supportingText?: string;
  /** Extra words that match the search but are not shown. */
  keywords?: string;
  disabled?: boolean;
}

/** The text a pill shows for the chosen values: the first label, then "+N". `emptyText` while nothing is chosen. */
export function pillSummary(options: Pick<PillOption, "value" | "label">[], value: readonly string[], emptyText: string): string {
  const labels = value.map((v) => options.find((o) => o.value === v)?.label ?? v);
  const first = labels[0];
  if (first === undefined) return emptyText;
  return labels.length > 1 ? `${first} +${labels.length - 1}` : first;
}

/** Whether a "Create" row is offered: there is a create handler, typed text, and no option already has that label. */
export function canCreate(options: Pick<PillOption, "label">[], query: string, enabled: boolean): boolean {
  const t = query.trim().toLowerCase();
  return enabled && t !== "" && !options.some((o) => o.label.trim().toLowerCase() === t);
}

/** The next row for a key, skipping disabled rows and wrapping. Null: the key does not move. */
export function moveActive(rows: { disabled?: boolean }[], active: number, key: string): number | null {
  const n = rows.length;
  if (n === 0) return null;
  const ok = (i: number) => !rows[i]?.disabled;
  const scan = (from: number, step: 1 | -1) => {
    for (let k = 0, i = from; k < n; k++, i = (((i + step) % n) + n) % n) if (ok(i)) return i;
    return null;
  };
  if (key === "ArrowDown") return scan((((active + 1) % n) + n) % n, 1);
  if (key === "ArrowUp") return scan((((active - 1) % n) + n) % n, -1);
  if (key === "Home") return scan(0, 1);
  if (key === "End") return scan(n - 1, -1);
  return null;
}

/** Add or remove `value`, keeping the order values were chosen in. */
export function toggleIn(values: readonly string[], value: string): string[] {
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
}

/* ── Dates ── */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Midnight of `d`, local time. */
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** Whole days from `now` to `d` (negative in the past). */
export const dayDiff = (d: Date, now: Date) => Math.round((startOfDay(d).getTime() - startOfDay(now).getTime()) / 86_400_000);

/** "Dec 4". */
export const shortDate = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getDate()}`;

/** A date as the pill shows it: Today, Tomorrow, Yesterday, a weekday within the week ahead, else "Dec 4" (with the year when it is not this year). */
export function dateSummary(d: Date, now: Date): string {
  const diff = dayDiff(d, now);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff < 7) return DAYS[d.getDay()] ?? "";
  const md = shortDate(d);
  return d.getFullYear() === now.getFullYear() ? md : `${md}, ${d.getFullYear()}`;
}

export interface DatePreset {
  label: string;
  date: Date;
}

/** Quick picks above the calendar: Today, Tomorrow, the coming Monday ("Next week") and two weeks out. */
export function datePresets(now: Date): DatePreset[] {
  const today = startOfDay(now);
  const toMonday = ((8 - today.getDay()) % 7) || 7;
  return [
    { label: "Today", date: today },
    { label: "Tomorrow", date: addDays(today, 1) },
    { label: "Next week", date: addDays(today, toMonday) },
    { label: "In two weeks", date: addDays(today, 14) },
  ];
}

/** A due date that has passed reads as late (the pill turns red); today and later do not. */
export const isLate = (d: Date, now: Date) => dayDiff(d, now) < 0;
