---
name: knu-motion-choreography
description: Tactile UI motion grammar with canonical duration tokens (120/180/280/420ms), asymmetric enter/exit timing, named spring presets (snappy, gentle, tactile, bouncy), <=240ms stagger budgets, FLIP surface morphs, origin and hover rules, and prefers-reduced-motion parity. Use when designing or auditing UI animations and micro-interactions.
version: 1.0.0
metadata:
  updatedAt: "2026-12-23"
---

# Motion Choreography

Tactile motion makes state changes legible without slowing down repeat actions. Every transition draws from one small token scale, exits faster than it enters, stays interruptible mid-flight, and turns off cleanly under `prefers-reduced-motion: reduce`.

## 1. Canonical duration scale (`120 / 180 / 280 / 420ms`)

Never invent magic millisecond numbers inside components. Pick from four roles:

| Token | Duration | Role |
| --- | --- | --- |
| `--kn-mc-fast` | `120ms` | Hover color, active press, exits, high-frequency status ticks |
| `--kn-mc-base` | `180ms` | Popovers, row enters, label swaps, icon crossfades |
| `--kn-mc-slow` | `280ms` | Dialogs, sheets, drawer folds, progress fill updates |
| `--kn-mc-travel` | `420ms` | Cross-container FLIP morphs, rolling counters, spatial glides |

Any micro-interaction over `600ms` feels sluggish and steals input responsiveness.

## 2. Asymmetric enter / exit and easing

- **Enter**: use `cubic-bezier(0.22, 1, 0.36, 1)` (`--kn-mc-ease-out`) or a paired spring preset.
- **Exit**: always run faster than enter (roughly two thirds of enter duration, usually `120ms`) with `--kn-mc-ease-out`. Exits never bounce.
- **Never use `linear` on UI entrances or exits**: `linear` starts and stops mechanically. Reserve `linear` strictly for continuous progress signals (spinners, shimmers, scrubbers).
- **Never use `transition: all`**: explicitly name the animated properties (`transform`, `opacity`, `background-color`).

## 3. Four named spring presets

Use `springPreset(name)` from `motion-choreography.js` to share identical physics across CSS `linear()` curves and JS/WAAPI springs:

- **`snappy`** (`stiffness: 460, damping: 32, duration: 240ms`): buttons, switches, active indicators.
- **`tactile`** (`stiffness: 380, damping: 28, duration: 300ms`): popovers, drawers, segmented pills.
- **`gentle`** (`stiffness: 240, damping: 26, duration: 380ms`): sheets, reading panels, calm spatial glides.
- **`bouncy`** (`stiffness: 420, damping: 18, duration: 460ms`): rare celebratory badges or confirm icons only.

## 4. Stagger budget (`<= 240ms` total spread)

When revealing a list of chips, cards, or search results, use `staggerDelay(index, count)` so the first items cascade cleanly (`24ms` to `45ms` per step) while large lists automatically compress so the final item never starts later than `240ms`.

Stagger follows cause: items start in the order the cause reaches them. A carry moves from the right digit to the left, a ripple moves outward from where it started, a fan opens from its corner, and a list starts from the row that changed. One cause gets one stagger. Never stagger unrelated elements to look busy, and never turn every scrolled section into a staggered list.

## 5. Choreography: order, overlap and what stays still

Before writing keyframes, name three things: what moves, in what order, and what stays still.

- **Order follows cause.** The element that changed leads and supporting parts follow. A shared item travels first and its label settles about 40ms behind. A ripple starts where the pointer pressed and moves outward.
- **Overlap beats waiting.** Start the next beat before the last one settles by 20 to 40% of its duration, so a group reads as one motion instead of a queue. Wait only when the second beat depends on the first arriving.
- **Exit while siblings close the gap.** When a row leaves, keep it mounted for its exit, fold its height to zero, and let the rows below glide up. Never unmount immediately and jump the list.
- **Keep persistent chrome still.** A header, sidebar or tab bar that stays on screen does not animate with the content. Only the region that changed moves.
- **One entrance per container.** Do not replay the same fade-and-rise on every section. A list may stagger because it appears as a list; a scrolled section is not a list.
- **Swap modes.** For a quick label or icon swap, overlap exit and enter in the same slot with a stable width. For a destructive or confirm step, let the exit finish before the confirmation enters.

## 6. Origin and physical correctness

- A popover, dropdown, menu or tooltip scales and fades from its trigger (`transform-origin` set from the placement side), not from the centre. A centred modal is the exception.
- Never animate a surface from `scale(0)`. Start at `0.92` or higher plus opacity; only a rare confirmation glyph `32px` or smaller may start at `0.3`.
- Enter and exit travel the same direction: a toast that comes from the bottom leaves to the bottom, and a popover that drops `4px` below its trigger retreats `4px` back toward it.
- A press is quick down (`120ms`) and springy up (`180ms`). A hold or destructive confirm is deliberate. Never make a press and release symmetric.

## 7. Hover gating and pointer safety

- Gate hover motion behind `@media (hover: hover) and (pointer: fine)` so touch devices do not get sticky hover states.
- Hover motion never moves the hit target or a neighbour. Keep the hovered element still and let a child carry the transform. An element that moves itself slides out from under the pointer near its edge and flickers.
- In product UI, hover changes colour, background or opacity only. A marketing block may lift a child `2px` on hover while the hit area stays still.
- Delay optional hover previews with `transition-delay` on the hover state only, so leaving is never delayed.

## 8. Interruptible FLIP surface morphs

When a surface moves or resizes between two layouts, capture the `fromRect` before commit, read `toRect` after commit, and call `morphRect(el, fromRect, toRect)` to invert with a GPU `transform` animation via WAAPI. If `prefersReducedMotion()` is active, skip the animation immediately. Interrupting mid-flight is free: a transition or spring retargets from its current state instead of restarting from zero.

## 9. `prefers-reduced-motion` parity

Every stylesheet defining animations or transitions must include a `@media (prefers-reduced-motion: reduce)` override that snaps transitions and keyframes to `0.01ms` while keeping final opacity and state intact.

## What never happens

- Never use `transition: all`.
- Never use `linear` easing for UI enter/exit transitions.
- Never exceed `600ms` on a frequent micro-interaction.
- Never stagger lists beyond `240ms` total spread.
- Never scale a trigger-anchored surface from its centre or from `scale(0)`.
- Never animate hover motion on touch devices or move the hovered hit target.
- Never unmount a leaving row before its exit finishes and siblings close the gap.
- Never ship animations without a `@media (prefers-reduced-motion: reduce)` guard.

## Included runtime & CLI checker

- `motion-choreography.js`: zero-dependency ESM runtime (`MOTION_TOKENS`, `staggerDelay`, `springPreset`, `prefersReducedMotion`, `morphRect`).
- `motion-choreography.css`: canonical custom properties, enter/exit utilities, and reduced-motion parity guard.
- `check-motion-choreography.mjs`: run `node check-motion-choreography.mjs ./src --strict` to catch `linear` UI transitions, `>600ms` micro-interactions, `transition: all`, and missing `prefers-reduced-motion` blocks.
