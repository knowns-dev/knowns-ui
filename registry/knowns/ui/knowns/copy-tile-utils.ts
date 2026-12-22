/** @registry part-of="copy-tile" */
/** Pure helpers for CopyTile: copy payload resolution and interactive mode derivation. */

/** Duration (ms) the inline copied confirmation stays visible before resetting. */
export const COPIED_RESET_MS = 1800;

/**
 * Resolves the plain-text string placed on the clipboard when a CopyTile is clicked.
 * Prefers an explicit `copyValue`; falls back to string or number `value`, else empty string.
 */
export function resolveCopyText(value: unknown, copyValue?: string): string {
  if (copyValue !== undefined) return copyValue;
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

export interface TileInteractionState {
  isLink: boolean;
  isCopyable: boolean;
  isInteractive: boolean;
}

/**
 * Computes whether a tile behaves as a link, a copy button, or a static readout.
 * Empty tiles are never interactive; a link takes precedence over click-to-copy.
 */
export function resolveTileInteraction({
  empty = false,
  href,
  copyable = false,
}: {
  empty?: boolean;
  href?: string;
  copyable?: boolean;
}): TileInteractionState {
  const isLink = Boolean(href) && !empty;
  const isCopyable = Boolean(copyable) && !empty && !isLink;
  return {
    isLink,
    isCopyable,
    isInteractive: isLink || isCopyable,
  };
}
