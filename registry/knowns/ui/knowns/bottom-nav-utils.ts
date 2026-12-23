/** @registry part-of="bottom-nav" */
/** Pure helpers for BottomNav: badge count formatting, text-entry focus detection, visibility and arrow-key navigation. */

export type BottomNavPosition = "fixed" | "static";
export type BottomNavVariant = "bar" | "floating";
export type BottomNavTone = "neutral" | "accent";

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
 * Returns true when `target` is an editable element that triggers a mobile virtual keyboard
 * (enabled, non-readonly text inputs, textareas and contentEditable regions).
 */
export function isTextEntryElement(target: EventTarget | null): boolean {
  if (typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (typeof HTMLTextAreaElement !== "undefined" && target instanceof HTMLTextAreaElement) {
    return !target.disabled && !target.readOnly;
  }
  if (typeof HTMLInputElement !== "undefined" && target instanceof HTMLInputElement) {
    if (target.disabled || target.readOnly) return false;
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

/**
 * Resolves the next focusable destination index for horizontal arrow/Home/End navigation,
 * skipping disabled items and mirroring Left/Right in RTL layouts.
 */
export function nextBottomNavIndex(
  disabled: readonly boolean[],
  current: number,
  key: string,
  rtl = false,
): number | null {
  const n = disabled.length;
  if (n === 0) return null;
  const enabled = disabled.map((off, i) => (off ? -1 : i)).filter((i) => i >= 0);
  if (enabled.length === 0) return null;
  if (key === "Home") return enabled[0] ?? null;
  if (key === "End") return enabled[enabled.length - 1] ?? null;
  const fwd = rtl ? "ArrowLeft" : "ArrowRight";
  const back = rtl ? "ArrowRight" : "ArrowLeft";
  const step = key === fwd ? 1 : key === back ? -1 : 0;
  if (!step) return null;
  const start = current >= 0 && current < n ? current : step > 0 ? -1 : 0;
  for (let k = 1; k <= n; k++) {
    const i = (((start + step * k) % n) + n) % n;
    if (!disabled[i]) return i;
  }
  return null;
}
