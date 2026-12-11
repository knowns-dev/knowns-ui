/** @registry part-of="use-case-rail" */
/** Keyboard and scroll maths of the use case rail, kept apart so it is tested without rendering. */

/** The chip a key moves to (wrapping at the ends), or null for a key the rail does not use. */
export function railKeyTarget(key: string, index: number, count: number): number | null {
  if (count <= 0) return null;
  if (key === "ArrowRight") return (index + 1) % count;
  if (key === "ArrowLeft") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/**
 * The rail's scrollLeft that brings a chip fully into view with a margin, moving as little as possible. Unchanged
 * when the chip is already in view.
 */
export function railScrollLeft(scrollLeft: number, viewWidth: number, chipLeft: number, chipWidth: number, margin = 32): number {
  const start = chipLeft - margin;
  const end = chipLeft + chipWidth + margin;
  if (start < scrollLeft) return Math.max(0, start);
  if (end > scrollLeft + viewWidth) return Math.max(0, end - viewWidth);
  return scrollLeft;
}
