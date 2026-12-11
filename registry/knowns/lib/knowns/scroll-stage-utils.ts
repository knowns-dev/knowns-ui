/** @registry part-of="scroll-stage" */
/**
 * Pure parts of the scroll stage: the cubic-bezier easing of the motion tokens, the progress of a stage through its
 * scroll, progress windows for beats and discrete steps. No DOM, no React.
 */
import { EASE } from "./motion-utils";

export type Ease = (t: number) => number;

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

/**
 * An easing from the four numbers of a CSS cubic-bezier(x1, y1, x2, y2), so a scroll beat follows the same curve as a
 * transition on that token. x is solved by Newton steps with a bisection fallback; the result is exact to about 1e-6.
 */
export function bezierEase(x1: number, y1: number, x2: number, y2: number): Ease {
  if (x1 === y1 && x2 === y2) return clamp01;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sx(t) - x;
      if (Math.abs(err) < 1e-7) return sy(t);
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 40; i++) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-7) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return sy(t);
  };
}

/** The four numbers of a "cubic-bezier(a, b, c, d)" string, or undefined. */
export function parseBezier(css: string): [number, number, number, number] | undefined {
  const m = /cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/.exec(css);
  if (!m) return undefined;
  return [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
}

const fromToken = (css: string): Ease => {
  const b = parseBezier(css);
  return b ? bezierEase(...b) : clamp01;
};

/**
 * The motion tokens as easing functions for scroll beats: `out` for a beat that enters, `inOut` for something already on
 * screen that moves (a camera pan, a path drawing), `linear` for a scrub that must track the scroll exactly.
 */
export const SCROLL_EASE: { out: Ease; inOut: Ease; linear: Ease } = {
  out: fromToken(EASE.out),
  inOut: fromToken(EASE.inOut),
  linear: clamp01,
};

/** How a stage measures its progress. */
export type StageMode = "pin" | "pass";

/**
 * Progress 0..1 of a stage through its scroll.
 * - "pin": the stage is a tall track with a sticky child. 0 when the track’s top reaches the top of the scroll view,
 *   1 when its bottom reaches the bottom: exactly the span in which the child stays pinned.
 * - "pass": an ordinary element. 0 when its top enters at the bottom of the view, 1 when its bottom leaves at the top.
 * `top` is the element’s top relative to the top of the scroll view, `height` its height, `view` the view’s height.
 */
export function stageProgress(top: number, height: number, view: number, mode: StageMode = "pin"): number {
  if (mode === "pin") {
    const span = height - view;
    if (span <= 0) return top <= 0 ? 1 : 0;
    return clamp01(-top / span) + 0; // + 0 turns -0 into 0
  }
  const span = height + view;
  if (span <= 0) return 0;
  return clamp01((view - top) / span);
}

/**
 * A beat inside a stage: 0 before `from`, 1 after `to`, and the eased way between. Beats are written as windows of
 * the stage’s progress (the approval appears over 0.55..0.65), never as time.
 */
export function beat(progress: number, from: number, to: number, ease: Ease = SCROLL_EASE.out): number {
  if (to <= from) return progress >= to ? 1 : 0;
  return ease(clamp01((progress - from) / (to - from)));
}

/**
 * Which of `count` equal steps a progress falls in (0..count-1), or, with a list of thresholds, how many thresholds it
 * has passed. Use it for discrete changes (a node ticks, a card folds open) so state updates only when the index moves.
 */
export function stepIndex(progress: number, steps: number | readonly number[]): number {
  if (typeof steps === "number") {
    if (steps <= 1) return 0;
    return Math.min(steps - 1, Math.max(0, Math.floor(clamp01(progress) * steps)));
  }
  let n = 0;
  for (const t of steps) if (progress >= t) n++;
  return n;
}

/** A value `t` of the way from `a` to `b`. */
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** True when a new progress differs enough from the last one to be worth a write (about a 1/20000 step). */
export const progressMoved = (prev: number | undefined, next: number) => prev === undefined || Math.abs(prev - next) > 5e-5;

/**
 * How far to scroll from where the view is now so a pinned stage sits at `progress`. `top` is the stage’s top relative
 * to the view (negative once it has scrolled past), `height` its track height, `view` the view’s height.
 */
export function scrollDeltaTo(progress: number, top: number, height: number, view: number): number {
  const span = Math.max(0, height - view);
  return top + clamp01(progress) * span;
}
