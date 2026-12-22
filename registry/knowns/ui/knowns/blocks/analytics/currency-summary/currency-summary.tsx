"use client";
/** @registry name="currency-summary" type="block" title="Currency Summary" description="Mobile-safe financial and KPI breakdown grammar: non-wrapping tabular currency hero with smooth progress bar, wrapping-label figure rows, and an auto-spanning container-query metric tile grid." */

import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Progress, type ProgressTone } from "@/registry/knowns/ui/knowns/progress";
import { Skeleton } from "@/registry/knowns/ui/knowns/skeleton";
import {
  clampSummaryPercent,
  formatSummaryPercent,
  getMetricTileSpans,
  metricTileClasses,
  metricTileGridClass,
  type MetricGridWide,
  type MetricTileLook,
  type MetricTileTone,
} from "./currency-summary-utils";

export interface CurrencyHeroProps {
  /** Short label naming the hero amount (e.g. "Collected this month"). */
  label: ReactNode;
  /** Formatted currency figure (e.g. "$148,420.00"). Never wraps or truncates. */
  amount: ReactNode;
  /** Secondary context beside the amount (e.g. "of $172,500.00 invoiced"); wraps below on narrow widths. */
  caption?: ReactNode;
  /** Completion share in `0..100` (floored). When null or omitted, neither percent nor bar renders. */
  percent?: number | null;
  /** Accessible name for the progress bar when `label` is JSX or insufficient. */
  progressLabel?: string;
  /** Tone of the underlying Progress bar. Defaults to `"accent"`. */
  progressTone?: ProgressTone;
  /** Locale for percentage formatting. Defaults to `"en-US"`. */
  locale?: string;
  className?: string;
}

/**
 * Primary monetary readout positioned above a figure list: label and right-aligned
 * percentage on row 1, non-wrapping 24px `tabular-nums` amount with wrapping
 * caption on row 2, and a smooth `--kn-dur-slow` `--kn-ease-inout` progress bar.
 */
export function CurrencyHero({
  label,
  amount,
  caption,
  percent,
  progressLabel,
  progressTone = "accent",
  locale = "en-US",
  className,
}: CurrencyHeroProps) {
  const labelId = useId();
  const share = clampSummaryPercent(percent);
  const resolvedProgressLabel =
    progressLabel ?? (typeof label === "string" ? label : "Completion progress");

  return (
    <dl
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-2",
        className,
      )}
    >
      <dt id={labelId} className="col-start-1 row-start-1 text-[13px] text-muted-foreground">
        {label}
      </dt>
      <dd className="col-span-2 col-start-1 row-start-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="text-[24px] leading-tight font-semibold tracking-tight text-foreground whitespace-nowrap tabular-nums">
          {amount}
        </span>
        {caption ? (
          <span className="text-[13px] text-pretty text-muted-foreground tabular-nums">
            {caption}
          </span>
        ) : null}
      </dd>
      {share === null ? null : (
        <>
          <dd className="col-start-2 row-start-1 text-[13px] font-medium text-foreground tabular-nums">
            {formatSummaryPercent(share, locale)}
          </dd>
          <dd className="col-span-2 col-start-1 row-start-3">
            <Progress
              value={share}
              tone={progressTone}
              size="lg"
              valueLabel="none"
              aria-label={resolvedProgressLabel}
            />
          </dd>
        </>
      )}
    </dl>
  );
}

export interface CurrencyFigureListProps {
  /** Renders a top hairline divider to separate the list from a CurrencyHero above. */
  separated?: boolean;
  className?: string;
  children?: ReactNode;
}

/**
 * Vertical `<dl>` list of `CurrencyFigureRow` entries so long amounts never
 * squeeze into half-width mobile tiles.
 */
export function CurrencyFigureList({
  separated = false,
  className,
  children,
}: CurrencyFigureListProps) {
  return (
    <dl
      className={cn(
        "flex flex-col gap-2.5",
        separated && "border-t border-border pt-4",
        className,
      )}
    >
      {children}
    </dl>
  );
}

export interface CurrencyFigureRowProps {
  /** Left-aligned figure label; wraps gracefully when space is tight. */
  label: ReactNode;
  /** Right-aligned formatted currency amount; holds single-line `tabular-nums` alignment. */
  amount: ReactNode;
  /** Optional muted helper line beneath the label (e.g. "42 active invoices"). */
  note?: ReactNode;
  /** Emphasizes the lead or balance row without shifting to bold weight. */
  strong?: boolean;
  className?: string;
}

/** Single semantic breakdown row inside `CurrencyFigureList`. */
export function CurrencyFigureRow({
  label,
  amount,
  note,
  strong = false,
  className,
}: CurrencyFigureRowProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5",
        className,
      )}
    >
      <dt
        className={cn(
          "col-start-1 row-start-1 text-[13px] text-pretty",
          strong ? "font-medium text-foreground" : "text-muted-foreground",
        )}
      >
        {label}
      </dt>
      <dd
        className={cn(
          "col-start-2 row-start-1 text-end text-foreground whitespace-nowrap tabular-nums",
          strong ? "text-[15px] font-semibold" : "text-[13.5px] font-medium",
        )}
      >
        {amount}
      </dd>
      {note ? (
        <dd className="col-start-1 row-start-2 text-[12px] text-pretty text-muted-foreground tabular-nums">
          {note}
        </dd>
      ) : null}
    </div>
  );
}

/** Single KPI or count tile rendered inside `MetricTileGrid`. */
export interface MetricTileItem {
  id: string;
  label: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  note?: ReactNode;
  tone?: MetricTileTone;
  /** Spans the full 2-column row on compact viewports (`< @2xl`). */
  main?: boolean;
  /** Additional `<dd>` content rendered beneath the note (such as a compact bar). */
  extra?: ReactNode;
  className?: string;
}

export interface MetricTileGridProps extends Omit<ComponentProps<"dl">, "children"> {
  tiles: readonly MetricTileItem[];
  /** Column layout from `@2xl` (672px) upward. Defaults to `"fit-sm"`. */
  wide?: MetricGridWide;
  /** Typography/density look from `@2xl` upward. Defaults to `"metrics"`. */
  look?: MetricTileLook;
  /** Class applied to the outer `@container` wrapper. */
  containerClassName?: string;
}

/**
 * Container-query KPI tile grid: renders 2 tiles per row below 672px (`@2xl`)
 * where `main` tiles and any odd final tile automatically span full width so
 * mobile layouts stay balanced with zero orphan gaps.
 */
export function MetricTileGrid({
  tiles,
  wide = "fit-sm",
  look = "metrics",
  containerClassName,
  className,
  ...props
}: MetricTileGridProps) {
  const spans = getMetricTileSpans(tiles);

  return (
    <div className={cn("@container w-full", containerClassName)}>
      <dl className={cn(metricTileGridClass(wide), className)} {...props}>
        {tiles.map((tile, index) => {
          const classes = metricTileClasses({
            look,
            tone: tile.tone ?? "muted",
            main: tile.main === true,
            spansRow: spans[index] === true,
          });
          return (
            <div key={tile.id} className={cn(classes.tile, tile.className)}>
              <dt className={classes.label}>{tile.label}</dt>
              <dd className={classes.value}>
                {tile.value}
                {tile.unit ? <span className={classes.unit}> {tile.unit}</span> : null}
              </dd>
              {tile.note ? <dd className={classes.note}>{tile.note}</dd> : null}
              {tile.extra}
            </div>
          );
        })}
      </dl>
    </div>
  );
}

/** Loading placeholder matching `MetricTileGrid`'s exact auto-span geometry. */
export function MetricTileGridSkeleton({
  count = 3,
  mainFirst = false,
  wide = "fit-sm",
  look = "metrics",
  containerClassName,
  className,
}: {
  count?: number;
  mainFirst?: boolean;
  wide?: MetricGridWide;
  look?: MetricTileLook;
  containerClassName?: string;
  className?: string;
}) {
  const tiles = Array.from({ length: count }, (_, index) => ({
    main: mainFirst && index === 0,
  }));
  const spans = getMetricTileSpans(tiles);

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading metrics"
      className={cn("@container w-full", containerClassName)}
    >
      <div className={cn(metricTileGridClass(wide), className)}>
        {tiles.map((tile, index) => (
          <div
            key={index}
            className={cn(
              metricTileClasses({
                look,
                tone: "muted",
                main: tile.main,
                spansRow: spans[index] === true,
              }).tile,
              "gap-2 @2xl:gap-2",
            )}
          >
            <Skeleton className="h-3.5 w-24 max-w-full" />
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-3 w-28 max-w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
