/** @registry part-of="ascii-motion-card" */
/**
 * Pure procedural pattern math for ASCII Motion Card:
 * 4 deterministic sculptural ASCII presets ("wave", "topography", "pulse", "matrix"),
 * pointer ripple impulse evaluation, phosphor tone palettes, and preset metadata.
 * No React, DOM, or Math.random().
 */
import { fbm3, GLYPH_RAMP, hash3 } from "../blocks/backgrounds/field-utils";

export type AsciiMotionPreset = "wave" | "topography" | "pulse" | "matrix";
export type AsciiMotionTone = "mono" | "emerald" | "cobalt" | "amber";

export const ASCII_PRESETS: readonly { id: AsciiMotionPreset; label: string; glyphs: string }[] = [
  { id: "wave", label: "Wave", glyphs: GLYPH_RAMP },
  { id: "topography", label: "Topography", glyphs: " .·:-=+*#%@" },
  { id: "pulse", label: "Pulse", glyphs: " ·.:-=+*#@" },
  { id: "matrix", label: "Matrix", glyphs: " .·:;|/\\+*%#01" },
];

/** Peak-crest phosphor accent RGB for the top luminance buckets on studio obsidian plates. */
export const ASCII_TONE_RGB: Record<AsciiMotionTone, [number, number, number]> = {
  mono: [244, 244, 245],
  emerald: [52, 211, 153],
  cobalt: [96, 165, 250],
  amber: [251, 191, 36],
};

export interface AsciiRipple {
  /** Center X in CSS px relative to the canvas. */
  x: number;
  /** Center Y in CSS px relative to the canvas. */
  y: number;
  /** Scene time when the ripple was emitted (seconds). */
  born: number;
  /** Initial amplitude (0..1). */
  amp: number;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Looks up the preset definition (falls back to "wave"). */
export function presetConfig(preset: AsciiMotionPreset): { id: AsciiMotionPreset; label: string; glyphs: string } {
  return ASCII_PRESETS.find((p) => p.id === preset) ?? ASCII_PRESETS[0]!;
}

/**
 * Evaluates normalized tone [0, 1] for one ASCII grid cell at normalized coords (u, v) in [0, 1],
 * integer cell indices (col, row), scene time `t` (seconds), and deterministic `seed`.
 */
export function sampleAsciiPreset(
  preset: AsciiMotionPreset,
  u: number,
  v: number,
  col: number,
  row: number,
  t: number,
  seed = 7,
): number {
  if (preset === "wave") {
    // Sculptural 3D ribbon waves: flowing horizon crests with crisp dark troughs
    const depth = 0.65 + v * 0.7;
    const primary = Math.sin(u * 6.8 * depth - t * 1.4 + Math.sin(v * 3.4 + t * 0.6) * 1.35);
    const secondary = Math.cos((u * 4.4 - v * 5.2) + t * 0.85 + seed * 0.25);
    const ribbon = Math.exp(-Math.pow((v - (0.5 + 0.22 * primary * 0.75 + 0.08 * secondary)) / 0.24, 2));
    const crest = Math.pow(clamp01(primary * 0.5 + 0.5), 2.2) * 0.52;
    return clamp01(ribbon * 0.72 + crest * 0.45);
  }

  if (preset === "topography") {
    const h = fbm3(col * 0.08, row * 0.135, t * 0.11, seed);
    // Crisp high-contrast elevation contour lines with quiet valley voids
    const bands = h * 7.2;
    const frac = bands - Math.floor(bands);
    const line = 1 - Math.abs(frac * 2 - 1);
    const sharp = Math.pow(line, 4.2);
    const peak = Math.pow(h, 2.4) * 0.4;
    return clamp01(sharp * 0.88 + peak);
  }

  if (preset === "pulse") {
    // Dual-oscillator harmonic sonar interference rings
    const dx1 = (u - 0.5) * 1.55;
    const dy1 = v - 0.5;
    const d1 = Math.hypot(dx1, dy1);
    const rings = Math.pow(Math.sin(d1 * 18.5 - t * 2.5) * 0.5 + 0.5, 2.2);
    const envelope = Math.exp(-d1 * 1.45);
    const core = Math.exp(-d1 * d1 * 22) * 0.55;
    return clamp01(rings * envelope * 0.92 + core);
  }

  // "matrix": deterministic falling phosphor streams with gleaming head and exponential tail
  const colHash = hash3(col, 0, seed, 19);
  const speed = 4.6 + colHash * 6.2;
  const period = 12 + Math.floor(hash3(col, 1, seed, 31) * 10);
  const phase = hash3(col, 2, seed, 47) * period;
  const head = ((t * speed + phase) % period + period) % period;
  const distBehind = ((head - (row % period)) % period + period) % period;
  if (distBehind < 1.1) return 1;
  const trail = Math.exp(-distBehind * 0.46);
  const shimmer = 0.74 + 0.26 * hash3(col, row, Math.floor(t * 5), seed);
  return clamp01(trail * shimmer);
}

/**
 * Computes decaying circular ripple contribution in [0, 1] at canvas point (x, y) at time `t`.
 */
export function evaluateRipples(x: number, y: number, t: number, ripples: readonly AsciiRipple[]): number {
  let sum = 0;
  for (const r of ripples) {
    const age = t - r.born;
    if (age < 0 || age > 1.8) continue;
    const radius = age * 185;
    const d = Math.hypot(x - r.x, y - r.y);
    const band = Math.exp(-Math.pow((d - radius) / 24, 2));
    const decay = Math.exp(-age * 1.8);
    sum += r.amp * band * decay;
  }
  return clamp01(sum);
}

/** Clamps target FPS to a sensible 15..60 range. */
export function clampFps(fps: number): number {
  if (!Number.isFinite(fps)) return 30;
  return Math.min(60, Math.max(15, Math.round(fps)));
}
