/** @registry part-of="dither-wave" */
/**
 * The maths behind DitherWave, kept free of the DOM so it can be tested: the drifting edge, the light under it,
 * and the pointer ripples.
 */

/** Three sine layers per edge: [frequency in waves across the box, drift speed in radians per second, weight]. */
const LAYERS: readonly (readonly [number, number, number])[] = [
  [1.15, 0.16, 0.55],
  [2.6, -0.27, 0.3],
  [5.3, 0.41, 0.15],
];

/**
 * The edge offset at `x` (0 to 1 across the box) and time `t` (seconds), in -1 to 1. Layered sines with
 * different lengths and speeds, so the edge never repeats in a way the eye can follow. `seed` shifts the phases.
 */
export function waveEdge(x: number, t: number, seed = 0): number {
  let v = 0;
  for (let i = 0; i < LAYERS.length; i++) {
    const [f, s, w] = LAYERS[i]!;
    v += w * Math.sin(x * f * Math.PI * 2 + t * s * Math.PI * 2 + seed * (i + 1) * 1.7);
  }
  return v;
}

/**
 * Light of a cell `depth` past the edge (in fractions of the box height; negative is outside the band), over a
 * fade of `fade`: 0 outside, rising to 1 at `fade` deep. Eased so the sparse dots near the edge thin out softly
 * instead of in a straight ramp.
 */
export function waveLight(depth: number, fade: number): number {
  if (depth <= 0) return 0;
  const f = Math.max(0.02, fade);
  const u = Math.min(1, depth / f);
  return u * u * (3 - 2 * u);
}

/** One pointer ripple: where it started (CSS px in the box) and when (ms, performance.now()). */
export interface Ripple {
  x: number;
  y: number;
  at: number;
}

/** How long a ripple lives, in ms. It is a canvas travel, so it stays inside the 600ms ceiling. */
export const RIPPLE_MS = 600;
/** The radius a ripple's ring reaches at the end of its life, CSS px. */
export const RIPPLE_REACH = 120;
/** A new ripple is spawned once the pointer has moved this far (CSS px) from the last one. */
export const RIPPLE_STEP = 36;
/** At most this many ripples at once; the oldest goes first. */
export const RIPPLE_MAX = 6;

/**
 * A ripple's effect on the light of a cell `dist` CSS px from its start, `age` ms after it started: a thin ring
 * that grows to RIPPLE_REACH and fades as it goes. Positive lifts the cell, so a sparse dot comes on; the trough
 * behind it dims. Returns 0 once the ripple is over. `gain` scales it (1 = up to about a third of full light).
 */
export function rippleAt(dist: number, age: number, gain = 1): number {
  if (age < 0 || age >= RIPPLE_MS) return 0;
  const p = age / RIPPLE_MS;
  const r = RIPPLE_REACH * (1 - (1 - p) * (1 - p));
  const off = dist - r;
  const width = 18;
  if (Math.abs(off) > width * 2) return 0;
  const life = (1 - p) * (1 - p);
  return gain * 0.34 * life * Math.cos((off / width) * Math.PI * 0.5) * Math.exp(-(off * off) / (2 * width * width));
}

/** Whether the pointer at (x, y) has moved far enough from the last ripple to start a new one. */
export function shouldRipple(last: Ripple | undefined, x: number, y: number, now: number): boolean {
  if (!last) return true;
  if (now - last.at > RIPPLE_MS) return true;
  return Math.hypot(x - last.x, y - last.y) >= RIPPLE_STEP;
}

/** Adds a ripple and drops the ones that are over (and the oldest past RIPPLE_MAX). Returns the new list. */
export function addRipple(list: readonly Ripple[], r: Ripple): Ripple[] {
  const live = list.filter((q) => r.at - q.at < RIPPLE_MS);
  live.push(r);
  return live.slice(-RIPPLE_MAX);
}

/** Ripples still playing at `now`. */
export function liveRipples(list: readonly Ripple[], now: number): Ripple[] {
  return list.filter((q) => now - q.at < RIPPLE_MS);
}

export type WaveDirection = "rise" | "hang";

export interface WaveShape {
  /** Where the edge rests, as a fraction of the height measured from the band's side. */
  level: number;
  /** How far the edge swings, as a fraction of the height. */
  amplitude: number;
  /** How deep the fade from sparse to solid is, as a fraction of the height. */
  fade: number;
  direction: WaveDirection;
}

/**
 * Fills `out` (one value per cell, row-major, cols x rows) with the light of the band at time `t`. `edge` is a
 * scratch row of `cols` values. Ripples are given in cell units ({x, y} in cells) with their ages in ms.
 */
export function waveField(
  out: Float32Array,
  edge: Float32Array,
  cols: number,
  rows: number,
  t: number,
  shape: WaveShape,
  seed = 0,
  ripples: readonly { x: number; y: number; age: number }[] = [],
  cellPx = 1,
): void {
  const { level, amplitude, fade, direction } = shape;
  for (let c = 0; c < cols; c++) edge[c] = level + amplitude * waveEdge(cols > 1 ? c / (cols - 1) : 0, t, seed);
  const rise = direction === "rise";
  for (let r = 0; r < rows; r++) {
    // Height of this row measured from the band's side, 0 to 1.
    const h = rows > 1 ? (rise ? (rows - 1 - r) / (rows - 1) : r / (rows - 1)) : 0;
    const base = r * cols;
    for (let c = 0; c < cols; c++) {
      let v = waveLight((edge[c] ?? 0) - h, fade);
      for (let i = 0; i < ripples.length; i++) {
        const q = ripples[i]!;
        const d = Math.hypot(c - q.x, r - q.y) * cellPx;
        v += rippleAt(d, q.age);
      }
      out[base + c] = v < 0 ? 0 : v > 1 ? 1 : v;
    }
  }
}

/** Clamps the shape props to ranges that keep the band inside the box. */
export function waveShape(level = 0.5, amplitude = 0.16, fade = 0.45, direction: WaveDirection = "rise"): WaveShape {
  const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
  return { level: clamp(level, 0.05, 1), amplitude: clamp(amplitude, 0, 0.45), fade: clamp(fade, 0.05, 1), direction };
}
