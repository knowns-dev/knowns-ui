/* Shared by the schedule blocks (booking card, day agenda, time range card): durations, recurrence, clock and range
   labels, and the agenda's day filter. Intl only, no date library. An instant is a Date; a calendar day is a Date whose
   local year, month and day name the day, as Calendar hands it out. */

import { wallTime } from "../../calendar/calendar-zone";

/* ── Durations and recurrence ── */

/** "15 min", "1 hour", "1 hour 30 min", "2 hours". */
export function formatDuration(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  const hours = `${h} ${h === 1 ? "hour" : "hours"}`;
  return rest ? `${hours} ${rest} min` : hours;
}

/** The short form for a chip: "30 min", "1 h", "1.5 h", "2 h". Quarter hours above an hour keep minutes: "1 h 15 min". */
export function shortDuration(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  if (m % 30 === 0) return `${m / 60} h`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

export type Recurrence = "none" | "weekly" | "biweekly" | "monthly";

export const RECURRENCES: { value: Recurrence; label: string }[] = [
  { value: "none", label: "Never" },
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "Every 2 weeks" },
  { value: "monthly", label: "Monthly" },
];

export const recurrenceLabel = (r: Recurrence) => RECURRENCES.find((x) => x.value === r)?.label ?? "Never";

/* ── Instants: day and range labels in a zone ── */

export interface LabelOptions {
  timeZone?: string;
  locale?: string;
  /** "12" or "24" hour clock. Default the locale's. */
  hourCycle?: "12" | "24";
}

const timeFormat = ({ timeZone, locale, hourCycle }: LabelOptions) =>
  new Intl.DateTimeFormat(locale, { timeZone, hour: hourCycle === "24" ? "2-digit" : "numeric", minute: "2-digit", ...(hourCycle ? { hour12: hourCycle === "12" } : {}) });

/** "10:30 to 11:15 AM", "11:30 AM to 12:15 PM", "14:00 to 15:30": the period is written once when both ends share it. */
export function timeRangeLabel(start: Date, end: Date, o: LabelOptions = {}): string {
  const f = timeFormat(o);
  const a = f.formatToParts(start);
  const b = f.formatToParts(end);
  const period = (p: Intl.DateTimeFormatPart[]) => p.find((x) => x.type === "dayPeriod")?.value;
  const join = (p: Intl.DateTimeFormatPart[]) => p.map((x) => x.value).join("");
  if (period(a) && period(a) === period(b)) {
    const bare = a.filter((x) => x.type !== "dayPeriod").map((x) => x.value).join("").trim();
    return `${bare} to ${join(b)}`;
  }
  return `${join(a)} to ${join(b)}`;
}

/** "Thursday, December 3" (`short`: "Thu, Dec 3"), the day of `t` in the zone. */
export function dayLabel(t: Date, o: LabelOptions & { short?: boolean } = {}): string {
  return new Intl.DateTimeFormat(o.locale, { timeZone: o.timeZone, weekday: o.short ? "short" : "long", month: o.short ? "short" : "long", day: "numeric" }).format(t);
}

/* ── Minutes of a day: the time range card ── */

/** "9:00 AM" (or "09:00" on a 24-hour clock) for minutes after midnight. 1440 reads as midnight. */
export function clockLabel(min: number, hourCycle: "12" | "24" = "12"): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, "0");
  if (hourCycle === "24") return `${String(h).padStart(2, "0")}:${mm}`;
  return `${h % 12 === 0 ? 12 : h % 12}:${mm} ${h < 12 ? "AM" : "PM"}`;
}

/** "9:00 to 11:00 AM", "11:30 AM to 1:00 PM". */
export function clockRangeLabel(start: number, end: number, hourCycle: "12" | "24" = "12"): string {
  const a = clockLabel(start, hourCycle);
  const b = clockLabel(end, hourCycle);
  if (hourCycle === "12" && a.slice(-2) === b.slice(-2)) return `${a.slice(0, -3)} to ${b}`;
  return `${a} to ${b}`;
}

/** Every `step` minutes from `from` to `to`, both included. */
export function clockOptions(from = 0, to = 1440, step = 30): number[] {
  const out: number[] = [];
  for (let m = from; m <= to; m += Math.max(1, step)) out.push(m);
  return out;
}

/** What is wrong with a range, or null: end at or before start. */
export function rangeError(start: number, end: number): string | null {
  if (end === start) return "End is the same as start. Pick a later end time.";
  if (end < start) return "End is before start. Pick a later end time.";
  return null;
}

/** The duration chip a range matches, or null. */
export const matchingDuration = (start: number, end: number, durations: readonly number[]) => durations.find((d) => end - start === d) ?? null;

/** The end for a chosen duration, kept inside the day (or `max`). */
export const endFor = (start: number, duration: number, max = 1440) => Math.min(max, start + duration);

/* ── The agenda ── */

export type AgendaStatus = "confirmed" | "tentative" | "canceled" | "proposed" | "invited";

export interface AgendaPerson {
  name: string;
  /** Default the first letters of the first two words. */
  initials?: string;
  /** A colour for the initials avatar. */
  hue?: string;
  src?: string;
}

export interface AgendaEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  /** Default "confirmed". */
  status?: AgendaStatus;
  /** A room or an address. */
  place?: string;
  /** A call link, or a short line instead of a place (who canceled it). */
  link?: { label: string; href?: string };
  people?: AgendaPerson[];
  /** Counts for the Mine filter. */
  mine?: boolean;
  /** A short line under the people, e.g. "2 awaiting reply". */
  note?: string;
}

export type AgendaFilter = "all" | "mine" | "confirmed";

export const statusOf = (e: AgendaEvent): AgendaStatus => e.status ?? "confirmed";

/** "2026-12-03": the calendar day of an instant in a zone, or of a picked day (its local fields) when no zone is given. */
export function dayKeyIn(t: Date, timeZone?: string): string {
  if (!timeZone) return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  const w = wallTime(t, timeZone);
  return `${w.year}-${String(w.month).padStart(2, "0")}-${String(w.day).padStart(2, "0")}`;
}

/** The events on a calendar day (read in `timeZone`), earliest first. */
export function eventsOnDay(events: readonly AgendaEvent[], day: Date, timeZone: string): AgendaEvent[] {
  const key = dayKeyIn(day);
  return events.filter((e) => dayKeyIn(e.start, timeZone) === key).sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** The days that have at least one event that is not canceled, as day keys. */
export function eventDays(events: readonly AgendaEvent[], timeZone: string): Set<string> {
  return new Set(events.filter((e) => statusOf(e) !== "canceled").map((e) => dayKeyIn(e.start, timeZone)));
}

export function filterEvents(events: readonly AgendaEvent[], filter: AgendaFilter): AgendaEvent[] {
  if (filter === "mine") return events.filter((e) => e.mine);
  if (filter === "confirmed") return events.filter((e) => statusOf(e) === "confirmed");
  return [...events];
}

/** "4 events, 2 confirmed", "1 event", "No events". */
export function daySummary(events: readonly AgendaEvent[]): string {
  if (!events.length) return "No events";
  const n = events.length;
  const confirmed = events.filter((e) => statusOf(e) === "confirmed").length;
  const head = `${n} ${n === 1 ? "event" : "events"}`;
  return confirmed && confirmed < n ? `${head}, ${confirmed} confirmed` : head;
}

/** "LO" for Lena Ortiz. */
export const initialsOf = (p: AgendaPerson) =>
  p.initials ??
  p.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
