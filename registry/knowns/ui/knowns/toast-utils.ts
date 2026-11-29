/** @registry part-of="toast" */
/** Pure parts of Toast: where each toast of the stack sits, collapsed or spread out. No React. */

/** How far each older toast peeks out above the one in front, in px, while collapsed. */
export const TOAST_PEEK = 10;
/** Gap between toasts once the stack spreads out (hover or focus), in px. */
export const TOAST_GAP = 8;
/** Each level back shrinks by this much while collapsed (three levels: 0.94 at the back, never under 0.9). */
export const TOAST_SCALE_STEP = 0.03;
/** Levels shown while collapsed; older toasts fade out behind them. */
export const TOAST_VISIBLE = 3;

export interface ToastPose {
  /** Lift from the bottom of the stack, in px. */
  y: number;
  scale: number;
  opacity: number;
  /** Px to clip off the bottom while collapsed: an older, taller toast shows only the front's height, so it never sticks out. */
  clip: number;
}

/**
 * The pose of every toast, newest first in `heights` (index 0 is the front). Collapsed: the front sits at the bottom
 * and each older toast peeks {@link TOAST_PEEK} px above it, a little smaller. Expanded: a plain list with
 * {@link TOAST_GAP} between, newest at the bottom. Also returns the height the stack takes.
 */
export function stackLayout(heights: readonly number[], expanded: boolean): { poses: ToastPose[]; height: number } {
  if (!heights.length) return { poses: [], height: 0 };
  const front = heights[0] ?? 0;
  if (expanded) {
    let y = 0;
    const poses = heights.map((h) => {
      const pose = { y, scale: 1, opacity: 1, clip: 0 };
      y += h + TOAST_GAP;
      return pose;
    });
    return { poses, height: Math.max(0, y - TOAST_GAP) };
  }
  // An older toast lines its top edge up `level` peeks above the front's top, and loses whatever would hang below it.
  const poses = heights.map((h, k) => {
    const level = Math.min(k, TOAST_VISIBLE - 1);
    return {
      y: k === 0 ? 0 : level * TOAST_PEEK + front - h,
      scale: 1 - level * TOAST_SCALE_STEP,
      opacity: k < TOAST_VISIBLE ? 1 : 0,
      clip: k === 0 ? 0 : Math.max(0, h - front),
    };
  });
  return { poses, height: front + (Math.min(heights.length, TOAST_VISIBLE) - 1) * TOAST_PEEK };
}
