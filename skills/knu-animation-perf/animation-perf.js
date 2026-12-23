/**
 * animation-perf.js
 * Zero-dependency ESM helpers for keeping web animations inside the frame budget:
 * - property classification (compositor, paint, layout) and swap suggestions
 * - blur clamping and scoped will-change values
 * - a frame-budget probe built on requestAnimationFrame
 * - frame summary and layout-shift summarisation
 */

export const FRAME_BUDGET_MS = 16.7;
export const FAST_FRAME_BUDGET_MS = 8.3;
export const LONG_FRAME_MS = 50;
export const MAX_ANIMATED_BLUR = 12;

const COMPOSITOR = new Set(["transform", "translate", "scale", "rotate", "opacity"]);
const LAYOUT = new Set([
  "width",
  "height",
  "min-width",
  "min-height",
  "max-width",
  "max-height",
  "top",
  "right",
  "bottom",
  "left",
  "margin",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "padding",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "border-width",
  "font-size",
  "line-height",
  "flex",
  "flex-basis",
  "flex-grow",
  "flex-shrink",
  "grid-template-columns",
  "grid-template-rows",
]);
const PAINT = new Set([
  "background",
  "background-color",
  "background-position",
  "background-size",
  "border-color",
  "border-radius",
  "box-shadow",
  "color",
  "filter",
  "backdrop-filter",
  "clip-path",
  "outline",
  "outline-color",
  "text-shadow",
  "fill",
  "stroke",
  "stroke-width",
]);

const round = (value, digits = 2) => {
  const f = 10 ** digits;
  return Math.round(Number(value) * f) / f;
};

/** Classifies a CSS property as compositor, paint, layout or unknown. */
export function classifyProperty(property) {
  const p = String(property ?? "").trim().toLowerCase();
  if (COMPOSITOR.has(p)) return "compositor";
  if (LAYOUT.has(p)) return "layout";
  if (PAINT.has(p)) return "paint";
  return "unknown";
}

/** True when every listed property runs on the compositor. */
export function isCompositorOnly(properties) {
  const list = Array.isArray(properties) ? properties : String(properties ?? "").split(",");
  const cleaned = list.map((p) => String(p).trim().toLowerCase()).filter(Boolean);
  return cleaned.length > 0 && cleaned.every((p) => classifyProperty(p) === "compositor");
}

/** Suggests a cheaper property to animate in place of an expensive one. */
export function swapSuggestion(property) {
  const p = String(property ?? "").trim().toLowerCase();
  if (p === "width" || p === "height" || p === "grid-template-rows" || p === "grid-template-columns") {
    return "Use transform scale, or grid-template-rows for a height fold";
  }
  if (p === "top" || p === "left" || p === "right" || p === "bottom") {
    return "Use transform: translate3d()";
  }
  if (p.startsWith("margin") || p.startsWith("padding")) {
    return "Use transform: translate3d() or gap";
  }
  if (p === "box-shadow") {
    return "Fade opacity on a pseudo-element or a pre-rendered shadow layer";
  }
  if (p === "filter" || p === "backdrop-filter") {
    return "Crossfade opacity, or bound blur to 12px or less";
  }
  if (p === "background-position" || p === "background-size") {
    return "Use transform: translate3d() on the element or a pseudo-element";
  }
  if (p === "border-radius") {
    return "Use transform scale or clip-path on a composited layer";
  }
  return null;
}

/** Clamps an animated blur radius to the 12px ceiling. */
export function clampBlur(radius, max = MAX_ANIMATED_BLUR) {
  const value = Number(radius);
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(0, value), Math.max(0, Number(max) || 0));
}

/** Returns the will-change value only while an animation is active, otherwise auto. */
export function willChangeFor(active, properties = ["transform", "opacity"]) {
  if (!active) return "auto";
  const list = Array.isArray(properties) ? properties : [properties];
  return list.filter(Boolean).join(", ") || "auto";
}

/** Summarises frame deltas in milliseconds against a frame budget. */
export function summarizeFrames(samples, { budgetMs = FRAME_BUDGET_MS, longFrameMs = LONG_FRAME_MS } = {}) {
  const values = Array.from(samples || []).map(Number).filter((value) => Number.isFinite(value) && value >= 0);
  if (!values.length) {
    return { frames: 0, dropped: 0, longFrames: 0, p95: 0, worst: 0, average: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  const worst = sorted[sorted.length - 1];
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  const dropped = values.filter((value) => value > budgetMs).length;
  const longFrames = values.filter((value) => value > longFrameMs).length;
  return {
    frames: values.length,
    dropped,
    longFrames,
    p95: round(p95),
    worst: round(worst),
    average: round(average),
  };
}

/**
 * Records requestAnimationFrame deltas while running.
 * Returns start, stop, snapshot, reset and a running getter.
 */
export function createFrameBudgetProbe({
  raf,
  caf,
  now,
  budgetMs = FRAME_BUDGET_MS,
  longFrameMs = LONG_FRAME_MS,
  onSample,
} = {}) {
  const requestFrame =
    raf ?? (typeof globalThis.requestAnimationFrame === "function" ? (cb) => globalThis.requestAnimationFrame(cb) : null);
  const cancelFrame =
    caf ?? (typeof globalThis.cancelAnimationFrame === "function" ? (id) => globalThis.cancelAnimationFrame(id) : () => {});
  const clock =
    now ??
    (() => (typeof globalThis.performance?.now === "function" ? globalThis.performance.now() : Date.now()));

  const samples = [];
  let running = false;
  let frameId = null;
  let last = 0;

  const tick = () => {
    if (!running) return;
    const current = clock();
    if (last) {
      const delta = current - last;
      samples.push(delta);
      if (typeof onSample === "function") onSample(delta);
    }
    last = current;
    frameId = requestFrame(tick);
  };

  return {
    get running() {
      return running;
    },
    start() {
      if (running || !requestFrame) return false;
      running = true;
      last = 0;
      frameId = requestFrame(tick);
      return true;
    },
    stop() {
      if (!running) return summarizeFrames(samples, { budgetMs, longFrameMs });
      running = false;
      if (frameId != null) cancelFrame(frameId);
      frameId = null;
      return summarizeFrames(samples, { budgetMs, longFrameMs });
    },
    snapshot() {
      return summarizeFrames(samples, { budgetMs, longFrameMs });
    },
    reset() {
      samples.length = 0;
    },
  };
}

/** Sums layout-shift entries that were not caused by recent input. */
export function summarizeLayoutShift(entries) {
  const list = Array.from(entries || []).filter((entry) => entry && Number.isFinite(entry.value) && !entry.hadRecentInput);
  const cls = list.reduce((sum, entry) => sum + entry.value, 0);
  const worst = list.reduce((max, entry) => Math.max(max, entry.value), 0);
  return {
    cls: round(cls, 4),
    count: list.length,
    worst: round(worst, 4),
  };
}
