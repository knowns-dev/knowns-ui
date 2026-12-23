/**
 * alignment.js
 * Zero-dependency ESM helpers for measuring rendered alignment:
 * - concentric radius with a 2px floor
 * - 4px scale checks with a 2px optical trim allowance
 * - shared edges, even gaps, centre offsets and whole-pixel deltas
 * - visual weight sizing for circles and triangles
 * - a small DOM reader that collects boxes for measurement
 */

export const RADIUS_FLOOR = 2;
export const OPTICAL_TRIM = 2;
export const SCALE = 4;
export const CIRCLE_WEIGHT = 1.1;

const round = (value, digits = 2) => {
  const f = 10 ** digits;
  return Math.round(Number(value) * f) / f;
};

/** Inner radius for a nested surface: outer radius minus inset, never below the 2px floor. */
export function concentricRadius(outer, inset) {
  return Math.max(RADIUS_FLOOR, round(Number(outer) - Number(inset)));
}

/** True when a spacing value sits on the 4px scale or is the 2px optical trim. */
export function isOnScale(value, { scale = SCALE, allowOpticalTrim = true } = {}) {
  const v = Math.abs(Number(value));
  if (!Number.isFinite(v)) return false;
  if (v === 0) return true;
  if (allowOpticalTrim && v === OPTICAL_TRIM) return true;
  return v % scale === 0;
}

/** Nearest scale step and the delta from the measured value. */
export function nearestStep(value, scale = SCALE) {
  const v = Number(value);
  const low = Math.floor(v / scale) * scale;
  const high = Math.ceil(v / scale) * scale;
  const step = v - low <= high - v ? low : high;
  return { step, delta: round(v - step) };
}

function edgeValues(items, edge) {
  return items
    .map((item) => (typeof item === "number" ? item : item?.[edge]))
    .filter((value) => Number.isFinite(value));
}

/** Finds the most common x or y edge and reports the largest outlier against it. */
export function sharedEdge(items, edge = "left", tolerance = 0.5) {
  const values = edgeValues(items, edge);
  if (values.length < 2) {
    return { aligned: true, delta: 0, outlier: -1, edge, values, target: values[0] ?? 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  let outlier = -1;
  let far = 0;
  values.forEach((value, index) => {
    const distance = Math.abs(value - median);
    if (distance > far) {
      far = distance;
      outlier = index;
    }
  });
  const delta = round(far);
  return {
    aligned: delta <= tolerance,
    delta,
    outlier: delta <= tolerance ? -1 : outlier,
    edge,
    values,
    target: median,
  };
}

/** Checks whether repeated gaps are even, returning the spread and the outlier index. */
export function evenGaps(gaps, tolerance = 0.5) {
  const values = gaps.map(Number).filter(Number.isFinite);
  if (values.length < 2) {
    const only = values[0] ?? 0;
    return { even: true, min: only, max: only, spread: 0, outlier: -1, values };
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = round(max - min);
  let outlier = -1;
  if (spread > tolerance) {
    const sorted = [...values].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    let far = 0;
    values.forEach((value, index) => {
      const distance = Math.abs(value - median);
      if (distance > far) {
        far = distance;
        outlier = index;
      }
    });
  }
  return { even: spread <= tolerance, min, max, spread, outlier, values };
}

function rectBox(rect) {
  if (!rect || typeof rect !== "object") return null;
  const left = Number.isFinite(rect.left) ? rect.left : Number.isFinite(rect.x) ? rect.x : 0;
  const top = Number.isFinite(rect.top) ? rect.top : Number.isFinite(rect.y) ? rect.y : 0;
  const right = Number.isFinite(rect.right) ? rect.right : left + (Number(rect.width) || 0);
  const bottom = Number.isFinite(rect.bottom) ? rect.bottom : top + (Number(rect.height) || 0);
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

/** Offset between the centre of an inner box and the centre of an outer box. */
export function centerOffset(inner, outer) {
  const a = rectBox(inner);
  const b = rectBox(outer);
  if (!a || !b) return { dx: 0, dy: 0, centered: true };
  const dx = round(a.left + a.width / 2 - (b.left + b.width / 2));
  const dy = round(a.top + a.height / 2 - (b.top + b.height / 2));
  return { dx, dy, centered: Math.abs(dx) <= 0.5 && Math.abs(dy) <= 0.5 };
}

/** Distance from a measured position to the nearest whole CSS pixel. */
export function wholePixelDelta(value) {
  const v = Number(value);
  if (!Number.isFinite(v)) return 0;
  return round(v - Math.round(v), 3);
}

/** Circles and triangles read equal to a square at about 10% larger size. */
export function visualWeightSize(size, shape = "square") {
  const s = Number(size) || 0;
  return shape === "circle" || shape === "triangle" ? round(s * CIRCLE_WEIGHT) : s;
}

/** Icon-side padding trims 2px because the icon box carries its own empty edge. */
export function iconSidePadding(padding) {
  return Math.max(0, round(Number(padding) - OPTICAL_TRIM));
}

/** Reads a box from a DOM element, including padding and radius when computed styles are available. */
export function readBox(el, win = globalThis.window) {
  if (!el || typeof el.getBoundingClientRect !== "function") return null;
  const rect = el.getBoundingClientRect();
  const style = win && typeof win.getComputedStyle === "function" ? win.getComputedStyle(el) : null;
  const px = (name) => (style ? parseFloat(style[name]) || 0 : 0);
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    width: rect.width,
    height: rect.height,
    padding: { top: px("paddingTop"), right: px("paddingRight"), bottom: px("paddingBottom"), left: px("paddingLeft") },
    radius: px("borderTopLeftRadius"),
  };
}

/**
 * Measures a row of rendered elements and returns alignment findings.
 * Each finding carries the rule, measured numbers and the element index.
 */
export function measureAlignment(elements, { edge = "left", scale = SCALE, tolerance = 0.5 } = {}) {
  const list = Array.from(elements || []);
  const boxes = list.map((el) => (typeof el?.getBoundingClientRect === "function" ? readBox(el) : rectBox(el))).filter(Boolean);
  const findings = [];
  if (!boxes.length) return findings;

  const edgeResult = sharedEdge(boxes, edge, tolerance);
  if (!edgeResult.aligned) {
    findings.push({
      rule: "shared-edge",
      index: edgeResult.outlier,
      delta: edgeResult.delta,
      target: edgeResult.target,
      message: `Element ${edgeResult.outlier} is ${edgeResult.delta}px off the shared ${edge} edge.`,
    });
  }

  const gaps = [];
  for (let i = 1; i < boxes.length; i++) {
    const previous = boxes[i - 1];
    const current = boxes[i];
    gaps.push(edge === "top" ? current.top - previous.bottom : current.left - previous.right);
  }
  const gapResult = evenGaps(gaps, tolerance);
  if (!gapResult.even) {
    findings.push({
      rule: "even-gaps",
      index: gapResult.outlier,
      spread: gapResult.spread,
      message: `Gaps vary from ${gapResult.min}px to ${gapResult.max}px; element ${gapResult.outlier} breaks the rhythm.`,
    });
  }

  boxes.forEach((box, index) => {
    const dx = wholePixelDelta(box.left);
    const dy = wholePixelDelta(box.top);
    if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
      findings.push({
        rule: "whole-pixels",
        index,
        dx,
        dy,
        message: `Element ${index} lands off whole pixels (${dx}px, ${dy}px).`,
      });
    }
    if (box.padding) {
      for (const [side, value] of Object.entries(box.padding)) {
        if (!isOnScale(value, { scale })) {
          findings.push({
            rule: "off-scale",
            index,
            side,
            value,
            message: `Element ${index} has ${side} padding ${value}px off the ${scale}px scale.`,
          });
        }
      }
    }
  });

  return findings;
}
