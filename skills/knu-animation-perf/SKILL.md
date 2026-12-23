---
name: knu-animation-perf
description: Keep web animations inside the frame budget: composite-only properties, bounded blur, no per-frame React state, scoped will-change, cheap CSS vs WAAPI vs rAF choices, and a frame trace that proves the fix.
version: 1.0.0
metadata:
  updatedAt: "2026-12-23"
---

# Animation Performance

Smooth motion is a budget, not a feeling. Every frame at 60Hz gives you 16.7ms (8.3ms at 120Hz) to run input, script, style, layout, paint and composite. An animation that drops frames feels broken even when its curve is right. Keep animation on the compositor, keep main-thread work off the animation path, and prove the result with a trace.

## 1. Know the pipeline

- **Composite**: `transform` and `opacity` run on the compositor without layout or paint. This is the default for motion.
- **Paint**: `background`, `border-color`, `box-shadow`, `filter`, `clip-path`, `border-radius`. Cheap once, expensive across a full-screen surface or on every frame.
- **Layout**: `width`, `height`, `top`, `left`, `right`, `bottom`, `margin`, `padding`, `border-width`, `font-size`, `line-height`, flex and grid tracks. Every frame forces layout and paint.
- Use `classifyProperty()` and `swapSuggestion()` from `animation-perf.js` when reviewing a transition.

## 2. Choose the tool

- **CSS transitions and keyframes** for declarative state and bounded sequences; they can stay on the compositor.
- **WAAPI** for sequencing, interruption and values you compute in JS.
- **requestAnimationFrame** only for continuous work that cannot be a CSS or WAAPI animation, such as a live drag or a canvas loop. Write straight to the element or a ref; never update React state per frame.
- Never add a library for an effect CSS can express cleanly.

## 3. Keep main-thread work off the animation path

- Do not update React state on every animation frame. Keep the value in a ref and write the transform in a rAF callback, or set a CSS variable on one element.
- Do not read layout (`getBoundingClientRect`, `offsetWidth`, `scrollTop`) inside a frame loop that also writes styles. Batch reads, then writes.
- Do not animate a parent CSS variable that thousands of descendants inherit. Recalculating inherited custom properties every frame is a style storm.
- Do not start a layout animation while the main thread is busy with streaming or input. Prefer CSS transforms or a small WAAPI FLIP.

## 4. Bound expensive effects

- **Blur**: keep animated `filter: blur()` at 12px or less and confined to a small region. Large animated blurs and `backdrop-filter` over a full-screen layer are the most common dropped-frame cause. Do not animate `backdrop-filter` radius; fade the layer opacity instead.
- **Shadows**: fade a pre-rendered shadow layer or a pseudo-element opacity. Do not animate `box-shadow` blur.
- **Canvas and shaders**: cap device pixel ratio at 2, pause the loop when offscreen or the tab is hidden, and stop it completely at idle.
- **will-change**: apply only while an animation is running, then remove it. Permanent `will-change` holds layers and memory for the whole session. Use `willChangeFor(active)`.

## 5. Measure and prove

- Record a performance trace on a throttled CPU (4x) and on the target device. Capture before and after with the same interaction.
- Look for long tasks over 50ms, dropped frames against the 16.7ms budget, layout and paint bars inside the animation, and style recalc storms.
- `createFrameBudgetProbe()` records frame deltas and returns dropped count, p95, worst frame and average. `summarizeLayoutShift()` sums layout-shift entries for CLS.
- A fix is not done until a second trace shows the long frames gone. Never judge motion by a single screenshot.

## 6. Budget checklist

- Frequent UI stays within 120 to 280ms, travel within 420ms, and a rare confirm within 760ms total.
- Only `transform` and `opacity` animate on interactive surfaces, with documented exceptions for `grid-template-rows` folds, one-bar `flex-grow` and motion blur of 3px or less.
- Every looping animation stops when offscreen, hidden or at idle.
- Reduced motion skips the animation without breaking the final state.

## What never happens

- Never animate `width`, `height`, `top`, `left`, `margin`, `padding` or `box-shadow` blur on a frequent surface.
- Never use `transition: all`.
- Never call React state setters inside a rAF loop.
- Never leave `will-change` on an element permanently.
- Never animate `backdrop-filter` blur radius.
- Never claim smooth without a trace.

## Included runtime & CLI checker

- `animation-perf.js`: zero-dependency ESM runtime (`FRAME_BUDGET_MS`, `classifyProperty`, `swapSuggestion`, `isCompositorOnly`, `clampBlur`, `willChangeFor`, `createFrameBudgetProbe`, `summarizeFrames`, `summarizeLayoutShift`).
- `animation-perf.css`: composited fade and rise utilities, scoped `will-change` via `[data-knu-ap-running]`, bounded blur and reduced-motion guard.
- `check-animation-perf.mjs`: run `node check-animation-perf.mjs ./src --strict` to catch layout-property animation, `transition: all`, large blur animation, animated `backdrop-filter`, permanent `will-change`, animated `box-shadow` and per-frame React state updates.
