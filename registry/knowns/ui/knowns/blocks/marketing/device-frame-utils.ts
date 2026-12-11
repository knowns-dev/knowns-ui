/** @registry part-of="device-frame" */
/** Pure parts of the device frame: how far the lid is open for a scroll position. No React. */

/**
 * The lid's opening, 0 shut to 1 open, for a frame whose top is `top` px from the top of a `viewport` px tall window
 * and which is `height` px tall. It starts as the frame's top enters the bottom of the window and is fully open once
 * the frame's middle reaches the middle of the window, the same range as the CSS `entry 0% cover 50%`.
 */
export function openProgress(top: number, height: number, viewport: number): number {
  if (viewport <= 0) return 1;
  const start = viewport; // top at the bottom edge
  const end = viewport / 2 - height / 2; // middle at the middle
  if (start <= end) return 1;
  const p = (start - top) / (start - end);
  return Math.min(1, Math.max(0, p));
}

/**
 * Progress through a tall section whose stage sticks at `header` px from the top: 0 when the section's top reaches
 * `header` px, 1 when its bottom reaches the bottom of the viewport (matching CSS `view-timeline-inset: <header>px 0px`
 * with `contain 0% contain 100%`). Default `header = 0` matches the raw viewport `contain 0% contain 100%` range.
 */
export function stickProgress(top: number, height: number, viewport: number, header = 0): number {
  const stageH = Math.max(0, viewport - header);
  const run = height - stageH;
  if (run <= 0) return top <= header ? 1 : 0;
  return Math.min(1, Math.max(0, (header - top) / run));
}

/**
 * LaptopScroll's pose at progress `p` (0 to 1), the same numbers its CSS uses: the lid angle in degrees (-106 shut on the
 * deck, 0 upright), how open it is, the title's opacity, and the settle at the end (0 to 1, a 6% scale down).
 */
export function laptopPose(p: number) {
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const open = clamp(p / 0.4);
  return { angle: open >= 1 ? 0 : (1 - open) * -106, open, front: frontOpacity(open), title: 1 - clamp(p / 0.12), settle: clamp((p - 0.9) / 0.1) };
}

/** Where the deck's front edge fades: hidden while the lid is within FRONT_FROM of shut, fully there by FRONT_TO. */
export const FRONT_FROM = 0.1;
export const FRONT_TO = 0.35;

/**
 * The opacity of the deck's front edge (the strip with the lip notch) for a lid `open` 0 (shut) to 1 (upright). Shut,
 * the lid overhangs the deck and the edge would show as a strip below it, so it fades out over the last part of closing.
 */
export function frontOpacity(open: number): number {
  return Math.min(1, Math.max(0, (open - FRONT_FROM) / (FRONT_TO - FRONT_FROM)));
}

/** How open the lid is (0 shut to 1 upright) for a lid angle in degrees: -106 is shut, 0 and past it (leaning back) is open. */
export function openFromAngle(angle: number): number {
  return Math.min(1, Math.max(0, 1 + angle / 106));
}

/**
 * The scale that fits a scene of `scene` px into the window: the smaller of a width rule (86% of the width) and a
 * height rule (85% of the height under a `header` px tall bar), never above 1.6.
 */
export function fitScale(vw: number, vh: number, scene: { width: number; height: number }, header = 64): number {
  if (scene.width <= 0 || scene.height <= 0) return 1;
  const byWidth = (vw * 0.86) / scene.width;
  const byHeight = (Math.max(0, vh - header) * 0.85) / scene.height;
  return Math.max(0.2, Math.min(1.6, byWidth, byHeight));
}

/**
 * The scale that fits an open Laptop3D below `titleHeight` px of copy inside the first viewport (still mode:
 * reduced motion or `?still=1`), so the whole laptop (deck, front lip and shadow) stays above the fold without clipping.
 */
export function stillFitScale(vw: number, vh: number, scene: { width: number; height: number }, titleHeight: number, header = 64): number {
  if (scene.width <= 0 || scene.height <= 0) return 1;
  const chrome = vh < 780 ? 48 : 72;
  const byWidth = (vw * 0.86) / scene.width;
  const availH = Math.max(0, vh - header - titleHeight - chrome);
  const byHeight = availH / scene.height;
  return Math.max(0.38, Math.min(0.88, byWidth, byHeight));
}

export interface LaptopGeometry {
  /** Lid height (the screen side), px. */
  lidH: number;
  /** Deck depth, hinge to front edge, px. */
  deckD: number;
  /** Deck tilt from upright, degrees (it tips toward the viewer). */
  tilt: number;
  /** The front edge's height, px. */
  edge: number;
  /** The lid's and deck's shared width, px. */
  width: number;
  /** CSS perspective, px, and the perspective origin's y, px from the top. */
  perspective: number;
  originY: number;
}

/**
 * Where the laptop really draws, after its 3D tilt and the perspective: the deck tips toward the eye, so its front edge
 * lands lower and wider than its flat box. Returns the bottom of the front edge (y, px from the top of the model) and
 * the front edge's width. The lid's top is at y 0 when it is upright. Fit and lay out the model by these numbers, not by
 * the flat sizes, or the trackpad and the front edge fall outside the box.
 */
export function laptopExtent(g: LaptopGeometry): { bottom: number; frontWidth: number } {
  const rad = (g.tilt * Math.PI) / 180;
  const z = g.deckD * Math.sin(rad);
  const k = g.perspective / Math.max(1, g.perspective - z);
  const yFront = g.lidH + g.deckD * Math.cos(rad) + g.edge;
  return { bottom: g.originY + (yFront - g.originY) * k, frontWidth: g.width * k };
}
