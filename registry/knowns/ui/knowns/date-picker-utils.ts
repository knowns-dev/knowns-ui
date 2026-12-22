/** @registry part-of="date-picker" */
/** Pure logic of the date picker: natural-language parsing, partial completion, ambiguity/conflict checks, in-sentence extraction, formatting, bounds and quick picks. Intl only. */
import {
  addDays,
  addMonths,
  dayKey,
  diffDays,
  endOfMonth,
  endOfWeek,
  localeWeekStartsOn,
  quarterStart,
  sameDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
  type DateRange,
} from "./calendar/calendar-utils";
import { wallTime, zonedCalendarDay } from "./calendar/calendar-zone";

export interface DateQuickPick {
  id: string;
  label: string;
  date: Date;
}

export interface ClockTime {
  h: number;
  m: number;
}

export interface AmbiguousDateReading {
  other: Date;
  label: string;
}

export interface WeekdayConflict {
  statedWeekday: number;
  actualWeekday: number;
  message: string;
}

export interface ParseDateOptions {
  /** Injectable reference clock so parser, today mark, presets, and relative labels never disagree. */
  now?: Date;
  /** Backwards-compatible alias for `now`. */
  today?: Date;
  locale?: string;
  timeZone?: string;
  /** Default "future" for scheduling/due dates; "past" for logs/filters/birthdays. */
  prefer?: "future" | "past";
  /** Complete the trailing partial word against parser vocabulary when unambiguous. */
  partial?: boolean;
  /** 0 Sunday .. 6 Saturday. Defaults to locale week start via Intl.Locale#getWeekInfo. */
  weekStartsOn?: number;
}

export interface ParsedDateResult {
  date: Date;
  time: ClockTime | null;
  range?: DateRange;
  endTime?: ClockTime | null;
  ambiguous?: AmbiguousDateReading;
  conflict?: WeekdayConflict;
  completed?: boolean;
}

export interface FoundDateInText extends ParsedDateResult {
  index: number;
  length: number;
  text: string;
}

/** Day, month and year order for a locale, from Intl: "dmy" (en-GB, vi), "mdy" (en-US) or "ymd" (ja, ISO-like). */
export function dateOrder(locale?: string): "dmy" | "mdy" | "ymd" {
  const parts = new Intl.DateTimeFormat(locale, { day: "numeric", month: "numeric", year: "numeric" }).formatToParts(new Date(2026, 10, 20));
  const seq = parts
    .filter((p) => p.type === "day" || p.type === "month" || p.type === "year")
    .map((p) => p.type[0])
    .join("");
  return seq === "mdy" || seq === "ymd" ? seq : "dmy";
}

const WEEKDAY_MAP: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  weds: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const monthIndex = (s: string): number => MONTH_MAP[s.toLowerCase()] ?? -1;
const weekdayIndex = (s: string): number => WEEKDAY_MAP[s.toLowerCase()] ?? -1;

/** A real calendar day? (31/02 is not.) */
function makeDay(y: number, m: number, d: number): Date | null {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  if (m < 0 || m > 11 || d < 1 || d > 31) return null;
  const out = new Date(y, m, d);
  return out.getFullYear() === y && out.getMonth() === m && out.getDate() === d ? out : null;
}

const fullYear = (y: number) => (y < 100 ? 2000 + y : y);

/** Maps a bare booking hour without am/pm: 1..6 -> afternoon, 7..11 -> morning, 12 -> noon, 0/13..23 -> 24h. */
export function resolveBookingHour(h: number): number | null {
  if (!Number.isInteger(h) || h < 0 || h > 23) return null;
  if (h >= 1 && h <= 6) return h + 12;
  return h;
}

function parseClockToken(hs: string, ms: string | undefined, suf: string | undefined, allowBareBooking = false): ClockTime | null {
  let h = Number(hs);
  const m = ms ? Number(ms) : 0;
  if (!Number.isFinite(h) || !Number.isFinite(m) || m < 0 || m > 59) return null;
  if (suf === "pm" || suf === "p") {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + 12;
  } else if (suf === "am" || suf === "a") {
    if (h < 1 || h > 12) return null;
    h = h % 12;
  } else if (suf === "h" || ms !== undefined) {
    if (h < 0 || h > 23) return null;
  } else if (allowBareBooking) {
    const mapped = resolveBookingHour(h);
    if (mapped === null) return null;
    h = mapped;
  } else {
    return null;
  }
  return { h, m };
}

/**
 * Extracts a time range ("3-4pm", "3:30-4:45 pm", "between 3 and 5pm") and returns the remaining text.
 */
function extractTimeRange(text: string): { start: ClockTime; end: ClockTime; rest: string } | null {
  const s = text.trim().toLowerCase();
  const patterns = [
    /(?:\b(?:from|between)\s+)(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?\s+(?:and|to)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?\b/i,
    /(?:\bat\s+)?(?<![\d/.-])(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?\s*[-–]\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)\b(?![/.-]\d)/i,
    /(?:\bat\s+)?(?<![\d/.-])(\d{1,2}):(\d{2})\s*(am|pm|a|p)?\s*[-–]\s*(\d{1,2}):(\d{2})\s*(am|pm|a|p)?\b(?![/.-]\d)/i,
  ];
  for (const re of patterns) {
    const mt = re.exec(s);
    if (!mt) continue;
    const [all, h1s, m1s, s1, h2s, m2s, s2] = mt;
    if (!h1s || !h2s) continue;
    const endHasMeridiem = !!s2;
    const startHasMeridiem = !!s1;
    const end = parseClockToken(h2s, m2s, s2, !endHasMeridiem && !m2s);
    if (!end) continue;
    // Propagate end meridiem to start when omitted (e.g. "3-4pm" -> 3pm..4pm, "11-1pm" -> 11am..1pm).
    let inferredS1 = s1;
    if (!startHasMeridiem && endHasMeridiem && !m1s) {
      const n1 = Number(h1s);
      const n2 = Number(h2s);
      if ((s2 === "pm" || s2 === "p") && n1 <= 12) {
        inferredS1 = n1 > n2 && n1 < 12 ? "am" : "pm";
      } else if ((s2 === "am" || s2 === "a") && n1 <= 12) {
        inferredS1 = "am";
      }
    }
    const start = parseClockToken(h1s, m1s, inferredS1, !inferredS1 && !m1s);
    if (!start) continue;
    const at = mt.index;
    const rest = (s.slice(0, at) + " " + s.slice(at + all.length)).replace(/\s+/g, " ").trim();
    return { start, end, rest };
  }
  return null;
}

/** "3pm", "3:30 pm", "15:30", "9h", "noon", "midnight", "morning", "at 9". Returns the time and the text without it. */
export function parseTime(text: string): { time: ClockTime | null; rest: string } {
  const s = text.trim().toLowerCase();
  if (/\bnoon\b/.test(s)) return { time: { h: 12, m: 0 }, rest: s.replace(/\b(at\s+)?noon\b/, "").replace(/\s+/g, " ").trim() };
  if (/\bmidnight\b/.test(s)) return { time: { h: 0, m: 0 }, rest: s.replace(/\b(at\s+)?midnight\b/, "").replace(/\s+/g, " ").trim() };
  if (/\b(?:in the\s+)?morning\b/.test(s)) return { time: { h: 9, m: 0 }, rest: s.replace(/\b(?:in the\s+)?morning\b/, "").replace(/\s+/g, " ").trim() };
  if (/\b(?:in the\s+)?afternoon\b/.test(s)) return { time: { h: 14, m: 0 }, rest: s.replace(/\b(?:in the\s+)?afternoon\b/, "").replace(/\s+/g, " ").trim() };
  if (/\b(?:in the\s+)?evening\b/.test(s)) return { time: { h: 18, m: 0 }, rest: s.replace(/\b(?:in the\s+)?evening\b/, "").replace(/\s+/g, " ").trim() };

  const re = /(?:\b(at)\s+)?(?<![\d/.-])(\d{1,2})(?:[:h.](\d{2}))?\s*(am|pm|a|p|h)?\b(?![/.-]\d)/g;
  let found: { h: number; m: number; at: number; len: number } | null = null;
  for (const mt of s.matchAll(re)) {
    const [all, atWord, hs, ms, suf] = mt;
    if (!hs) continue;
    if (!ms && !suf && !atWord) continue; // a bare number without "at" is handled in date context
    const parsed = parseClockToken(hs, ms, suf, !!atWord);
    if (!parsed) continue;
    found = { h: parsed.h, m: parsed.m, at: mt.index ?? 0, len: all.length };
  }
  if (!found) return { time: null, rest: s };
  return {
    time: { h: found.h, m: found.m },
    rest: (s.slice(0, found.at) + s.slice(found.at + found.len)).replace(/\s+/g, " ").trim(),
  };
}

function resolveYearlessDay(monthIdx: number, dayNum: number, today: Date, prefer: "future" | "past"): Date | null {
  const y = today.getFullYear();
  const tryYear = (yr: number) => makeDay(yr, monthIdx, dayNum);
  const current = tryYear(y);
  if (prefer === "past") {
    if (current && current <= today) return current;
    return tryYear(y - 1) ?? tryYear(y - 4);
  }
  if (current && current >= today) return current;
  return tryYear(y + 1) ?? tryYear(y + 4);
}

function shortMonthDay(d: Date, locale?: string, showYear = false): string {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    ...(showYear ? { year: "numeric" } : {}),
  }).format(d);
}

function shortWeekday(d: Date, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: "short" }).format(d);
}

function parseSingleCore(
  rawRest: string,
  ctx: { today: Date; clockTime: ClockTime; prefer: "future" | "past"; locale?: string; weekStartsOn: number },
  time: ClockTime | null,
  endTime: ClockTime | null = null,
): ParsedDateResult | null {
  const { today, clockTime, prefer, locale, weekStartsOn } = ctx;
  const s = rawRest
    .replace(/[,]/g, " ")
    .replace(/\b(\d{1,2})(st|nd|rd|th)\b/g, "$1")
    .replace(/\bof\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const wrap = (d: Date | null, extra: Partial<ParsedDateResult> = {}): ParsedDateResult | null => {
    if (!d) return null;
    const out: ParsedDateResult = { date: d, time: extra.time !== undefined ? extra.time : time, ...extra };
    if (endTime && !out.endTime) out.endTime = endTime;
    return out;
  };

  if (!s) return time || endTime ? wrap(today) : null;

  // Keywords
  if (s === "today") return wrap(today);
  if (s === "now") return wrap(today, { time: time ?? clockTime });
  if (s === "tonight") return wrap(today, { time: time ?? { h: 20, m: 0 } });
  if (s === "tomorrow" || s === "tmr" || s === "tmrw") return wrap(addDays(today, 1));
  if (s === "yesterday") return wrap(addDays(today, -1));

  // Relative offsets: "in 2 weeks", "in a week", "3 days ago", "2 weeks from now", "+3d", "-2w"
  const applyOffset = (n: number, unit: string): Date | null => {
    const u = unit[0];
    if (u === "d") return addDays(today, n);
    if (u === "w") return addDays(today, n * 7);
    if (u === "m") return addMonths(today, n);
    if (u === "y") return addMonths(today, n * 12);
    return null;
  };

  let m = s.match(/^in (\d{1,3}|a|an) (day|week|month|year)s?$/);
  if (m && m[1] && m[2]) {
    const n = m[1] === "a" || m[1] === "an" ? 1 : Number(m[1]);
    return wrap(applyOffset(n, m[2]));
  }
  m = s.match(/^(\d{1,3}|a|an) (day|week|month|year)s? ago$/);
  if (m && m[1] && m[2]) {
    const n = m[1] === "a" || m[1] === "an" ? 1 : Number(m[1]);
    return wrap(applyOffset(-n, m[2]));
  }
  m = s.match(/^(\d{1,3}|a|an) (day|week|month|year)s? from now$/);
  if (m && m[1] && m[2]) {
    const n = m[1] === "a" || m[1] === "an" ? 1 : Number(m[1]);
    return wrap(applyOffset(n, m[2]));
  }
  m = s.match(/^([+-])\s*(\d{1,3})\s*(d|w|m|y|days?|weeks?|months?|years?)$/);
  if (m && m[1] && m[2] && m[3]) {
    const n = Number(m[2]) * (m[1] === "-" ? -1 : 1);
    return wrap(applyOffset(n, m[3]));
  }

  // Relative ranges: "last 7 days", "past 14 days", "next 30 days"
  m = s.match(/^(last|past) (\d{1,3}) days?$/);
  if (m && m[2]) {
    const n = Math.max(1, Number(m[2]));
    const from = addDays(today, -(n - 1));
    return wrap(from, { range: { from, to: today } });
  }
  m = s.match(/^next (\d{1,3}) days?$/);
  if (m && m[1]) {
    const n = Math.max(1, Number(m[1]));
    const to = addDays(today, n - 1);
    return wrap(today, { range: { from: today, to } });
  }

  // Named relative periods
  if (s === "next week") return wrap(addDays(today, 7));
  if (s === "last week") return wrap(addDays(today, -7));
  if (s === "next month") return wrap(addMonths(today, 1));
  if (s === "last month") {
    const som = startOfMonth(today);
    const from = addMonths(som, -1);
    const to = addDays(som, -1);
    return wrap(from, { range: { from, to } });
  }
  if (s === "this month") {
    const from = startOfMonth(today);
    return wrap(from, { range: { from, to: today } });
  }
  if (s === "this quarter") {
    const from = quarterStart(today);
    return wrap(from, { range: { from, to: today } });
  }
  if (s === "this year" || s === "ytd") {
    const from = new Date(today.getFullYear(), 0, 1);
    return wrap(from, { range: { from, to: today } });
  }
  if (s === "next year") return wrap(addMonths(today, 12));
  if (s === "last year") return wrap(addMonths(today, -12));
  if (s === "this weekend") {
    const dow = today.getDay();
    if (dow === 6) return wrap(today, { range: { from: today, to: addDays(today, 1) } });
    if (dow === 0) return wrap(today, { range: { from: addDays(today, -1), to: today } });
    const sat = addDays(today, 6 - dow);
    return wrap(sat, { range: { from: sat, to: addDays(sat, 1) } });
  }
  if (s === "next weekend") {
    const dow = today.getDay();
    const thisSat = dow === 0 ? addDays(today, 6) : addDays(today, 6 - dow);
    const sat = addDays(thisSat, 7);
    return wrap(sat, { range: { from: sat, to: addDays(sat, 1) } });
  }

  // Boundaries
  if (s === "end month" || s === "end of month" || s === "eom") return wrap(endOfMonth(today));
  if (s === "end next month" || s === "end of next month") return wrap(endOfMonth(addMonths(startOfMonth(today), 1)));
  if (s === "end week" || s === "end of week" || s === "eow") return wrap(endOfWeek(today, weekStartsOn));
  if (s === "end year" || s === "end of year" || s === "eoy") return wrap(new Date(today.getFullYear(), 11, 31));
  if (s === "start month" || s === "start of month" || s === "som") return wrap(startOfMonth(today));
  if (s === "start next month" || s === "start of next month") return wrap(startOfMonth(addMonths(startOfMonth(today), 1)));
  if (s === "start week" || s === "start of week" || s === "sow") return wrap(startOfWeek(today, weekStartsOn));
  if (s === "start next week" || s === "start of next week") return wrap(addDays(startOfWeek(today, weekStartsOn), 7));

  // Quarters: q1..q4 (optional year)
  m = s.match(/^q([1-4])(?: (\d{2,4}))?$/);
  if (m && m[1]) {
    const q = Number(m[1]);
    let yr = m[2] ? fullYear(Number(m[2])) : today.getFullYear();
    let from = new Date(yr, (q - 1) * 3, 1);
    let to = new Date(yr, q * 3, 0);
    if (!m[2]) {
      if (prefer === "future" && to < today) {
        yr += 1;
        from = new Date(yr, (q - 1) * 3, 1);
        to = new Date(yr, q * 3, 0);
      } else if (prefer === "past" && from > today) {
        yr -= 1;
        from = new Date(yr, (q - 1) * 3, 1);
        to = new Date(yr, q * 3, 0);
      }
    }
    return wrap(from, { range: { from, to } });
  }

  // Weekdays: "fri", "this fri", "next fri", "last fri"
  m = s.match(/^(this |next |last )?([a-z]+)$/);
  if (m && m[2] && weekdayIndex(m[2]) >= 0) {
    const mod = m[1]?.trim();
    const target = weekdayIndex(m[2]);
    if (mod === "last") {
      const back = ((today.getDay() - target + 7) % 7) || 7;
      return wrap(addDays(today, -back));
    }
    if (mod === "next") {
      // Respect locale week start: next week's occurrence of `target`, always strictly after today.
      const nextWeekStart = addDays(startOfWeek(today, weekStartsOn), 7);
      const offsetInWeek = (target - weekStartsOn + 7) % 7;
      let candidate = addDays(nextWeekStart, offsetInWeek);
      if (candidate <= today) candidate = addDays(candidate, 7);
      return wrap(candidate);
    }
    if (mod === "this") {
      if (prefer === "past") {
        const weekStart = startOfWeek(today, weekStartsOn);
        return wrap(addDays(weekStart, (target - weekStartsOn + 7) % 7));
      }
      const diff = (target - today.getDay() + 7) % 7;
      return wrap(addDays(today, diff));
    }
    // Bare weekday
    if (prefer === "past") {
      const diff = (today.getDay() - target + 7) % 7;
      return wrap(addDays(today, -diff));
    }
    const diff = (target - today.getDay() + 7) % 7;
    return wrap(addDays(today, diff));
  }

  // Ordinal day of month: "the 3rd" -> s is "the 3" after ordinal stripping
  m = s.match(/^the (\d{1,2})$/);
  if (m && m[1]) {
    const dayNum = Number(m[1]);
    if (dayNum >= 1 && dayNum <= 31) {
      const tryOffset = (moOffset: number) => {
        const base = addMonths(startOfMonth(today), moOffset);
        return makeDay(base.getFullYear(), base.getMonth(), dayNum);
      };
      const cur = tryOffset(0);
      if (prefer === "past") {
        if (cur && cur <= today) return wrap(cur);
        for (let i = -1; i >= -4; i--) {
          const d = tryOffset(i);
          if (d) return wrap(d);
        }
      } else {
        if (cur && cur >= today) return wrap(cur);
        for (let i = 1; i <= 4; i++) {
          const d = tryOffset(i);
          if (d) return wrap(d);
        }
      }
    }
    return null;
  }

  // Leading weekday + explicit calendar date (checks for weekday mismatch conflict, e.g. "thu dec 18")
  m = s.match(/^([a-z]{3,}) (.+)$/);
  if (m && m[1] && m[2] && weekdayIndex(m[1]) >= 0 && /\d/.test(m[2])) {
    const statedWd = weekdayIndex(m[1]);
    const inner = parseSingleCore(m[2], ctx, time, endTime);
    if (inner) {
      const actualWd = inner.date.getDay();
      if (actualWd !== statedWd) {
        const actualName = shortWeekday(inner.date, locale);
        const statedName = shortWeekday(new Date(2026, 0, 4 + statedWd), locale);
        return {
          ...inner,
          conflict: {
            statedWeekday: statedWd,
            actualWeekday: actualWd,
            message: `${shortMonthDay(inner.date, locale)} is ${actualName}, not ${statedName}`,
          },
        };
      }
      return inner;
    }
  }

  // ISO: 2026-11-20 or 2026/11/20 (calendar day, never UTC midnight!)
  m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m && m[1] && m[2] && m[3]) {
    return wrap(makeDay(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  }

  // Numeric in locale order: 20/11/2026, 11/20/26, 03/04, 24/12, 12/11/10
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?$/);
  if (m && m[1] && m[2]) {
    const order = dateOrder(locale);
    const a = Number(m[1]);
    const b = Number(m[2]);
    const explicitYear = m[3] ? fullYear(Number(m[3])) : null;

    const buildNumeric = (mo: number, d: number): Date | null => {
      if (explicitYear !== null) return makeDay(explicitYear, mo - 1, d);
      return resolveYearlessDay(mo - 1, d, today, prefer);
    };

    const primaryMo = order === "mdy" ? a : b;
    const primaryD = order === "mdy" ? b : a;
    const altMo = order === "mdy" ? b : a;
    const altD = order === "mdy" ? a : b;

    const primary = buildNumeric(primaryMo, primaryD);
    const alt = a !== b ? buildNumeric(altMo, altD) : null;

    if (primary) {
      if (alt) {
        const showYr = explicitYear !== null && explicitYear !== today.getFullYear();
        const pTxt = shortMonthDay(primary, locale, showYr);
        const aTxt = shortMonthDay(alt, locale, showYr);
        return wrap(primary, {
          ambiguous: { other: alt, label: `${pTxt} · not ${aTxt}` },
        });
      }
      return wrap(primary);
    }
    // Unambiguous fallback when only the swapped order is valid (e.g. "24/12" typed in en-US locale).
    if (alt) return wrap(alt);
    return null;
  }

  // Month names: "nov 20", "20 nov", "november 20 2026", "20 november 2026"
  m = s.match(/^([a-z]{3,}) (\d{1,2})(?: (\d{2,4}))?$/);
  let mi = -1;
  let d = 0;
  let y: number | null = null;
  if (m && m[1] && m[2] && monthIndex(m[1]) >= 0) {
    mi = monthIndex(m[1]);
    d = Number(m[2]);
    y = m[3] ? fullYear(Number(m[3])) : null;
  } else {
    m = s.match(/^(\d{1,2}) ([a-z]{3,})(?: (\d{2,4}))?$/);
    if (m && m[1] && m[2] && monthIndex(m[2]) >= 0) {
      mi = monthIndex(m[2]);
      d = Number(m[1]);
      y = m[3] ? fullYear(Number(m[3])) : null;
    }
  }
  if (mi >= 0) {
    if (y !== null) return wrap(makeDay(y, mi, d));
    return wrap(resolveYearlessDay(mi, d, today, prefer));
  }

  return null;
}

function parseSingleWithBareBookingHour(
  text: string,
  ctx: { today: Date; clockTime: ClockTime; prefer: "future" | "past"; locale?: string; weekStartsOn: number },
): ParsedDateResult | null {
  // Check time ranges first ("3-4pm", "between 3 and 5pm", "fri 3-4pm")
  const tr = extractTimeRange(text);
  if (tr) {
    const parsed = parseSingleCore(tr.rest, ctx, tr.start, tr.end);
    if (parsed) return parsed;
  }

  const { time, rest } = parseTime(text);
  const direct = parseSingleCore(rest, ctx, time);
  if (direct) return direct;

  // Bare booking hour after a complete date anchor (e.g. "fri 3" -> Friday 3:00 PM, "dec 24 9" -> Dec 24 9:00 AM).
  if (!time) {
    const m = rest.match(/^(.+?)\s+(\d{1,2})$/);
    if (m && m[1] && m[2]) {
      const mapped = resolveBookingHour(Number(m[2]));
      if (mapped !== null) {
        const base = parseSingleCore(m[1], ctx, { h: mapped, m: 0 });
        if (base) return base;
      }
    }
  }
  return null;
}

function parseRangeExpression(
  text: string,
  ctx: { today: Date; clockTime: ClockTime; prefer: "future" | "past"; locale?: string; weekStartsOn: number },
): ParsedDateResult | null {
  const s = text.trim().toLowerCase();

  // Compact same-month range: "dec 21-28", "dec 21 - 28", "dec 21 to 28", "dec 21-28 2027"
  const sameMonth = s.match(/^([a-z]{3,})\s+(\d{1,2})(?:st|nd|rd|th)?\s*(?:[-–]|to)\s*(\d{1,2})(?:st|nd|rd|th)?(?:[\s,]+(\d{2,4}))?$/);
  if (sameMonth && sameMonth[1] && sameMonth[2] && sameMonth[3] && monthIndex(sameMonth[1]) >= 0) {
    const mi = monthIndex(sameMonth[1]);
    const d1 = Number(sameMonth[2]);
    const d2 = Number(sameMonth[3]);
    const yr = sameMonth[4] ? fullYear(Number(sameMonth[4])) : null;
    const from = yr !== null ? makeDay(yr, mi, d1) : resolveYearlessDay(mi, d1, ctx.today, ctx.prefer);
    if (!from) return null;
    const to = makeDay(from.getFullYear(), mi, d2);
    if (!to || to < from) return null;
    return { date: from, time: null, range: { from, to } };
  }

  // General two-part range: "dec 21 - jan 8", "mon - fri", "2026-12-21 - 2027-01-08", "dec 21 to jan 8"
  // Avoid splitting ISO dates like "2026-11-20" or numeric dates "20-11" or time ranges "3-4pm".
  const sepMatch = s.match(/^(.+?)\s+(?:[-–]|to)\s+(.+)$/) ?? s.match(/^([a-z]+(?:\s+\d{1,2})?)\s*[-–]\s*([a-z]+(?:\s+\d{1,2})?)$/);
  if (sepMatch && sepMatch[1] && sepMatch[2]) {
    const left = parseSingleWithBareBookingHour(sepMatch[1], ctx);
    if (left) {
      // End date resolves forward from `left.date` so "dec 21 - jan 8" rolls Jan 8 to next year!
      const right = parseSingleWithBareBookingHour(sepMatch[2], { ...ctx, today: left.date, prefer: "future" });
      if (right) {
        const from = left.date;
        let to = right.date;
        if (to < from) to = addDays(from, Math.max(0, diffDays(from, to)));
        return {
          date: from,
          time: left.time,
          endTime: right.time,
          range: { from, to },
          ambiguous: left.ambiguous ?? right.ambiguous,
          conflict: left.conflict ?? right.conflict,
        };
      }
    }
  }
  return null;
}

const PARTIAL_VOCAB = [
  "today",
  "tomorrow",
  "yesterday",
  "tonight",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
  "week",
  "weeks",
  "month",
  "months",
  "day",
  "days",
  "year",
  "years",
  "weekend",
  "noon",
  "midnight",
  "morning",
  "afternoon",
  "evening",
  "eom",
  "eow",
  "eoy",
  "ytd",
] as const;

function parseCoreNoPartial(
  text: string,
  ctx: { today: Date; clockTime: ClockTime; prefer: "future" | "past"; locale?: string; weekStartsOn: number },
): ParsedDateResult | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  return parseSingleWithBareBookingHour(trimmed, ctx) ?? parseRangeExpression(trimmed, ctx);
}

/**
 * Rich natural-language date/time/range parser.
 * Supports keywords, weekdays, relative offsets, boundaries, named/ordinal dates, bare booking hours, ranges,
 * `prefer: "future" | "past"`, partial-word completion (`partial: true`), ambiguity and weekday-conflict flags.
 */
export function parseDateExpression(text: string, o: ParseDateOptions = {}): ParsedDateResult | null {
  const clock = o.now ?? o.today ?? new Date();
  const today = zonedCalendarDay(clock, o.timeZone);
  const clockWall = o.timeZone ? wallTime(clock, o.timeZone) : { hour: clock.getHours(), minute: clock.getMinutes() };
  const weekStartsOn = o.weekStartsOn ?? localeWeekStartsOn(o.locale, 1);
  const ctx = {
    today,
    clockTime: { h: clockWall.hour, m: clockWall.minute },
    prefer: o.prefer ?? ("future" as const),
    locale: o.locale,
    weekStartsOn,
  };

  const direct = parseCoreNoPartial(text, ctx);
  if (direct) return direct;

  if (!o.partial) return null;

  // Partial-word completion on trailing alphabetic token (e.g. "next f" -> "next friday", "tom" -> "tomorrow").
  const trimmed = text.trim();
  const tailMatch = trimmed.match(/^(.*?)([a-z]+)$/i);
  if (!tailMatch || !tailMatch[2]) return null;
  const prefix = tailMatch[1] ?? "";
  const frag = tailMatch[2].toLowerCase();
  if (frag.length < 1) return null;

  const candidates = PARTIAL_VOCAB.filter((w) => w.startsWith(frag) && w.length > frag.length);
  if (candidates.length === 0) return null;

  let agreed: ParsedDateResult | null = null;
  let agreedSig = "";
  for (const word of candidates) {
    const res = parseCoreNoPartial(prefix + word, ctx);
    if (!res) continue;
    const sig = `${dayKey(res.date)}|${res.time ? `${res.time.h}:${res.time.m}` : ""}|${res.range?.to ? dayKey(res.range.to) : ""}`;
    if (!agreed) {
      agreed = res;
      agreedSig = sig;
    } else if (sig !== agreedSig) {
      // Completions disagree -> return null so UI holds last valid chip dimmed.
      return null;
    }
  }
  return agreed ? { ...agreed, completed: true } : null;
}

/**
 * Reads what someone typed. Returns the day (and a time when one was typed), or null.
 * Backwards-compatible wrapper over `parseDateExpression`.
 */
export function parseDateInput(text: string, o: ParseDateOptions = {}): ParsedDateResult | null {
  return parseDateExpression(text, o);
}

const SENTENCE_IGNORE_SINGLE = new Set(["may", "sun", "mar", "now", "second", "march", "q1", "q2", "q3", "q4"]);

/**
 * Locates the longest (then latest) date phrase inside a sentence.
 * Ignores single words that are only sometimes dates (may, sun, mar, now, second), bare quarters ("Q4 report"), and bare numbers.
 */
export function findDateInText(text: string, o: ParseDateOptions = {}): FoundDateInText | null {
  if (!text.trim()) return null;
  const tokens: { start: number; end: number; raw: string }[] = [];
  for (const mt of text.matchAll(/\S+/g)) {
    const start = mt.index ?? 0;
    tokens.push({ start, end: start + mt[0].length, raw: mt[0] });
  }
  if (tokens.length === 0) return null;

  const maxSpan = Math.min(6, tokens.length);
  const opts: ParseDateOptions = { ...o, partial: false };

  for (let span = maxSpan; span >= 1; span--) {
    let best: FoundDateInText | null = null;
    // Walk right-to-left so ties in length naturally prefer the latest phrase.
    for (let i = tokens.length - span; i >= 0; i--) {
      const first = tokens[i]!;
      const last = tokens[i + span - 1]!;
      let start = first.start;
      let end = last.end;
      // Trim surrounding punctuation cleanly without losing leading +/- signs.
      while (start < end && /^[("'[.,!?;:]$/.test(text[start] ?? "")) start++;
      while (end > start && /^[)"'.,!?;:]$/.test(text[end - 1] ?? "")) end--;
      if (end <= start) continue;

      const slice = text.slice(start, end);
      const lower = slice.toLowerCase();

      if (span === 1) {
        if (SENTENCE_IGNORE_SINGLE.has(lower)) continue;
        if (/^\d+$/.test(lower)) continue;
      }

      const parsed = parseDateExpression(slice, opts);
      if (!parsed) continue;

      const candidateLen = end - start;
      if (!best || candidateLen > best.length || (candidateLen === best.length && start > best.index)) {
        best = { ...parsed, index: start, length: candidateLen, text: slice };
      }
    }
    if (best) return best;
  }
  return null;
}

/** Puts a time on a day (or keeps the day's own when none is given). */
export const withTime = (d: Date, t: ClockTime | null | undefined) =>
  t ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), t.h, t.m) : d;

export interface FormatDateOptions {
  locale?: string;
  time?: boolean;
  weekday?: boolean;
  /** "numeric" (default, backwards compatible), "auto" (omit year when matching now's year), or "omit". */
  year?: "numeric" | "auto" | "omit";
  now?: Date;
  timeZone?: string;
}

/** "Fri, Nov 20, 2026", "Dec 24" (with year: "auto"), or with time "Fri, Nov 20, 2026, 3:00 PM", in the locale's own order. */
export function formatDate(d: Date | null | undefined, o: FormatDateOptions = {}): string {
  if (!d) return "";
  const ref = zonedCalendarDay(o.now ?? new Date(), o.timeZone);
  const targetYear = o.timeZone ? wallTime(d, o.timeZone).year : d.getFullYear();
  const showYear = o.year === "omit" ? false : o.year === "auto" ? targetYear !== ref.getFullYear() : true;
  return new Intl.DateTimeFormat(o.locale, {
    weekday: o.weekday === false ? undefined : "short",
    month: "short",
    day: "numeric",
    ...(showYear ? { year: "numeric" } : {}),
    ...(o.time ? { hour: "numeric", minute: "2-digit" } : {}),
    ...(o.timeZone ? { timeZone: o.timeZone } : {}),
  }).format(d);
}

/** Human relative hint for an echo chip: "today", "tomorrow", "yesterday", "in 9 days", "3 days ago", "in 2 weeks", etc. */
export function formatRelativeHint(d: Date, o: { now?: Date; locale?: string; timeZone?: string } = {}): string {
  const refDay = zonedCalendarDay(o.now ?? new Date(), o.timeZone);
  const targetDay = o.timeZone ? zonedCalendarDay(d, o.timeZone) : startOfDay(d);
  const days = diffDays(refDay, targetDay);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";

  const abs = Math.abs(days);
  const rtf = new Intl.RelativeTimeFormat(o.locale ?? "en-US", { numeric: "auto", style: "long" });
  if (abs < 14) return rtf.format(days, "day");
  if (abs < 56) return rtf.format(Math.round(days / 7), "week");
  if (abs < 365) return rtf.format(Math.round(days / 30), "month");
  return rtf.format(Math.round(days / 365), "year");
}

/** "HH:mm" for <input type="time">. */
export const timeValue = (d: Date | null | undefined) =>
  d ? `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : "";

/** Why a day can't be used, or null. */
export function dateProblem(
  d: Date,
  o: { min?: Date; max?: Date; isDateDisabled?: (d: Date) => boolean; locale?: string },
): string | null {
  if (o.min && startOfDay(d) < startOfDay(o.min)) return `Pick ${formatDate(o.min, { locale: o.locale, weekday: false })} or later`;
  if (o.max && startOfDay(d) > startOfDay(o.max)) return `Pick ${formatDate(o.max, { locale: o.locale, weekday: false })} or earlier`;
  if (o.isDateDisabled?.(d)) return "That day isn't available";
  return null;
}

/** Today, Tomorrow, Next Monday, In a week, In a month. */
export function defaultQuickPicks(today = new Date(), timeZone?: string): DateQuickPick[] {
  const t = zonedCalendarDay(today, timeZone);
  const toMonday = ((1 - t.getDay() + 7) % 7) || 7;
  return [
    { id: "today", label: "Today", date: t },
    { id: "tomorrow", label: "Tomorrow", date: addDays(t, 1) },
    { id: "next-monday", label: "Next Monday", date: addDays(t, toMonday) },
    { id: "week", label: "In a week", date: addDays(t, 7) },
    { id: "month", label: "In a month", date: addMonths(t, 1) },
  ];
}

export { sameDay };
