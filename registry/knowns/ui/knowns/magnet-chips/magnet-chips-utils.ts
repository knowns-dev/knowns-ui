/** @registry part-of="magnet-chips" */
/**
 * Pure parts of Magnet Chips: the lean toward the pointer, the push a pick gives its neighbours (by bearing, in cause
 * order from the picked chip), and the pace a picked prompt types into the input. No React, no DOM.
 */

export interface Point {
  x: number;
  y: number;
}

/**
 * How far a chip centred at `c` leans toward the pointer `p`: nothing beyond `radius`, and up to `max` px at the centre,
 * falling off with the square of the distance so only the near chips really move.
 */
export function lean(c: Point, p: Point, { radius = 140, max = 6 }: { radius?: number; max?: number } = {}): Point {
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  const d = Math.hypot(dx, dy);
  if (d >= radius || d === 0) return { x: 0, y: 0 };
  const k = max * (1 - d / radius) ** 2;
  return { x: (dx / d) * k, y: (dy / d) * k };
}

export interface Push {
  index: number;
  /** Starting speed of the chip's spring, px per second, away from the picked chip. */
  vx: number;
  vy: number;
  /** ms after the pick: nearer chips first. */
  delay: number;
}

/**
 * The push a pick gives the others: a kick away from the picked chip along their bearing, stronger when near (up to
 * `speed` px/s), started in order of distance. Steps of 14 to 55ms squeezed so the whole spread stays within 240ms.
 */
export function pushes(picked: number, centres: Point[], { speed = 260, step = 30, spread = 240 }: { speed?: number; step?: number; spread?: number } = {}): Push[] {
  const c = centres[picked];
  if (!c) return [];
  const others = centres
    .map((p, index) => ({ index, dx: p.x - c.x, dy: p.y - c.y, d: Math.hypot(p.x - c.x, p.y - c.y) }))
    .filter((o) => o.index !== picked)
    .sort((a, b) => a.d - b.d);
  const each = others.length > 1 ? Math.max(14, Math.min(55, step, spread / (others.length - 1))) : 0;
  const far = Math.max(1, ...others.map((o) => o.d));
  return others.map((o, rank) => {
    const k = speed * (1 - 0.6 * (o.d / far));
    const ux = o.d ? o.dx / o.d : 0;
    const uy = o.d ? o.dy / o.d : 0;
    return { index: o.index, vx: ux * k, vy: uy * k, delay: Math.round(Math.min(spread, rank * each)) };
  });
}

/**
 * How many characters of `text` show `t` ms after typing starts: a steady pace (`perChar`), but never longer than
 * `total` ms for the whole prompt, so a long one types faster instead of keeping the person waiting.
 */
export function typedAt(text: string, t: number, { perChar = 14, total = 420 }: { perChar?: number; total?: number } = {}): number {
  if (t <= 0) return 0;
  const pace = Math.min(perChar, total / Math.max(1, text.length));
  return Math.min(text.length, Math.floor(t / pace) + 1);
}

/** How long the typing takes, ms. */
export const typeMs = (text: string, opts?: { perChar?: number; total?: number }) => Math.min(opts?.total ?? 420, (opts?.perChar ?? 14) * text.length);
