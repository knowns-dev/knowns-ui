---
name: knu-kinetic-typography
description: Width-stable text swaps, rolling odometer counters, staggered reveals, and subtle loading shimmers. Use when animating UI labels, Copy/Copied swaps, rolling numeric counters, KPI tickers, staggered headlines, or text loading shimmers.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Kinetic Typography

Text motion should clarify state changes while keeping baselines aligned and surrounding layout completely motionless.

## 1. Width-stable text swaps (Copy -> Copied, Run -> Done)

When a button or badge swaps labels, prevent horizontal layout jitter:
- Either reserve width with an invisible grid stack (all candidate labels rendered in the same `col-start-1 row-start-1` cell, inactive ones `invisible aria-hidden`) or give the label container a stable `min-w`.
- Settle the new label into place with a `4px` rise over `--kn-dur` (`180ms`) on `--kn-ease-out`. Start at full `opacity: 1` so the word is never blank for a frame. Never play on first render.

```css
@keyframes kn-text-swap {
  from {
    transform: translateY(4px);
  }
  to {
    transform: none;
  }
}
.kn-text-swap {
  display: inline-block;
  animation: kn-text-swap var(--kn-dur) var(--kn-ease-out) backwards;
}
```

## 2. Numeric counters and rolling odometers

Always set `font-variant-numeric: tabular-nums` (`tabular-nums`) on any live number so changing digits never wobble left and right.

For **odometer counters** (likes, token totals, usage counts):
- Key each digit by its **place from the right** (`d0`, `d1`, `d2`) so unchanged digits stay mounted and never move, and a new leading digit does not shift existing places.
- Roll **up** (new digit enters from below) when value increases and **down** (from above) when value decreases. Going `9 -> 0` upward steps forward by 1, never backward through 8.
- Stagger changed places from **right to left** like a mechanical carry (`40ms` per place, squeezed to `<= 240ms` total spread).
- Use `--kn-dur-travel` (`420ms`) on `--kn-ease-out` with **zero overshoot** (overshoot on a digit reads as a broken baseline). Optional `2px` motion blur only during the fastest peak (`8%` to `22%`), cleared before landing.

```ts
export function odometerKeyframes(steps: number, dir: 1 | -1) {
  const at = (row: number) => `translateY(${Number(((-row / steps) * 100).toFixed(3))}%)`;
  const [from, to] = dir === 1 ? [0, steps - 1] : [steps - 1, 0];
  return [
    { transform: at(from), filter: "blur(0px)", offset: 0, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    { filter: "blur(2px)", offset: 0.08 },
    { filter: "blur(0px)", offset: 0.22 },
    { transform: at(to), filter: "blur(0px)", offset: 1 },
  ];
}
```

## 3. Staggered reveals (headlines and captions)

- Limit vertical travel to `4px` to `8px` (more reads as a slow slide).
- Keep per-word or per-line stagger between `14ms` and `45ms` with total spread capped at `240ms`.
- Blur in motion is capped at `3px` and must reach `0px` before the element lands.
- In product UI, never hide above-the-fold text at `opacity: 0` waiting for scroll observers.

## 4. Subtle loading shimmers

A text shimmer is a constant progress signal:
- Use `linear` timing with a calm period (`1.4s` to `1.8s`).
- Animate a `transform: translateX(-100% -> 250%)` highlight overlay rather than `background-position` when possible so it stays on the compositor thread.
- Under `prefers-reduced-motion: reduce`, freeze the shimmer into a steady muted tone.

## Avoid

- Overshooting or bouncing numeric digits past their baseline.
- Proportional-width digits on live counters or timers.
- Blurring text above `3px` or leaving blur active at rest.

## Checklist

- [ ] Live counters and timers use `tabular-nums`.
- [ ] Swapped labels hold width stably and stay still on first render.
- [ ] Odometer digits key from the right, roll with zero overshoot, and stagger right-to-left (`<= 240ms`).
- [ ] Motion blur never exceeds `3px` and is removed under reduced motion.

> Tip: Connect the Knowns UI MCP server (`https://knowns-ui.com/mcp`) to call `search_components` or `get_skill` for production React components and live motion references.
