"use client";
/** @registry name="date-range-picker" type="ui" title="Date range picker" description="Range or single date in a popover: fixed 6-week one or two month calendar with flicker-free drag across months, inclusive presets synced with aria-pressed, live summary footer with day count and timezone label, optional timezone switcher with +1 day shift, and ZonedDateTime. Intl only." */

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { EASE, MOTION } from "@/registry/knowns/lib/knowns/motion-utils";
import { Popover } from "./popover";
import { SURFACE } from "./field-class";
import { Calendar } from "./calendar/calendar";
import {
  addDays,
  addMonths,
  clampDay,
  inclusiveDays,
  outOfBounds,
  quarterStart,
  sameDay,
  startOfMonth,
  type DateRange,
} from "./calendar/calendar-utils";
import { dayShiftInZone, localZone, wallTime, zonedCalendarDay, zoneInfo, zoneOffset } from "./calendar/calendar-zone";

/* The calendar grid and the date helpers live in ./calendar; they are re-exported here so imports of this file keep working. */
export { Calendar, type CalendarProps } from "./calendar/calendar";
export {
  addDays,
  addMonths,
  clampDay,
  compareDay,
  dayKey,
  diffDays,
  endOfMonth,
  endOfWeek,
  inRange,
  inclusiveDays,
  localeWeekStartsOn,
  monthDays,
  monthDelta,
  moveFocus,
  outOfBounds,
  pickDay,
  quarterStart,
  sameDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
  weekdayNames,
  type DateRange,
} from "./calendar/calendar-utils";
export {
  addZonedDays,
  addZonedMonths,
  dayShiftInZone,
  fromPlainDay,
  localZone,
  parsePlainDay,
  plainDay,
  wall,
  zoneInfo,
  type ZoneLabelParts,
} from "./calendar/calendar-zone";

const prefersReduced = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface DatePreset {
  id: string;
  label: string;
  range: DateRange;
}

export interface FormatRangeOptions {
  locale?: string;
  /** "numeric" (default, backwards compatible) or "auto" (omit year when both endpoints match now's year). */
  year?: "numeric" | "auto";
  now?: Date;
  timeZone?: string;
}

/** Common inclusive ranges ending today in `timeZone` (or local zone). */
export function defaultPresets(today = new Date(), timeZone?: string): DatePreset[] {
  const t = zonedCalendarDay(today, timeZone);
  const som = startOfMonth(t);
  const lastMonthStart = addMonths(som, -1);
  return [
    { id: "today", label: "Today", range: { from: t, to: t } },
    { id: "yesterday", label: "Yesterday", range: { from: addDays(t, -1), to: addDays(t, -1) } },
    { id: "7d", label: "Last 7 days", range: { from: addDays(t, -6), to: t } },
    { id: "30d", label: "Last 30 days", range: { from: addDays(t, -29), to: t } },
    { id: "month", label: "This month", range: { from: som, to: t } },
    { id: "last-month", label: "Last month", range: { from: lastMonthStart, to: addDays(som, -1) } },
    { id: "quarter", label: "This quarter", range: { from: quarterStart(t), to: t } },
    { id: "year", label: "This year", range: { from: new Date(t.getFullYear(), 0, 1), to: t } },
  ];
}

/**
 * Formats a date range via `Intl.DateTimeFormat#formatRange` ("Mar 4 – 9, 2026", "Dec 3 – 9", "Dec 21, 2026 – Jan 8, 2027").
 * Accepts either a BCP 47 locale string (backwards compatible) or a `FormatRangeOptions` object.
 */
export function formatRange(range: DateRange | null | undefined, localeOrOpts?: string | FormatRangeOptions): string {
  if (!range) return "";
  const opts: FormatRangeOptions = typeof localeOrOpts === "string" ? { locale: localeOrOpts } : (localeOrOpts ?? {});
  const ref = zonedCalendarDay(opts.now ?? new Date(), opts.timeZone);
  const end = range.to ?? range.from;
  const fromYear = opts.timeZone ? wallTime(range.from, opts.timeZone).year : range.from.getFullYear();
  const endYear = opts.timeZone ? wallTime(end, opts.timeZone).year : end.getFullYear();
  const showYear = opts.year === "auto" ? fromYear !== ref.getFullYear() || endYear !== ref.getFullYear() : true;

  const fmt = new Intl.DateTimeFormat(opts.locale, {
    month: "short",
    day: "numeric",
    ...(showYear ? { year: "numeric" } : {}),
    ...(opts.timeZone ? { timeZone: opts.timeZone } : {}),
  });
  if (!range.to || sameDay(range.from, range.to)) return fmt.format(range.from);
  const f = fmt as Intl.DateTimeFormat & { formatRange?: (a: Date, b: Date) => string };
  return f.formatRange ? f.formatRange(range.from, range.to) : `${fmt.format(range.from)} \u2013 ${fmt.format(range.to)}`;
}

/** Same range (by day)? */
export const sameRange = (a?: DateRange | null, b?: DateRange | null) =>
  (!a && !b) || (!!a && !!b && sameDay(a.from, b.from) && (sameDay(a.to, b.to) || (!a.to && !b.to)));

/* ── ZonedDateTime (timezone switcher with directional slide + "+1 day" / "−1 day" marker) ── */

export interface ZonedDateTimeProps {
  /** Instant to display across timezones. */
  date: Date;
  /** List of IANA timezones to switch between. */
  zones: string[];
  /** Controlled active timezone. */
  value?: string;
  /** Uncontrolled initial timezone (defaults to zones[0] or localZone). */
  defaultValue?: string;
  /** Reference timezone for computing "+1 day" / "−1 day" shift (defaults to zones[0]). */
  baseZone?: string;
  onValueChange?: (timeZone: string) => void;
  locale?: string;
  className?: string;
}

/**
 * Timezone switcher that slides date, time, and zone name in place (later slides up, earlier slides down)
 * and fades in a "+1 day" or "−1 day" marker when the calendar day shifts.
 */
export function ZonedDateTime({
  date,
  zones,
  value: valueProp,
  defaultValue,
  baseZone,
  onValueChange,
  locale,
  className,
}: ZonedDateTimeProps) {
  const fallbackZone = zones[0] ?? localZone();
  const [ownZone, setOwnZone] = useState(defaultValue ?? fallbackZone);
  const activeZone = valueProp ?? ownZone;
  const refZone = baseZone ?? fallbackZone;

  const slotRef = useRef<HTMLDivElement>(null);
  const prevOffsetRef = useRef<number>(zoneOffset(date, activeZone));
  const prevZoneRef = useRef<string>(activeZone);

  useLayoutEffect(() => {
    const el = slotRef.current;
    const prevZone = prevZoneRef.current;
    const prevOff = prevOffsetRef.current;
    const nextOff = zoneOffset(date, activeZone);
    prevZoneRef.current = activeZone;
    prevOffsetRef.current = nextOff;

    if (!el || prevZone === activeZone || prefersReduced()) return;
    // Later offset slides up (from +8px), earlier offset slides down (from -8px).
    const dir = nextOff >= prevOff ? 1 : -1;
    el.animate?.(
      [
        { opacity: 0, transform: `translateY(${dir * 8}px)` },
        { opacity: 1, transform: "none" },
      ],
      { duration: MOTION.slow, easing: EASE.inOut },
    );
  }, [activeZone, date]);

  const setZone = (tz: string) => {
    if (valueProp === undefined) setOwnZone(tz);
    if (tz !== activeZone) onValueChange?.(tz);
  };

  const dateText = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: activeZone,
  }).format(date);
  const timeText = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: activeZone,
  }).format(date);
  const zi = zoneInfo(activeZone, date, locale);
  const shift = dayShiftInZone(date, refZone, activeZone);
  const shiftLabel = shift > 0 ? `+${shift} day${shift === 1 ? "" : "s"}` : shift < 0 ? `\u2212${Math.abs(shift)} day${Math.abs(shift) === 1 ? "" : "s"}` : null;

  return (
    <div className={cn("flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div ref={slotRef} data-zoned-readout="" className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
          <span className="text-[14px] font-semibold text-foreground">{timeText}</span>
          <span className="text-[13px] text-muted-foreground">{dateText}</span>
          <span className="text-[12px] text-muted-foreground">{zi.label}</span>
        </div>
        {shiftLabel && (
          <span
            data-day-shift={shift}
            className="rounded-md border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[11.5px] font-medium tabular-nums text-amber-700 transition-opacity duration-(--kn-dur) ease-(--kn-ease-out) dark:text-amber-400"
          >
            {shiftLabel}
          </span>
        )}
      </div>
      <div role="group" aria-label="Time zones" className="flex flex-wrap gap-1">
        {zones.map((tz) => {
          const info = zoneInfo(tz, date, locale);
          const on = tz === activeZone;
          return (
            <button
              key={tz}
              type="button"
              aria-pressed={on}
              onClick={() => setZone(tz)}
              className={cn(
                "cursor-pointer rounded-lg px-2.5 py-1 text-[12px] transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97] motion-reduce:transform-none",
                on
                  ? "bg-primary font-medium text-primary-foreground"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground",
                focusRing,
              )}
            >
              {info.city}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ── DateRangePicker ── */

function useWide() {
  const [wide, setWide] = useState(() => typeof matchMedia !== "undefined" && matchMedia("(min-width: 640px)").matches);
  useEffect(() => {
    if (typeof matchMedia === "undefined") return;
    const mq = matchMedia("(min-width: 640px)");
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

const CalIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
    <rect x="2.25" y="3" width="11.5" height="10.75" rx="2.25" />
    <path d="M2.25 6.5h11.5M5.5 1.75v2.5M10.5 1.75v2.5" />
  </svg>
);

const TRIGGER_SIZE = {
  sm: "h-7 gap-1.5 rounded-[8px] px-2.5 text-[12.5px] [&_svg]:size-3.5 pointer-coarse:h-9",
  md: "h-8 gap-2 rounded-[9px] px-3 text-[13.5px] [&_svg]:size-4 pointer-coarse:h-10",
  lg: "h-9 gap-2 rounded-[10px] px-3.5 text-sm [&_svg]:size-[17px] pointer-coarse:h-11",
};

export interface DateRangePickerProps {
  /** "range" (default) or "single": one day, kept in `value.from`. */
  mode?: "range" | "single";
  value?: DateRange | null;
  defaultValue?: DateRange | null;
  /** Called with a complete range (or a day in single mode), or null when cleared. */
  onValueChange?: (value: DateRange | null) => void;
  min?: Date;
  max?: Date;
  isDateDisabled?: (d: Date) => boolean;
  /** Quick ranges beside the calendar. true = Today, Yesterday, Last 7/30 days, This/Last month, This quarter, This year. Default true in range mode. */
  presets?: boolean | DatePreset[];
  /** Months side by side. Default: 2 from 640px wide, 1 below. */
  months?: 1 | 2;
  weekStartsOn?: number;
  /** BCP 47 locale for month and day names; default the browser's. */
  locale?: string;
  /** Injectable clock for today mark, presets, and smart year formatting. */
  now?: Date;
  /** Active IANA timezone (defaults to localZone). */
  timeZone?: string;
  /** Optional list of IANA timezones to show a live timezone switcher inside the popover. */
  zones?: string[];
  onTimeZoneChange?: (timeZone: string) => void;
  /** Year display in the trigger/footer: "numeric" (default) or "auto". */
  year?: "numeric" | "auto";
  placeholder?: string;
  /** Shows a Clear button in the panel. Default true. */
  clearable?: boolean;
  size?: "sm" | "md" | "lg";
  invalid?: boolean;
  disabled?: boolean;
  align?: "start" | "center" | "end";
  /** id of the trigger, for a Field label. */
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  "aria-required"?: boolean;
}

/** A field-style button that opens one or two months with presets, drag-across-months, live summary footer, and optional timezone switcher. Intl only. */
export function DateRangePicker({
  mode = "range",
  value: valueProp,
  defaultValue = null,
  onValueChange,
  min,
  max,
  isDateDisabled,
  presets,
  months: monthsProp,
  weekStartsOn = 1,
  locale,
  now,
  timeZone: timeZoneProp,
  zones,
  onTimeZoneChange,
  year = "numeric",
  placeholder,
  clearable = true,
  size = "md",
  invalid,
  disabled,
  align = "start",
  id,
  className,
  "aria-label": label,
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
  "aria-required": required,
}: DateRangePickerProps) {
  const [own, setOwn] = useState<DateRange | null>(defaultValue);
  const committed = valueProp !== undefined ? valueProp : own;
  const [draft, setDraft] = useState<DateRange | null>(committed);
  const [preview, setPreview] = useState<DateRange | null>(null);
  const [open, setOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [ownZone, setOwnZone] = useState(() => timeZoneProp ?? zones?.[0] ?? localZone());
  const activeZone = timeZoneProp ?? ownZone;

  const wide = useWide();
  const months = monthsProp ?? (wide && mode === "range" ? 2 : 1);
  const refNow = now ?? new Date();
  const list: DatePreset[] = useMemo(
    () =>
      presets === false || (presets === undefined && mode === "single")
        ? []
        : Array.isArray(presets)
          ? presets
          : defaultPresets(refNow, activeZone),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [presets, mode, now?.getTime(), activeZone],
  );
  const bad = invalid || ariaInvalid;
  const valueId = useId();

  const commit = (v: DateRange | null) => {
    if (valueProp === undefined) setOwn(v);
    if (!sameRange(v, committed)) onValueChange?.(v);
    if (v) {
      const days = inclusiveDays(v);
      const formatted = formatRange(v, { locale, year: "auto", now: refNow });
      setAnnouncement(mode === "single" ? formatted : `${formatted}, ${days} ${days === 1 ? "day" : "days"}`);
    } else if (committed) {
      setAnnouncement("Date range cleared");
    }
  };

  const openChange = (o: boolean) => {
    setOpen(o);
    setDraft(committed);
    setPreview(null);
  };

  const handleZoneChange = (tz: string) => {
    if (timeZoneProp === undefined) setOwnZone(tz);
    onTimeZoneChange?.(tz);
  };

  const text = formatRange(committed, { locale, year, now: refNow });
  const placeholderText = placeholder ?? (mode === "single" ? "Pick a date" : "Pick a date range");
  const liveRange = preview ?? draft;
  const activePreset = list.find((p) => sameRange(p.range, liveRange));
  const tzInfo = zoneInfo(activeZone, refNow, locale);
  const isPreviewState = !!preview || (mode === "range" && !!draft && !draft.to);

  const summaryRange = preview ?? draft;
  const summaryDays = summaryRange && (summaryRange.to || mode === "single") ? inclusiveDays(summaryRange) : null;
  const summaryText = summaryRange
    ? summaryRange.to || mode === "single"
      ? `${formatRange(summaryRange, { locale, year: "auto", now: refNow })}${mode === "range" && summaryDays ? ` · ${summaryDays} ${summaryDays === 1 ? "day" : "days"}` : ""}`
      : `${formatRange(summaryRange, { locale, year: "auto", now: refNow })} \u2013 pick an end date`
    : "No date selected";

  const trigger = (
    // The trigger stands in for the field, so it carries the field's invalid and required state; screen readers announce both on a button.
    // eslint-disable-next-line jsx-a11y/role-supports-aria-props -- see above
    <button
      type="button"
      id={id}
      disabled={disabled}
      aria-label={label ? `${label}${text ? `: ${text}` : ""}` : undefined}
      aria-describedby={label ? describedBy : [valueId, describedBy].filter(Boolean).join(" ")}
      aria-invalid={bad || undefined}
      aria-required={required || undefined}
      className={cn(
        "flex w-full min-w-0 cursor-pointer items-center text-left outline-none",
        SURFACE,
        "focus-visible:shadow-[0_0_0_1px_color-mix(in_srgb,var(--ring)_80%,transparent),0_0_0_4px_color-mix(in_srgb,var(--ring)_22%,transparent)]",
        "aria-expanded:shadow-[0_0_0_1px_color-mix(in_srgb,var(--ring)_80%,transparent),0_0_0_4px_color-mix(in_srgb,var(--ring)_22%,transparent)]",
        "aria-invalid:shadow-[0_0_0_1px_rgb(239_68_68/0.6),0_0_0_4px_rgb(239_68_68/0.12)]",
        "disabled:cursor-not-allowed disabled:opacity-50",
        TRIGGER_SIZE[size],
        className,
      )}
    >
      <span className="grid flex-none text-muted-foreground">
        <CalIcon />
      </span>
      <span id={valueId} className={cn("min-w-0 flex-1 truncate tabular-nums", !text && "text-muted-foreground")}>
        {text || placeholderText}
      </span>
    </button>
  );

  return (
    <>
      <Popover
        trigger={trigger}
        open={open}
        onOpenChange={openChange}
        align={align}
        aria-label={mode === "single" ? "Choose a date" : "Choose a date range"}
        className="max-w-[calc(100vw-16px)] p-0"
      >
        <div className="flex flex-col sm:flex-row">
          {list.length > 0 && (
            <ul
              aria-label="Presets"
              className="flex gap-1 overflow-x-auto border-b p-2 [scrollbar-width:none] sm:w-36 sm:flex-col sm:overflow-visible sm:border-b-0 sm:border-r"
            >
              {list.map((p) => {
                const off = outOfBounds(p.range.from, min, max) && outOfBounds(p.range.to ?? p.range.from, min, max);
                const on = p === activePreset;
                return (
                  <li key={p.id} className="flex-none">
                    <button
                      type="button"
                      disabled={off}
                      aria-pressed={on}
                      onClick={() => {
                        const r = { from: clampDay(p.range.from, min, max), to: clampDay(p.range.to ?? p.range.from, min, max) };
                        setDraft(r);
                        setPreview(null);
                        commit(r);
                        setOpen(false);
                      }}
                      className={cn(
                        "w-full cursor-pointer whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-left text-[13px] text-muted-foreground transition-colors ease-(--kn-ease-out) duration-(--kn-dur-fast) hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40",
                        on && "bg-muted font-medium text-foreground",
                        focusRing,
                      )}
                    >
                      {p.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex flex-col">
            <Calendar
              className="p-3"
              value={draft}
              onValueChange={setDraft}
              onPreviewChange={setPreview}
              onCancelPreview={() => {
                setDraft(committed);
                setPreview(null);
              }}
              onComplete={(r) => {
                setPreview(null);
                commit(r);
                setOpen(false);
              }}
              mode={mode}
              months={months}
              min={min}
              max={max}
              isDateDisabled={isDateDisabled}
              weekStartsOn={weekStartsOn}
              locale={locale}
              now={now}
              timeZone={activeZone}
              autoFocus
            />
            {zones && zones.length > 0 && (
              <div className="border-t px-3 py-2">
                <ZonedDateTime
                  date={refNow}
                  zones={zones}
                  value={activeZone}
                  onValueChange={handleZoneChange}
                  locale={locale}
                  className="border-0 bg-transparent p-0"
                />
              </div>
            )}
            <PickerFooter
              text={summaryText}
              zoneText={tzInfo.label}
              previewing={isPreviewState}
              onClear={
                clearable && (committed || draft)
                  ? () => {
                      setDraft(null);
                      setPreview(null);
                      commit(null);
                    }
                  : undefined
              }
            />
          </div>
        </div>
      </Popover>
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </>
  );
}

function PickerFooter({
  text,
  zoneText,
  previewing,
  onClear,
}: {
  text: string;
  zoneText: string;
  previewing: boolean;
  onClear?: () => void;
}) {
  const textRef = useRef<HTMLSpanElement>(null);
  const prevCommittedRef = useRef<string>(text);

  useLayoutEffect(() => {
    const el = textRef.current;
    if (previewing) return;
    const prev = prevCommittedRef.current;
    prevCommittedRef.current = text;
    if (!el || prev === text || prefersReduced()) return;
    el.animate?.(
      [
        { opacity: 0, transform: "translateY(6px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: MOTION.slow, easing: EASE.inOut },
    );
  }, [text, previewing]);

  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t px-3 py-2">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] tabular-nums">
        <span
          ref={textRef}
          data-summary-state={previewing ? "preview" : "committed"}
          className={cn(
            "inline-block truncate transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)",
            previewing ? "text-muted-foreground" : "font-medium text-foreground",
          )}
        >
          {text}
        </span>
        <span className="truncate text-[11.5px] text-muted-foreground" data-zone-label="">
          {zoneText}
        </span>
      </div>
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          className={cn(
            "flex-none cursor-pointer rounded-[6px] px-1.5 py-0.5 text-[12.5px] font-medium text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground",
            focusRing,
          )}
        >
          Clear
        </button>
      )}
    </div>
  );
}
