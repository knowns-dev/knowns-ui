---
name: knu-tactile-controls
description: Crisp micro-interactions for buttons, switches, hold-to-run, slide-to-confirm, segmented pills, and rubber-band sliders. Use when polishing interactive controls: buttons, switches, checkboxes, hold-to-confirm, slide-to-run, tabs, segmented controls, or sliders.
version: 1.0.0
metadata:
  updatedAt: "2026-12-26"
---

# Tactile Controls

Great controls feel physical without feeling theatrical. Every press gives immediate weight, releases crisply, and never scales elements that should stay grounded.

## Use it on an existing component

1. **Inspect.** List every control a person can press, drag, or toggle. For each, note what it shows on hover, on press, and when its state changes.
2. **List the problems**: no press feedback, a thumb or selection that jumps, a readout that shifts the layout, a limit with no feedback, no visible keyboard focus.
3. **Fix each one in place.** Keep the props, state, copy, and brand colors. Do not add hold or slide confirmation to an action that is not high stakes.
4. **Check** each control by mouse, keyboard, and with reduced motion. Say what you could not run.

Finish with a short before/after list, one line per fix ("Before: ... After: ..."), then anything you could not check.

If the project has no `--kn-*` tokens, use these values: `--kn-dur-fast` 120ms, `--kn-dur` 180ms, `--kn-dur-glide` 410ms, and `cubic-bezier(0.22, 1, 0.36, 1)` for both `--kn-ease-out` and `--kn-ease-glide`.

## 1. The three press scales (and nothing else)

Press is quick down (`--kn-dur-fast`, `120ms`) and springy up (`--kn-dur`, `180ms`):

| Control type | Active scale |
| --- | --- |
| Filled or outlined button | `active:scale-[0.97]` |
| Chip, pill, or stepper button (`+` / `-`) | `active:scale-[0.94]` |
| Held drag handle (slider thumb, knob) | `scale(0.9)` while pointer is down |
| Row, tab, segment, menu item, link, ghost icon button | **No scale** (background/color shift only) |

```tsx
<button
  type="button"
  className="inline-flex h-9 items-center justify-center rounded-lg bg-foreground px-4 text-sm font-medium text-background transition-[opacity,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:opacity-90 active:scale-[0.97] motion-reduce:transition-none"
>
  Run agent
</button>
```

Hover in product UI changes **color, background, or opacity only**. Hover scale is allowed solely on a direct-manipulation handle (`data-kn-handle`, max `1.08`) or an emoji/icon picker cell (max `1.17`). Never lift or grow regular buttons, cards, or rows on hover in product UI.

## 2. Switches and checkboxes

- **Switch thumb**: translate along `X` using `transform` (never `left`) on `--kn-dur-glide` / `--kn-ease-glide`. While pressed, stretch the thumb slightly along travel (`+2px` to `+4px` width feel via `scaleX`), capped at 15%, releasing smoothly as it flips.
- **Checkbox**: fill snaps on `--kn-dur-fast` `--kn-ease-out`; check SVG path draws via `pathLength={1}` and `stroke-dashoffset: 1 -> 0` over `--kn-dur` with a `40ms` delay so the box reads before the stroke lands.

## 3. Segmented control sliding indicator

Measure the active tab's `offsetLeft` and `offsetWidth` relative to its track and drive a single indicator via `transform: translateX(...) scaleX(...)` (or a JS `SPRING.glide` for retargetable rapid clicks). Never re-mount the pill on selection change, and never animate on first paint.

```ts
// Update indicator without first-render slide:
function syncIndicator(pill: HTMLElement, tab: HTMLElement, animate: boolean) {
  pill.style.transition = animate
    ? "transform var(--kn-dur-glide) var(--kn-ease-glide)"
    : "none";
  pill.style.transform = `translateX(${tab.offsetLeft}px) scaleX(${tab.offsetWidth})`;
}
```

## 4. Hold-to-run and slide-to-confirm (high-stakes actions)

- **Hold-to-run**: drive a linear progress fill matched strictly to the hold duration (e.g., `900ms linear`). Releasing early cancels immediately and snaps the fill back on `--kn-dur-fast` `--kn-ease-out`. On completion, lock the state at frame 0 and play a single confirm beat (`--kn-dur`). Always expose a keyboard equivalent (Space/Enter hold or explicit confirm fallback).
- **Slide-to-confirm**: track pointer `1:1` with zero easing while held. Commit at `>= 82%` of track width (or past `65%` with high release velocity). Below threshold, spring back with `SPRING.glide` carrying the release velocity.

## 5. Rubber-band sliders

Track pointer `1:1` inside bounds. If the pointer overshoots min/max, apply subtle rubber-band resistance to the track/thumb (`over = k * Math.tanh(delta / k)` with `k = 12px`) and release on `SPRING.glide`. Keep the numeric readout in `tabular-nums`.

## Avoid

- Scaling tabs, rows, menu items, or ghost buttons on press.
- Hovering cards or buttons upward with `-translate-y-1` inside product dashboards.
- Sliding a segmented indicator on initial mount before the user clicks anything.

## Checklist

- [ ] Press scales strictly follow `0.97` (button), `0.94` (chip/stepper), `0.9` (held handle), or `1.0` (links/tabs/rows).
- [ ] Switch thumbs and tab indicators move with `transform`, never `left` or `margin`.
- [ ] Hold and slide controls commit state immediately at threshold and stay keyboard accessible.
- [ ] Reduced motion snaps thumb, pill, and confirm states instantaneously.

> Tip: Connect the Knowns UI MCP server (`https://knowns-ui.com/mcp`) to call `search_components` or `get_skill` for production React components and live motion references.
