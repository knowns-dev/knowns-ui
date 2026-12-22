"use client";
/** @registry name="date-picker" type="ui" title="Date picker" description="One date, optionally with a time: a typeable field with natural-language parsing, partial completion, ambiguity warnings, in-sentence highlight mode, live echo chip, keyboard stepping, calendar popover, and RelativeTime. Intl only." */

/**
 * Date Picker: one date (optionally with a time). Three shapes:
 * - "field" (default): a text field you can type into ("2026-11-20", "03/04", "Nov 20", "tomorrow",
 *   "next fri 3pm", "eom", "in 2 weeks", "+3d", or full sentences with `inText`). Shows a live animated
 *   echo chip without flickering errors while typing; a calendar button opens quick picks and a month grid.
 * - "button": a field-style button that opens the same panel.
 * - "inline": the panel itself, for a sidebar or a scheduling step.
 * Intl only, no date library. Reuses Calendar from Date Range Picker.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { EASE, MOTION } from "@/registry/knowns/lib/knowns/motion-utils";
import { SURFACE } from "./field-class";
import { Popover } from "./popover";
import { Calendar } from "./calendar/calendar";
import { addDays, clampDay, outOfBounds, sameDay, startOfDay } from "./calendar/calendar-utils";
import { zonedCalendarDay } from "./calendar/calendar-zone";
import {
  dateProblem,
  defaultQuickPicks,
  findDateInText,
  formatDate,
  formatRelativeHint,
  parseDateExpression,
  timeValue,
  withTime,
  type DateQuickPick,
  type FoundDateInText,
  type ParsedDateResult,
} from "./date-picker-utils";

export {
  dateOrder,
  dateProblem,
  defaultQuickPicks,
  findDateInText,
  formatDate,
  formatRelativeHint,
  parseDateExpression,
  parseDateInput,
  parseTime,
  resolveBookingHour,
  timeValue,
  withTime,
} from "./date-picker-utils";
export type {
  AmbiguousDateReading,
  ClockTime,
  DateQuickPick,
  FormatDateOptions,
  FoundDateInText,
  ParseDateOptions,
  ParsedDateResult,
  WeekdayConflict,
} from "./date-picker-utils";
export {
  RelativeTime,
  formatAbsoluteTooltip,
  formatRelativeTime,
  nextRelativeTickMs,
  type RelativeTimeFormatOptions,
  type RelativeTimeProps,
} from "./relative-time";

/* ── Pieces ── */

const IDLE_HINT_MS = 700;
const IDLE_HINT_TEXT = 'Try "tomorrow 3pm", "next fri" or "dec 24"';

const prefersReduced = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const CalIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" className="size-4">
    <rect x="2.25" y="3" width="11.5" height="10.75" rx="2.25" />
    <path d="M2.25 6.5h11.5M5.5 1.75v2.5M10.5 1.75v2.5" />
  </svg>
);

const FIELD_SIZE = {
  sm: "h-7 gap-2 rounded-[8px] pl-3 pr-1 text-[12.5px] pointer-coarse:h-9",
  md: "h-8 gap-2 rounded-[9px] pl-3 pr-1 text-[13.5px] pointer-coarse:h-10",
  lg: "h-9 gap-2 rounded-[10px] pl-3.5 pr-1 text-sm pointer-coarse:h-11",
};

const frame = cn(
  "flex w-full min-w-0 items-center",
  SURFACE,
  "focus-within:shadow-[0_0_0_1px_color-mix(in_srgb,var(--ring)_80%,transparent),0_0_0_4px_color-mix(in_srgb,var(--ring)_22%,transparent)]",
  "has-[[aria-invalid=true]]:shadow-[0_0_0_1px_rgb(239_68_68/0.6),0_0_0_4px_rgb(239_68_68/0.12)]",
  "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50",
);

type ChipState = "idle" | "valid" | "pending" | "ambiguous" | "conflict" | "hint" | "error";

interface EchoChipProps {
  id: string;
  text: string;
  state: ChipState;
  dir: 1 | -1;
  pill?: boolean;
  className?: string;
}

/**
 * Live Echo Chip: slides its label vertically and eases its width via WAAPI (instant under reduced motion).
 */
function EchoChip({ id, text, state, dir, pill = false, className }: EchoChipProps) {
  const outerRef = useRef<HTMLSpanElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);
  const prevWidthRef = useRef<number | null>(null);
  const prevTextRef = useRef<string>(text);

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    const prevText = prevTextRef.current;
    prevTextRef.current = text;
    if (!outer) return;

    const nextWidth = outer.getBoundingClientRect().width;
    const prevWidth = prevWidthRef.current;
    prevWidthRef.current = nextWidth;

    if (prevText === text || !text || prefersReduced()) return;

    if (prevWidth !== null && prevWidth > 0 && nextWidth > 0 && Math.abs(nextWidth - prevWidth) > 1) {
      outer.animate?.(
        [{ width: `${prevWidth}px` }, { width: `${nextWidth}px` }],
        { duration: MOTION.slow, easing: EASE.inOut },
      );
    }
    if (inner) {
      inner.animate?.(
        [
          { opacity: 0, transform: `translateY(${dir * 7}px)` },
          { opacity: 1, transform: "none" },
        ],
        { duration: MOTION.slow, easing: EASE.inOut },
      );
    }
  }, [text, dir]);

  const toneClass =
    state === "error"
      ? "text-destructive"
      : state === "ambiguous" || state === "conflict"
        ? "text-amber-600 dark:text-amber-400"
        : state === "pending"
          ? "text-muted-foreground opacity-55"
          : "text-muted-foreground";

  const pillSurface =
    pill && text
      ? state === "error"
        ? "border border-destructive/25 bg-destructive/8 px-2 py-0.5"
        : state === "ambiguous" || state === "conflict"
          ? "border border-amber-500/30 bg-amber-500/10 px-2 py-0.5"
          : "border border-border/80 bg-muted/60 px-2 py-0.5"
      : "";

  return (
    <span
      ref={outerRef}
      id={id}
      data-state={state}
      className={cn(
        "inline-flex flex-none items-center overflow-hidden rounded-md text-[12.5px] tabular-nums transition-[opacity,color] duration-(--kn-dur) ease-(--kn-ease-out)",
        pill ? "max-w-full" : "max-w-[52%]",
        toneClass,
        pillSurface,
        className,
      )}
    >
      <span ref={innerRef} className="inline-block truncate">
        {text}
      </span>
    </span>
  );
}

interface PanelProps {
  value: Date | null;
  onPick: (d: Date) => void;
  onClear?: () => void;
  fill?: boolean;
  picks: DateQuickPick[];
  time: boolean;
  minuteStep: number;
  min?: Date;
  max?: Date;
  isDateDisabled?: (d: Date) => boolean;
  weekStartsOn: number;
  locale?: string;
  now?: Date;
  timeZone?: string;
  autoFocus?: boolean;
  onTime: (t: { h: number; m: number }) => void;
}

function Panel({
  value,
  onPick,
  onClear,
  picks,
  time,
  minuteStep,
  min,
  max,
  isDateDisabled,
  weekStartsOn,
  locale,
  now,
  timeZone,
  autoFocus,
  onTime,
  fill,
}: PanelProps) {
  const timeId = useId();
  const blocked = (d: Date) => outOfBounds(d, min, max) || !!isDateDisabled?.(d);
  const keepTime = (d: Date) => (time && value ? withTime(d, { h: value.getHours(), m: value.getMinutes() }) : d);
  return (
    <div className={cn("flex flex-col sm:flex-row", fill && "flex-1")}>
      {picks.length > 0 && (
        <ul aria-label="Quick picks" className="flex gap-1 overflow-x-auto border-b p-2 [scrollbar-width:none] sm:w-36 sm:flex-col sm:overflow-visible sm:border-r sm:border-b-0">
          {picks.map((p) => {
            const on = !!value && sameDay(value, p.date);
            return (
              <li key={p.id} className="flex-none">
                <button
                  type="button"
                  disabled={blocked(p.date)}
                  aria-pressed={on}
                  onClick={() => onPick(keepTime(p.date))}
                  className={cn(
                    "w-full cursor-pointer whitespace-nowrap rounded-lg px-3 py-2 text-left text-[13px] text-muted-foreground transition-colors ease-(--kn-ease-out) duration-(--kn-dur-fast) hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40",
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
      <div className={cn("flex flex-col", fill && "min-w-0 flex-1")}>
        <Calendar
          className={fill ? "p-4 [&>div]:w-full" : "p-3"}
          mode="single"
          value={value ? { from: value } : null}
          onComplete={(r) => onPick(keepTime(r.from))}
          min={min}
          max={max}
          isDateDisabled={isDateDisabled}
          weekStartsOn={weekStartsOn}
          locale={locale}
          now={now}
          timeZone={timeZone}
          autoFocus={autoFocus}
        />
        {time && (
          <div className="flex items-center justify-between gap-3 border-t px-3 py-2">
            <label htmlFor={timeId} className="text-[13px] text-muted-foreground">
              Time
            </label>
            <input
              id={timeId}
              type="time"
              step={minuteStep * 60}
              value={timeValue(value) || "09:00"}
              onChange={(e) => {
                const [h = Number.NaN, m = Number.NaN] = e.target.value.split(":").map(Number);
                if (Number.isFinite(h) && Number.isFinite(m)) onTime({ h, m });
              }}
              className={cn("h-8 rounded-[9px] bg-card px-2 text-[13px] tabular-nums shadow-[0_0_0_1px_color-mix(in_srgb,var(--foreground)_14%,transparent)] outline-none", focusRing)}
            />
          </div>
        )}
        <div className={cn("flex min-h-11 items-center justify-between gap-3 border-t px-3 py-2", fill && "mt-auto px-4")}>
          <p className="min-w-0 truncate text-[13px] tabular-nums text-muted-foreground" aria-live="polite">
            {value ? formatDate(value, { locale, time }) : "No date selected"}
          </p>
          {onClear && value && (
            <button type="button" onClick={onClear} className={cn("flex-none cursor-pointer rounded-lg px-2 py-1 text-[13px] font-medium text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground", focusRing)}>
              Clear
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── DatePicker ── */

export interface DatePickerProps {
  value?: Date | null;
  defaultValue?: Date | null;
  /** The picked date (with the time when `time` is on), or null when cleared. */
  onValueChange?: (value: Date | null) => void;
  variant?: "field" | "button" | "inline";
  /** Adds a time. Typed times ("3pm", "fri 3") and the time input both set it. */
  time?: boolean;
  /** Time input step in minutes. Default 15. */
  minuteStep?: number;
  min?: Date;
  max?: Date;
  isDateDisabled?: (d: Date) => boolean;
  /** Quick picks beside the calendar. true = Today, Tomorrow, Next Monday, In a week, In a month. Default true. */
  quickPicks?: boolean | DateQuickPick[];
  weekStartsOn?: number;
  /** BCP 47 locale for names, formatting and the order typed numbers are read in. */
  locale?: string;
  /** Injectable reference clock across parser, today mark, quick picks, and relative hints. */
  now?: Date;
  /** IANA timezone for calendar-day resolution and relative hints. */
  timeZone?: string;
  /** Default "future" for scheduling/due dates; "past" for filters/logs/birthdays. */
  prefer?: "future" | "past";
  /** Highlight a detected date phrase inline inside a sentence ("Send the report next fri 3pm"). */
  inText?: boolean;
  /** Append a relative hint ("· in 9 days") to the live echo chip. */
  relativeHint?: boolean;
  /** Year display in formatted prose: "numeric" (default) or "auto" (omit current year). */
  year?: "numeric" | "auto";
  /** Initial text for `inText` mode (or uncontrolled sentence draft). */
  defaultInputText?: string;
  placeholder?: string;
  clearable?: boolean;
  size?: "sm" | "md" | "lg";
  invalid?: boolean;
  disabled?: boolean;
  align?: "start" | "center" | "end";
  /** id of the input (field) or trigger (button), for a Field label. */
  id?: string;
  name?: string;
  className?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  "aria-required"?: boolean;
}

export function DatePicker({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  variant = "field",
  time = false,
  minuteStep = 15,
  min,
  max,
  isDateDisabled,
  quickPicks = true,
  weekStartsOn = 1,
  locale,
  now,
  timeZone,
  prefer = "future",
  inText = false,
  relativeHint = false,
  year = "numeric",
  defaultInputText,
  placeholder,
  clearable = true,
  size = "md",
  invalid,
  disabled,
  align = "start",
  id,
  name,
  className,
  "aria-label": label,
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
  "aria-required": required,
}: DatePickerProps) {
  const [own, setOwn] = useState<Date | null>(defaultValue);
  const value = valueProp !== undefined ? valueProp : own;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(defaultInputText ?? null);
  const [submittedBad, setSubmittedBad] = useState(false);
  const [idleHint, setIdleHint] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const [lastValid, setLastValid] = useState<{ text: string; date: Date } | null>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const prevParsedMsRef = useRef<number | null>(null);

  const hintId = useId();
  const refNow = now ?? new Date();
  const picks = useMemo(
    () => (quickPicks === false ? [] : Array.isArray(quickPicks) ? quickPicks : defaultQuickPicks(now, timeZone)),
    [quickPicks, now, timeZone],
  );
  const rules = { min, max, isDateDisabled, locale };

  const commit = (d: Date | null) => {
    const next = d ? (time ? d : startOfDay(d)) : null;
    if (valueProp === undefined) setOwn(next);
    const same = (!next && !value) || (!!next && !!value && next.getTime() === value.getTime());
    if (!same) onValueChange?.(next);
    if (next) {
      setAnnouncement(formatDate(next, { locale, time, year, now: refNow, timeZone }));
    } else if (value) {
      setAnnouncement("Date cleared");
    }
  };

  const text = formatDate(value, { locale, time, year, now: refNow, timeZone });
  const ph =
    placeholder ??
    (inText
      ? 'e.g. Send the report next fri 3pm'
      : time
        ? "Date and time, e.g. tomorrow 3pm"
        : "Pick or type a date");

  const parseOpts = { now: refNow, locale, timeZone, prefer, weekStartsOn };
  const hasDraftText = draft !== null && draft.trim().length > 0;

  const sentenceMatch: FoundDateInText | null = inText && hasDraftText ? findDateInText(draft, parseOpts) : null;
  const parsed: ParsedDateResult | null = hasDraftText
    ? inText
      ? sentenceMatch
      : parseDateExpression(draft, { ...parseOpts, partial: true })
    : null;

  const hasTime = time || (inText && !!parsed?.time);
  const parsedDate = parsed
    ? withTime(
        parsed.date,
        hasTime ? (parsed.time ?? (value ? { h: value.getHours(), m: value.getMinutes() } : null)) : null,
      )
    : null;
  const ruleProblem = parsedDate ? dateProblem(parsedDate, rules) : null;

  // Format readable echo text for a valid parse.
  const validReading = useMemo(() => {
    if (!parsed || !parsedDate || ruleProblem) return null;
    if (parsed.ambiguous) return parsed.ambiguous.label;
    if (parsed.conflict) return parsed.conflict.message;
    const base = formatDate(parsedDate, { locale, time: hasTime, year, now: refNow, timeZone });
    if (relativeHint || inText) {
      const rel = formatRelativeHint(parsedDate, { now: refNow, locale, timeZone });
      return `${base} · ${rel}`;
    }
    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsedDate?.getTime(), parsed?.ambiguous?.label, parsed?.conflict?.message, ruleProblem, locale, hasTime, year, relativeHint, inText, timeZone]);

  const parsedDateMs = parsedDate ? parsedDate.getTime() : null;

  // Track last valid reading and slide direction without flashing errors on partial typing.
  useEffect(() => {
    if (validReading && parsedDateMs !== null) {
      if (prevParsedMsRef.current !== null && prevParsedMsRef.current !== parsedDateMs) {
        setSlideDir(parsedDateMs > prevParsedMsRef.current ? 1 : -1);
      }
      prevParsedMsRef.current = parsedDateMs;
      setLastValid({ text: validReading, date: new Date(parsedDateMs) });
      setSubmittedBad(false);
      setIdleHint(false);
    } else if (!hasDraftText) {
      setLastValid(null);
      setSubmittedBad(false);
      setIdleHint(false);
    }
  }, [validReading, parsedDateMs, hasDraftText]);

  // After 700ms idle on unparseable text, gently reveal a helpful hint (without marking aria-invalid).
  useEffect(() => {
    if (!hasDraftText || parsedDateMs !== null || submittedBad) {
      setIdleHint(false);
      return;
    }
    const timer = setTimeout(() => setIdleHint(true), IDLE_HINT_MS);
    return () => clearTimeout(timer);
  }, [draft, hasDraftText, parsedDateMs, submittedBad]);

  // Derive chip state and text.
  let chipState: ChipState = "idle";
  let chipText = "";
  if (hasDraftText) {
    if (ruleProblem) {
      chipState = "error";
      chipText = ruleProblem;
    } else if (parsed && parsedDate && validReading) {
      chipState = parsed.ambiguous ? "ambiguous" : parsed.conflict ? "conflict" : "valid";
      chipText = validReading;
    } else if (submittedBad) {
      chipState = "error";
      chipText = "Not a date I can read";
    } else if (idleHint) {
      chipState = "hint";
      chipText = IDLE_HINT_TEXT;
    } else if (lastValid) {
      chipState = "pending";
      chipText = lastValid.text;
    } else {
      chipState = "pending";
      chipText = "";
    }
  }

  // Only mark invalid on explicit bounds/disabled problem, or on blur/submit of unparseable text.
  const bad = Boolean(invalid || ariaInvalid || ruleProblem || (hasDraftText && !parsedDate && submittedBad));

  const settle = () => {
    if (draft === null) return;
    if (!draft.trim()) {
      if (clearable) commit(null);
      setDraft(null);
      setSubmittedBad(false);
      setIdleHint(false);
      return;
    }
    if (parsedDate && !ruleProblem) {
      commit(parsedDate);
      if (!inText) setDraft(null);
      setSubmittedBad(false);
      setIdleHint(false);
    } else if (!parsedDate) {
      setSubmittedBad(true);
    }
  };

  const stepDate = (deltaDays: number) => {
    const base = parsedDate ?? value ?? zonedCalendarDay(refNow, timeZone);
    const next = clampDay(addDays(base, deltaDays), min, max);
    const withPreservedTime = hasTime ? withTime(next, { h: base.getHours(), m: base.getMinutes() }) : next;
    setSlideDir(deltaDays > 0 ? 1 : -1);
    const nextLabel = formatDate(withPreservedTime, { locale, time: hasTime, year, now: refNow, timeZone });
    if (inText && draft && sentenceMatch) {
      const updated = draft.slice(0, sentenceMatch.index) + nextLabel + draft.slice(sentenceMatch.index + sentenceMatch.length);
      setDraft(updated);
    } else {
      setDraft(nextLabel);
    }
    setSubmittedBad(false);
    setIdleHint(false);
  };

  const panel = (autoFocus: boolean, close: () => void, fill = false) => (
    <Panel
      fill={fill}
      value={value}
      onPick={(d) => {
        commit(d);
        setDraft(null);
        setSubmittedBad(false);
        setIdleHint(false);
        close();
      }}
      onClear={
        clearable
          ? () => {
              commit(null);
              setDraft(null);
              setSubmittedBad(false);
            }
          : undefined
      }
      picks={picks}
      time={time}
      minuteStep={minuteStep}
      min={min}
      max={max}
      isDateDisabled={isDateDisabled}
      weekStartsOn={weekStartsOn}
      locale={locale}
      now={now}
      timeZone={timeZone}
      autoFocus={autoFocus}
      onTime={(t) => commit(withTime(value ?? clampDay(zonedCalendarDay(refNow, timeZone), min, max), t))}
    />
  );

  if (variant === "inline")
    return (
      <div role="group" aria-label={label ?? "Choose a date"} className={cn("flex w-fit flex-col rounded-xl border border-border bg-card", className)}>
        {panel(false, () => {}, true)}
      </div>
    );

  const popoverLabel = time ? "Choose a date and time" : "Choose a date";

  if (variant === "button") {
    const trigger = (
      // The trigger stands in for the field, so it carries the field's invalid and required state; screen readers announce both on a button.
      // eslint-disable-next-line jsx-a11y/role-supports-aria-props -- see above
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-label={label ? `${label}${text ? `: ${text}` : ""}` : undefined}
        aria-describedby={describedBy}
        aria-invalid={bad || undefined}
        aria-required={required || undefined}
        className={cn(
          frame,
          FIELD_SIZE[size],
          "cursor-pointer pr-3 text-left outline-none aria-expanded:shadow-[0_0_0_1px_color-mix(in_srgb,var(--ring)_80%,transparent),0_0_0_4px_color-mix(in_srgb,var(--ring)_22%,transparent)]",
          className,
        )}
      >
        <span className="grid flex-none text-muted-foreground">
          <CalIcon />
        </span>
        <span className={cn("min-w-0 flex-1 truncate tabular-nums", !text && "text-muted-foreground")}>
          {text || (time ? "Pick a date and time" : "Pick a date")}
        </span>
      </button>
    );
    return (
      <>
        <Popover trigger={trigger} open={open} onOpenChange={setOpen} align={align} aria-label={popoverLabel} className="max-w-[calc(100vw-16px)] p-0">
          {panel(true, () => setOpen(false))}
        </Popover>
        {name && <input type="hidden" name={name} value={value ? value.toISOString() : ""} />}
      </>
    );
  }

  const calButton = (
    <button
      type="button"
      disabled={disabled}
      aria-label={popoverLabel}
      className={cn(
        "grid size-7 flex-none cursor-pointer place-items-center rounded-[8px] text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted hover:text-foreground",
        focusRing,
      )}
    >
      <CalIcon />
    </button>
  );

  const shown = draft ?? text;

  const onInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      settle();
    } else if (e.key === "Escape" && draft !== null) {
      e.preventDefault();
      setDraft(null);
      setSubmittedBad(false);
      setIdleHint(false);
    } else if (e.key === "ArrowDown" && e.altKey) {
      e.preventDefault();
      setOpen(true);
    } else if (e.key === "ArrowUp" && !e.altKey && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      stepDate(e.shiftKey ? 7 : 1);
    } else if (e.key === "ArrowDown" && !e.altKey && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      stepDate(e.shiftKey ? -7 : -1);
    }
  };

  if (inText) {
    const before = sentenceMatch && draft ? draft.slice(0, sentenceMatch.index) : shown;
    const hit = sentenceMatch && draft ? draft.slice(sentenceMatch.index, sentenceMatch.index + sentenceMatch.length) : "";
    const after = sentenceMatch && draft ? draft.slice(sentenceMatch.index + sentenceMatch.length) : "";

    return (
      <div className={cn("flex w-full min-w-0 flex-col gap-1.5", className)}>
        <div className={cn(frame, FIELD_SIZE[size])}>
          <div className="relative h-full min-w-0 flex-1 overflow-hidden">
            <div
              ref={mirrorRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre tabular-nums text-transparent select-none"
            >
              <span>{before}</span>
              {hit && (
                <mark
                  data-date-highlight=""
                  className="rounded-[4px] bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] text-transparent transition-opacity duration-(--kn-dur) ease-(--kn-ease-out) dark:bg-[color-mix(in_srgb,var(--primary)_16%,transparent)]"
                >
                  {hit}
                </mark>
              )}
              <span>{after}</span>
            </div>
            <input
              id={id}
              name={name}
              type="text"
              inputMode="text"
              autoComplete="off"
              spellCheck={false}
              disabled={disabled}
              value={shown}
              placeholder={ph}
              aria-label={label}
              aria-invalid={bad || undefined}
              aria-required={required || undefined}
              aria-describedby={[describedBy, chipText ? hintId : undefined].filter(Boolean).join(" ") || undefined}
              onChange={(e) => {
                setDraft(e.target.value);
                setSubmittedBad(false);
              }}
              onScroll={(e) => {
                if (mirrorRef.current) mirrorRef.current.scrollLeft = e.currentTarget.scrollLeft;
              }}
              onBlur={settle}
              onKeyDown={onInputKeyDown}
              className="relative z-[1] h-full w-full min-w-0 bg-transparent tabular-nums outline-none placeholder:text-muted-foreground"
            />
          </div>
          <Popover trigger={calButton} open={open} onOpenChange={setOpen} align="end" aria-label={popoverLabel} className="max-w-[calc(100vw-16px)] p-0">
            {panel(true, () => setOpen(false))}
          </Popover>
        </div>
        <div className="flex min-h-6 items-center">
          <EchoChip id={hintId} text={chipText} state={chipState} dir={slideDir} pill />
        </div>
        <span role="status" aria-live="polite" className="sr-only">
          {announcement}
        </span>
      </div>
    );
  }

  return (
    <div className={cn(frame, FIELD_SIZE[size], className)}>
      <input
        id={id}
        name={name}
        type="text"
        inputMode="text"
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        value={shown}
        placeholder={ph}
        aria-label={label}
        aria-invalid={bad || undefined}
        aria-required={required || undefined}
        aria-describedby={[describedBy, chipText ? hintId : undefined].filter(Boolean).join(" ") || undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          setSubmittedBad(false);
        }}
        onBlur={settle}
        onKeyDown={onInputKeyDown}
        className="h-full min-w-0 flex-1 bg-transparent tabular-nums outline-none placeholder:text-muted-foreground"
      />
      <EchoChip id={hintId} text={chipText} state={chipState} dir={slideDir} />
      <Popover trigger={calButton} open={open} onOpenChange={setOpen} align="end" aria-label={popoverLabel} className="max-w-[calc(100vw-16px)] p-0">
        {panel(true, () => setOpen(false))}
      </Popover>
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </div>
  );
}

export default DatePicker;
