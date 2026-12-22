/** @registry part-of="calendar" */
/* Time zones with Intl only: the wall clock of an instant in an IANA zone, and the instant of a wall clock in it. No date library.
   An instant is a Date. A wall time that does not exist (spring forward) moves forward to the first instant that does;
   one that happens twice (fall back) is the earlier one. */

const formatters = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
      weekday: "short",
    });
    formatters.set(tz, f);
  }
  return f;
}

export interface WallTime {
  year: number;
  /** 1 to 12. */
  month: number;
  day: number;
  hour: number;
  minute: number;
  /** 0 Sunday to 6 Saturday. */
  weekday: number;
}

export interface ZoneLabelParts {
  /** e.g. "GMT+7" or "GMT−5" (with typographic minus). */
  offset: string;
  /** e.g. "Ho Chi Minh" or "New York". */
  city: string;
  /** e.g. "GMT+7 · Ho Chi Minh". */
  label: string;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad2 = (n: number) => String(n).padStart(2, "0");

/** The wall clock of `t` in `timeZone`. */
export function wallTime(t: Date | number, timeZone: string): WallTime {
  const out: Record<string, string> = {};
  for (const p of fmt(timeZone).formatToParts(t)) out[p.type] = p.value;
  return {
    year: Number(out.year),
    month: Number(out.month),
    day: Number(out.day),
    hour: Number(out.hour) % 24,
    minute: Number(out.minute),
    weekday: Math.max(0, WEEKDAYS.indexOf(out.weekday ?? "")),
  };
}

/** Minutes east of UTC that `timeZone` is at `t` (+420 for Asia/Ho_Chi_Minh). */
export function zoneOffset(t: Date | number, timeZone: string): number {
  const w = wallTime(t, timeZone);
  const ms = typeof t === "number" ? t : t.getTime();
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, 0);
  return Math.round((asUtc - Math.floor(ms / 60000) * 60000) / 60000);
}

const sameWall = (w: WallTime, y: number, mo: number, d: number, h: number, mi: number) =>
  w.year === y && w.month === mo && w.day === d && w.hour === h && w.minute === mi;

/** The instant at which the clock in `timeZone` reads year-month(1-12)-day hour:minute. Out-of-range parts roll over like Date.UTC. */
export function zonedInstant(timeZone: string, year: number, month: number, day: number, hour = 0, minute = 0): Date {
  const utc = Date.UTC(year, month - 1, day, hour, minute, 0);
  const norm = new Date(utc);
  const [y, mo, d, h, mi] = [
    norm.getUTCFullYear(),
    norm.getUTCMonth() + 1,
    norm.getUTCDate(),
    norm.getUTCHours(),
    norm.getUTCMinutes(),
  ];
  // The offset a day before and a day after: across a change they differ, otherwise they agree.
  const before = utc - zoneOffset(utc - 86400000, timeZone) * 60000;
  const after = utc - zoneOffset(utc + 86400000, timeZone) * 60000;
  const okBefore = sameWall(wallTime(before, timeZone), y, mo, d, h, mi);
  const okAfter = sameWall(wallTime(after, timeZone), y, mo, d, h, mi);
  if (okBefore && okAfter) return new Date(Math.min(before, after));
  if (okBefore) return new Date(before);
  if (okAfter) return new Date(after);
  // In the gap: neither offset reads that wall time. The first instant that exists is the later one.
  return new Date(Math.max(before, after));
}

/**
 * Instant for a wall clock time in `timeZone` (or local zone when omitted).
 * Nonexistent spring-forward times (e.g. 2:30 on DST start) move cleanly forward (e.g. 3:30).
 */
export function wall(year: number, month: number, day: number, hour = 0, minute = 0, timeZone?: string): Date {
  return timeZone ? zonedInstant(timeZone, year, month, day, hour, minute) : new Date(year, month - 1, day, hour, minute, 0, 0);
}

/** The start of the calendar day of `t` in `timeZone`, as an instant. */
export function startOfZonedDay(t: Date | number, timeZone: string): Date {
  const w = wallTime(t, timeZone);
  return zonedInstant(timeZone, w.year, w.month, w.day);
}

/** Calendar day `"YYYY-MM-DD"` of `date` in `timeZone` (or local zone). Never uses `toISOString().slice(0, 10)`. */
export function plainDay(date: Date | number, timeZone?: string): string {
  if (timeZone) {
    const w = wallTime(date, timeZone);
    return `${String(w.year).padStart(4, "0")}-${pad2(w.month)}-${pad2(w.day)}`;
  }
  const d = typeof date === "number" ? new Date(date) : date;
  return `${String(d.getFullYear()).padStart(4, "0")}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Parses `"YYYY-MM-DD"` as a strict calendar date without UTC midnight shift. */
export function parsePlainDay(iso: string): { year: number; month: number; day: number } | null {
  const m = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() + 1 !== month || check.getUTCDate() !== day) return null;
  return { year, month, day };
}

/** Converts `"YYYY-MM-DD"` into a calendar-day Date in `timeZone` (or local midnight). Never uses `new Date("YYYY-MM-DD")`. */
export function fromPlainDay(iso: string, timeZone?: string): Date | null {
  const p = parsePlainDay(iso);
  if (!p) return null;
  return wall(p.year, p.month, p.day, 0, 0, timeZone);
}

/** Local-midnight Date representing the calendar day of `now` in `timeZone` (so calendars and presets share one clock). */
export function zonedCalendarDay(now: Date = new Date(), timeZone?: string): Date {
  if (!timeZone) return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const w = wallTime(now, timeZone);
  return new Date(w.year, w.month - 1, w.day);
}

/** Adds calendar days in `timeZone` (preserving wall clock across 23h/25h DST transitions). */
export function addZonedDays(date: Date, days: number, timeZone?: string): Date {
  if (!timeZone) return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds());
  const w = wallTime(date, timeZone);
  return zonedInstant(timeZone, w.year, w.month, w.day + days, w.hour, w.minute);
}

/** Adds calendar months in `timeZone`, clamping to month length (Jan 31 + 1 month -> Feb 28/29). */
export function addZonedMonths(date: Date, months: number, timeZone?: string): Date {
  if (!timeZone) {
    const first = new Date(date.getFullYear(), date.getMonth() + months, 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    return new Date(first.getFullYear(), first.getMonth(), Math.min(date.getDate(), last), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds());
  }
  const w = wallTime(date, timeZone);
  const firstUtc = new Date(Date.UTC(w.year, w.month - 1 + months, 1));
  const ty = firstUtc.getUTCFullYear();
  const tm = firstUtc.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(ty, tm, 0)).getUTCDate();
  return zonedInstant(timeZone, ty, tm, Math.min(w.day, lastDay), w.hour, w.minute);
}

/** Calendar-day difference between `date` viewed in `toZone` vs `fromZone` (-1, 0, +1, ...). */
export function dayShiftInZone(date: Date | number, fromZone: string, toZone: string): number {
  const a = parsePlainDay(plainDay(date, fromZone));
  const b = parsePlainDay(plainDay(date, toZone));
  if (!a || !b) return 0;
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86400000);
}

/** Structured zone label: `{ offset: "GMT+7", city: "Ho Chi Minh", label: "GMT+7 · Ho Chi Minh" }`, using typographic minus (`GMT−5`) for negative offsets. */
export function zoneInfo(timeZone: string, at: Date = new Date(), locale?: string): ZoneLabelParts {
  const rawOff = new Intl.DateTimeFormat(locale ?? "en-US", { timeZone, timeZoneName: "shortOffset" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")?.value;
  const offset = (rawOff ?? "").replace(/-/g, "\u2212");
  const city = timeZone.split("/").pop()?.replace(/_/g, " ") ?? timeZone;
  return {
    offset,
    city,
    label: offset ? `${offset} · ${city}` : city,
  };
}

/** "Ho Chi Minh (GMT+7)": the city of the zone id and its offset at `at`. Kept as string for backwards compatibility with TimeSlots and BookingCard. */
export function zoneLabel(timeZone: string, at: Date = new Date(), locale?: string): string {
  const off = new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: "shortOffset" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")?.value;
  const city = timeZone.split("/").pop()?.replace(/_/g, " ") ?? timeZone;
  return off ? `${city} (${off})` : city;
}

/** The viewer's zone. */
export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
