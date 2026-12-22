---
name: knu-gpu-scroll-perf
description: 60-120fps browsing and scroll architecture with GPU-composited transform/opacity animations, offscreen [data-off] freeze, 140ms scroll-settle mount debounce, center-band media playback, per-slug dynamic imports, CLS <= 0.01, and Speculation Rules. Use when optimizing scrolling, galleries, video feeds, or Core Web Vitals.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# GPU Scroll Performance

Scrolling should stay locked to the display refresh rate (60fps to 120fps) even on dense visual galleries, landing pages, and video catalogs. Never trigger main-thread paint or layout during scroll frames.

## 1. Compositor-only animations (`transform` and `opacity`)

Only `transform` and `opacity` run on the browser compositor thread without invalidating layout or paint.

- **Ban `background-attachment: fixed`**: it forces full-viewport repaints on every scroll tick and breaks mobile GPU tile caching. Use a fixed sibling layer or `transform: translate3d(...)` instead.
- **Ban `background-position` shimmer keyframes**: paint-driven shimmers keep the CPU awake. Render shimmers with a `::after` pseudo-element translating via `transform: translate3d(-100%, 0, 0) -> translate3d(200%, 0, 0)` (`.kn-gpu-shimmer`).
- **Never animate `width`, `height`, `top`, `left`, or `margin`** inside `@keyframes` or scroll handlers.

## 2. Offscreen `[data-off]` animation freeze

Idle CSS animations, WebGL canvases, and looping effects outside the viewport waste GPU fill rate and battery.

- Attach `observeOffscreenFreeze(elements)` from `gpu-scroll-perf.js` with `rootMargin: "120px 0px"`.
- When an element leaves the active window, set `data-off=""` on it.
- In `gpu-scroll-perf.css`, `[data-off], [data-off] * { animation-play-state: paused !important; }` freezes every descendant keyframe with zero JS per-frame cost.

## 3. Scroll-settle mount debounce (`140ms`)

Heavy interactive cards (charts, live previews, iframes, shaders) should not hydrate while the user is rapidly flinging past them.

- Use `createScrollSettle({ settleMs: 140 })` to track passive scroll momentum.
- Defer heavy sub-island mounting until scroll settles for `140ms`, keeping fast flings completely jank-free while remaining instant when the user stops.

## 4. Center-band media playback (`near +/-50%`, `band -20%`)

Auto-playing every `<video>` in a gallery exhausts hardware media decoders and spikes memory.

- Never put bare `<video autoPlay>` on gallery cards without viewport gating.
- Use `createCenterBandMedia()` with two observers:
  - `near` (`rootMargin: "50% 0px"`): attaches `<source>` / preloads metadata before the card arrives.
  - `band` (`rootMargin: "-20% 0px"`): calls `.play()` only while the card sits inside the central 60% viewport band, and `.pause()` immediately on exit.

## 5. Per-slug dynamic imports and CLS <= 0.01

- Never import a giant barrel file (`export * from ...` across dozens of demos or components) into an index route. Route each item through a per-slug lazy loader (`() => import("./items/slug")`) so each page ships only what it renders.
- Reserve explicit `aspect-ratio` or `width` + `height` attributes on every image, video, and skeleton container to keep Cumulative Layout Shift `<= 0.01`.
- Audit layout shift risk dynamically with `measureClsRisk(container)`.

## 6. Speculation Rules for near-instant navigation

Emit a conservative Speculation Rules `<script type="speculationrules">` block (`eagerness: "moderate"`) to `prefetch` or `prerender` likely next routes on hover/pointer-down without saturating bandwidth.

## What never happens

- Never ship `background-attachment: fixed`.
- Never animate `background-position`, `width`, `height`, `top`, or `left` in `@keyframes`.
- Never mount eager `<video autoPlay>` across a scrolling feed without viewport pause/play gating.
- Never import multi-megabyte component barrels into a landing or gallery bundle.

## Included runtime & CLI checker

- `gpu-scroll-perf.js`: zero-dependency ESM runtime (`observeOffscreenFreeze`, `createScrollSettle`, `createCenterBandMedia`, `measureClsRisk`).
- `gpu-scroll-perf.css`: `[data-off]` animation freeze rules, compositor-only `.kn-gpu-shimmer`, and `content-visibility: auto` containment helpers.
- `check-gpu-scroll-perf.mjs`: run `node check-gpu-scroll-perf.mjs ./src --strict` to catch `background-attachment: fixed`, non-composited keyframes, unguarded `<video autoPlay>`, and bloated barrel files.
