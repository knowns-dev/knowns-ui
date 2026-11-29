"use client";
/** @registry name="time-range-card" type="block" title="Time range card" description="Pick a start and an end time with duration chips and a Selected duration note; an end before the start is flagged and Apply waits. Built on select and segmented-control." */

import { useId, useState, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Button } from "../../button";
import { SegmentedControl } from "../../segmented-control";
import { Select } from "../../select";
import { clockLabel, clockOptions, clockRangeLabel, endFor, formatDuration, matchingDuration, rangeError, shortDuration } from "./schedule-utils";

/** Minutes after midnight. */
export interface TimeRange {
  start: number;
  end: number;
}

export interface TimeRangeCardProps {
  title?: ReactNode;
  /** Under the title, e.g. the day. */
  description?: ReactNode;
  value?: TimeRange;
  defaultValue?: TimeRange;
  onValueChange?: (range: TimeRange) => void;
  /** Minutes between the times in the selects. Default 30. */
  step?: number;
  /** The earliest and latest times offered, minutes after midnight. Default the whole day. */
  min?: number;
  max?: number;
  /** Duration chips in minutes. A chip sets the end from the start. Default 30, 60, 90, 120 and 180. Pass [] to hide them. */
  durations?: number[];
  hourCycle?: "12" | "24";
  applyLabel?: string;
  onApply?: (range: TimeRange) => void;
  onCancel?: () => void;
  className?: string;
}

const S = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const Clock = () => <svg {...S}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
const Arrow = () => <svg {...S}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
const Alert = () => <svg {...S}><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16v.01" /></svg>;

/** A start and an end on one day, with duration chips. Controlled or not; Apply hands the range back. */
export function TimeRangeCard({
  title = "Time range",
  description,
  value,
  defaultValue = { start: 9 * 60, end: 10 * 60 },
  onValueChange,
  step = 30,
  min = 0,
  max = 1440,
  durations = [30, 60, 90, 120, 180],
  hourCycle = "12",
  applyLabel = "Apply",
  onApply,
  onCancel,
  className,
}: TimeRangeCardProps) {
  const [own, setOwn] = useState<TimeRange>(defaultValue);
  const range = value ?? own;
  const id = useId();
  const error = rangeError(range.start, range.end);
  const chip = matchingDuration(range.start, range.end, durations);
  const times = clockOptions(min, max, step);
  // A value off the step (09:10 from your data) still shows in its select.
  const withValue = (m: number) => (times.includes(m) ? times : [...times, m].sort((a, b) => a - b));

  const set = (next: TimeRange) => {
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
  };

  return (
    <section aria-labelledby={`${id}-title`} className={cn("@container/range w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-xs", className)}>
      <div className="flex flex-col gap-0.5 px-4 pt-4 pb-3 @[400px]/range:px-5 @[400px]/range:pt-[18px]">
        <h3 id={`${id}-title`} className="text-[15px] font-semibold tracking-[-0.01em]">
          {title}
        </h3>
        {description && <p className="text-[12.5px] text-muted-foreground">{description}</p>}
      </div>

      <div className="flex flex-col gap-3.5 px-4 pt-1 pb-4 @[400px]/range:px-5 @[400px]/range:pb-[18px]">
        <div className="flex items-end gap-2">
          <label className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="text-[12.5px] font-medium text-muted-foreground">Start</span>
            <Select
              icon={<Clock />}
              value={String(range.start)}
              onChange={(e) => {
                const start = Number(e.target.value);
                // Keep the chosen length when the start moves, if it still fits the day.
                const len = range.end - range.start;
                set({ start, end: len > 0 && start + len <= max ? start + len : range.end });
              }}
              options={withValue(range.start).filter((m) => m < max).map((m) => ({ value: String(m), label: clockLabel(m, hourCycle) }))}
            />
          </label>
          <span aria-hidden className="grid h-8 flex-none place-items-center text-muted-foreground/70 [&_svg]:size-4 pointer-coarse:h-10">
            <Arrow />
          </span>
          <label className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="text-[12.5px] font-medium text-muted-foreground">End</span>
            <Select
              icon={<Clock />}
              invalid={!!error}
              aria-describedby={error ? `${id}-error` : undefined}
              value={String(range.end)}
              onChange={(e) => set({ start: range.start, end: Number(e.target.value) })}
              options={withValue(range.end).filter((m) => m > min).map((m) => ({ value: String(m), label: clockLabel(m, hourCycle) }))}
            />
          </label>
        </div>
        {error && (
          <p id={`${id}-error`} role="alert" className="-mt-1.5 flex items-center gap-1.5 text-[12.5px] text-red-700 dark:text-red-300 [&_svg]:size-3.5">
            <Alert />
            {error}
          </p>
        )}

        {durations.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[12.5px] font-medium text-muted-foreground">Duration</span>
            <SegmentedControl
              aria-label="Duration"
              value={chip === null ? "" : String(chip)}
              onValueChange={(v) => set({ start: range.start, end: endFor(range.start, Number(v), max) })}
              options={durations.map((d) => ({ value: String(d), label: shortDuration(d) }))}
              className="w-full"
            />
          </div>
        )}

        <div aria-live="polite" className="flex flex-col gap-px rounded-xl bg-muted px-3 py-2.5">
          <span className="text-[11.5px] font-medium text-muted-foreground">Selected duration</span>
          {error ? (
            <span className="text-[13.5px] font-medium text-muted-foreground/70">None yet</span>
          ) : (
            <span className="text-[13.5px] font-medium tabular-nums">
              {formatDuration(range.end - range.start)}, {clockRangeLabel(range.start, range.end, hourCycle)}
            </span>
          )}
        </div>
      </div>

      {(onApply || onCancel) && (
        <div className="flex justify-end gap-2 border-t p-4 @[400px]/range:px-5 @[400px]/range:py-3.5 [&>button]:flex-1 @[400px]/range:[&>button]:flex-none">
          {onCancel && (
            <Button variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
          )}
          {onApply && (
            <Button disabled={!!error} onClick={() => onApply(range)}>
              {applyLabel}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

export default TimeRangeCard;
