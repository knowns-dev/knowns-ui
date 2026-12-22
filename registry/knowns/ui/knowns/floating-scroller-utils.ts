/** @registry part-of="floating-scroller" */
/** Pure geometry helpers for FloatingScroller and FloatingScrollbar. */

/** Minimum vertical px of the scroller that must be inside the viewport before the floating bar shows. */
export const MIN_VISIBLE_PX = 48;

export interface BarFrame {
  left: number;
  width: number;
  contentWidth: number;
}

export interface BarState {
  frame: BarFrame | null;
  visible: boolean;
}

export interface BarMetrics {
  finePointer: boolean;
  scrollWidth: number;
  clientWidth: number;
  clientLeft: number;
  inDialog: boolean;
  rect: { left: number; top: number; bottom: number };
  viewportHeight: number;
  /** When false (container-bottom embedded mode), show whenever overflowing on a fine pointer. Default true. */
  portal?: boolean;
}

/** True when two measured frames match within 0.5px horizontally and have equal content width. */
export function isSameBarFrame(a: BarFrame | null, b: BarFrame | null): boolean {
  if (a === null || b === null) return a === b;
  return (
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    a.contentWidth === b.contentWidth
  );
}

/**
 * Determines the floating scrollbar's geometry and visibility from DOM measurements.
 * Hidden on coarse pointers, non-overflowing scrollers, and inside modal dialogs.
 */
export function computeFloatingBarState(metrics: BarMetrics): BarState {
  const { finePointer, scrollWidth, clientWidth, clientLeft, inDialog, rect, viewportHeight, portal = true } = metrics;
  if (!finePointer) return { frame: null, visible: false };
  if (scrollWidth - clientWidth <= 1) return { frame: null, visible: false };
  if (inDialog) return { frame: null, visible: false };

  const visible = portal
    ? rect.bottom > viewportHeight && rect.top <= viewportHeight - MIN_VISIBLE_PX
    : true;

  return {
    frame: {
      left: rect.left + clientLeft,
      width: clientWidth,
      contentWidth: scrollWidth,
    },
    visible,
  };
}
