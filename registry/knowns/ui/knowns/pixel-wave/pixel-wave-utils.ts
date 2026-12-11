/** @registry part-of="pixel-wave" */
/**
 * The maths behind PixelWave, free of the DOM so it can be tested: the timeline of the three beats, where the seam is
 * at a given moment, which cells still hold the old view and which have turned to dots, how big and how coloured those
 * dots are, and the clip path that dissolves the old view away cell by cell.
 *
 * The transition is one field of dots: every cell of the box has a fixed threshold, the wave front clears the old
 * view wherever the threshold is below the seam's strength, and the canvas draws the same cells as dots on the seam.
 * So the edge is a dither, never a circle.
 */
import { EASE, MOTION } from "@/registry/knowns/lib/knowns/motion-utils";

/** The three beats, each on a motion token: the press turns to dots, the wave crosses, the last dots settle. */
export const WAVE_BEATS = { burst: MOTION.fast, sweep: MOTION.travel, settle: MOTION.base } as const;
/** The whole moment: 720ms, inside the 760ms celebrate budget. */
export const WAVE_TOTAL = WAVE_BEATS.burst + WAVE_BEATS.sweep + WAVE_BEATS.settle;

/**
 * A CSS cubic-bezier() string as a function of progress (0 to 1). Used with the EASE tokens, so the canvas wave and
 * the CSS around it share one curve; anything that does not parse is linear.
 */
export function bezierFrom(css: string): (t: number) => number {
  const m = /cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/.exec(css);
  if (!m) return (t) => clamp01(t);
  const [x1, y1, x2, y2] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
  const at = (a: number, b: number, s: number) => 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s;
  return (t) => {
    const x = clamp01(t);
    if (x === 0 || x === 1) return x;
    // Bisection on x(s): monotone for the token curves (x1, x2 in 0..1), 20 steps is far below a pixel.
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

const easeInOut = bezierFrom(EASE.inOut);
const easeOut = bezierFrom(EASE.out);

export function clamp01(v: number): number {
  return Number.isFinite(v) ? (v < 0 ? 0 : v > 1 ? 1 : v) : 0;
}

/** The distance from (x, y) to the farthest corner of a w x h box: how far the wave must travel to cover it. */
export function waveReach(w: number, h: number, x: number, y: number): number {
  return Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y));
}

/** The half width of the seam for a box: a sixth of its short side, kept between 10 and 56 px, so a row gets a small wave and a big card gets one that reads. */
export function seamBand(w: number, h: number): number {
  return Math.min(56, Math.max(10, Math.round(Math.min(w, h) * 0.16)));
}

export interface WaveFrame {
  /** Radius of the seam's centre from the origin, px. */
  radius: number;
  /** Strength of the loose dots behind the seam, 0 to 1. */
  trail: number;
  /** Opacity of the whole dot layer, 0 to 1. */
  alpha: number;
  /** True once the moment is over: the old view can go. */
  done: boolean;
}

/**
 * Where the seam is `elapsed` ms in. Burst: it grows out of the press to one band wide (ease out). Sweep: it crosses
 * to the farthest corner and a band past it (ease in-out, so it gathers and lands). Settle: the loose dots fade.
 */
export function waveFrame(elapsed: number, reach: number, band: number): WaveFrame {
  const { burst, sweep, settle } = WAVE_BEATS;
  const start = band * 0.8;
  let radius: number;
  let trail = 1;
  let alpha = 1;
  if (elapsed < burst) {
    radius = start * easeOut(elapsed / burst);
  } else if (elapsed < burst + sweep) {
    radius = start + (reach + band * 1.5 - start) * easeInOut((elapsed - burst) / sweep);
  } else {
    radius = reach + band * 1.5;
    const p = easeOut((elapsed - burst - sweep) / settle);
    trail = 1 - p;
    alpha = 1 - p;
  }
  return { radius, trail, alpha, done: elapsed >= WAVE_TOTAL };
}

/** The 4 x 4 ordered dither matrix, as thresholds in (0, 1). */
export const BAYER4: readonly number[] = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

/** A fixed pseudo-random value in [0, 1) for a cell, the same for the same cell and seed. */
export function cellNoise(x: number, y: number, seed = 0): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** The threshold a cell must beat to hold the old view (or to light as a dot): the Bayer pattern broken up by a third of noise. */
export function cellThreshold(col: number, row: number, seed = 0): number {
  const b = BAYER4[(row & 3) * 4 + (col & 3)] ?? 0.5;
  return b * 0.65 + cellNoise(col, row, seed) * 0.35;
}

/** Size of a lit dot, px: small at the thin edges, three quarters of the cell at the core, so a gap always shows. Never below 1px. */
export function dotSize(density: number, cell: number): number {
  return Math.max(1, Math.min(Math.max(1, cell - 1), Math.round(cell * (0.3 + 0.45 * clamp01(density)))));
}

/** The density at the seam's centre: high enough to read as a texture, never a solid block. */
export const RING_PEAK = 0.85;

/**
 * Density of dots at `dist` px from the origin while the seam's centre is at `radius`: 0 to 1. Densest at the centre
 * (RING_PEAK, so the dither still shows a texture and never a solid block), thinning to nothing a band ahead, and a
 * loose trail of up to a quarter behind that fades with `trail`.
 */
export function ringDensity(dist: number, radius: number, band: number, trail = 1): number {
  const u = (dist - radius) / Math.max(1, band);
  if (u >= 1) return 0;
  if (u >= 0) {
    const a = 1 - u;
    return RING_PEAK * a * a;
  }
  if (u >= -1) return RING_PEAK - (-u) * (RING_PEAK - 0.25);
  // Behind the band: what is left fades out inside about one more band, so the trail never outgrows a small card.
  return 0.2 * trail * Math.exp((u + 1) * 2.2);
}

/**
 * Whether a cell still holds the old view while the seam's centre is at `radius`. Far ahead of the seam every cell
 * holds; at the seam a cell holds when its threshold beats the front's progress, so half the cells clear; a band
 * behind the seam none holds. That is the dither: a threshold, not a circle.
 */
export function cellKept(dist: number, threshold: number, radius: number, band: number): boolean {
  if (radius <= 0) return true;
  const behind = (radius - dist) / Math.max(1, band);
  return threshold > behind;
}

/** One rectangle of the clip path: px in the box's own coordinates. */
export interface CellRun {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The rows of cells that still hold the old view, merged into horizontal runs. One run per solid stretch, so the clip
 * path only grows by the ragged edge, not by every cell: a 380 x 64 card is a few dozen runs, not a thousand.
 */
export function keptRuns(
  cols: number,
  rows: number,
  pitch: number,
  dist: Float32Array,
  thr: Float32Array,
  radius: number,
  band: number,
): CellRun[] {
  const runs: CellRun[] = [];
  for (let r = 0; r < rows; r++) {
    const y = r * pitch;
    let start = -1;
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const keep = cellKept(dist[i] ?? 0, thr[i] ?? 0.5, radius, band);
      if (keep && start < 0) start = c;
      else if (!keep && start >= 0) {
        runs.push({ x: start * pitch, y, w: (c - start) * pitch, h: pitch });
        start = -1;
      }
    }
    if (start >= 0) runs.push({ x: start * pitch, y, w: (cols - start) * pitch, h: pitch });
  }
  return runs;
}

/** A CSS clip path that keeps exactly the runs; empty when every cell has gone. */
export function dissolvePath(runs: readonly CellRun[]): string {
  if (!runs.length) return 'path("M0 0H0V0Z")';
  let d = "";
  for (const { x, y, w, h } of runs) d += `M${x} ${y}h${w}v${h}H${x}Z`;
  return `path("${d}")`;
}

/**
 * How much of the leading edge's accent a dot at `dist` takes: 1 at the seam, 0 half a band away, so the neutral
 * ink carries the field and the accent only lights the front.
 */
export function edgeInkWeight(dist: number, radius: number, band: number): number {
  return clamp01(1 - Math.abs(dist - radius) / Math.max(1, band * 0.55));
}

/** The steps the edge ramp is cut into; each step is drawn as one batch. */
export const RAMP_STEPS = 8;

export type Rgb = readonly [number, number, number];

/** The ramp at `v`: low at 0, mid at 0.5, high at 1, mixed in sRGB. */
export function mixRamp(stops: readonly [Rgb, Rgb, Rgb], v: number): [number, number, number] {
  const t = clamp01(v);
  const [a, b, f] = t < 0.5 ? [stops[0], stops[1], t * 2] : [stops[1], stops[2], (t - 0.5) * 2];
  return [0, 1, 2].map((i) => Math.round((a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * f)) as [number, number, number];
}

/**
 * Where on the edge ramp a cell sits, 0 to 1: it turns with the angle around the origin, so the front shows all three
 * colours, with a little per-cell jitter so the bands are not clean. Only the thin leading edge uses it.
 */
export function rampPosition(dx: number, dy: number, col: number, row: number, seed = 0): number {
  const a = Math.atan2(dy, dx);
  return clamp01(0.5 + 0.42 * Math.sin(a * 1.5 + seed * 0.7) + (cellNoise(col, row, seed + 11) - 0.5) * 0.3);
}

export type WaveTone = "accent" | "success" | "spectrum";

/**
 * The accent colours for a tone, as CSS colours the component resolves at the start of a wave. They only tint the
 * thin leading edge at low alpha; the field itself is the theme foreground. Accent is the theme's own accent,
 * success the paid or done greens, spectrum a warm to cool sweep kept as an option, never the default.
 */
export const WAVE_TONES: Record<WaveTone, readonly [string, string, string]> = {
  accent: ["color-mix(in oklab, var(--primary) 50%, var(--background))", "var(--primary)", "color-mix(in oklab, var(--primary) 65%, var(--foreground))"],
  success: ["#6ee7b7", "#10b981", "#0ea5e9"],
  spectrum: ["#f59e0b", "#f43f5e", "#0ea5e9"],
};

/** Where the wave starts, in the box's px: a press inside it, else the centre. A press outside the box is pulled in. */
export function waveOrigin(press: { x: number; y: number } | null | undefined, w: number, h: number): { x: number; y: number } {
  if (!press || !Number.isFinite(press.x) || !Number.isFinite(press.y)) return { x: w / 2, y: h / 2 };
  return { x: Math.min(w, Math.max(0, press.x)), y: Math.min(h, Math.max(0, press.y)) };
}
