/**
 * Pure layout span rules and percentage formatting for CurrencySummary and
 * MetricTileGrid.
 */

/** Wide-container grid tracks applied from `@2xl` (672px) upward. */
export const METRIC_GRID_WIDE_LAYOUTS = {
  "fit-sm": "@2xl:grid-cols-[repeat(auto-fit,minmax(10.5rem,1fr))] @2xl:gap-3",
  "fit-md": "@2xl:grid-cols-[repeat(auto-fit,minmax(12.5rem,1fr))] @2xl:gap-3",
  "two-then-four": "@2xl:grid-cols-2 @2xl:gap-3 @5xl:grid-cols-4",
} as const;

export type MetricGridWide = keyof typeof METRIC_GRID_WIDE_LAYOUTS;

/** Visual density preset from `@2xl` upward. */
export type MetricTileLook = "metrics" | "finance";

/** Tile surface treatment. */
export type MetricTileTone = "muted" | "outline" | "accent";

const COMPACT_GRID_CLASS = "grid grid-cols-2 gap-2.5";

/** Combined container-query grid classes for MetricTileGrid. */
export function metricTileGridClass(wide: MetricGridWide = "fit-sm"): string {
  return `${COMPACT_GRID_CLASS} ${METRIC_GRID_WIDE_LAYOUTS[wide]}`;
}

/**
 * Computes which tiles span both columns in the compact 2-column grid:
 * - any tile marked `main: true` spans full width;
 * - any tile left alone at row start before a `main` tile or at the end of the
 *   list (an odd run) automatically spans full width so there is never an empty
 *   trailing hole at 390px.
 */
export function getMetricTileSpans(tiles: readonly { main?: boolean }[]): boolean[] {
  const spans: boolean[] = [];
  let atRowStart = true;

  for (let index = 0; index < tiles.length; index += 1) {
    const tile = tiles[index];
    if (tile?.main) {
      spans.push(true);
      atRowStart = true;
      continue;
    }
    const next = tiles[index + 1];
    const lastOfRun = next === undefined || next.main === true;
    const alone: boolean = atRowStart && lastOfRun;
    spans.push(alone);
    atRowStart = alone || !atRowStart;
  }

  return spans;
}

export const METRIC_TILE_TONE_CLASSES: Record<MetricTileTone, string> = {
  muted: "bg-muted",
  outline: "bg-card ring-1 ring-border ring-inset",
  accent: "bg-[color:var(--kn-accent,var(--primary))]/8",
};

export const METRIC_TILE_SPAN_CLASS = "col-span-2 @2xl:col-auto";

const COMPACT_TILE = {
  tile: "flex min-w-0 flex-col gap-1 rounded-2xl px-3.5 py-3",
  label: "text-[12px] text-muted-foreground",
  value: "text-[20px] leading-snug font-semibold text-foreground tabular-nums",
  unit: "text-[13.5px] font-normal text-muted-foreground",
  note: "text-[12px] text-muted-foreground tabular-nums",
} as const;

const LABEL_ROW: Record<MetricTileLook, string> = {
  metrics: "flex items-center gap-1.5",
  finance: "",
};

const WIDE_TILE: Record<
  MetricTileLook,
  {
    tile: string;
    label: string;
    value: string;
    mainValue: string;
    unit: string;
    note: string;
    mainNote: string;
  }
> = {
  metrics: {
    tile: "@2xl:gap-1 @2xl:px-4 @2xl:py-3.5",
    label: "@2xl:text-[13px]",
    value: "@2xl:text-[22px]",
    mainValue: "@2xl:text-[26px] @2xl:leading-tight",
    unit: "@2xl:text-[14px] @2xl:font-medium",
    note: "",
    mainNote: "@2xl:normal-nums",
  },
  finance: {
    tile: "@2xl:px-4 @2xl:py-3.5",
    label: "@2xl:font-medium",
    value: "[overflow-wrap:anywhere] @2xl:leading-snug @5xl:text-[22px]",
    mainValue: "[overflow-wrap:anywhere] @2xl:leading-snug @5xl:text-[22px]",
    unit: "",
    note: "text-pretty @2xl:normal-nums",
    mainNote: "text-pretty @2xl:normal-nums",
  },
};

export interface MetricTileClasses {
  tile: string;
  label: string;
  value: string;
  unit: string;
  note: string;
}

function joinClasses(...parts: string[]): string {
  return parts.filter(Boolean).join(" ");
}

/** Resolves responsive utility classes for a single metric tile. */
export function metricTileClasses({
  look,
  tone,
  main,
  spansRow,
}: {
  look: MetricTileLook;
  tone: MetricTileTone;
  main: boolean;
  spansRow: boolean;
}): MetricTileClasses {
  const wide = WIDE_TILE[look];
  return {
    tile: joinClasses(
      COMPACT_TILE.tile,
      METRIC_TILE_TONE_CLASSES[tone],
      spansRow ? METRIC_TILE_SPAN_CLASS : "",
      wide.tile,
    ),
    label: joinClasses(LABEL_ROW[look], COMPACT_TILE.label, wide.label),
    value: joinClasses(COMPACT_TILE.value, main ? wide.mainValue : wide.value),
    unit: joinClasses(COMPACT_TILE.unit, wide.unit),
    note: joinClasses(COMPACT_TILE.note, main ? wide.mainNote : wide.note),
  };
}

/**
 * Clamps a completion percentage to whole numbers `0..100` rounded down so
 * 99.6% never displays as 100% before full completion. Returns `null` when
 * omitted or non-finite.
 */
export function clampSummaryPercent(value: number | null | undefined): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  return Math.min(100, Math.max(0, Math.floor(value + 1e-9)));
}

/** Formats a 0..100 integer share with Intl.NumberFormat (e.g. "84%"). */
export function formatSummaryPercent(percent: number, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 0,
  }).format(percent / 100);
}

/** How a tile delta is expressed: a relative percent change or absolute percentage points. */
export type SummaryDeltaUnit = "percent" | "points";

/** Semantic direction of a tile delta once `goodWhen` is applied. */
export type SummaryDeltaTone = "good" | "bad" | "neutral";

export const SUMMARY_DELTA_TONE_CLASSES: Record<SummaryDeltaTone, string> = {
  good: "text-emerald-700 dark:text-emerald-300",
  bad: "text-red-700 dark:text-red-300",
  neutral: "text-muted-foreground",
};

/**
 * Resolves whether a change reads as good, bad or neutral. `delta` is a fraction:
 * `0.024` is `+2.4%`; with `unit="points"` it reads as `+2.4 pts`.
 */
export function resolveSummaryDeltaTone(
  delta: number,
  goodWhen: "up" | "down" = "up",
): SummaryDeltaTone {
  if (!Number.isFinite(delta) || Math.abs(delta) < 0.0005) return "neutral";
  return (delta > 0) === (goodWhen === "up") ? "good" : "bad";
}

/** Formats a fraction delta with locale-aware sign and precision (e.g. "+5.6%", "-1.8 pts"). */
export function formatSummaryDelta(
  delta: number,
  locale = "en-US",
  unit: SummaryDeltaUnit = "percent",
): string {
  if (!Number.isFinite(delta)) return "";
  if (unit === "points") {
    const points = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 1,
      signDisplay: "exceptZero",
    }).format(delta * 100);
    return `${points} pts`;
  }
  return new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
    signDisplay: "exceptZero",
  }).format(delta);
}
