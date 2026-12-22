/** @registry part-of="bottom-nav" */
/** Pure helpers for BottomNav: badge count formatting, text-entry focus detection and bar visibility. */

export type BottomNavPosition = "fixed" | "static";

const NON_TEXT_INPUT_TYPES = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

/**
 * Formats an unread counter for a compact navigation badge.
 * Returns `null` when count is absent or <= 0, and caps values above `max` as `"99+"`.
 */
export function formatBadgeCount(count: number | null | undefined, max = 99): string | null {
  if (count === null || count === undefined || !Number.isFinite(count)) return null;
  const whole = Math.floor(count);
  if (whole <= 0) return null;
  if (whole > max) return `${max}+`;
  return String(whole);
}

/**
 * Returns true when `target` is an element that triggers a mobile virtual keyboard
 * (text inputs, textareas and contentEditable regions).
 */
export function isTextEntryElement(target: EventTarget | null): boolean {
  if (typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (typeof HTMLTextAreaElement !== "undefined" && target instanceof HTMLTextAreaElement) return true;
  if (typeof HTMLInputElement !== "undefined" && target instanceof HTMLInputElement) {
    return !NON_TEXT_INPUT_TYPES.has((target.type || "text").toLowerCase());
  }
  return false;
}

/**
 * Whether a BottomNav should hide to stay clear of the on-screen keyboard.
 * Static bars (e.g. inside embedded frames) never hide unless explicitly requested.
 */
export function shouldHideBottomNav(
  position: BottomNavPosition,
  hideOnTextFocus: boolean | undefined,
  textEntryFocused: boolean,
): boolean {
  const effectiveHide = hideOnTextFocus ?? position === "fixed";
  return effectiveHide && textEntryFocused;
}
