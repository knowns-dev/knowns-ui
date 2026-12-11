"use client";
/** @registry name="booking-card" type="block" title="Booking card" description="Book a meeting in one card: a month calendar, the day's free times, a duration, a repeat rule and the time zone, then a confirm step with a summary and a note, and a booked state. Built on calendar and time-slots." */

import { useId, useMemo, useState, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { MotionStyle } from "@/registry/knowns/lib/knowns/motion";
import { Button } from "../../button";
import { Calendar } from "../../calendar/calendar";
import { localZone, wallTime, zoneLabel } from "../../calendar/calendar-zone";
import { SegmentedControl } from "../../segmented-control";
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
  /** Repeat choices. Default Never, Weekly, Every 2 weeks, Monthly. Pass [] to hide the row. */
  recurrences?: Recurrence[];
  defaultRecurrence?: Recurrence;
  /** The day open first. Default today. */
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
  globe: <svg {...S}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" /></svg>,
  repeat: <svg {...S}><path d="M17 2l3 3-3 3M4 11V9a4 4 0 014-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 01-4 4H4" /></svg>,
  cal: <svg {...S}><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /></svg>,
  where: <svg {...S}><path d="M4 7h11v10H4zM15 10l5-3v10l-5-3" /></svg>,
  back: <svg {...S}><path d="M15 6l-6 6 6 6" /></svg>,
  check: <svg {...S} strokeWidth={2}><path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} className="kn-m-stroke" /></svg>,
};

const today = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

/** One row of the confirm step's summary. */
function Row({ icon, label, value, detail }: { icon: ReactNode; label: string; value: ReactNode; detail?: ReactNode }) {
  return (
    <div className="flex gap-3 border-b border-border/75 py-3 last:border-b-0">
      <span className="grid size-8 flex-none place-items-center rounded-[10px] bg-muted text-foreground [&_svg]:size-4">{icon}</span>
      <div className="flex min-w-0 flex-col gap-px">
        <span className="text-[11.5px] font-medium text-muted-foreground">{label}</span>
        <span className="text-[13px] font-medium tabular-nums [overflow-wrap:anywhere]">{value}</span>
        {detail && <span className="text-[12.5px] text-muted-foreground tabular-nums [overflow-wrap:anywhere]">{detail}</span>}
      </div>
    </div>
  );
}

/**
 * A booking card: pick a day, a free time, how long and how often, then confirm with a summary. Slots come from
 * `getSlots`, so the card never fetches; it is narrow-first and lays the calendar beside the times from 560px.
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
  const [day, setDay] = useState<Date>(() => defaultDay ?? today());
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

  const slots = useMemo(() => getSlots(day, duration), [getSlots, day, duration]);
  const slot = start ? slots.find((s) => s.start.getTime() === start.getTime() && !s.disabled) ?? null : null;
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
      setStep("done");
    } finally {
      setBusy(false);
    }
  };

  const header = (heading: ReactNode, sub?: ReactNode) => (
    <div className="flex flex-col gap-0.5 border-b border-border/80 px-4 pt-4 pb-3 @[560px]/booking:px-5 @[560px]/booking:pt-[18px] @[560px]/booking:pb-3.5">
      <h3 className="text-[15px] font-semibold tracking-[-0.01em] [overflow-wrap:anywhere]">{heading}</h3>
      {sub && <p className="text-[12.5px] text-muted-foreground [overflow-wrap:anywhere]">{sub}</p>}
    </div>
  );

  return (
    <section
      aria-label={typeof title === "string" ? title : "Booking"}
      className={cn(
        "@container/booking w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground",
        "shadow-[0_1px_2px_rgb(0_0_0/0.04),inset_0_1px_0_color-mix(in_srgb,white_4%,transparent)]",
        className,
      )}
    >
      <MotionStyle />
      {step === "pick" && (
        <>
          {header(title, description)}
          <div className="grid gap-5 p-4 @[560px]/booking:grid-cols-[auto_minmax(0,1fr)] @[560px]/booking:p-5">
            <Calendar
              mode="single"
              value={{ from: day }}
              onValueChange={(v) => {
                setDay(v.from);
                setStart(null);
              }}
              min={min}
              max={max}
              isDateDisabled={isDateDisabled}
              locale={locale}
              className="mx-auto @[560px]/booking:mx-0"
            />
            <div className="flex min-w-0 flex-col gap-2.5">
              <div className="flex h-8 items-center justify-between gap-3">
                <h4 className="text-[13.5px] font-semibold">{dayLabel(day, { locale })}</h4>
                <span className="text-[12.5px] text-muted-foreground tabular-nums">{open ? `${open} open` : "Full"}</span>
              </div>
              <TimeSlots
                slots={slots}
                value={slot?.start ?? null}
                onValueChange={(s) => setStart(s.start)}
                timeZone={tz}
                locale={locale}
                hourCycle={hourCycle}
                showZone={false}
                label={`Times on ${dayLabel(day, { locale })}`}
                empty="No times left on this day. Try another day."
                listClassName="grid grid-cols-3 max-h-none @[560px]/booking:flex @[560px]/booking:max-h-[18.5rem] @max-[559px]/booking:[&_[role=option]>span]:hidden"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 px-4 pb-4 @[560px]/booking:px-5 @[560px]/booking:pb-[18px]">
            <div className="flex flex-col gap-1.5 @[560px]/booking:flex-row @[560px]/booking:items-center @[560px]/booking:gap-3">
              <span className="text-[12.5px] font-medium text-muted-foreground @[560px]/booking:w-[84px]">Duration</span>
              <SegmentedControl
                aria-label="Duration"
                value={String(duration)}
                onValueChange={(v) => setDuration(Number(v))}
                options={durations.map((d) => ({ value: String(d), label: formatDuration(d) }))}
                className="w-full @[560px]/booking:w-auto"
              />
            </div>
            {recurrences.length > 0 && (
              <div className="flex flex-col gap-1.5 @[560px]/booking:flex-row @[560px]/booking:items-center @[560px]/booking:gap-3">
                <span id={`${noteId}-repeat`} className="text-[12.5px] font-medium text-muted-foreground @[560px]/booking:w-[84px]">
                  Repeat
                </span>
                <Select
                  aria-labelledby={`${noteId}-repeat`}
                  icon={Glyph.repeat}
                  value={recurrence}
                  onChange={(e) => setRecurrence(e.target.value as Recurrence)}
                  options={RECURRENCES.filter((r) => recurrences.includes(r.value))}
                  className="w-full @[560px]/booking:w-56"
                />
              </div>
            )}
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12.5px] text-muted-foreground [&_svg]:size-3.5">
              {Glyph.globe}
              <span>Times in {zoneLabel(tz, slots[0]?.start ?? day, locale)}</span>
              {onChangeTimeZone && (
                <button type="button" onClick={onChangeTimeZone} className="cursor-pointer rounded-[4px] font-medium text-foreground underline-offset-2 [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  Change
                </button>
              )}
            </p>
          </div>

          <div className="flex flex-col gap-3 border-t border-border/80 bg-muted/20 p-4 @[560px]/booking:flex-row @[560px]/booking:items-center @[560px]/booking:justify-between @[560px]/booking:px-5 @[560px]/booking:py-3.5">
            <div aria-live="polite" className="flex min-h-[2.375rem] min-w-0 flex-col justify-center gap-px">
              {slot ? (
                <>
                  <span className="text-[13px] font-medium tabular-nums">
                    {dayLabel(day, { locale, short: true })}, {range}
                  </span>
                  <span className="text-[12.5px] text-muted-foreground tabular-nums">
                    {formatDuration(duration)}
                    {repeatText}
                  </span>
                </>
              ) : (
                <span className="text-[13px] text-muted-foreground">Pick a time to continue</span>
              )}
            </div>
            <div className="flex gap-2 [&>button]:flex-1 @[560px]/booking:[&>button]:flex-none">
              {onCancel && (
                <Button variant="secondary" onClick={onCancel} className="transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97]">
                  Cancel
                </Button>
              )}
              <Button disabled={!slot} onClick={() => setStep("confirm")} className="min-w-[5.75rem] transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97]">
                Continue
              </Button>
            </div>
          </div>
        </>
      )}

      {step === "confirm" && slot && (
        <>
          {header(`Confirm your ${typeof title === "string" && /call/i.test(title) ? "call" : "booking"}`, host ? `Check the details, then book. ${host.name} gets the invite.` : "Check the details, then book.")}
          <div className="px-4 py-1 @[560px]/booking:px-5">
            <Row icon={Glyph.cal} label="When" value={dayLabel(day, { locale })} detail={`${range} (${formatDuration(duration)})`} />
            {recurrences.length > 0 && <Row icon={Glyph.repeat} label="Repeats" value={recurrenceLabel(recurrence)} detail={recurrence === "none" ? "Just this once" : "Until you cancel"} />}
            <Row icon={Glyph.globe} label="Time zone" value={zoneLabel(tz, slot.start, locale)} detail={hostLine} />
            {where && <Row icon={Glyph.where} label="Where" value={where.label} detail={where.detail} />}
          </div>
          {notePlaceholder !== null && (
            <div className="flex flex-col gap-1.5 px-4 pt-1 pb-4 @[560px]/booking:px-5 @[560px]/booking:pb-[18px]">
              <label htmlFor={noteId} className="text-[12.5px] font-medium text-muted-foreground">
                Note{host ? ` for ${host.name.split(" ")[0]}` : ""}
              </label>
              <Textarea id={noteId} rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={notePlaceholder} />
            </div>
          )}
          <div className="flex items-center justify-between gap-2 border-t border-border/80 bg-muted/20 p-4 @[560px]/booking:px-5 @[560px]/booking:py-3.5">
            <Button variant="ghost" icon={Glyph.back} onClick={() => setStep("pick")} disabled={busy} className="transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97]">
              Back
            </Button>
            <Button loading={busy} onClick={confirm} className="min-w-[8.5rem] transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97]">
              {confirmLabel}
            </Button>
          </div>
        </>
      )}

      {step === "done" && slot && (
        <div role="status" className="flex flex-col items-center gap-1.5 px-6 py-10 text-center">
          <span data-kn-m="draw" className="mb-1 grid size-9 place-items-center rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 [&_svg]:size-[18px]">{Glyph.check}</span>
          <h3 className="text-[15px] font-semibold">You&apos;re booked</h3>
          <p className="text-[13px] text-muted-foreground tabular-nums">
            {dayLabel(day, { locale })}, {range}
            {repeatText}
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3 transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97]"
            onClick={() => {
              setStep("pick");
              setStart(null);
              setNote("");
            }}
          >
            Book another
          </Button>
        </div>
      )}
    </section>
  );
}

export default BookingCard;
