"use client";
/** @registry name="calendar" type="ui" title="Calendar" description="A month grid: single day, range or multiple days, one or two months, fixed 6-week height, flicker-free drag across months with 600ms edge auto-turn, min/max and disabled days, controlled paging, renderDay slot, and full keyboard navigation. Intl only." */

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { EASE, MOTION } from "@/registry/knowns/lib/knowns/motion-utils";
import {
  addMonths,
  clampDay,
  compareDay,
  dayKey,
  endOfMonth,
  inRange,
  monthDelta,
  monthGrid,
  moveFocus,
  outOfBounds,
  pickDay,
  sameDay,
  startOfDay,
  startOfMonth,
  toggleDay,
  weekdayNames,
  type DateRange,
} from "./calendar-utils";
import { fromPlainDay, zonedCalendarDay } from "./calendar-zone";

/** What a day cell tells `renderDay`. */
export interface CalendarDayState {
  selected: boolean;
  disabled: boolean;
  today: boolean;
  /** A day of the neighbouring month (only with showOutsideDays). */
  outside: boolean;
}

interface CalendarBase {
  /** Months side by side. Default 1. */
  months?: 1 | 2;
  min?: Date;
  max?: Date;
  /** Extra days that can't be picked (weekends, holidays...). */
  isDateDisabled?: (d: Date) => boolean;
  /** 0 Sunday, 1 Monday (default). */
  weekStartsOn?: number;
  locale?: string;
  /** Injectable reference clock for today highlighting. */
  now?: Date;
  /** IANA timezone for determining today. */
  timeZone?: string;
  /** The month shown first, as any day in it, when the calendar keeps its own paging. Default: the month of the selection, else today. */
  defaultMonth?: Date;
  /** Controls the month shown first. Pair it with onMonthChange (it gets the 1st of the month). */
  month?: Date;
  onMonthChange?: (month: Date) => void;
  /** Draw the neighbouring months' days in the first and last week (one month only). Default false. */
  showOutsideDays?: boolean;
  /** Always draw six weeks, so the height does not change from month to month. Default true. */
  fixedWeeks?: boolean;
  /** Content inside each day button, under the number: dots, a count, a badge. It sits at the bottom of the cell and ignores the pointer. */
  renderDay?: (date: Date, state: CalendarDayState) => ReactNode;
  /** Fires with the live hover/drag preview range (or null when idle) in range mode. */
  onPreviewChange?: (preview: DateRange | null) => void;
  /** Fires when Escape cancels an active range preview or drag. */
  onCancelPreview?: () => void;
  /** Focus the selected day (or today) when mounted, e.g. inside a popover. */
  autoFocus?: boolean;
  className?: string;
}

export type CalendarProps = CalendarBase &
  (
    | {
        /** "range" (default): two clicks or drag across days. "single": one day, kept in `value.from`. */
        mode?: "range" | "single";
        value?: DateRange | null;
        /** Every click: the start alone, then the full range. */
        onValueChange?: (value: DateRange) => void;
        /** Once a range is complete (or a day picked in single mode). */
        onComplete?: (value: DateRange) => void;
      }
    | {
        /** "multiple": any number of days; a click adds or removes one. */
        mode: "multiple";
        value?: Date[] | null;
        onValueChange?: (value: Date[]) => void;
        onComplete?: never;
      }
  );

const EDGE_TURN_MS = 600;

const Arrow = ({ dir }: { dir: "left" | "right" }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4">
    <path d={dir === "left" ? "M10 3.5 5.5 8l4.5 4.5" : "M6 3.5 10.5 8 6 12.5"} />
  </svg>
);

function normalizeRange(a: Date, b: Date): DateRange {
  return compareDay(a, b) <= 0 ? { from: startOfDay(a), to: startOfDay(b) } : { from: startOfDay(b), to: startOfDay(a) };
}

/** Inline month grid(s): single, range or multiple selection, flicker-free drag across months, and full keyboard support. Used by DatePicker and DateRangePicker; usable alone. */
export function Calendar(props: CalendarProps) {
  const {
    months = 1,
    min,
    max,
    isDateDisabled,
    weekStartsOn = 1,
    locale,
    now,
    timeZone,
    defaultMonth,
    month,
    onMonthChange,
    showOutsideDays = false,
    fixedWeeks = true,
    renderDay,
    onPreviewChange,
    onCancelPreview,
    autoFocus,
    className,
  } = props;
  const mode = props.mode ?? "range";
  const multiple = props.mode === "multiple";
  const value: DateRange | null | undefined = multiple ? undefined : props.value;
  const picked: readonly Date[] = multiple ? (props.value ?? []) : [];

  const today = useMemo(() => zonedCalendarDay(now ?? new Date(), timeZone), [now, timeZone]);
  const first = multiple ? picked[0] : value?.from;
  const initial = clampDay(first ?? defaultMonth ?? today, min, max);

  const [viewState, setViewState] = useState(() => {
    if (defaultMonth && !first) return startOfMonth(defaultMonth);
    const end = value?.to ?? value?.from;
    if (months === 2 && end && value && compareDay(startOfMonth(end), startOfMonth(value.from)) > 0) {
      return startOfMonth(addMonths(end, -1));
    }
    return startOfMonth(initial);
  });
  const view = month ? startOfMonth(month) : viewState;
  const setView = (v: Date) => {
    const next = startOfMonth(v);
    setViewState(next);
    if (!month || compareDay(next, view) !== 0) onMonthChange?.(next);
  };

  const [focus, setFocus] = useState(initial);
  const [hover, setHover] = useState<Date | null>(null);
  const [drag, setDrag] = useState<{ start: Date; end: Date; moved: boolean } | null>(null);

  const root = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const suppressClickRef = useRef(false);
  const dragRef = useRef<{ start: Date; end: Date; moved: boolean } | null>(null);
  const edgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const edgeDirRef = useRef<-1 | 1 | null>(null);
  const id = useId();

  const blocked = (d: Date) => outOfBounds(d, min, max) || !!isDateDisabled?.(d);
  const shown = Array.from({ length: months }, (_, i) => addMonths(view, i));
  const firstShown = shown[0] ?? view;
  const lastShown = shown[shown.length - 1] ?? view;

  // Smart range scrolling: when a complete range arrives externally (e.g. a preset), move only if not already visible.
  const valueRangeKey = !multiple && value?.from && value?.to ? `${dayKey(value.from)}:${dayKey(value.to)}` : "";
  const prevValueRangeKey = useRef(valueRangeKey);
  useEffect(() => {
    if (valueRangeKey === prevValueRangeKey.current) return;
    prevValueRangeKey.current = valueRangeKey;
    if (month || multiple || !value?.from || !value?.to) return;
    const visStart = startOfMonth(firstShown);
    const visEnd = endOfMonth(lastShown);
    const alreadyVisible = compareDay(value.from, visStart) >= 0 && compareDay(value.to, visEnd) <= 0;
    if (alreadyVisible) return;
    const targetView = startOfMonth(addMonths(value.to, -(months - 1)));
    setViewState(targetView);
    onMonthChange?.(targetView);
    setFocus(clampDay(value.to, min, max));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valueRangeKey]);

  // Directional month transition: +-1 month nudges 8px (180ms); multi-month jumps use a crisp 24px directional fade (280ms).
  const shownKey = dayKey(view);
  const lastView = useRef(view);
  useEffect(() => {
    const prev = lastView.current;
    lastView.current = view;
    const delta = monthDelta(prev, view);
    if (delta === 0) return;
    const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    const dir = delta > 0 ? 1 : -1;
    const multi = Math.abs(delta) > 1;
    const shift = multi ? 24 : 8;
    const duration = multi ? MOTION.slow : MOTION.base;
    const easing = multi ? EASE.out : EASE.inOut;
    for (const el of root.current?.querySelectorAll<HTMLElement>("[data-cal-nudge]") ?? []) {
      el.animate?.(
        [
          { opacity: 0, transform: `translateX(${dir * shift}px)` },
          { opacity: 1, transform: "none" },
        ],
        { duration, easing },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownKey]);

  const focusDay = (d: Date) => root.current?.querySelector<HTMLButtonElement>(`[data-day="${dayKey(d)}"]`)?.focus();

  // Move DOM focus after a keyboard move (the target may only exist after the view shifts).
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    focusDay(focus);
  });

  // Inside a popover the panel is hidden until it is placed: wait for it, then focus the day.
  useEffect(() => {
    if (!autoFocus) return;
    let frames = 0;
    let raf = 0;
    const tryFocus = () => {
      const btn = root.current?.querySelector<HTMLButtonElement>(`[data-day="${dayKey(focus)}"]`);
      if (btn && getComputedStyle(btn).visibility !== "hidden") btn.focus({ preventScroll: true });
      else if (frames++ < 30) raf = requestAnimationFrame(tryFocus);
    };
    raf = requestAnimationFrame(tryFocus);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pageRef = useRef<(n: number) => void>(() => {});
  const page = (n: number) => {
    const v = addMonths(view, n);
    if (n < 0 && min && compareDay(view, startOfMonth(min)) <= 0) return;
    if (n > 0 && max && compareDay(startOfMonth(lastShown), startOfMonth(max)) >= 0) return;
    setView(v);
    if (compareDay(focus, v) < 0 || compareDay(focus, addMonths(v, months)) >= 0) setFocus(clampDay(v, min, max));
  };
  pageRef.current = page;

  const clearEdgeTurn = () => {
    if (edgeTimerRef.current !== null) {
      clearTimeout(edgeTimerRef.current);
      edgeTimerRef.current = null;
    }
    edgeDirRef.current = null;
  };

  const scheduleEdgeTurn = (dir: -1 | 1) => {
    if (edgeDirRef.current === dir && edgeTimerRef.current !== null) return;
    clearEdgeTurn();
    edgeDirRef.current = dir;
    const tick = () => {
      if (!dragRef.current) {
        clearEdgeTurn();
        return;
      }
      pageRef.current(dir);
      edgeTimerRef.current = setTimeout(tick, EDGE_TURN_MS);
    };
    edgeTimerRef.current = setTimeout(tick, EDGE_TURN_MS);
  };

  // Notify preview changes to parent (e.g. DateRangePicker summary footer).
  const activePreviewRange: DateRange | null = useMemo(() => {
    if (mode !== "range") return null;
    if (drag?.moved) return normalizeRange(drag.start, drag.end);
    if (value && !value.to && hover) return normalizeRange(value.from, hover);
    return null;
  }, [mode, drag, value, hover]);

  const previewSig = activePreviewRange
    ? `${dayKey(activePreviewRange.from)}:${activePreviewRange.to ? dayKey(activePreviewRange.to) : ""}`
    : "";
  useEffect(() => {
    onPreviewChange?.(activePreviewRange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewSig]);

  // Global pointer drag across cells, across gaps between months, and 600ms edge auto-turn.
  const latestPropsRef = useRef(props);
  latestPropsRef.current = props;
  const blockedRef = useRef(blocked);
  blockedRef.current = blocked;

  const updateDragFromElement = (el: Element | null) => {
    const currentDrag = dragRef.current;
    if (!currentDrag) return;

    const nav = el?.closest?.<HTMLElement>("[data-cal-nav]");
    if (nav && root.current?.contains(nav)) {
      const dir = nav.dataset.calNav === "prev" ? -1 : 1;
      scheduleEdgeTurn(dir);
      return;
    }
    clearEdgeTurn();

    const dayBtn = el?.closest?.<HTMLElement>("[data-day]");
    if (!dayBtn || !root.current?.contains(dayBtn)) {
      // Passing over a gap between cells or between two months keeps the last drag preview intact (zero blink).
      return;
    }
    const key = dayBtn.dataset.day;
    if (!key) return;
    const d = fromPlainDay(key);
    if (!d || blockedRef.current(d)) return;

    const hasMoved = currentDrag.moved || !sameDay(d, currentDrag.start);
    if (!sameDay(d, currentDrag.end) || hasMoved !== currentDrag.moved) {
      const next = { start: currentDrag.start, end: d, moved: hasMoved };
      dragRef.current = next;
      setDrag(next);
      setFocus(d);
    }
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      const hit =
        typeof document.elementFromPoint === "function"
          ? document.elementFromPoint(e.clientX, e.clientY) ?? (e.target as Element | null)
          : (e.target as Element | null);
      updateDragFromElement(hit);
    };

    const finishDrag = (cancelled: boolean) => {
      const cur = dragRef.current;
      if (!cur) return;
      clearEdgeTurn();
      dragRef.current = null;
      setDrag(null);
      setHover(null);
      if (!cancelled && cur.moved) {
        suppressClickRef.current = true;
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
        const normalized = normalizeRange(cur.start, cur.end);
        const p = latestPropsRef.current;
        if (p.mode !== "multiple") {
          p.onValueChange?.(normalized);
          p.onComplete?.(normalized);
        }
      }
    };

    const onPointerUp = () => finishDrag(false);
    const onPointerCancel = () => finishDrag(true);

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    return () => {
      clearEdgeTurn();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const select = (d: Date) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (blocked(d)) return;
    if (props.mode === "multiple") {
      props.onValueChange?.(toggleDay(picked, d));
    } else {
      const next = pickDay(value, d, mode as "range" | "single");
      props.onValueChange?.(next);
      if (mode === "single" || next.to) props.onComplete?.(next);
    }
    if (months === 1 && compareDay(startOfMonth(d), view) !== 0) setView(startOfMonth(d));
    setFocus(d);
    setHover(null);
  };

  const onDayPointerDown = (e: ReactPointerEvent<HTMLButtonElement>, d: Date) => {
    if (mode !== "range" || e.button !== 0 || blocked(d)) return;
    // Start a potential drag; releasing on the same start day falls through to normal click.
    const next = { start: startOfDay(d), end: startOfDay(d), moved: false };
    dragRef.current = next;
    setDrag(next);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" && mode === "range" && (dragRef.current || (value && !value.to))) {
      e.preventDefault();
      e.stopPropagation();
      clearEdgeTurn();
      dragRef.current = null;
      setDrag(null);
      setHover(null);
      onCancelPreview?.();
      return;
    }
    if (!(e.target as HTMLElement).dataset.day) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      select(focus);
      return;
    }
    const raw = moveFocus(focus, e.key, { weekStartsOn, shift: e.shiftKey });
    if (!raw) return;
    e.preventDefault();
    const next = clampDay(raw, min, max);
    if (compareDay(startOfMonth(next), view) < 0) setView(startOfMonth(next));
    else if (compareDay(startOfMonth(next), startOfMonth(lastShown)) > 0) setView(startOfMonth(addMonths(next, -(months - 1))));
    setFocus(next);
    if (value && !value.to && mode === "range") setHover(next);
    moved.current = true;
  };

  const canPrev = !min || compareDay(view, startOfMonth(min)) > 0;
  const canNext = !max || compareDay(startOfMonth(lastShown), startOfMonth(max)) < 0;

  const names = weekdayNames(locale, weekStartsOn);
  const monthFmt = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  const dayFmt = new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  // Effective active range for band rendering (drag preview overrides click hover preview).
  const isDragPreview = !!drag?.moved;
  const isHoverPreview = !isDragPreview && mode === "range" && !!value && !value.to && !!hover;
  const isPreviewing = isDragPreview || isHoverPreview;

  const bandFrom = isDragPreview ? drag.start : value?.from;
  const bandTo = isDragPreview ? drag.end : value?.to ?? (isHoverPreview ? hover : undefined);
  const movingEnd = isDragPreview ? drag.end : isHoverPreview ? hover : null;
  const anchorStart = isDragPreview ? drag.start : value?.from ?? null;

  // Ensure exactly one visible day gets tabIndex={0} even if focus was outside visible months.
  const focusInView = compareDay(focus, startOfMonth(firstShown)) >= 0 && compareDay(focus, endOfMonth(lastShown)) <= 0;
  const activeTabDay = focusInView ? focus : clampDay(startOfMonth(firstShown), min, max);

  const navBtn = cn(
    "grid size-7 cursor-pointer place-items-center rounded-[8px] text-muted-foreground transition-[color,background-color,transform] ease-(--kn-ease-out) duration-(--kn-dur-fast) active:scale-[.97] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground disabled:pointer-events-none disabled:opacity-35 motion-reduce:transform-none",
    focusRing,
  );

  return (
    <div
      ref={root}
      className={cn("flex select-none flex-col gap-3 sm:flex-row sm:gap-6", className)}
      onKeyDown={onKeyDown}
      onMouseLeave={() => {
        if (!dragRef.current) setHover(null);
      }}
    >
      {shown.map((m, mi) => {
        const headingId = `${id}-m${mi}`;
        const days = monthGrid(m.getFullYear(), m.getMonth(), weekStartsOn, { outside: showOutsideDays && months === 1, fixed: fixedWeeks });
        return (
          <div key={dayKey(m)} className="flex w-[17.5rem] max-w-full flex-col gap-2">
            <div className="flex h-7 items-center justify-between">
              {mi === 0 ? (
                <button
                  type="button"
                  data-cal-nav="prev"
                  className={navBtn}
                  onClick={() => page(-1)}
                  disabled={!canPrev}
                  aria-label="Previous month"
                >
                  <Arrow dir="left" />
                </button>
              ) : (
                <span className="size-7" />
              )}
              <div id={headingId} aria-live="polite" data-cal-nudge="" className="text-[13.5px] font-semibold tracking-tight">
                {monthFmt.format(m)}
              </div>
              {mi === shown.length - 1 ? (
                <button
                  type="button"
                  data-cal-nav="next"
                  className={navBtn}
                  onClick={() => page(1)}
                  disabled={!canNext}
                  aria-label="Next month"
                >
                  <Arrow dir="right" />
                </button>
              ) : (
                <span className="size-7" />
              )}
            </div>
            <table role="grid" data-cal-nudge="" aria-labelledby={headingId} aria-multiselectable={mode === "range" || multiple || undefined} className="w-full border-collapse">
              <thead>
                <tr>
                  {names.map((n) => (
                    <th key={n.long} scope="col" abbr={n.long} className="h-7 text-center text-[11.5px] font-medium text-muted-foreground">
                      {n.short}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: days.length / 7 }, (_, w) => {
                  const weekRow = days.slice(w * 7, w * 7 + 7);
                  return (
                    <tr key={w}>
                      {weekRow.map((d, di) => {
                        if (!d) return <td key={di} aria-hidden="true" className="h-9 pointer-coarse:h-10" />;
                        const outside = d.getMonth() !== m.getMonth();
                        const lo = bandFrom && bandTo ? (compareDay(bandFrom, bandTo) <= 0 ? bandFrom : bandTo) : bandFrom;
                        const hi = bandFrom && bandTo ? (compareDay(bandFrom, bandTo) <= 0 ? bandTo : bandFrom) : bandFrom;
                        const edgeStart = !!lo && sameDay(d, lo);
                        const edgeEnd = !!hi && sameDay(d, hi);
                        const inside = inRange(d, bandFrom, bandTo);
                        const band = (inside || ((edgeStart || edgeEnd) && !!bandTo && !sameDay(lo, hi))) && mode === "range";

                        const prevCell = di > 0 ? weekRow[di - 1] : null;
                        const nextCell = di < 6 ? weekRow[di + 1] : null;
                        const roundLeft = edgeStart || di === 0 || !prevCell;
                        const roundRight = edgeEnd || di === 6 || !nextCell;

                        const inPicked = multiple && picked.some((p) => sameDay(p, d));
                        const committedStart = !isDragPreview && sameDay(d, value?.from);
                        const committedEnd = !isDragPreview && !!value?.to && sameDay(d, value.to);
                        const isAnchor = !!anchorStart && sameDay(d, anchorStart);
                        const isMovingEnd = isPreviewing && !!movingEnd && sameDay(d, movingEnd) && !sameDay(movingEnd, anchorStart);
                        const isFilledEnd =
                          inPicked ||
                          (mode === "single" && sameDay(d, value?.from)) ||
                          committedStart ||
                          committedEnd ||
                          (isDragPreview && isAnchor);

                        const selected = inPicked || sameDay(d, value?.from) || sameDay(d, value?.to) || (!!value?.to && inRange(d, value.from, value.to));
                        const disabled = blocked(d);
                        const isToday = sameDay(d, today);
                        const extra = renderDay?.(d, { selected, disabled, today: isToday, outside });
                        return (
                          <td key={di} role="gridcell" aria-selected={selected || undefined} className="relative p-0 text-center">
                            {band && (
                              <span
                                aria-hidden="true"
                                data-range-band={isPreviewing ? "preview" : "committed"}
                                className={cn(
                                  "pointer-events-none absolute inset-y-0.5 transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)",
                                  edgeStart ? "left-1/2 right-0" : edgeEnd ? "left-0 right-1/2" : "inset-x-0",
                                  roundLeft && !edgeStart && "rounded-l-[8px]",
                                  roundRight && !edgeEnd && "rounded-r-[8px]",
                                  isPreviewing
                                    ? "bg-[color-mix(in_srgb,var(--foreground)_4.5%,transparent)] dark:bg-[color-mix(in_srgb,var(--foreground)_5.5%,transparent)]"
                                    : "bg-[color-mix(in_srgb,var(--foreground)_7%,transparent)] dark:bg-[color-mix(in_srgb,var(--foreground)_9%,transparent)]",
                                )}
                              />
                            )}
                            <button
                              type="button"
                              data-day={dayKey(d)}
                              data-outside={outside || undefined}
                              data-today={isToday || undefined}
                              data-preview-end={isMovingEnd || undefined}
                              tabIndex={sameDay(d, activeTabDay) ? 0 : -1}
                              aria-label={`${dayFmt.format(d)}${isToday ? ", today" : ""}`}
                              aria-disabled={disabled || undefined}
                              onClick={() => select(d)}
                              onPointerDown={(e) => onDayPointerDown(e, d)}
                              onPointerEnter={() => {
                                if (dragRef.current && !disabled) {
                                  const hasMoved = dragRef.current.moved || !sameDay(d, dragRef.current.start);
                                  if (!sameDay(d, dragRef.current.end) || hasMoved !== dragRef.current.moved) {
                                    const next = { start: dragRef.current.start, end: startOfDay(d), moved: hasMoved };
                                    dragRef.current = next;
                                    setDrag(next);
                                  }
                                } else if (mode === "range" && value && !value.to && !disabled) {
                                  setHover(d);
                                }
                              }}
                              onMouseEnter={() => {
                                if (!dragRef.current && mode === "range" && value && !value.to && !disabled) setHover(d);
                              }}
                              onFocus={() => {
                                setFocus(d);
                                if (mode === "range" && value && !value.to && !disabled) setHover(d);
                              }}
                              className={cn(
                                "relative mx-auto grid size-9 cursor-pointer place-items-center rounded-[8px] text-[13px] tabular-nums outline-none transition-[background-color,color,box-shadow,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) pointer-coarse:size-10 motion-reduce:transform-none",
                                "focus-visible:shadow-[0_0_0_2px_var(--background),0_0_0_3.5px_var(--ring)]",
                                !disabled && "active:scale-[.94]",
                                isFilledEnd
                                  ? "bg-primary font-medium text-primary-foreground"
                                  : isMovingEnd
                                    ? "bg-background font-medium text-foreground ring-1 ring-inset ring-primary/70"
                                    : isToday && !disabled
                                      ? "font-semibold text-red-600 dark:text-red-400 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)]"
                                      : "text-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)]",
                                outside && !selected && !isMovingEnd && "text-muted-foreground/60",
                                disabled && "cursor-not-allowed text-muted-foreground/45 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-transparent",
                                disabled && !band && "line-through decoration-muted-foreground/30",
                              )}
                            >
                              {d.getDate()}
                              {extra && <span className="pointer-events-none absolute inset-x-0 bottom-0.5 flex justify-center gap-0.5">{extra}</span>}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}

export default Calendar;
