---
name: knu-motion-audit
description: Pre-ship motion review with a static sweep, a 16-point diff checklist, a findings table, severity tiers, and an interruptibility stress test. Use when reviewing a PR, auditing existing UI animations, debugging janky transitions, or running a pre-ship motion check.
version: 1.0.0
metadata:
  updatedAt: "2026-12-26"
---

# Motion Audit

Run this structured audit against any UI diff or component before shipping. Lead with a findings table, then a short verdict. Never sign off on motion you have not watched in normal and reduced motion.

## 1. Automated static sweep (run first)

Grep changed component files for the highest-signal motion bugs:

```bash
# 1. Hardcoded Tailwind durations or bare transition-all
rg -n "transition-all|duration-(75|100|150|200|300|500|700|1000)" src/ components/

# 2. Banned ease-in or inline cubic-bezier literals
rg -nP "ease-in(?!-out)|cubic-bezier\(" src/ components/

# 3. Layout-thrashing transition properties
rg -n "transition-\[(?:[^\]]*,)?(?:height|width|top|left|right|bottom|margin|padding)" src/ components/

# 4. Surface scaling from 0 or permanent will-change
rg -n "scale-0|scale\(0\)|will-change" src/ components/

# 5. Animated blur or box-shadow
rg -n "transition[^;]*box-shadow|transition[^;]*filter|blur\([0-9]{2,}px\)" src/ components/
```

## 2. The 16-point diff checklist

1. **Purpose and frequency**: every animation has a clear purpose and matches its frequency tier (hundreds a day = fade only `<= 120ms`; many a day `<= 120ms`; a few a day `180ms` or glide; rare confirm `<= 760ms` total).
2. **Token discipline**: no raw millisecond literals, no inline `cubic-bezier()`, and no bare `transition` relying on Tailwind defaults.
3. **No `ease-in`**: interactive UI never uses `ease-in`.
4. **Spring pairing**: every spring curve (`--kn-ease-glide`, `--kn-ease-pop`) is paired with its exact settle duration (`--kn-dur-glide`, `--kn-dur-pop`), and exits never spring.
5. **Compositor-only**: only `transform` and `opacity` animate (except `grid-template-rows` folds, single-bar `flex-grow`, or `<= 3px` motion blur).
6. **No `scale(0)`**: surfaces start at `>= scale(0.9)`; only rare confirm glyphs `<= 32px` may start at `0.3`. Trigger-anchored popovers, dropdowns and tooltips scale from their trigger origin, not the centre.
7. **Zero mount noise**: initial render, SSR hydration, and unchanged re-renders play nothing.
8. **Exit symmetry**: exits use the same easing and direction as enters, at roughly two thirds the duration.
9. **Press and hover restraint**: press scales follow `0.97` (button), `0.94` (chip/stepper), `0.9` (held handle), or `1.0` (rows/tabs/links). Hover motion is gated behind `@media (hover: hover) and (pointer: fine)`, never moves the hit target, and never lifts a product UI card or button.
10. **Causal stagger**: stagger follows cause at `14-55ms` per step, `<= 240ms` total spread.
11. **Reduced motion**: `prefers-reduced-motion: reduce` removes travel, blur and stretch in both CSS and JS, leaving feedback and final state intact.
12. **Frame-0 state and keyboard**: ARIA and state update immediately; keyboard opens fade only; input is never blocked by animation timers.
13. **Direct manipulation**: drags track `1:1`, rubber-band past limits, sample release velocity from the last `80ms` only, cap spikes, carry velocity into springs, and handle `pointercancel`.
14. **Streaming safety**: streamed text resolves only newly appended words; streamed fills use `--kn-ease-out`; finished progress rows fold cleanly instead of jumping.
15. **Interruptibility stress test**: trigger every animation twice rapidly and interrupt it halfway. A good transition retargets from its current state. A jump, a restart from zero, an ignored click, or a blocked page is a finding.
16. **Layout shift**: fonts, images, arriving data and updates after interaction do not shift surrounding layout. Reserve the final space or keep the old content visible until the new one is ready.

## 3. Findings table

Output one row per issue. Never use a Before/After list.

```text
| Before | After | Why |
| --- | --- | --- |
| transition: all 300ms | transition: transform 200ms var(--kn-ease-out) | Name explicit properties; all animates unintended ones off the compositor |
| transform: scale(0) | transform: scale(0.95); opacity: 0 | Nothing appears from nothing |
| ease-in on a dropdown | var(--kn-ease-out) | ease-in delays the moment the user watches most |
| transform-origin: center on a popover | origin from the trigger side | Trigger-anchored surfaces should grow from where they opened |
```

## 4. Verdict and severity tiers

Group the remaining commentary by impact, highest first, and omit empty tiers:

1. **Feel-breaking regressions**: sluggish easing, comes-from-nowhere entrances, motion on keyboard or high-frequency actions.
2. **Missed simplifications**: animations that should be removed or drastically reduced.
3. **Performance**: layout properties, large blur, permanent `will-change`, animated `box-shadow`, state updates per frame.
4. **Interruptibility and timing**: keyframes where a transition belongs, symmetric press timing, exits slower than enters.
5. **Accessibility and cohesion**: missing reduced motion, ungated hover, motion that does not match the component's character.

Flag these escalation triggers on sight: `transition: all`, `scale(0)`, `ease-in` on UI, animation on a keyboard shortcut or command palette, UI duration over `300ms` with no stated reason, `transform-origin: center` on a trigger-anchored surface, keyframes on toasts or toggles, animating layout properties, missing reduced motion, ungated hover motion, symmetric press timing, and an everything-at-once entrance where a `30-80ms` stagger belongs.

When proposing fixes, prefer earlier moves over later ones: delete the animation, reduce it, fix the easing, fix the origin, make it interruptible, move it to the GPU, make the timing asymmetric, then polish.

## 5. Report format

```text
Findings:
| Before | After | Why |
| --- | --- | --- |
| transition duration-200 | transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) | Explicit property and token duration |
| entrance plays on mount | gate behind useChangeCount | No mount noise |

Verdict:
1. Feel-breaking regressions: ...
2. Missed simplifications: ...
3. Performance: ...

Passes: Rules 1, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16.
```

## Avoid

- Signing off on an animation without testing `prefers-reduced-motion: reduce` and rapid double-toggling.
- Approving "looks smooth on my laptop" while animating `height` or `box-shadow` across a 40-row list.
- Reporting a finding without the measured rule, location and exact replacement.

## Checklist

- [ ] Static grep sweep returned zero unexplained hits.
- [ ] Findings table has Before, After and Why for every issue, ordered by severity tier.
- [ ] Interrupted every animation halfway and checked for jumps, restarts, ignored clicks and blocked input.
- [ ] Tested light mode, dark mode, `390px` mobile width, keyboard-only navigation, and `prefers-reduced-motion: reduce`.
- [ ] Verified rapid open/close interruption and initial page reload (zero mount flicker).

> Tip: Connect the Knowns UI MCP server (`https://knowns-ui.com/mcp`) to call `search_components` or `get_skill` for production React components and live motion references.
