/** @registry part-of="dither-wave" */
/**
 * The maths behind DitherWave, kept free of the DOM so it can be tested: the drifting edge, the light under it,
 * and the pointer ripples.
 */

import { cellNoise, grainThresholds, waveEdge, waveLight } from "./dither-cells";

export { cellNoise, grainThresholds, waveEdge, waveLight };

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
  grain = 0,
): void {
  const { level, amplitude, fade, direction } = shape;
  // Grain breaks the clean sine into a ragged edge: a fixed per-column offset of up to EDGE_GRAIN of the height.
  const g = grain > 0 ? Math.min(1, grain) * EDGE_GRAIN : 0;
  for (let c = 0; c < cols; c++) {
    const x = cols > 1 ? c / (cols - 1) : 0;
    edge[c] = level + amplitude * waveEdge(x, t, seed) + (g ? g * (cellNoise(c, 0, seed) * 2 - 1) : 0);
  }
  const rise = direction === "rise";
  const spray = grain > 0 ? Math.min(1, grain) * SPRAY_LIGHT : 0;
  for (let r = 0; r < rows; r++) {
    // Height of this row measured from the band's side, 0 to 1.
    const h = rows > 1 ? (rise ? (rows - 1 - r) / (rows - 1) : r / (rows - 1)) : 0;
    const base = r * cols;
    for (let c = 0; c < cols; c++) {
      const depth = (edge[c] ?? 0) - h;
      // Grain also sprays a thin tail of light past the edge, so a few loose dots drift above the wave.
      let v = depth > 0 ? waveLight(depth, fade) : spray > 0 ? spray * Math.exp(depth / SPRAY_REACH) : 0;
      for (let i = 0; i < ripples.length; i++) {
        const q = ripples[i]!;
        const d = Math.hypot(c - q.x, r - q.y) * cellPx;
        v += rippleAt(d, q.age);
      }
      out[base + c] = v < 0 ? 0 : v > 1 ? 1 : v;
    }
  }
}

/** The light grain 1 sprays just past the edge, and how fast it falls off (fraction of the height per e-fold). */
export const SPRAY_LIGHT = 0.14;
export const SPRAY_REACH = 0.12;

/** How far grain 1 moves a column's edge, as a fraction of the height. */
export const EDGE_GRAIN = 0.05;

/** Clamps the shape props to ranges that keep the band inside the box. */
export function waveShape(level = 0.5, amplitude = 0.16, fade = 0.45, direction: WaveDirection = "rise"): WaveShape {
  const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
  return { level: clamp(level, 0.05, 1), amplitude: clamp(amplitude, 0, 0.45), fade: clamp(fade, 0.05, 1), direction };
}

/* ── A coloured surface for white text ── */

export type Rgb = readonly [number, number, number];

/** WCAG relative luminance of an sRGB colour (0 to 255 per channel). */
export function luminance([r, g, b]: Rgb): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio between two colours, 1 to 21. */
export function contrast(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** The colour scaled toward black until its luminance is at most `target`; unchanged when it already is. Keeps the hue. */
export function shadeTo(rgb: Rgb, target: number): [number, number, number] {
  if (luminance(rgb) <= target) return [rgb[0], rgb[1], rgb[2]];
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const k = (lo + hi) / 2;
    if (luminance([rgb[0] * k, rgb[1] * k, rgb[2] * k]) > target) hi = k;
    else lo = k;
  }
  // Floor, so rounding never lifts it back over the target.
  return [Math.floor(rgb[0] * lo), Math.floor(rgb[1] * lo), Math.floor(rgb[2] * lo)];
}

/** The colour mixed toward white until its luminance reaches `target` (for a colour too close to black to shade). */
export function tintTo(rgb: Rgb, target: number): [number, number, number] {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const k = (lo + hi) / 2;
    const c: Rgb = [rgb[0] + (255 - rgb[0]) * k, rgb[1] + (255 - rgb[1]) * k, rgb[2] + (255 - rgb[2]) * k];
    if (luminance(c) < target) lo = k;
    else hi = k;
  }
  return [Math.floor(rgb[0] + (255 - rgb[0]) * lo), Math.floor(rgb[1] + (255 - rgb[1]) * lo), Math.floor(rgb[2] + (255 - rgb[2]) * lo)];
}

/** Luminance ceiling for a surface under white text and 88% white secondary text: about 7:1 and 5.5:1. */
export const ON_COLOR_MAX = 0.1;

/**
 * A surface and a dot colour from one accent, both dark enough for white text at AA or better, so copy can sit on
 * the surface and on the dots alike. The surface is the accent shaded to ON_COLOR_MAX at most (an accent that is
 * already deeper keeps its own value). The dots are the same hue, deeper still; on a near-black surface (a neutral
 * theme's accent) they are a lighter step of it instead, still under the ceiling.
 */
export function onColorPalette(accent: Rgb): { surface: [number, number, number]; dots: [number, number, number] } {
  const surface = shadeTo(accent, ON_COLOR_MAX);
  const ls = luminance(surface);
  const dots = ls > 0.035 ? shadeTo(accent, ls * 0.45) : tintTo(surface, Math.min(ON_COLOR_MAX, ls + 0.045));
  return { surface, dots };
}

/** A CSS rgb() string for a colour. */
export function rgbCss([r, g, b]: Rgb): string {
  return `rgb(${r} ${g} ${b})`;
}
