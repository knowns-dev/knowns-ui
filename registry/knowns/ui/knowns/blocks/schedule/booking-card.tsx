"use client";
/** @registry name="booking-card" type="block" title="Booking card" description="Book a meeting one choice at a time: pick a day and the month folds to its week, pick a time and it moves up to become the booking, then confirm with a repeat rule and a note. The choice stays in view until it is booked. Built on calendar and time-slots." */

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { EASE, Fold, MOTION, MotionStyle, prefersReducedMotion, SwapText, usePlay } from "@/registry/knowns/lib/knowns/motion";
import { Button } from "../../button";
import { Calendar } from "../../calendar/calendar";
import { clampDay, compareDay, monthGrid, moveFocus, sameDay, startOfWeek } from "../../calendar/calendar-utils";
import { localZone, wallTime, zoneLabel } from "../../calendar/calendar-zone";
import { Select } from "../../select";
import { Textarea } from "../../textarea";
import { TimeSlots, type TimeSlot } from "../../time-slots/time-slots";
import { dayLabel, formatDuration, RECURRENCES, recurrenceLabel, timeRangeLabel, type Recurrence } from "./schedule-utils";

export type { Recurrence } from "./schedule-utils";

/** What the card hands back when the person confirms. */
export interface Booking {
  start: Date;
  end: Date;
  /** Minutes. */
  duration: number;
  recurrence: Recurrence;
  /** The zone the times were picked in. */
  timeZone: string;
  note: string;
}

export interface BookingCardProps {
  title?: ReactNode;
  /** Under the title: what is being booked and with whom. */
  description?: ReactNode;
  /** The slots of a day for a duration, in order: from your availability API or buildSlots. Booked slots come back disabled. */
  getSlots: (day: Date, duration: number) => TimeSlot[];
  /** Duration choices in minutes. Default 15, 30, 45 and 60. */
  durations?: number[];
  defaultDuration?: number;
  /** Repeat choices, on the confirm step. Default Never, Weekly, Every 2 weeks, Monthly. Pass [] to hide the row. */
  recurrences?: Recurrence[];
  defaultRecurrence?: Recurrence;
  /** The day open first, with its times. Default none: the card starts on the month. */
  defaultDay?: Date;
  /** A time picked from the start (a slot's start on `defaultDay`), e.g. when the person comes back to change a booking. */
  defaultTime?: Date;
  min?: Date;
  max?: Date;
  /** Days that can't be booked (weekends, holidays). */
  isDateDisabled?: (d: Date) => boolean;
  /** The zone times are shown in, IANA. Default the viewer's. */
  timeZone?: string;
  /** Shows "Change" after the time zone line. */
  onChangeTimeZone?: () => void;
  /** The other side of the meeting. With `timeZone`, the confirm step says what time it is for them. */
  host?: { name: string; timeZone?: string };
  /** Where it happens, shown on the confirm step: { label: "Video call", detail: "The link is in the invite" }. */
  where?: { label: string; detail?: string };
  /** Placeholder of the note on the confirm step. Pass null to hide the note. */
  notePlaceholder?: string | null;
  confirmLabel?: string;
  /** The person confirmed. The card shows its booked state once this resolves. */
  onConfirm?: (booking: Booking) => void | Promise<void>;
  onCancel?: () => void;
  locale?: string;
  hourCycle?: "12" | "24";
  /** Which screen shows: "pick", "confirm" (the summary before booking) or "done" (controlled). Confirm needs a picked time (`defaultTime`). */
  step?: BookingStep;
  /** The screen at first (uncontrolled). Default "pick". */
  defaultStep?: BookingStep;
  onStepChange?: (step: BookingStep) => void;
  className?: string;
}

export type BookingStep = "pick" | "confirm" | "done";
type Step = BookingStep;

const S = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const Glyph = {
  clock: <svg {...S}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>,
  globe: <svg {...S}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" /></svg>,
  repeat: <svg {...S}><path d="M17 2l3 3-3 3M4 11V9a4 4 0 014-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 01-4 4H4" /></svg>,
  where: <svg {...S}><path d="M4 7h11v10H4zM15 10l5-3v10l-5-3" /></svg>,
  back: <svg {...S}><path d="M15 6l-6 6 6 6" /></svg>,
  down: <svg {...S}><path d="M6 9.5l6 6 6-6" /></svg>,
  check: <svg {...S} strokeWidth={2.2}><path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} className="kn-m-stroke" /></svg>,
};

/* The month folds to the week of the chosen day: the weeks slide up under the weekday names until that week is the first,
   and the card closes on it, so the day travels with the rest and stays in its column. The calendar stays the same
   calendar, and the other days of that week can still be picked. --weeks and --week come from the component. */
const CSS = `
.kn-bk-cal { --row: 36px; display: grid; grid-template-rows: calc(68px + var(--weeks) * var(--row)); transition: grid-template-rows var(--kn-dur-glide) var(--kn-ease-glide); }
@media (pointer: coarse) { .kn-bk-cal { --row: 40px; } }
.kn-bk-cal > div { min-height: 0; overflow: hidden; }
.kn-bk-cal > div > div { width: 100%; }
.kn-bk-cal tbody { transition: transform var(--kn-dur-glide) var(--kn-ease-glide), clip-path var(--kn-dur-glide) var(--kn-ease-glide); clip-path: inset(-4px); }
.kn-bk-cal tbody tr { transition: opacity var(--kn-dur) var(--kn-ease-out); }
.kn-bk-cal[data-week] { grid-template-rows: calc(68px + var(--row)); }
.kn-bk-cal[data-week] tbody { transform: translateY(calc(var(--week) * var(--row) * -1)); clip-path: inset(calc(var(--week) * var(--row) - 4px) -4px -4px); }
.kn-bk-cal[data-week] tbody tr:not(:has([aria-selected="true"])) { opacity: 0; visibility: hidden; transition: opacity var(--kn-dur) var(--kn-ease-out), visibility var(--kn-dur); }
.kn-bk-cal[data-week] [data-cal-nav] { visibility: hidden; }
@media (prefers-reduced-motion: reduce) { .kn-bk-cal, .kn-bk-cal tbody, .kn-bk-cal tbody tr { transition: none !important; } }
`;

/** Every fold of the card runs on one clock, so a choice is a single movement. What leaves fades first, out of the way of what moves. */
const SETTLE = "[transition-duration:var(--kn-dur-glide),var(--kn-dur-fast)]! ease-(--kn-ease-glide)!";
/** A glyph in the gutter, so every line of text in the card starts on the same rail. */
const LINE = "grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2.5";
const PRESS = "transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97] motion-reduce:transform-none";

const today = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className={LINE}>
      <span className="grid h-5 place-items-center text-muted-foreground [&_svg]:size-4">{icon}</span>
      <span className="min-w-0 text-muted-foreground tabular-nums [overflow-wrap:anywhere]">{children}</span>
    </div>
  );
}

/**
 * A booking card that asks one thing at a time. Pick a day: the month folds to its week and the day's times open under
 * it. Pick a time: it moves up and becomes the booking, and the rest of the times fold away. Confirm: everything folds
 * around it and a check takes the clock's place. Slots come from `getSlots`, so the card never fetches.
 */
export function BookingCard({
  title = "Schedule a call",
  description,
  getSlots,
  durations = [15, 30, 45, 60],
  defaultDuration,
  recurrences = RECURRENCES.map((r) => r.value),
  defaultRecurrence = "none",
  defaultDay,
  defaultTime,
  min,
  max,
  isDateDisabled,
  timeZone,
  onChangeTimeZone,
  host,
  where,
  notePlaceholder = "Agenda, links, anything to read first",
  confirmLabel = "Confirm booking",
  onConfirm,
  onCancel,
  locale,
  hourCycle,
  step: stepProp,
  defaultStep = "pick",
  onStepChange,
  className,
}: BookingCardProps) {
  const tz = timeZone ?? localZone();
  const [day, setDay] = useState<Date>(() => defaultDay ?? defaultTime ?? clampDay(today(), min, max));
  /** A day is chosen: without `defaultDay` the card starts by asking for one. */
  const [picked, setPicked] = useState(Boolean(defaultDay || defaultTime));
  /** The whole month is open. Choosing a day folds it to that day's week. */
  const [month, setMonth] = useState(!picked);
  /** The month the calendar shows: its weeks set the height, and the day's week is where it folds to. */
  const [shown, setShown] = useState(day);
  const grid = monthGrid(shown.getFullYear(), shown.getMonth(), 1, { fixed: false });
  const week = Math.max(0, Math.floor(grid.findIndex((d) => sameDay(d, day)) / 7));
  const [duration, setDuration] = useState(defaultDuration ?? durations[Math.min(1, durations.length - 1)] ?? 30);
  const [recurrence, setRecurrence] = useState<Recurrence>(defaultRecurrence);
  const [start, setStart] = useState<Date | null>(defaultTime ?? null);
  const [ownStep, setOwnStep] = useState<Step>(defaultStep);
  const step = stepProp ?? ownStep;
  const setStep = (s: Step) => {
    if (stepProp === undefined) setOwnStep(s);
    onStepChange?.(s);
  };
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const noteId = useId();
  /** What was booked: kept, since the slot is gone from `getSlots` once it is taken. */
  const [booked, setBooked] = useState<TimeSlot | null>(null);

  const slots = useMemo(() => (picked ? getSlots(day, duration) : []), [getSlots, day, duration, picked]);
  const free = start ? slots.find((s) => s.start.getTime() === start.getTime() && !s.disabled) ?? null : null;
  const slot = step === "done" ? booked ?? free : free;
  // A summary needs a time: without one the card is still asking.
  const view: Step = slot ? step : "pick";
  const open = slots.filter((s) => !s.disabled).length;
  const opts = { timeZone: tz, locale, hourCycle };
  const range = slot ? timeRangeLabel(slot.start, slot.end, opts) : "";
  const repeatText = recurrence === "none" ? "" : `, ${recurrenceLabel(recurrence).toLowerCase()}`;

  const hostLine = (() => {
    if (!slot || !host?.timeZone || host.timeZone === tz) return undefined;
    const t = new Intl.DateTimeFormat(locale, { timeZone: host.timeZone, hour: "numeric", minute: "2-digit", ...(hourCycle ? { hour12: hourCycle === "12" } : {}) }).format(slot.start);
    const city = host.timeZone.split("/").pop()?.replace(/_/g, " ");
    const sameDay = wallTime(slot.start, host.timeZone).day === wallTime(slot.start, tz).day;
    return `${host.name} sees ${t}${sameDay ? "" : ` on ${dayLabel(slot.start, { timeZone: host.timeZone, locale, short: true })}`} in ${city}`;
  })();

  const confirm = async () => {
    if (!slot) return;
    setBusy(true);
    try {
      await onConfirm?.({ start: slot.start, end: slot.end, duration, recurrence, timeZone: tz, note: note.trim() });
      setBooked(slot);
      setStep("done");
    } finally {
      setBusy(false);
    }
  };

  const root = useRef<HTMLElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const summary = useRef<HTMLDivElement>(null);
  /** Where the pressed time stood, so the booking can start from there. */
  const from = useRef<DOMRect | null>(null);
  const flight = useRef<Animation | null>(null);
  const pickTime = (s: TimeSlot) => {
    const at = root.current?.querySelector<HTMLElement>('[role="option"]:focus') ?? null;
    if (at && typeof document.createRange === "function") {
      const text = document.createRange();
      text.selectNodeContents(at);
      from.current = text.getBoundingClientRect?.() ?? null;
    }
    setStart(s.start);
    setStep("confirm");
  };
  useLayoutEffect(() => {
    const was = from.current;
    from.current = null;
    const el = label.current;
    if (!was || !el || view !== "confirm" || prefersReducedMotion() || typeof el.animate !== "function") return;
    const to = el.getBoundingClientRect();
    flight.current?.cancel();
    flight.current = el.animate([{ transform: `translate(${was.left - to.left}px, ${was.top - to.top}px)` }, { transform: "none" }], { duration: MOTION.glide, easing: EASE.glide });
    flight.current.finished?.catch(() => {});
    // The line under it waits until the time is past.
    el.nextElementSibling?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MOTION.base, easing: EASE.out, delay: MOTION.base, fill: "backwards" }).finished?.catch(() => {});
  }, [view, slot]);
  useEffect(() => () => flight.current?.cancel(), []);

  // What had focus folds away with its step, so focus moves on: to the summary, or back to the chosen time.
  const lastView = useRef(view);
  useEffect(() => {
    if (lastView.current === view) return;
    lastView.current = view;
    const el = document.activeElement;
    if (el && el !== document.body && !root.current?.contains(el)) return;
    if (view === "pick") (root.current?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]') ?? root.current?.querySelector<HTMLElement>('[data-day][tabindex="0"]'))?.focus({ preventScroll: true });
    else summary.current?.focus({ preventScroll: true });
  }, [view]);

  const pickDay = (d: Date) => {
    if (!picked || !sameDay(d, day)) setStart(null);
    setDay(d);
    setPicked(true);
    setMonth(false);
    if (step !== "pick") setStep("pick");
  };
  // An arrow key that leaves the week opens the month first, so there is a day to land on.
  const onCalendarKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const key = (e.target as HTMLElement).dataset.day?.split("-").map(Number);
    if (month || !key || key.length !== 3) return;
    const at = new Date(key[0]!, key[1]! - 1, key[2]!);
    const next = moveFocus(at, e.key, { shift: e.shiftKey });
    if (next && compareDay(startOfWeek(next), startOfWeek(at)) !== 0) setMonth(true);
  };
  const openMonth = () => {
    setMonth(true);
    if (step !== "pick") setStep("pick");
    root.current?.querySelector<HTMLElement>('[data-day][tabindex="0"]')?.focus({ preventScroll: true });
  };

  const mark = usePlay(view, (_, next) => (next === "done" ? "draw" : undefined));
  const asking = view === "pick";
  const heading = view === "done" ? "You're booked" : title;

  return (
    <section
      ref={root}
      aria-label={typeof title === "string" ? title : "Booking"}
      data-step={view}
      className={cn(
        "mx-auto w-full max-w-[440px] overflow-hidden rounded-2xl border border-border bg-card text-[13px] leading-5 text-card-foreground",
        "shadow-[0_1px_2px_rgb(0_0_0/0.04),inset_0_1px_0_color-mix(in_srgb,white_4%,transparent)]",
        className,
      )}
    >
      <MotionStyle />
      <style href="kn-bk" precedence="default">
        {CSS}
      </style>
      <div className="flex flex-col gap-0.5 px-4 pt-4 pb-3">
        <h3 className="text-[15px] font-semibold tracking-[-0.01em] [overflow-wrap:anywhere]">
          <SwapText value={view === "done"}>{heading}</SwapText>
        </h3>
        {description && <p className="text-muted-foreground [overflow-wrap:anywhere]">{description}</p>}
      </div>

      {/* The day: the whole month, or the week it was chosen from. */}
      <Fold open={view !== "done"} ms={MOTION.travel} className={SETTLE}>
        <div className={cn("relative px-4 pb-2", busy && "pointer-events-none")} onKeyDownCapture={onCalendarKey}>
          <div className="kn-bk-cal" data-week={month ? undefined : ""} style={{ "--weeks": grid.length / 7, "--week": week } as CSSProperties}>
            <Calendar
              mode="single"
              fixedWeeks={false}
              value={picked ? { from: day } : null}
              defaultMonth={day}
              onValueChange={(v) => pickDay(v.from)}
              min={min}
              max={max}
              isDateDisabled={isDateDisabled}
              locale={locale}
              onMonthChange={setShown}
            />
          </div>
          {!month && (
            <button
              type="button"
              aria-label="Show the whole month"
              aria-expanded={false}
              disabled={busy}
              onClick={openMonth}
              className={cn("absolute top-0 right-4 grid size-7 cursor-pointer place-items-center rounded-[8px] text-muted-foreground pointer-coarse:-top-1 pointer-coarse:size-9 [&_svg]:size-4 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground", PRESS, focusRing)}
            >
              {Glyph.down}
            </button>
          )}
        </div>
      </Fold>

      {/* The booking: the pressed time lands here and stays through the confirmation. */}
      <Fold open={!asking} ms={MOTION.travel} className={cn(SETTLE, "relative z-10", !asking && "[&>*]:overflow-visible!")}>
        <div ref={summary} tabIndex={-1} role="group" aria-label="Your booking" className={cn(LINE, "border-t border-border/80 px-4 py-3 outline-none")}>
          <span key={view === "done" ? "done" : "time"} data-kn-m={mark} className={cn("grid h-6 place-items-center [&_svg]:size-[18px]", view === "done" ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground")}>
            {view === "done" ? Glyph.check : Glyph.clock}
          </span>
          <div className="flex min-w-0 items-center justify-between gap-3">
            <div className="min-w-0">
              <span ref={label} data-slot="booking-time" className="block w-fit text-[15px] leading-6 font-semibold tabular-nums">
                {range}
              </span>
              <span className="block text-muted-foreground tabular-nums">
                {dayLabel(day, { locale })}, <span className="whitespace-nowrap">{formatDuration(duration)}</span>
                {repeatText}
              </span>
            </div>
            {view === "done" && (
              <Button
                variant="secondary"
                size="sm"
                className={cn("flex-none", PRESS)}
                onClick={() => {
                  setStep("pick");
                  setStart(null);
                  setBooked(null);
                  setNote("");
                  setPicked(false);
                  setMonth(true);
                }}
              >
                Book another
              </Button>
            )}
          </div>
        </div>
      </Fold>

      {/* The times of the day. */}
      <Fold open={asking && picked && !month} ms={MOTION.travel} className={SETTLE}>
        <div className="flex flex-col gap-3 border-t border-border/80 px-4 py-3">
          <div className="flex min-h-7 items-center justify-between gap-3">
            <h4 className="min-w-0 font-medium">
              {dayLabel(day, { locale })}
              <span className="font-normal text-muted-foreground tabular-nums">{open ? `, ${open} open` : ", full"}</span>
            </h4>
            {durations.length > 1 && <Select aria-label="Duration" size="sm" value={String(duration)} onChange={(e) => setDuration(Number(e.target.value))} options={durations.map((d) => ({ value: String(d), label: formatDuration(d) }))} className="w-auto flex-none" />}
          </div>
          <TimeSlots
            slots={slots}
            value={slot?.start ?? null}
            onValueChange={pickTime}
            timeZone={tz}
            locale={locale}
            hourCycle={hourCycle}
            showZone={false}
            label={`Times on ${dayLabel(day, { locale })}`}
            empty="No times left on this day. Try another day."
            listClassName="grid grid-cols-3 max-h-none overflow-visible pr-0 [&_[role=option]]:px-1 [&_[role=option]>span]:hidden"
          />
          <p className="flex flex-wrap items-center gap-x-1.5 text-[12px] text-muted-foreground [&_svg]:size-3.5">
            {Glyph.globe}
            <span>Times in {zoneLabel(tz, slots[0]?.start ?? day, locale)}</span>
            {onChangeTimeZone && (
              <button type="button" onClick={onChangeTimeZone} className={cn("cursor-pointer rounded-[4px] font-medium text-foreground underline-offset-2 [@media(hover:hover)_and_(pointer:fine)]:hover:underline", focusRing)}>
                Change
              </button>
            )}
          </p>
        </div>
      </Fold>

      {/* What is left to say before booking. */}
      <Fold open={view === "confirm"} ms={MOTION.travel} className={SETTLE}>
        <div className="flex flex-col gap-3 px-4 pb-4">
          <div className="flex flex-col gap-1">
            {hostLine && <Fact icon={Glyph.globe}>{hostLine}</Fact>}
            {where && (
              <Fact icon={Glyph.where}>
                {where.label}
                {where.detail && `. ${where.detail}`}
              </Fact>
            )}
          </div>
          {recurrences.length > 0 && (
            <Select aria-label="Repeat" icon={Glyph.repeat} disabled={busy} value={recurrence} onChange={(e) => setRecurrence(e.target.value as Recurrence)} options={RECURRENCES.filter((r) => recurrences.includes(r.value)).map((r) => (r.value === "none" ? { ...r, label: "Does not repeat" } : r))} />
          )}
          {notePlaceholder !== null && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor={noteId} className="font-medium">
                Note{host ? ` for ${host.name.split(" ")[0]}` : ""}
              </label>
              <Textarea id={noteId} rows={2} value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} placeholder={notePlaceholder} />
            </div>
          )}
        </div>
      </Fold>

      <Fold open={view !== "done"} ms={MOTION.travel} className={SETTLE}>
        <div className="flex min-h-14 items-center justify-between gap-2 border-t border-border/80 px-4 py-3">
          {view === "confirm" || view === "done" ? (
            <Button variant="ghost" icon={Glyph.back} onClick={() => setStep("pick")} disabled={busy} className={cn("-ml-2", PRESS)}>
              Back
            </Button>
          ) : (
            <span className="min-w-0 text-muted-foreground tabular-nums">{!picked || month ? "Pick a day" : slot ? `${dayLabel(day, { locale, short: true })}, ${range}` : open ? "Pick a time to continue" : "Pick another day"}</span>
          )}
          <div className="flex flex-none gap-2">
            {asking && onCancel && (
              <Button variant="ghost" onClick={onCancel} className={PRESS}>
                Cancel
              </Button>
            )}
            {asking && slot && !month && (
              <Button onClick={() => setStep("confirm")} className={PRESS}>
                Continue
              </Button>
            )}
            {!asking && (
              <Button loading={busy} onClick={confirm} className={cn("min-w-[8.5rem]", PRESS)}>
                {confirmLabel}
              </Button>
            )}
          </div>
        </div>
      </Fold>

      <span role="status" className="sr-only">
        {view === "done" ? `You're booked: ${dayLabel(day, { locale })}, ${range}${repeatText}.` : ""}
      </span>
    </section>
  );
}

export default BookingCard;
