"use client";
/** @flow slug="book-a-meeting" */

/**
 * Book a meeting: the Booking Card (a day, a free time, confirm), a Time Range Card to ask for another time when no
 * free one fits, then the Day Agenda with the new event on its day. Wire `getSlots` to your availability API,
 * `onConfirm` to book and `onRequestTime` to send a time request. Steps and states: https://ui.knowns.dev/flows/book-a-meeting
 */
import { useCallback, useRef, useState, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Button } from "../button";
import { localZone, wallTime, zonedInstant } from "../calendar/calendar-zone";
import type { TimeSlot } from "../time-slots/time-slots";
import { BookingCard, type Booking, type Recurrence } from "../blocks/schedule/booking-card";
import { TimeRangeCard, type TimeRange } from "../blocks/schedule/time-range-card";
import { DayAgenda, type AgendaEvent, type AgendaPerson } from "../blocks/schedule/day-agenda";

export type BookAMeetingStage = "book" | "request" | "agenda";

export interface BookAMeetingFlowProps {
  /** The slots of a day for a duration, from your availability API. Booked slots come back disabled. */
  getSlots: (day: Date, duration: number) => TimeSlot[];
  title?: ReactNode;
  description?: ReactNode;
  durations?: number[];
  defaultDuration?: number;
  recurrences?: Recurrence[];
  defaultRecurrence?: Recurrence;
  /** The day open first, and the agenda's day until something is booked. */
  defaultDay?: Date;
  /** A time picked from the start (a slot's start on `defaultDay`). */
  defaultTime?: Date;
  /** With `defaultTime`: open on the confirm summary, for a link that already holds the time. */
  defaultConfirm?: boolean;
  min?: Date;
  max?: Date;
  isDateDisabled?: (d: Date) => boolean;
  /** IANA zone the times are shown in. Default the viewer's. */
  timeZone?: string;
  host?: { name: string; timeZone?: string };
  where?: { label: string; detail?: string };
  /** Books the slot. The agenda opens once this resolves. */
  onConfirm?: (booking: Booking) => void | Promise<void>;
  /** Asks the host for a time outside the free slots. Without it there is no "Ask for a time". */
  onRequestTime?: (day: Date, range: TimeRange) => void | Promise<void>;
  /** The earliest and latest times a request offers, minutes after midnight. Default 7 AM to 9 PM. */
  requestHours?: { min: number; max: number };
  /** The person's events, for the agenda. The new booking is added to them. */
  events: AgendaEvent[];
  /** The new event's title in the agenda. Default "New meeting". */
  eventTitle?: string;
  /** Who the new event is with, for its avatars. */
  people?: AgendaPerson[];
  onEventClick?: (event: AgendaEvent) => void;
  locale?: string;
  hourCycle?: "12" | "24";
  /** Controlled stage. Leave it out and the flow keeps its own. */
  stage?: BookAMeetingStage;
  defaultStage?: BookAMeetingStage;
  onStageChange?: (stage: BookAMeetingStage) => void;
  className?: string;
}

const startOfToday = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

/** Pick a day and a time, confirm, see it on the day. */
export function BookAMeetingFlow({ getSlots, title, description, durations, defaultDuration, recurrences, defaultRecurrence, defaultDay, defaultTime, defaultConfirm = false, min, max, isDateDisabled, timeZone, host, where, onConfirm, onRequestTime, requestHours = { min: 7 * 60, max: 21 * 60 }, events, eventTitle = "New meeting", people, onEventClick, locale, hourCycle, stage: stageProp, defaultStage = "book", onStageChange, className }: BookAMeetingFlowProps) {
  const tz = timeZone ?? localZone();
  const [own, setOwn] = useState<BookAMeetingStage>(defaultStage);
  const stage = stageProp ?? own;
  const go = (s: BookAMeetingStage) => {
    setOwn(s);
    onStageChange?.(s);
  };
  const [added, setAdded] = useState<AgendaEvent[]>([]);
  const [day, setDay] = useState<Date>(() => defaultDay ?? startOfToday());
  // The day the card shows: it asks for that day's slots whenever the day changes.
  const shownDay = useRef<Date>(day);
  const slotsFor = useCallback(
    (d: Date, duration: number) => {
      shownDay.current = d;
      return getSlots(d, duration);
    },
    [getSlots],
  );
  const dayOf = (t: Date) => {
    const w = wallTime(t, tz);
    return new Date(w.year, w.month - 1, w.day);
  };
  const at = (d: Date, minutes: number) => zonedInstant(tz, d.getFullYear(), d.getMonth() + 1, d.getDate(), Math.floor(minutes / 60), minutes % 60);
  const dayText = new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric" }).format(day);

  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)}>
      {stage === "book" && (
        <>
          <BookingCard
            title={title}
            description={description}
            getSlots={slotsFor}
            durations={durations}
            defaultDuration={defaultDuration}
            recurrences={recurrences}
            defaultRecurrence={defaultRecurrence}
            defaultDay={day}
            defaultTime={defaultTime}
            defaultStep={defaultConfirm && defaultTime ? "confirm" : "pick"}
            min={min}
            max={max}
            isDateDisabled={isDateDisabled}
            timeZone={tz}
            host={host}
            where={where}
            locale={locale}
            hourCycle={hourCycle}
            onConfirm={async (b) => {
              await onConfirm?.(b);
              setAdded((a) => [...a, { id: `booked-${b.start.getTime()}`, title: eventTitle, start: b.start, end: b.end, people, mine: true, link: where ? { label: where.label } : undefined }]);
              setDay(dayOf(b.start));
              go("agenda");
            }}
          />
          {onRequestTime && (
            <Button
              variant="ghost"
              className="self-start"
              onClick={() => {
                setDay(shownDay.current);
                go("request");
              }}
            >
              None of these work? Ask for a time
            </Button>
          )}
        </>
      )}

      {stage === "request" && (
        <TimeRangeCard
          title="Ask for a time"
          description={`${dayText}. ${host ? `${host.name} gets the request.` : "The request goes out to accept or decline."}`}
          min={requestHours.min}
          max={requestHours.max}
          hourCycle={hourCycle}
          applyLabel="Send request"
          onCancel={() => go("book")}
          onApply={async (r) => {
            await onRequestTime?.(day, r);
            setAdded((a) => [...a, { id: `asked-${day.getTime()}-${r.start}`, title: eventTitle, start: at(day, r.start), end: at(day, r.end), status: "proposed", people, mine: true }]);
            go("agenda");
          }}
        />
      )}

      {stage === "agenda" && (
        <>
          <DayAgenda key={day.getTime()} events={[...events, ...added]} defaultValue={day} onEventClick={onEventClick} timeZone={tz} locale={locale} hourCycle={hourCycle} />
          <Button variant="secondary" className="self-start" onClick={() => go("book")}>
            Book another
          </Button>
        </>
      )}
    </div>
  );
}

export default BookAMeetingFlow;
