/**
 * Pure logic for Effort control: the level list, index math for the pointer and the keyboard,
 * thermal scale helpers, and the readout formatting. No React in here, so the tests run without a DOM.
 */

export interface EffortLevel {
  /** Stable value handed to onChange and submitted with the form. */
  id: string;
  label: string;
  /** One short line, read under the slider and by a screen reader. */
  description: string;
  /** The estimate shown beside the description, e.g. "about 18s". */
  time: string;
  /** Credit multiplier against a Fast turn, e.g. 2.8. */
  multiplier: number;
}

/** Fast, Balanced, Deep, Max: the estimates are defaults a caller can replace. */
export const DEFAULT_EFFORT_LEVELS = [
  { id: "fast", label: "Fast", description: "One pass and a direct answer for quick edits and questions.", time: "about 2s", multiplier: 1 },
  { id: "balanced", label: "Balanced", description: "Weighs a couple of approaches before it commits to one.", time: "about 6s", multiplier: 2 },
  { id: "deep", label: "Deep", description: "Plans, checks its work and revises once before it answers.", time: "about 18s", multiplier: 4 },
  { id: "max", label: "Max", description: "Long reasoning for the hard problems, with no shortcuts.", time: "about 45s", multiplier: 8 },
] as const satisfies readonly EffortLevel[];

/** The first level, for a lookup that misses (the list is never empty by contract). */
export const EFFORT_FALLBACK: EffortLevel = DEFAULT_EFFORT_LEVELS[0];

/** Keeps an index inside 0..count-1. */
export function clampIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(index)));
}

/** The stop nearest to a point on the track; `fraction` is 0 at the start and 1 at the end. */
export function indexAtFraction(fraction: number, count: number): number {
  if (count <= 1) return 0;
  const f = Math.min(1, Math.max(0, fraction));
  return Math.round(f * (count - 1));
}

/**
 * Stop chosen when the hand lets go: projects a fast flick slightly along its travel (capped at half a step
 * so a quick swipe advances cleanly without overshooting wildly), while a slow placement lands on the nearest stop.
 */
export function indexOnRelease(fraction: number, velocityPerSec: number, count: number): number {
  if (count <= 1) return 0;
  const step = 1 / (count - 1);
  const carry = Math.max(-step * 0.55, Math.min(step * 0.55, velocityPerSec * 0.09));
  return indexAtFraction(fraction + carry, count);
}

/** Where a stop sits on the track, 0..100. */
export function percentAt(index: number, count: number): number {
  if (count <= 1) return 0;
  return (clampIndex(index, count) / (count - 1)) * 100;
}

/** The index a key moves to, or null for keys the control ignores. */
export function indexFromKey(key: string, index: number, count: number): number | null {
  switch (key) {
    case "ArrowRight":
    case "ArrowUp":
      return clampIndex(index + 1, count);
    case "ArrowLeft":
    case "ArrowDown":
      return clampIndex(index - 1, count);
    case "Home":
      return 0;
    case "End":
      return clampIndex(count - 1, count);
    default:
      return null;
  }
}

/** "1x", "1.6x", "2.8x": one decimal at most, no trailing zero. */
export function multiplierLabel(multiplier: number): string {
  const rounded = Math.round(multiplier * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)}x`;
}

/** Credits for a level, or null when the caller gave no base to multiply. */
export function creditsAt(level: EffortLevel, baseCredits: number | undefined): number | null {
  if (baseCredits === undefined || !Number.isFinite(baseCredits)) return null;
  return Math.max(0, Math.round(baseCredits * level.multiplier));
}

/** Groups thousands so a credit count reads at a glance. */
export function formatCredits(value: number): string {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

type RGB = readonly [number, number, number];

/** Cool slate, burnished amber, ember orange, molten crimson. Calibrated for light and dark surfaces. */
const HEAT: readonly [RGB, RGB, RGB, RGB] = [
  [100, 116, 139],
  [217, 140, 38],
  [224, 92, 36],
  [214, 44, 38],
];

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = Math.min(1, Math.max(0, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

const rgbCss = (c: RGB): string => `rgb(${c[0]} ${c[1]} ${c[2]})`;

/** Discrete thermal tier (0 cool, 1 warm, 2 hot, 3 redline) for escalating visual weight. */
export type HeatTier = 0 | 1 | 2 | 3;

export function heatTier(fraction: number): HeatTier {
  const f = Math.min(1, Math.max(0, fraction));
  if (f <= 0.16) return 0;
  if (f <= 0.5) return 1;
  if (f <= 0.84) return 2;
  return 3;
}

/** Tail stops paired with HEAT so continuous drags warm smoothly from left to right without hard colour jumps. */
const HEAT_TAIL: readonly [RGB, RGB, RGB, RGB] = [
  [148, 163, 184],
  [236, 182, 88],
  [235, 154, 56],
  [236, 132, 48],
];

function sampleRamp(ramp: readonly [RGB, RGB, RGB, RGB], fraction: number): string {
  const f = Math.min(1, Math.max(0, fraction));
  if (f <= 1 / 3) return rgbCss(mixRgb(ramp[0], ramp[1], f * 3));
  if (f <= 2 / 3) return rgbCss(mixRgb(ramp[1], ramp[2], (f - 1 / 3) * 3));
  return rgbCss(mixRgb(ramp[2], ramp[3], (f - 2 / 3) * 3));
}

/** The heat colour at a fraction of the track, 0 cold and 1 hottest. */
export function heatColor(fraction: number): string {
  return sampleRamp(HEAT, fraction);
}

/**
 * Clean single-register fill gradient for the active track up to the knob.
 * Interpolates both ends continuously so dragging pixel-by-pixel warms smoothly without colour jumps.
 */
export function heatFillGradient(fraction: number): string {
  const f = Math.min(1, Math.max(0, fraction));
  const tail = sampleRamp(HEAT_TAIL, f);
  const head = sampleRamp(HEAT, f);
  if (f > 0.72) {
    const mid = sampleRamp(HEAT, f * 0.72);
    return `linear-gradient(90deg, ${tail} 0%, ${mid} 52%, ${head} 100%)`;
  }
  return `linear-gradient(90deg, ${tail}, ${head})`;
}

/** Embers only where the cost is already high: none at the first two stops, 6 at Deep, 18 at Max. */
export function emberCount(index: number, count: number): number {
  if (count <= 1 || index <= 0) return 0;
  if (index < count - 2) return 0;
  return 6 + (index - (count - 2)) * 12;
}
