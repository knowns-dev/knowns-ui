---
name: knu-motion-choreography
description: Tactile UI motion grammar with canonical duration tokens (120/180/280/420ms), asymmetric enter/exit timing, named spring presets (snappy, gentle, tactile, bouncy), <=240ms stagger budgets, FLIP surface morphs, and prefers-reduced-motion parity. Use when designing or auditing UI animations and micro-interactions.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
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

## 5. Interruptible FLIP surface morphs

When a surface moves or resizes between two layouts, capture the `fromRect` before commit, read `toRect` after commit, and call `morphRect(el, fromRect, toRect)` to invert with a GPU `transform` animation via WAAPI. If `prefersReducedMotion()` is active, skip the animation immediately.

## 6. `prefers-reduced-motion` parity

Every stylesheet defining animations or transitions must include a `@media (prefers-reduced-motion: reduce)` override that snaps transitions and keyframes to `0.01ms` while keeping final opacity and state intact.

## What never happens

- Never use `transition: all`.
- Never use `linear` easing for UI enter/exit transitions.
- Never exceed `600ms` on a frequent micro-interaction.
- Never stagger lists beyond `240ms` total spread.
- Never ship animations without a `@media (prefers-reduced-motion: reduce)` guard.

## Included runtime & CLI checker

- `motion-choreography.js`: zero-dependency ESM runtime (`MOTION_TOKENS`, `staggerDelay`, `springPreset`, `prefersReducedMotion`, `morphRect`).
- `motion-choreography.css`: canonical custom properties, enter/exit utilities, and reduced-motion parity guard.
- `check-motion-choreography.mjs`: run `node check-motion-choreography.mjs ./src --strict` to catch `linear` UI transitions, `>600ms` micro-interactions, `transition: all`, and missing `prefers-reduced-motion` blocks.
