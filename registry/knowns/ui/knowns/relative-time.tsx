"use client";
/** @registry part-of="date-picker" */
/** Live relative timestamp with one shared singleton boundary timer across the page, visibility pausing, and SSR-safe hydration. Intl only. */

import { useEffect, useState } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { diffDays } from "./calendar/calendar-utils";
import { localZone, startOfZonedDay, zonedCalendarDay, zoneInfo } from "./calendar/calendar-zone";
import { formatDate } from "./date-picker-utils";

export interface RelativeTimeFormatOptions {
  now?: Date;
  locale?: string;
  timeZone?: string;
  /** Switch to an absolute date once the calendar-day distance reaches this many days (e.g. 7 for feeds). */
  absoluteAfterDays?: number;
}

const MIN_MS = 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const MAX_TIMEOUT_MS = 2_147_483_647;

function toDate(value: Date | number | string): Date {
  return value instanceof Date ? value : new Date(value);
}

/**
 * Formats `value` relative to `now`:
 * - Under 1 min: "now"
 * - Under 1 hr: minutes ("4 min ago", "in 12 min")
 * - Under 1 day: hours ("3 hr ago", "in 5 hr")
 * - Calendar days ("yesterday", "tomorrow", "in 9 days"), weeks under 8, months under 12, years
 * - Absolute date with smart year once `|days| >= absoluteAfterDays`
 */
export function formatRelativeTime(value: Date | number | string, opts: RelativeTimeFormatOptions = {}): string {
  const target = toDate(value);
  if (Number.isNaN(target.getTime())) return "";
  const now = opts.now ?? new Date();
  const tz = opts.timeZone;
  const locale = opts.locale ?? "en-US";

  const refDay = zonedCalendarDay(now, tz);
  const targetDay = zonedCalendarDay(target, tz);
  const days = diffDays(refDay, targetDay);

  if (opts.absoluteAfterDays !== undefined && Math.abs(days) >= opts.absoluteAfterDays) {
    return formatDate(target, { locale, weekday: false, year: "auto", now, timeZone: tz });
  }

  const diffMs = target.getTime() - now.getTime();
  const absMs = Math.abs(diffMs);
  const sign = diffMs < 0 ? -1 : 1;

  if (absMs < MIN_MS) return "now";

  if (absMs < HOUR_MS) {
    const mins = Math.max(1, Math.floor(absMs / MIN_MS));
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "always", style: "short" });
    return rtf.format(sign * mins, "minute").replace(/\./g, "");
  }

  if (absMs < DAY_MS) {
    const hrs = Math.max(1, Math.floor(absMs / HOUR_MS));
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "always", style: "short" });
    return rtf.format(sign * hrs, "hour").replace(/\./g, "");
  }

  const absDays = Math.abs(days);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "long" });
  if (absDays === 0) return "today";
  if (absDays < 14) return rtf.format(days, "day");
  if (absDays < 56) return rtf.format(Math.round(days / 7), "week");
  const months = Math.round(days / 30);
  if (Math.abs(months) < 12) return rtf.format(months === 0 ? (days < 0 ? -1 : 1) : months, "month");
  return rtf.format(Math.round(days / 365), "year");
}

/**
 * Exact delay (in ms) until `formatRelativeTime(target, opts)` can next change, or `null` when it is already
 * past `absoluteAfterDays` (static).
 */
export function nextRelativeTickMs(value: Date | number | string, opts: RelativeTimeFormatOptions = {}): number | null {
  const target = toDate(value);
  if (Number.isNaN(target.getTime())) return null;
  const now = opts.now ?? new Date();
  const tz = opts.timeZone;
  const refDay = zonedCalendarDay(now, tz);
  const targetDay = zonedCalendarDay(target, tz);
  const days = diffDays(refDay, targetDay);

  if (opts.absoluteAfterDays !== undefined && days <= -opts.absoluteAfterDays) return null;

  const diffMs = target.getTime() - now.getTime();
  const absMs = Math.abs(diffMs);

  // Under 1 minute: boundary is when |diffMs| reaches 60_000 (past) or crosses 0 (future).
  if (absMs < MIN_MS) {
    if (diffMs <= 0) return Math.max(250, MIN_MS - absMs);
    return Math.max(250, diffMs);
  }

  // Under 1 hour: fire at the exact next minute boundary.
  if (absMs < HOUR_MS) {
    const rem = absMs % MIN_MS;
    if (diffMs < 0) return Math.max(250, MIN_MS - rem);
    return Math.max(250, rem || MIN_MS);
  }

  // Under 1 day: fire at the exact next hour boundary.
  if (absMs < DAY_MS) {
    const rem = absMs % HOUR_MS;
    if (diffMs < 0) return Math.max(250, HOUR_MS - rem);
    return Math.max(250, rem || HOUR_MS);
  }

  // Day+ granularity: next midnight in target zone (or local midnight).
  const tomorrow = new Date(refDay.getFullYear(), refDay.getMonth(), refDay.getDate() + 1);
  const nextMidnightMs = tz
    ? startOfZonedDay(now.getTime() + DAY_MS, tz).getTime()
    : tomorrow.getTime();
  return Math.max(1000, Math.min(MAX_TIMEOUT_MS, nextMidnightMs - now.getTime()));
}

/** Full absolute timestamp with zone label for the `<time title>` tooltip. */
export function formatAbsoluteTooltip(value: Date | number | string, locale?: string, timeZone?: string): string {
  const d = toDate(value);
  if (Number.isNaN(d.getTime())) return "";
  const tz = timeZone ?? localZone();
  const formatted = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: tz,
  }).format(d);
  const zi = zoneInfo(tz, d, locale);
  return `${formatted} · ${zi.label}`;
}

/* ── Shared singleton boundary scheduler ── */

interface Subscriber {
  nextAt: number;
  notify: () => void;
}

const subscribers = new Set<Subscriber>();
let sharedTimer: ReturnType<typeof setTimeout> | null = null;
let visibilityBound = false;

function clearSharedTimer() {
  if (sharedTimer !== null) {
    clearTimeout(sharedTimer);
    sharedTimer = null;
  }
}

function isHidden(): boolean {
  return typeof document !== "undefined" && document.hidden;
}

function scheduleShared() {
  clearSharedTimer();
  if (subscribers.size === 0 || isHidden()) return;
  const now = Date.now();
  let earliest = Infinity;
  for (const sub of subscribers) {
    if (sub.nextAt < earliest) earliest = sub.nextAt;
  }
  if (!Number.isFinite(earliest)) return;
  const delay = Math.max(250, Math.min(MAX_TIMEOUT_MS, earliest - now));
  sharedTimer = setTimeout(() => {
    sharedTimer = null;
    flushDue();
  }, delay);
}

function flushDue() {
  if (isHidden()) return;
  const now = Date.now();
  const due: Subscriber[] = [];
  for (const sub of subscribers) {
    if (sub.nextAt <= now + 50) due.push(sub);
  }
  for (const sub of due) sub.notify();
  scheduleShared();
}

function onVisibilityChange() {
  if (isHidden()) {
    clearSharedTimer();
  } else {
    flushDue();
  }
}

function bindVisibility() {
  if (visibilityBound || typeof document === "undefined") return;
  document.addEventListener("visibilitychange", onVisibilityChange);
  visibilityBound = true;
}

function unbindVisibility() {
  if (!visibilityBound || typeof document === "undefined") return;
  document.removeEventListener("visibilitychange", onVisibilityChange);
  visibilityBound = false;
}

function subscribeRelativeTick(sub: Subscriber) {
  subscribers.add(sub);
  bindVisibility();
  scheduleShared();
  return () => {
    subscribers.delete(sub);
    if (subscribers.size === 0) {
      clearSharedTimer();
      unbindVisibility();
    } else {
      scheduleShared();
    }
  };
}

/** Inspection helper for tests: active subscriber count and whether the single shared timer is armed. */
export function _relativeTimeSchedulerState(): { subscribers: number; hasTimer: boolean } {
  return { subscribers: subscribers.size, hasTimer: sharedTimer !== null };
}

/* ── Component ── */

export interface RelativeTimeProps {
  /** Instant to display (Date, epoch ms, or ISO string). */
  date: Date | number | string;
  /** Optional fixed reference clock (disables live auto-ticks when supplied). */
  now?: Date;
  locale?: string;
  timeZone?: string;
  /** Switch to an absolute date once calendar-day distance reaches this many days (e.g. 7). */
  absoluteAfterDays?: number;
  className?: string;
}

/**
 * Live `<time>` element showing a relative timestamp backed by ONE shared page-wide boundary timer.
 * Pauses while the tab is hidden, catches up on return, and updates in place with zero animation on auto-ticks.
 */
export function RelativeTime({ date, now, locale, timeZone, absoluteAfterDays, className }: RelativeTimeProps) {
  const target = toDate(date);
  const targetMs = target.getTime();
  const [, setTick] = useState(0);

  useEffect(() => {
    if (now !== undefined || Number.isNaN(targetMs)) return;
    const computeNextAt = () => {
      const delay = nextRelativeTickMs(targetMs, { now: new Date(), locale, timeZone, absoluteAfterDays });
      return delay === null ? Infinity : Date.now() + delay;
    };
    const sub: Subscriber = {
      nextAt: computeNextAt(),
      notify: () => {
        sub.nextAt = computeNextAt();
        setTick((t) => t + 1);
      },
    };
    return subscribeRelativeTick(sub);
  }, [targetMs, now, locale, timeZone, absoluteAfterDays]);

  if (Number.isNaN(targetMs)) return null;

  const refNow = now ?? new Date();
  const label = formatRelativeTime(target, { now: refNow, locale, timeZone, absoluteAfterDays });
  const title = formatAbsoluteTooltip(target, locale, timeZone);

  return (
    <time dateTime={target.toISOString()} title={title} suppressHydrationWarning className={cn("tabular-nums", className)}>
      {label}
    </time>
  );
}

export default RelativeTime;
