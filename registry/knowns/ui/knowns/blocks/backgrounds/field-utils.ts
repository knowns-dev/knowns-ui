/** @registry part-of="backgrounds-core" */
/**
 * Pure parts of the field backgrounds (contours, dot ripple, halftone drift, ascii field): seeded value noise with
 * time as a third axis, contour lines by marching squares, a ripple sum, halftone dot sizes, a rotated dot screen,
 * a glyph ramp and an idle wandering point. No DOM; every function is deterministic for its inputs.
 */

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** A seeded hash of an integer lattice point to [0, 1). */
export function hash3(x: number, y: number, z: number, seed: number): number {
  let h = (seed | 0) ^ Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(z | 0, 0x1b873593);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Smooth value noise in [0, 1) at (x, y, z); z is usually time, so the field rises and sinks in place. */
export function noise3(x: number, y: number, z: number, seed = 1): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  const sx = smooth(x - x0);
  const sy = smooth(y - y0);
  const sz = smooth(z - z0);
  const plane = (zz: number) => {
    const a = hash3(x0, y0, zz, seed);
    const b = hash3(x0 + 1, y0, zz, seed);
    const c = hash3(x0, y0 + 1, zz, seed);
    const d = hash3(x0 + 1, y0 + 1, zz, seed);
    const top = a + (b - a) * sx;
    return top + (c + (d - c) * sx - top) * sy;
  };
  const p0 = plane(z0);
  return p0 + (plane(z0 + 1) - p0) * sz;
}

/** Two octaves of noise3, kept in [0, 1). */
export function fbm3(x: number, y: number, z: number, seed = 1): number {
  return (noise3(x, y, z, seed) * 2 + noise3(x * 2.03 + 17.1, y * 2.03 - 4.7, z * 1.7, seed + 101)) / 3;
}

/**
 * Fills `out` (cols by rows) with terrain height in [0, 1): fbm3 at `scale` noise cells per grid cell and time `z`.
 */
export function heightField(out: Float32Array, cols: number, rows: number, scale: number, z: number, seed = 1): void {
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) out[j * cols + i] = fbm3(i * scale, j * scale, z, seed);
}

/**
 * Contour lines of a height field (cols by rows samples, one grid unit apart) at every level `offset + k * step`,
 * by marching squares with linear edge interpolation; saddles are split by the cell's centre. Calls
 * `emit(k, x1, y1, x2, y2)` per segment, in grid units.
 */
export function contourLines(field: Float32Array, cols: number, rows: number, step: number, offset: number, emit: (k: number, x1: number, y1: number, x2: number, y2: number) => void): void {
  if (step <= 0) return;
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = field[j * cols + i]!;
      const b = field[j * cols + i + 1]!;
      const c = field[(j + 1) * cols + i + 1]!;
      const d = field[(j + 1) * cols + i]!;
      const lo = Math.min(a, b, c, d);
      const hi = Math.max(a, b, c, d);
      // Levels strictly above the cell's lowest corner: a level that only touches it draws nothing.
      const k0 = Math.floor((lo - offset) / step) + 1;
      const k1 = Math.floor((hi - offset) / step);
      for (let k = k0; k <= k1; k++) {
        const L = offset + k * step;
        const idx = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        const t = (p: number, q: number) => (q === p ? 0.5 : (L - p) / (q - p));
        const top = () => [i + t(a, b), j] as const;
        const right = () => [i + 1, j + t(b, c)] as const;
        const bottom = () => [i + t(d, c), j + 1] as const;
        const left = () => [i, j + t(a, d)] as const;
        const seg = (p: readonly [number, number], q: readonly [number, number]) => emit(k, p[0], p[1], q[0], q[1]);
        switch (idx) {
          case 1: case 14: seg(left(), bottom()); break;
          case 2: case 13: seg(bottom(), right()); break;
          case 3: case 12: seg(left(), right()); break;
          case 4: case 11: seg(top(), right()); break;
          case 6: case 9: seg(top(), bottom()); break;
          case 7: case 8: seg(top(), left()); break;
          case 5:
            if ((a + b + c + d) / 4 > L) {
              seg(top(), left());
              seg(right(), bottom());
            } else {
              seg(top(), right());
              seg(left(), bottom());
            }
            break;
          case 10:
            if ((a + b + c + d) / 4 > L) {
              seg(top(), right());
              seg(left(), bottom());
            } else {
              seg(top(), left());
              seg(right(), bottom());
            }
            break;
        }
      }
    }
  }
}

/** A ripple source: a point (px), a strength (0 to 1) and a phase offset. */
export interface RippleSource {
  x: number;
  y: number;
  amp: number;
  phase?: number;
}

/**
 * The sum of circular waves from `sources` at (x, y), each sin(d·k − phase) damped by distance, divided by the total
 * strength so the result stays in [-1, 1]. `k` is 2π over the wavelength in px; `decay` is per px.
 */
export function rippleSum(x: number, y: number, sources: readonly RippleSource[], k: number, time: number, decay = 0.004): number {
  let v = 0;
  let total = 0;
  for (const s of sources) {
    if (s.amp <= 0) continue;
    const d = Math.hypot(x - s.x, y - s.y);
    v += (s.amp * Math.sin(d * k - time + (s.phase ?? 0))) / (1 + d * decay);
    total += s.amp;
  }
  return total > 0 ? v / total : 0;
}

/** A source drifting slowly around a home point (fractions of the box), so the interference pattern keeps changing. */
export function driftSource(home: [number, number], w: number, h: number, t: number, seed: number): [number, number] {
  return [w * (home[0] + 0.08 * Math.sin(t * 0.11 + seed) + 0.04 * Math.sin(t * 0.29 + seed * 2.3)), h * (home[1] + 0.08 * Math.cos(t * 0.13 + seed * 1.7) + 0.04 * Math.sin(t * 0.23 + seed))];
}

/** Halftone: a dot's radius for a tone in [0, 1], so its area (not its width) follows the tone. `fill` caps it below touching. */
export function halftoneRadius(tone: number, pitch: number, fill = 0.92): number {
  return 0.5 * pitch * fill * Math.sqrt(clamp01(tone));
}

/**
 * Centres of a dot screen of `pitch` px rotated by `angle` degrees around the box centre, covering the box plus
 * one pitch. Returns a flat [x0, y0, x1, y1, ...].
 */
export function rotatedGrid(w: number, h: number, pitch: number, angle: number): Float32Array {
  const p = Math.max(1, pitch);
  const a = (angle * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const cx = w / 2;
  const cy = h / 2;
  const n = Math.ceil(Math.hypot(w, h) / 2 / p) + 1;
  const out: number[] = [];
  for (let v = -n; v <= n; v++) {
    for (let u = -n; u <= n; u++) {
      const x = cx + (u * cos - v * sin) * p;
      const y = cy + (u * sin + v * cos) * p;
      if (x >= -p && x <= w + p && y >= -p && y <= h + p) out.push(x, y);
    }
  }
  return Float32Array.from(out);
}

/** The default glyph ramp of the ascii field, light to dense. */
export const GLYPH_RAMP = " .·:-=+*%#@";

/** Index into a ramp of `len` glyphs for a tone in [0, 1]. */
export function glyphIndex(tone: number, len: number): number {
  return Math.min(len - 1, Math.max(0, Math.round(clamp01(tone) * (len - 1))));
}

/** How much a cell at distance `d` feels a focus of radius `r`: 1 at the centre, a smooth fall to 0 at r. */
export function focusFalloff(d: number, r: number): number {
  if (r <= 0 || d >= r) return 0;
  const q = 1 - d / r;
  return q * q * (3 - 2 * q);
}

/** An idle point wandering the box on a slow Lissajous path, for when nobody points (touch, keyboard, no hover). */
export function wanderPoint(t: number, w: number, h: number): [number, number] {
  return [w * (0.5 + 0.3 * Math.sin(t * 0.21) + 0.08 * Math.sin(t * 0.53 + 1.1)), h * (0.5 + 0.28 * Math.sin(t * 0.17 + 0.8) + 0.08 * Math.cos(t * 0.41))];
}

/** Eases `from` toward `to` over `dt` seconds with a rate per second, frame-rate independent. */
export function approach(from: number, to: number, dt: number, rate: number): number {
  return to + (from - to) * Math.exp(-dt * rate);
}

/** A cap on cells so a big or dense field stays cheap: the pitch grown until cols × rows fits `max`. */
export function capPitch(w: number, h: number, pitch: number, max: number): number {
  const n = (w / pitch) * (h / pitch);
  return n > max ? pitch * Math.sqrt(n / max) : pitch;
}
