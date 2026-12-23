"use client";
/** @registry name="currency-summary" type="block" title="Currency Summary" description="Mobile-safe financial and KPI breakdown grammar: non-wrapping tabular currency hero with a segmented collection bar, icon, badge and legend, figure rows with share meters, auto-spanning KPI tiles with rolling deltas, and layout-matched skeletons." */

import { useId, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { MotionStyle, SwapText } from "@/registry/knowns/lib/knowns/motion";
import { Progress, type ProgressSegment, type ProgressTone } from "@/registry/knowns/ui/knowns/progress";
import { Skeleton } from "@/registry/knowns/ui/knowns/skeleton";
import {
  SUMMARY_DELTA_TONE_CLASSES,
  clampSummaryPercent,
  formatSummaryDelta,
  formatSummaryPercent,
  getMetricTileSpans,
  metricTileClasses,
  metricTileGridClass,
  resolveSummaryDeltaTone,
  type MetricGridWide,
  type MetricTileLook,
  type MetricTileTone,
  type SummaryDeltaUnit,
} from "./currency-summary-utils";

export interface CurrencyHeroProps {
  /** Short label naming the hero amount (e.g. "Collected this month"). */
  label: ReactNode;
  /** Formatted currency figure (e.g. "$148,420.00"). Never wraps or truncates. */
  amount: ReactNode;
  /** Secondary context beside the amount (e.g. "of $172,500.00 invoiced"); wraps below on narrow widths. */
  caption?: ReactNode;
  /** Completion share in `0..100` (floored). When null or omitted, neither percent nor bar renders unless `segments` is passed. */
  percent?: number | null;
  /** A multi-part bar over 100 (e.g. settled and open). Takes precedence over `percent` for the bar and its tooltips. */
  segments?: ProgressSegment[];
  /** Small glyph before the label, in a muted 28px tile. */
  icon?: ReactNode;
  /** Status chip beside the label (a `Badge`, for example). */
  badge?: ReactNode;
  /** A row under the bar for a legend, due date or note. */
  footer?: ReactNode;
  /** Accessible name for the progress bar when `label` is JSX or insufficient. */
  progressLabel?: string;
  /** Tone of the underlying Progress bar. Defaults to `"accent"`. */
  progressTone?: ProgressTone;
  /** Locale for percentage formatting. Defaults to `"en-US"`. */
  locale?: string;
  className?: string;
}

/**
 * Primary monetary readout positioned above a figure list: an optional glyph, label,
 * badge and right-aligned percentage on row 1, a non-wrapping `tabular-nums` amount
 * with wrapping caption on row 2, and a `--kn-dur-slow` `--kn-ease-inout` progress bar
 * (single or segmented) with an optional footer row.
 */
export function CurrencyHero({
  label,
  amount,
  caption,
  percent,
  segments,
  icon,
  badge,
  footer,
  progressLabel,
  progressTone = "accent",
  locale = "en-US",
  className,
}: CurrencyHeroProps) {
  const labelId = useId();
  const hasSegments = segments !== undefined && segments.length > 0;
  const share = clampSummaryPercent(percent ?? (hasSegments ? segments[0]?.value : undefined));
  const showBar = hasSegments || share !== null;
  const resolvedProgressLabel =
    progressLabel ?? (typeof label === "string" ? label : "Completion progress");

  return (
    <dl
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-2",
        className,
      )}
    >
      <dt
        id={labelId}
        className="col-start-1 row-start-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground"
      >
        {icon ? (
          <span
            aria-hidden="true"
            className="grid size-7 flex-none place-items-center rounded-[8px] bg-muted text-foreground/80 shadow-[0_0_0_1px_color-mix(in_srgb,var(--foreground)_6%,transparent)] [&_svg]:size-3.5"
          >
            {icon}
          </span>
        ) : null}
        <span className="min-w-0 text-pretty">{label}</span>
        {badge ? <span className="flex-none">{badge}</span> : null}
      </dt>
      <dd className="col-span-2 col-start-1 row-start-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="text-[26px] leading-tight font-semibold tracking-tight text-foreground whitespace-nowrap tabular-nums">
          {amount}
        </span>
        {caption ? (
          <span className="text-[13px] text-pretty text-muted-foreground tabular-nums">
            {caption}
          </span>
        ) : null}
      </dd>
      {share === null ? null : (
        <dd className="col-start-2 row-start-1 self-center text-[13px] font-medium text-foreground tabular-nums">
          {formatSummaryPercent(share, locale)}
        </dd>
      )}
      {showBar || footer ? (
        <dd className="col-span-2 col-start-1 row-start-3 flex min-w-0 flex-col gap-2">
          {showBar ? (
            <Progress
              value={share ?? 0}
              segments={hasSegments ? segments : undefined}
              tone={progressTone}
              size="lg"
              valueLabel="none"
              aria-label={resolvedProgressLabel}
            />
          ) : null}
          {footer ? (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[12px] text-muted-foreground tabular-nums">
              {footer}
            </div>
          ) : null}
        </dd>
      ) : null}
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
  /** Share of the total in `0..100`; renders a thin meter and percent readout under the row. */
  share?: number | null;
  /** Visible label beside the share meter. Defaults to the floored percent. */
  shareLabel?: ReactNode;
  /** Locale for the default share percent. Defaults to `"en-US"`. */
  locale?: string;
  className?: string;
}

/** Single semantic breakdown row inside `CurrencyFigureList`. */
export function CurrencyFigureRow({
  label,
  amount,
  note,
  strong = false,
  share,
  shareLabel,
  locale = "en-US",
  className,
}: CurrencyFigureRowProps) {
  const shareValue = clampSummaryPercent(share);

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
      {shareValue === null ? null : (
        <dd
          className={cn(
            "col-span-2 col-start-1 flex min-w-0 items-center gap-2.5 pt-1",
            note ? "row-start-3" : "row-start-2",
          )}
        >
          <span
            aria-hidden="true"
            className="relative h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)]"
          >
            <span
              style={{ "--kn-p": shareValue - 100 } as CSSProperties}
              className="absolute inset-0 rounded-full bg-[color:var(--kn-accent,var(--primary))] transition-[translate] translate-x-[calc(var(--kn-p)*1%)] rtl:translate-x-[calc(var(--kn-p)*-1%)] duration-(--kn-dur-slow) ease-(--kn-ease-inout) motion-reduce:transition-none"
            />
          </span>
          <span className="flex-none text-[11.5px] text-muted-foreground tabular-nums">
            {shareLabel ?? formatSummaryPercent(shareValue, locale)}
          </span>
        </dd>
      )}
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
  /** Change against the period before as a fraction: `0.024` reads `+2.4%` (or `+2.4 pts` with `deltaUnit="points"`). */
  delta?: number;
  /** Context after the delta, e.g. `"vs Oct"`. */
  deltaLabel?: ReactNode;
  /** `"down"` when a fall is good news (pending invoices, churn): the delta turns green when it drops. Default `"up"`. */
  goodWhen?: "up" | "down";
  /** `"percent"` (default) or `"points"` for rates that move in percentage points. */
  deltaUnit?: SummaryDeltaUnit;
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
  /** Locale for delta formatting. Defaults to `"en-US"`. */
  locale?: string;
  /** Class applied to the outer `@container` wrapper. */
  containerClassName?: string;
}

function DeltaArrow({ up }: { up: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 12 12"
      className={cn("size-2.5 flex-none", !up && "rotate-180")}
    >
      <path
        d="M6 9.5V2.5M3 5.5l3-3 3 3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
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
  locale = "en-US",
  containerClassName,
  className,
  ...props
}: MetricTileGridProps) {
  const spans = getMetricTileSpans(tiles);

  return (
    <div className={cn("@container w-full", containerClassName)}>
      <MotionStyle />
      <dl className={cn(metricTileGridClass(wide), className)} {...props}>
        {tiles.map((tile, index) => {
          const classes = metricTileClasses({
            look,
            tone: tile.tone ?? "muted",
            main: tile.main === true,
            spansRow: spans[index] === true,
          });
          const delta = tile.delta;
          const hasDelta = delta !== undefined && Number.isFinite(delta);
          const deltaTone = hasDelta ? resolveSummaryDeltaTone(delta, tile.goodWhen) : null;
          return (
            <div key={tile.id} className={cn(classes.tile, tile.className)}>
              <dt className={classes.label}>{tile.label}</dt>
              <dd className={classes.value}>
                {tile.value}
                {tile.unit ? <span className={classes.unit}> {tile.unit}</span> : null}
              </dd>
              {deltaTone === null ? null : (
                <dd
                  className={cn(
                    "flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[11.5px] tabular-nums",
                    SUMMARY_DELTA_TONE_CLASSES[deltaTone],
                  )}
                >
                  <SwapText value={delta}>
                    <span className="inline-flex items-center gap-1">
                      {Math.abs(delta!) >= 0.0005 ? <DeltaArrow up={delta! > 0} /> : null}
                      <span className="font-medium">
                        {formatSummaryDelta(delta!, locale, tile.deltaUnit ?? "percent")}
                      </span>
                      {tile.deltaLabel ? (
                        <span className="font-normal text-muted-foreground">{tile.deltaLabel}</span>
                      ) : null}
                    </span>
                  </SwapText>
                </dd>
              )}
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

/** Loading placeholder matching `CurrencyHero`: glyph, label, percent, amount, caption, bar and optional footer. */
export function CurrencyHeroSkeleton({
  withBar = true,
  footer = false,
  className,
}: {
  withBar?: boolean;
  footer?: boolean;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading currency summary"
      className={cn("flex w-full flex-col gap-2", className)}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Skeleton className="size-7 flex-none rounded-[8px]" />
          <Skeleton className="h-3.5 w-32 max-w-full" />
        </div>
        <Skeleton className="h-3.5 w-9 flex-none" />
      </div>
      <Skeleton className="h-7 w-48 max-w-full" />
      <Skeleton className="h-3 w-36 max-w-full" />
      {withBar ? <Skeleton className="mt-1 h-2 w-full rounded-full" /> : null}
      {footer ? (
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-3 w-28 max-w-full" />
          <Skeleton className="h-3 w-24 max-w-full" />
        </div>
      ) : null}
    </div>
  );
}

/** Loading placeholder matching `CurrencyFigureList` rows, notes and share meters. */
export function CurrencyFigureListSkeleton({
  rows = 3,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading breakdown"
      className={cn("flex w-full flex-col gap-4", className)}
    >
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <Skeleton className="h-3.5 w-2/5 max-w-full" />
            <Skeleton className="h-3.5 w-20 flex-none" />
          </div>
          <Skeleton className="h-3 w-1/4 max-w-full" />
          <Skeleton className="h-1 w-full rounded-full" />
        </div>
      ))}
    </div>
  );
}
