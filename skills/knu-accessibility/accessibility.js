/**
 * accessibility.js
 * Zero-dependency ESM runtime for keyboard, focus and announcement basics:
 * - focusable element discovery inside a container
 * - focus trap with Escape handling and focus restore
 * - polite and assertive live-region announcements
 * - target-size helpers for 24px minimum and 44px touch targets
 */

export const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  "[tabindex]:not([tabindex='-1'])",
  "[contenteditable='true']",
].join(", ");

export const MIN_TARGET = 24;
export const TOUCH_TARGET = 44;

/** Returns focusable descendants that are not disabled, inert or hidden from assistive tech. */
export function getFocusable(root) {
  if (!root || typeof root.querySelectorAll !== "function") return [];
  return Array.from(root.querySelectorAll(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.disabled) return false;
    if (typeof el.hasAttribute === "function" && el.hasAttribute("inert")) return false;
    if (typeof el.getAttribute === "function" && el.getAttribute("aria-hidden") === "true") return false;
    if (typeof el.getAttribute === "function" && el.getAttribute("hidden") !== null) return false;
    return true;
  });
}

/** True for keys that activate a button or custom control. */
export function isActivationKey(event) {
  return Boolean(event && (event.key === "Enter" || event.key === " " || event.key === "Spacebar"));
}

/** Restores focus to a previously focused element without scrolling the page. */
export function restoreFocus(el) {
  if (el && typeof el.focus === "function") {
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
  }
}

/**
 * Traps Tab focus inside `container`, calls `onEscape` when Escape is pressed,
 * and restores focus to the previous element when released.
 */
export function trapFocus(container, { initial, onEscape, doc = globalThis.document } = {}) {
  if (!container || !doc || typeof doc.addEventListener !== "function") return () => {};
  const previous = doc.activeElement;

  const onKeyDown = (event) => {
    if (event.key === "Escape") {
      if (typeof onEscape === "function") onEscape(event);
      return;
    }
    if (event.key !== "Tab") return;
    const items = getFocusable(container);
    if (!items.length) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && doc.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && doc.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  doc.addEventListener("keydown", onKeyDown, true);
  const target = initial || getFocusable(container)[0];
  if (target && typeof target.focus === "function") target.focus();

  return () => {
    doc.removeEventListener("keydown", onKeyDown, true);
    restoreFocus(previous);
  };
}

/**
 * Announces a message through a shared live region. Returns the live-region element,
 * or null when no document is available.
 */
export function announce(message, { politeness = "polite", doc = globalThis.document, id = "knu-a11y-live" } = {}) {
  if (!doc || !doc.body || typeof doc.createElement !== "function") return null;
  let region = doc.getElementById ? doc.getElementById(id) : null;
  if (!region) {
    region = doc.createElement("div");
    region.id = id;
    region.className = "knu-a11y-sr";
    region.setAttribute("aria-live", politeness === "assertive" ? "assertive" : "polite");
    region.setAttribute("aria-atomic", "true");
    region.style.cssText = "position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0;";
    doc.body.appendChild(region);
  }
  region.setAttribute("aria-live", politeness === "assertive" ? "assertive" : "polite");
  region.textContent = "";
  if (typeof globalThis.setTimeout === "function") {
    globalThis.setTimeout(() => {
      region.textContent = String(message ?? "");
    }, 30);
  } else {
    region.textContent = String(message ?? "");
  }
  return region;
}

/** Extra hit-area padding needed around a control to reach the minimum target size. */
export function hitAreaPadding(width, height, min = TOUCH_TARGET) {
  const w = Math.max(0, Number(width) || 0);
  const h = Math.max(0, Number(height) || 0);
  const target = Math.max(0, Number(min) || 0);
  return {
    x: Math.max(0, (target - w) / 2),
    y: Math.max(0, (target - h) / 2),
  };
}

/** True when a control meets the minimum target size on both axes. */
export function isTargetSize(width, height, min = MIN_TARGET) {
  return (Number(width) || 0) >= min && (Number(height) || 0) >= min;
}
