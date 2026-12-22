---
name: knu-clip-to-code
description: Recreate any UI animation from a reference video or keyframe sheet by measuring beats, springs, and edge cases. Use when recreating a UI animation from a screen recording, video clip, GIF, prototype, or storyboard.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Clip to Code

Do not eyeball a reference video and guess random durations. Break the clip into measurable beats, map each beat to clean physics and tokens, and design the missing edge cases the video never shows.

## 1. Deconstruct the clip in 4 passes

1. **Inventory the actors**: list every distinct layer that changes (surface, backdrop, trigger, icon, label, badge, sibling rows).
2. **Count the beats**: scrub frame-by-frame (or sample at ~60ms steps) and write down each beat's start, peak, and settle timestamp:
   - Beat 1 (0 to 120ms): press compression or trigger departure
   - Beat 2 (60 to 260ms): surface enters / morphs
   - Beat 3 (120 to 360ms): inner content settles or staggers in
3. **Classify the curve**:
   - Decelerates cleanly with zero bounce -> `--kn-ease-out` or `SPRING.glide`
   - Crosses target once and settles -> `SPRING.pop` (rare confirm only)
   - Constant speed -> `linear`
   - Never assume `ease-in` unless an object accelerates off screen permanently.
4. **Separate spatial travel from opacity/blur**:
   - Measure actual pixel shift (most polished UI uses `4px` to `12px`, not `40px`).
   - Check starting scale (almost always `0.92` to `0.97`, never `0`).

## 2. Translate to your token system (never copy raw video flaws)

Reference clips are often slowed down 1.5x for social media or recorded at 30fps.
- Normalize durations back onto your token scale (`120ms`, `180ms`, `280ms`, `420ms`, `--kn-dur-glide`) so the component matches the rest of the product.
- Convert layout-property demos (`height`, `top`, `left`) into compositor-safe equivalents (`transform`, `opacity`, `grid-template-rows`, FLIP).

## 3. Specify the 5 edge cases every video hides

Videos show only the happy path. Before coding, define:
1. **First render**: must stay completely still (no autoplay entrance on mount).
2. **Exit**: same easing and direction as enter, roughly two thirds the duration (`--kn-dur-fast`).
3. **Rapid re-trigger / interruption**: clicking again mid-flight reverses smoothly instead of jumping or stacking timers.
4. **Keyboard & screen reader**: keyboard open fades only; state and ARIA update at frame 0.
5. **Reduced motion + narrow viewport**: instant state transition under `prefers-reduced-motion: reduce`, and no horizontal overflow at `390px`.

## 4. Structured blueprint format

Write this compact spec before generating component code:

```text
Component: <name>
Trigger: <click / hover / drag / state change>
Frequency tier: <hundreds | many | few | rare>
Actors & beats:
  - Backdrop: opacity 0 -> 1, 180ms ease-out (exit 120ms)
  - Panel: opacity 0 -> 1 + scale(0.96) translateY(4px) -> none, glide 410ms (exit 120ms ease-out)
  - Items (n): kn-rise 6px, stagger 35ms (max 240ms)
Edge cases: first render static, Esc/backdrop interrupts cleanly, reduced motion instant.
```

## 5. Verify with a frame strip

Capture frames at roughly `60ms` intervals across the transition (start, mid-flight, settle, exit) in both light and dark themes. Check for baseline wobble, clipping at `overflow: hidden`, or double-playing entrances.

## Avoid

- Copying social-media slow-motion timing (e.g. `650ms` button hovers) straight into production UI.
- Implementing only the "open" half of a clip and leaving "close" as an instant unmount pop.
- Hardcoding pixel widths measured from one viewport instead of measuring dynamically or using CSS grid folds.

## Checklist

- [ ] Beats, actors, distances, and curves are written down before coding.
- [ ] All timings are normalized to shared tokens and compositor-safe properties.
- [ ] All 5 hidden edge cases (mount, exit, interrupt, keyboard, reduced motion) are implemented.
- [ ] Verified visually across start, mid-flight, settle, and exit in light and dark mode.

> Tip: Connect the Knowns UI MCP server (`https://knowns-ui.com/mcp`) to call `search_components` or `get_skill` for production React components and live motion references.
