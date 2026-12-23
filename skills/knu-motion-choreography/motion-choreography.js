/**
 * motion-choreography.js
 * Zero-dependency ESM runtime for tactile UI motion grammar:
 * - Canonical duration & easing tokens (120 / 180 / 280 / 420ms)
 * - Bounded stagger delay calculator (<= 240ms total spread)
 * - Named spring presets (snappy, tactile, gentle, bouncy)
 * - prefers-reduced-motion check
 * - Zero-dependency WAAPI FLIP surface morph helper
 */

export const MOTION_TOKENS = Object.freeze({
  durations: Object.freeze({
    fast: 120,
    base: 180,
    slow: 280,
    travel: 420,
  }),
  easings: Object.freeze({
    out: "cubic-bezier(0.22, 1, 0.36, 1)",
    inOut: "cubic-bezier(0.65, 0, 0.35, 1)",
    spring: "cubic-bezier(0.34, 1.4, 0.64, 1)",
  }),
  maxStaggerBudgetMs: 240,
});

const SPRING_PRESETS = Object.freeze({
  snappy: Object.freeze({
    name: "snappy",
    stiffness: 460,
    damping: 32,
    mass: 0.9,
    durationMs: 240,
    cssEasing: "cubic-bezier(0.2, 1, 0.32, 1)",
  }),
  tactile: Object.freeze({
    name: "tactile",
    stiffness: 380,
    damping: 28,
    mass: 1,
    durationMs: 300,
    cssEasing: "cubic-bezier(0.22, 1.12, 0.36, 1)",
  }),
  gentle: Object.freeze({
    name: "gentle",
    stiffness: 240,
    damping: 26,
    mass: 1,
    durationMs: 380,
    cssEasing: "cubic-bezier(0.22, 1, 0.36, 1)",
  }),
  bouncy: Object.freeze({
    name: "bouncy",
    stiffness: 420,
    damping: 18,
    mass: 1,
    durationMs: 460,
    cssEasing: "cubic-bezier(0.34, 1.56, 0.64, 1)",
  }),
});

/**
 * Returns a named spring preset (snappy | tactile | gentle | bouncy).
 */
export function springPreset(name = "tactile") {
  const key = String(name).toLowerCase();
  if (!(key in SPRING_PRESETS)) {
    throw new RangeError(`Unknown spring preset "${name}". Expected one of: ${Object.keys(SPRING_PRESETS).join(", ")}`);
  }
  return SPRING_PRESETS[key];
}

/**
 * Computes a causal stagger delay in milliseconds, squeezed so the total spread
 * across `totalCount` items never exceeds `maxTotalMs` (default 240ms).
 */
export function staggerDelay(index, totalCount = 1, { stepMs = 36, maxTotalMs = MOTION_TOKENS.maxStaggerBudgetMs } = {}) {
  if (index <= 0 || totalCount <= 1) return 0;
  const clampedIndex = Math.min(index, totalCount - 1);
  const naturalTotal = (totalCount - 1) * stepMs;
  const effectiveStep = naturalTotal <= maxTotalMs ? stepMs : maxTotalMs / (totalCount - 1);
  return Math.round(clampedIndex * effectiveStep);
}

/**
 * Checks whether the user prefers reduced motion. Safe in SSR and non-browser environments.
 */
export function prefersReducedMotion(win = globalThis.window) {
  return Boolean(
    win &&
      typeof win.matchMedia === "function" &&
      win.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
}

/**
 * Performs an interruptible FLIP morph on `el` from `fromRect` to `toRect` using WAAPI.
 * Returns the Web Animation instance, or null when reduced motion is enabled or delta is zero.
 */
export function morphRect(el, fromRect, toRect, { preset = "tactile", durationMs, easing } = {}) {
  if (!el || !fromRect || !toRect) return null;
  if (prefersReducedMotion()) return null;

  const dx = fromRect.left - toRect.left;
  const dy = fromRect.top - toRect.top;
  const sx = toRect.width > 0 ? fromRect.width / toRect.width : 1;
  const sy = toRect.height > 0 ? fromRect.height / toRect.height : 1;

  const unchanged =
    Math.abs(dx) < 0.5 &&
    Math.abs(dy) < 0.5 &&
    Math.abs(sx - 1) < 0.005 &&
    Math.abs(sy - 1) < 0.005;
  if (unchanged || typeof el.animate !== "function") return null;

  const spring = springPreset(preset);
  const duration = durationMs ?? spring.durationMs;
  const curve = easing ?? spring.cssEasing;

  return el.animate(
    [
      {
        transformOrigin: "top left",
        transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`,
      },
      {
        transformOrigin: "top left",
        transform: "translate3d(0, 0, 0) scale(1, 1)",
      },
    ],
    {
      duration,
      easing: curve,
      fill: "both",
    },
  );
}
