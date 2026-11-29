"use client";
/** @registry name="day-agenda" type="block" title="Day agenda" description="A month calendar beside the chosen day's events: time, title, status tint, avatars, room or call link, with a filter, an Add button and an empty day. Built on calendar, badge and avatar." */

import { useMemo, useState, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { Avatar, AvatarGroup } from "../../avatar";
import { Badge, type BadgeTone } from "../../badge";
import { Button } from "../../button";
import { Calendar } from "../../calendar/calendar";
import { localZone } from "../../calendar/calendar-zone";
import { SegmentedControl } from "../../segmented-control";
import { dayKeyIn, dayLabel, daySummary, eventDays, eventsOnDay, filterEvents, formatDuration, initialsOf, statusOf, timeRangeLabel, type AgendaEvent, type AgendaFilter, type AgendaStatus } from "./schedule-utils";

export type { AgendaEvent, AgendaFilter, AgendaPerson, AgendaStatus } from "./schedule-utils";

const STATUS: Record<AgendaStatus, { label: string; tone: BadgeTone }> = {
  confirmed: { label: "Confirmed", tone: "success" },
  tentative: { label: "Tentative", tone: "warning" },
  canceled: { label: "Canceled", tone: "danger" },
  proposed: { label: "Proposed", tone: "info" },
  invited: { label: "Invited", tone: "info" },
};

const S = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const Glyph = {
  clock: <svg {...S}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
  pin: <svg {...S}><path d="M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>,
  video: <svg {...S}><path d="M4 7h11v10H4zM15 10l5-3v10l-5-3" /></svg>,
  plus: <svg {...S}><path d="M12 5v14M5 12h14" /></svg>,
  cal: <svg {...S}><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /></svg>,
};

const FILTERS: { value: AgendaFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "mine", label: "Mine" },
  { value: "confirmed", label: "Confirmed" },
];

interface LabelProps {
  timeZone: string;
  locale?: string;
  hourCycle?: "12" | "24";
}

/** One event: title and status, time and where, then who. `compact` drops the time column's job into the card. */
export function AgendaEventCard({ event: e, compact, onClick, timeZone, locale, hourCycle }: LabelProps & { event: AgendaEvent; compact?: boolean; onClick?: (e: AgendaEvent) => void }) {
  const status = statusOf(e);
  const off = status === "canceled";
  const range = timeRangeLabel(e.start, e.end, { timeZone, locale, hourCycle });
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick ? () => onClick(e) : undefined}
      className={cn(
        "flex w-full min-w-0 flex-col gap-1.5 rounded-xl border bg-card p-3 text-left",
        status === "proposed" && "border-dashed border-foreground/40 bg-muted/50",
        onClick && "cursor-pointer transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted/60",
        onClick && focusRing,
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className={cn("min-w-0 flex-1 truncate text-[13.5px] font-medium", off && "text-muted-foreground line-through decoration-muted-foreground/50")}>{e.title}</span>
        <Badge size="sm" tone={STATUS[status].tone} variant="soft" shape="pill" className="flex-none">
          {STATUS[status].label}
        </Badge>
      </span>
      <span className="flex flex-col gap-1 text-[12.5px] text-muted-foreground @[520px]/agenda:flex-row @[520px]/agenda:flex-wrap @[520px]/agenda:gap-x-3 [&_svg]:size-[13px] [&_svg]:flex-none">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          {Glyph.clock}
          {range}
        </span>
        {(e.place || e.link) && !compact && (
          <span className="inline-flex min-w-0 items-center gap-1.5">
            {e.place ? Glyph.pin : Glyph.video}
            {e.link?.href && !off ? (
              <a href={e.link.href} onClick={(ev) => ev.stopPropagation()} className="truncate underline-offset-2 hover:text-foreground hover:underline">
                {e.link.label}
              </a>
            ) : (
              <span className="truncate">{e.place ?? e.link?.label}</span>
            )}
          </span>
        )}
      </span>
      {!off && (e.people?.length || e.note) ? (
        <span className="flex items-center gap-2 pt-0.5">
          {!!e.people?.length && (
            <AvatarGroup size="sm" max={4} label={e.people.map((p) => p.name).join(", ")}>
              {e.people.map((p) => (
                // The stack overlaps each face by a third: one letter stays readable, two get cut.
                <Avatar key={p.name} label={p.name} initials={p.initials ?? initialsOf(p).slice(0, 1)} hue={p.hue} src={p.src} />
              ))}
            </AvatarGroup>
          )}
          {e.note && <span className="text-[12px] text-muted-foreground">{e.note}</span>}
        </span>
      ) : null}
    </Tag>
  );
}

/** A day's events, each with its start and length beside it (or, `compact`, the card alone). */
export function AgendaDayList({ events, compact, onEventClick, empty, timeZone, locale, hourCycle, className }: LabelProps & { events: readonly AgendaEvent[]; compact?: boolean; onEventClick?: (e: AgendaEvent) => void; empty?: ReactNode; className?: string }) {
  if (!events.length) return <>{empty ?? null}</>;
  const clock = new Intl.DateTimeFormat(locale, { timeZone, hour: "numeric", minute: "2-digit", ...(hourCycle ? { hour12: hourCycle === "12" } : {}) });
  return (
    <ol className={cn("flex flex-col gap-2", className)}>
      {events.map((e) => {
        const off = statusOf(e) === "canceled";
        return (
          <li key={e.id} className="flex min-w-0 gap-3">
            {!compact && (
              <span className="flex w-[66px] flex-none flex-col gap-px pt-2.5 whitespace-nowrap @[520px]/agenda:w-[70px]">
                <span className={cn("text-[12.5px] font-medium tabular-nums", off && "text-muted-foreground")}>{clock.format(e.start)}</span>
                <span className="text-[11.5px] text-muted-foreground">{formatDuration((e.end.getTime() - e.start.getTime()) / 60000)}</span>
              </span>
            )}
            <AgendaEventCard event={e} compact={compact} onClick={onEventClick} timeZone={timeZone} locale={locale} hourCycle={hourCycle} />
          </li>
        );
      })}
    </ol>
  );
}

export interface DayAgendaProps {
  events: AgendaEvent[];
  /** The selected day (its local year, month and day). Pass it to control the day. */
  value?: Date;
  defaultValue?: Date;
  onValueChange?: (day: Date) => void;
  filter?: AgendaFilter;
  defaultFilter?: AgendaFilter;
  onFilterChange?: (filter: AgendaFilter) => void;
  /** Hide the filter. Default shown. */
  filters?: boolean;
  /** Shows Add, with the selected day. */
  onAdd?: (day: Date) => void;
  onEventClick?: (event: AgendaEvent) => void;
  /** The zone events are placed and shown in, IANA. Default the viewer's. */
  timeZone?: string;
  locale?: string;
  hourCycle?: "12" | "24";
  /** What an empty day says. Default "Nothing on <weekday>" and an Add button when onAdd is set. */
  empty?: ReactNode;
  className?: string;
}

/**
 * A day agenda: the month on the left with a dot on every day that has events, the chosen day's events on the right,
 * earliest first. Stacks under 640px. Controlled or not; events come in as props.
 */
export function DayAgenda({ events, value, defaultValue, onValueChange, filter, defaultFilter = "all", onFilterChange, filters = true, onAdd, onEventClick, timeZone, locale, hourCycle, empty, className }: DayAgendaProps) {
  const tz = timeZone ?? localZone();
  const [ownDay, setOwnDay] = useState<Date>(() => {
    const d = defaultValue ?? new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });
  const day = value ?? ownDay;
  const [ownFilter, setOwnFilter] = useState<AgendaFilter>(defaultFilter);
  const current = filter ?? ownFilter;
  const busyDays = useMemo(() => eventDays(events, tz), [events, tz]);
  const all = useMemo(() => eventsOnDay(events, day, tz), [events, day, tz]);
  const shown = filterEvents(all, current);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "long" }).format(day);

  const pickDay = (d: Date) => {
    if (value === undefined) setOwnDay(d);
    onValueChange?.(d);
  };
  const pickFilter = (f: AgendaFilter) => {
    if (filter === undefined) setOwnFilter(f);
    onFilterChange?.(f);
  };

  const emptyState =
    empty ??
    (all.length ? (
      <p className="rounded-xl border border-border border-dashed px-4 py-8 text-center text-[13px] text-muted-foreground">No events match this filter.</p>
    ) : (
      <div className="flex flex-col items-center gap-1.5 rounded-xl border border-border border-dashed px-4 py-10 text-center">
        <span className="mb-1 grid size-9 place-items-center rounded-[10px] bg-muted [&_svg]:size-[18px]">{Glyph.cal}</span>
        <p className="text-[13.5px] font-medium">Nothing on {weekday}</p>
        <p className="text-[12.5px] text-muted-foreground">The day is clear.</p>
        {onAdd && (
          <Button variant="secondary" size="sm" icon={Glyph.plus} onClick={() => onAdd(day)} className="mt-2">
            Add event
          </Button>
        )}
      </div>
    ));

  return (
    <section aria-label="Agenda" className={cn("@container/agenda w-full overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-xs", className)}>
      <div className="flex flex-col @[640px]/agenda:flex-row">
        <div className="flex flex-col gap-3 border-b p-4 @[640px]/agenda:border-r @[640px]/agenda:border-b-0 @[640px]/agenda:p-5">
          <Calendar
            mode="single"
            value={{ from: day }}
            onValueChange={(v) => pickDay(v.from)}
            locale={locale}
            className="mx-auto"
            renderDay={(d, s) => (busyDays.has(dayKeyIn(d)) ? <span aria-hidden className={cn("mx-auto block size-1 rounded-full", s.selected ? "bg-primary-foreground" : "bg-muted-foreground")} /> : null)}
          />
          <p className="hidden items-center gap-1.5 text-[12px] text-muted-foreground @[640px]/agenda:flex">
            <span aria-hidden className="size-1 rounded-full bg-muted-foreground" />
            Days with events
          </p>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3.5 p-4 @[640px]/agenda:p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5">
            <div className="flex min-w-0 flex-col gap-px whitespace-nowrap">
              <h3 className="text-[15px] font-semibold tracking-[-0.01em]">{dayLabel(day, { locale })}</h3>
              <p aria-live="polite" className="text-[12.5px] text-muted-foreground">
                {daySummary(all)}
              </p>
            </div>
            {(filters || onAdd) && (
              <div className="flex grow items-center justify-end gap-2">
                {filters && <SegmentedControl aria-label="Show" options={FILTERS} value={current} onValueChange={(v) => pickFilter(v as AgendaFilter)} className="grow @[520px]/agenda:grow-0" />}
                {onAdd && (
                  <Button icon={Glyph.plus} onClick={() => onAdd(day)}>
                    Add
                  </Button>
                )}
              </div>
            )}
          </div>
          {shown.length ? <AgendaDayList events={shown} onEventClick={onEventClick} timeZone={tz} locale={locale} hourCycle={hourCycle} /> : emptyState}
        </div>
      </div>
    </section>
  );
}

export default DayAgenda;
