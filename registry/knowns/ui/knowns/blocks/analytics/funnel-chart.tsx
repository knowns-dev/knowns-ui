"use client";
/** @registry name="funnel-chart" type="block" title="Funnel chart" description="Steps from the first touch to the last as bars on one scale: the count of each step, its share of the first or the share that moved on from the step before, the people lost, and the step with the largest drop marked. Stacked rows for a narrow card, one row per step in a wide one." */

/**
 * FunnelChart: a list of steps, each a row with its label, a bar scaled to the first step and its numbers. The note on the
 * right is the share of the first step and the count lost ("share"), or the share that moved on from the step before
 * ("step", the usual sales pipeline reading). The step that loses the most gets a "Largest drop" badge and an amber bar.
 * It is a list, so it reads in order with a screen reader; every bar is named by its step and numbers. No motion: the
 * bars are the final state on the first render and when the data changes.
 */
import { useMemo, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Badge } from "../../badge";
import { Progress } from "../../progress";
import { funnelRows, type FunnelStep } from "./funnel-chart-utils";

export { conversion, funnelRows, type FunnelRow, type FunnelStep } from "./funnel-chart-utils";

export interface FunnelChartProps {
  steps: FunnelStep[];
  /** "share" (default): share of the first step and the count lost. "step": the share that moved on from the step before. */
  note?: "share" | "step";
  /** "stacked" (default): the label and numbers on a line, the bar under them, with a step number. "row": label, bar and numbers on one line from 420px of container width, stacked below. */
  layout?: "stacked" | "row";
  /** Mark the step that loses the most. Default true. */
  highlightDrop?: boolean;
  /** Format a count. Default: grouped digits. */
  format?: (n: number) => string;
  /** What a count is, for the bar names: "people" (default), "leads", "deals". */
  unit?: string;
  /** Badge text on the largest drop. Default "Largest drop". */
  dropLabel?: ReactNode;
  className?: string;
}

const grouped = (n: number) => n.toLocaleString("en-US");

export function FunnelChart({ steps, note = "share", layout = "stacked", highlightDrop = true, format = grouped, unit = "people", dropLabel = "Largest drop", className }: FunnelChartProps) {
  const rows = useMemo(() => funnelRows(steps), [steps]);
  const top = rows[0]?.n ?? 0;
  const noteOf = (i: number) => {
    const r = rows[i]!;
    if (note === "step") return i ? `${r.step}% moved on` : "";
    return `${r.share.toFixed(1)}%`;
  };
  if (!rows.length) return <p className={cn("py-6 text-center text-[13px] text-muted-foreground", className)}>No steps yet</p>;

  if (layout === "row") {
    return (
      <ol className={cn("@container flex flex-col gap-3", className)}>
        {rows.map((s, i) => {
          const drop = highlightDrop && s.worst;
          return (
            <li key={s.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 text-[13px] @[420px]:grid-cols-[minmax(84px,9rem)_minmax(0,1fr)_minmax(8.5rem,auto)]">
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{s.label}</span>
                {drop && (
                  <Badge tone="warning" size="sm">
                    {dropLabel}
                  </Badge>
                )}
              </span>
              <Progress aria-label={`${s.label}: ${format(s.n)} ${unit}${i ? `, ${note === "step" ? `${s.step}% of the step before` : `${s.share.toFixed(1)}% of the first step`}` : ""}`} value={s.n} max={top || 1} valueLabel="none" size="md" tone={drop ? "warning" : "info"} className="col-span-2 row-start-2 @[420px]:col-span-1 @[420px]:col-start-2 @[420px]:row-start-1" />
              <span className="text-right whitespace-nowrap tabular-nums">
                {format(s.n)}
                {noteOf(i) && <span className="text-muted-foreground"> · {noteOf(i)}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <ol className={cn("flex flex-col", className)}>
      {rows.map((s, i) => {
        const drop = highlightDrop && s.worst;
        return (
          <li key={s.label} className="grid grid-cols-[20px_1fr_auto] items-center gap-x-3 gap-y-1.5 border-b border-border py-3 last:border-b-0">
            <span aria-hidden="true" className="grid size-5 place-items-center rounded-full bg-muted text-[10.5px] font-medium text-muted-foreground tabular-nums">
              {i + 1}
            </span>
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
              <span className="min-w-0 truncate">{s.label}</span>
              {drop && (
                <Badge tone="warning" size="sm">
                  {dropLabel}
                </Badge>
              )}
            </span>
            <span className="text-right text-[13px] whitespace-nowrap tabular-nums">
              {format(s.n)}
              {noteOf(i) && <span className="text-muted-foreground"> · {noteOf(i)}</span>}
            </span>
            <span />
            <Progress aria-label={`${s.label}: ${format(s.n)} ${unit}, ${note === "step" && i ? `${s.step}% of the step before` : `${s.share.toFixed(1)}% of the first step`}`} value={s.n} max={top || 1} valueLabel="none" size="sm" tone={drop ? "warning" : "info"} />
            <span className="text-right text-[12px] text-muted-foreground tabular-nums">{i && note === "share" ? `-${format(s.lost)}` : ""}</span>
          </li>
        );
      })}
    </ol>
  );
}

export default FunnelChart;
