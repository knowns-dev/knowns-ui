---
name: knu-motion-tokens
description: Timing scale, easing curves, spring presets, and compositor-only defaults every UI animation should start from. Use whenever adding or refactoring CSS transitions, keyframes, WAAPI calls, or spring physics in a web UI.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Motion Tokens

Never invent a one-off `cubic-bezier()` or magic millisecond value inside a component. Start every UI animation from one small, shared token scale and compositor-only properties.

## 1. Purpose and frequency gate

Before animating anything, name its purpose (show what changed, preserve spatial continuity, confirm a press, explain a mechanism, or mark a rare completion) and match its frequency tier:

| Frequency | Rule |
| --- | --- |
| Hundreds of times a day or keyboard-driven (menus, focus moves, command palettes) | Opacity fade only, `120ms` (`--kn-dur-fast`), exit at roughly two thirds (`80ms`). No travel, no scale. Focus moves are instant. |
| Many times a day (hover, status tick, row refresh, streamed update) | Subtle color or opacity only, `<= 120ms`. Never move layout, never replay on an unchanged refresh. |
| A few times a day (expand a fold, row arrives, pointer-opened popover) | Standard `180ms` (`--kn-dur`) or glide spring (`--kn-dur-glide`). |
| Rare (Copied, Approved, Verified, first-run confirm) | Told in 2 to 3 short beats, each on a token, total budget `<= 760ms` (`--kn-dur-celebrate`). |

## 2. Canonical CSS tokens

Define these once in your global stylesheet and reference them explicitly on every transition (never rely on Tailwind's bare `transition` defaults):

```css
:root {
  /* Easings: never use ease-in for UI (it starts slow and feels late). */
  --kn-ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --kn-ease-inout: cubic-bezier(0.65, 0, 0.35, 1);
  --kn-ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);

  /* Durations */
  --kn-dur-fast: 120ms;       /* hover, press, exits, high-frequency ticks */
  --kn-dur: 180ms;            /* row enter, status icon, text swap */
  --kn-dur-slow: 280ms;       /* fill bars, counters, largest frequent move */
  --kn-dur-travel: 420ms;     /* cross-container travel, rolling odometer digit */
  --kn-dur-celebrate: 760ms;  /* total budget for rare multi-beat confirms */

  /* CSS springs sampled via linear(): always pair curve + settle duration. */
  --kn-ease-glide: linear(
    0, 0.024, 0.084, 0.165, 0.257, 0.351, 0.443, 0.529, 0.607, 0.677,
    0.738, 0.79, 0.834, 0.871, 0.901, 0.926, 0.945, 0.961, 0.973, 0.982,
    0.989, 0.994, 0.998, 1, 1.002, 1.003, 1.003, 1.004, 1.004, 1.003,
    1.003, 1.003, 1.003, 1.002, 1
  );
  --kn-dur-glide: 410ms; /* reaches 90% in ~170ms, then settles cleanly */

  --kn-ease-pop: linear(
    0, 0.033, 0.122, 0.249, 0.4, 0.56, 0.718, 0.863, 0.988, 1.09, 1.167,
    1.218, 1.245, 1.251, 1.24, 1.216, 1.182, 1.144, 1.104, 1.064, 1.029,
    0.998, 0.974, 0.955, 0.944, 0.938, 0.937, 0.941, 0.947, 0.956, 0.966,
    0.976, 0.985, 0.994, 1.002, 1.008, 1.012, 1.014, 1.016, 1.016, 1.015,
    1.013, 1.011, 1.008, 1.006, 1.003, 1.001, 0.999, 0.998, 0.997, 0.996,
    0.996, 0.996, 0.996, 0.997, 0.997, 1
  );
  --kn-dur-pop: 670ms; /* rare arrivals only */
}
```

Mirror the exact same numbers in TypeScript for WAAPI and JS springs:

```ts
export const MOTION = {
  fast: 120,
  base: 180,
  slow: 280,
  travel: 420,
  celebrate: 760,
  glide: 410,
  pop: 670,
} as const;

export const SPRING = {
  glide: { stiffness: 380, damping: 34 }, // damping ratio ~0.87 (snappy, near-critical)
  pop: { stiffness: 500, damping: 18 },   // damping ratio ~0.40 (rare arrival bounce)
} as const;
```

## 3. Easing decision flowchart

- **Hover or focus color/background/opacity**: `transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)`
- **Enter, exit, open, close**: `--kn-ease-out` for BOTH enter and exit (exit is roughly two thirds as long)
- **Already on screen, moving or resizing (fill bars, progress meters)**: `--kn-ease-inout` with `--kn-dur-slow`
- **Streamed fill updated faster than 280ms**: `--kn-ease-out` with `--kn-dur-slow` so it keeps up instead of stalling from rest
- **Constant progress signal (spinner, marquee, countdown bar)**: `linear`
- **Pointer-opened floating panel, fold open, reorder glide**: `--kn-ease-glide` paired strictly with `--kn-dur-glide`
- **Direct manipulation (hand drag or mid-flight retarget)**: JS spring (`SPRING.glide`), not CSS keyframes

## 4. Compositor-only rule

Animate `transform` and `opacity` only. Three narrow exceptions:
1. `grid-template-rows: 0fr -> 1fr` for folds and collapsing rows (avoids JS height measurement).
2. `flex-grow` across segments inside a single fixed-height meter bar.
3. `filter: blur()` up to `3px` on an entering word or fast-rolling digit, cleared before it lands.

Never animate `width`, `height`, `top`, `left`, `margin`, or `box-shadow` blur radius on layout-participating elements.

## Avoid

- Bare `transition` or `transition-all` classes with unnamed timing.
- `ease-in` on any interactive UI element.
- Pairing `--kn-ease-glide` with `--kn-dur` (always pair each spring curve with its settle duration).
- Hardcoded `duration-200`, `duration-300`, or `duration-500` literals in components.

## Checklist

- [ ] Every transition names explicit properties, duration token, and easing token.
- [ ] Spring curves (`--kn-ease-glide`, `--kn-ease-pop`) are paired with their matching settle durations.
- [ ] No `ease-in` and no layout-thrashing properties (`height`, `width`, `top`, `left`, `margin`).
- [ ] Frequent UI interactions stay at or below `280ms`; exits are shorter than enters.

> Tip: Connect the Knowns UI MCP server (`https://knowns-ui.com/mcp`) to call `search_components` or `get_skill` for production React components and live motion references.
