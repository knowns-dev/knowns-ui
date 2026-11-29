/** @registry part-of="citation-fly" */
/** Pure parts of Citation Fly: reading [n] markers out of an answer, and the arc a chip flies along. No React. */

export type CitedPart = { kind: "text"; text: string } | { kind: "cite"; n: number; key: string };

/**
 * The answer as text and citation parts. "[2]" and "[1, 3]" become one part per number; numbers outside 1..count stay
 * as plain text, so a stray "[9]" never points at nothing.
 */
export function parseCited(text: string, count: number): CitedPart[] {
  const out: CitedPart[] = [];
  let last = 0;
  let k = 0;
  for (const m of text.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)) {
    const ns = m[1]!.split(",").map((x) => Number(x.trim()));
    if (!ns.every((n) => Number.isInteger(n) && n >= 1 && n <= count)) continue;
    if (m.index > last) out.push({ kind: "text", text: text.slice(last, m.index) });
    for (const n of ns) out.push({ kind: "cite", n, key: `c${k++}` });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
}

export interface Point {
  x: number;
  y: number;
}

/** The bend of the arc, px: a third of the distance, at most 120. */
export const arcLift = (from: Point, to: Point) => Math.min(120, Math.hypot(to.x - from.x, to.y - from.y) / 3);

/**
 * The control point of the arc: the midpoint pushed sideways by `arcLift`. It bows upward, or to the right when the
 * flight is mostly vertical (the stacked layout), so the chip never dives under the text it left.
 */
export function arcControl(from: Point, to: Point): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len;
  let ny = dx / len;
  const flip = Math.abs(dy) > Math.abs(dx) * 2 ? nx < 0 : ny > 0;
  if (flip) {
    nx = -nx;
    ny = -ny;
  }
  const lift = arcLift(from, to);
  return { x: (from.x + to.x) / 2 + nx * lift, y: (from.y + to.y) / 2 + ny * lift };
}

/** The point `t` (0..1) of the way along the arc, a quadratic curve. */
export function arcAt(from: Point, to: Point, t: number): Point {
  const c = arcControl(from, to);
  const u = 1 - t;
  return { x: u * u * from.x + 2 * u * t * c.x + t * t * to.x, y: u * u * from.y + 2 * u * t * c.y + t * t * to.y };
}

/** Flight time by distance: 280ms for a hop, up to 560ms across a page (canvas travel). */
export function flightMs(from: Point, to: Point): number {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  return Math.round(Math.min(560, Math.max(280, 280 + d * 0.4)));
}

/**
 * WAAPI keyframes for the chip: translate along the arc, a slight lift in scale at the top (at most 1.06) and back to 1
 * as it lands. `steps` points, evenly spaced in t; the easing of the whole animation sets the pace.
 */
export function flightFrames(from: Point, to: Point, steps = 12): Keyframe[] {
  const frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = arcAt(from, to, t);
    const s = 1 + 0.06 * Math.sin(Math.PI * t);
    frames.push({ offset: t, transform: `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) scale(${s.toFixed(3)})` });
  }
  return frames;
}
