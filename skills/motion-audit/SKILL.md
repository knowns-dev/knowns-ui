---
name: knu-motion-audit
description: Pre-ship audit checklist to catch layout thrash, mount flicker, hardcoded durations, and reduced-motion gaps. Use when reviewing a PR, auditing existing UI animations, debugging janky transitions, or running a pre-ship motion check.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Motion Audit

Run this structured audit against any UI diff or component before shipping. Report every failure with `rule #, file:line, exact fix`, then summarize passing checks.

## 1. Automated static sweep (run first)

Grep changed component files for the highest-signal motion bugs:

```bash
# 1. Hardcoded Tailwind durations or bare transition-all
rg -n "transition-all|duration-(75|100|150|200|300|500|700|1000)" src/ components/

# 2. Banned ease-in or inline cubic-bezier literals
rg -n "ease-in(?!-out)|cubic-bezier\(" src/ components/

# 3. Layout-thrashing transition properties
rg -n "transition-\[(?:[^\]]*,)?(?:height|width|top|left|right|bottom|margin|padding)" src/ components/

# 4. Surface scaling from 0
rg -n "scale-0|scale\(0\)" src/ components/
```

## 2. The 14-point diff checklist

1. **Purpose & frequency**: every animation has a clear purpose and matches its frequency tier (hundreds/day = fade only `<= 120ms`; many/day `<= 120ms`; few/day `180ms` or glide; rare confirm `<= 760ms` total).
2. **Token discipline**: no raw millisecond literals, no inline `cubic-bezier()`, and no bare `transition` relying on Tailwind defaults.
3. **No `ease-in`**: interactive UI never uses `ease-in`.
4. **Spring pairing**: every spring curve (`--kn-ease-glide`, `--kn-ease-pop`) is paired with its exact settle duration (`--kn-dur-glide`, `--kn-dur-pop`), and exits never spring.
5. **Compositor-only**: only `transform` and `opacity` animate (except `grid-template-rows` folds, single-bar `flex-grow`, or `<= 3px` motion blur).
6. **No `scale(0)`**: surfaces start at `>= scale(0.9)`; only rare confirm glyphs `<= 32px` may start at `0.3`.
7. **Zero mount noise**: initial render, SSR hydration, and unchanged re-renders play nothing.
8. **Exit symmetry**: exits use the same easing and direction as enters, at roughly two thirds the duration.
9. **Press & hover restraint**: press scales follow `0.97` (button), `0.94` (chip/stepper), `0.9` (held handle), or `1.0` (rows/tabs/links). No hover scale or lift on regular product UI cards or buttons.
10. **Causal stagger**: stagger follows cause at `14-55ms` per step, `<= 240ms` total spread.
11. **Reduced motion**: `prefers-reduced-motion: reduce` eliminates travel/blur/stretch in both CSS and JS, leaving final state intact.
12. **Frame-0 state & keyboard**: ARIA and state update immediately; keyboard opens fade only; input is never blocked by animation timers.
13. **Direct manipulation**: drags track `1:1`, rubber-band past limits, sample release velocity from the last `80ms` only, cap spikes, carry velocity into springs, and handle `pointercancel`.
14. **Streaming safety**: streamed text resolves only newly appended words; streamed fills use `--kn-ease-out`; finished progress rows fold cleanly instead of jumping.

## 3. Report format

Always output findings in this exact structure so fixes are fast to apply:

```text
Failures:
1. [Rule 2] components/toolbar.tsx:42: Replace `transition duration-200` with `transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)`.
2. [Rule 7] components/banner.tsx:18: Entrance animation plays on initial mount; gate behind `useChangeCount`.

Passes: Rules 1, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14.
```

## Avoid

- Signing off on an animation without testing `prefers-reduced-motion: reduce` and rapid double-toggling.
- Approving "looks smooth on my M3 MacBook" while animating `height` or `box-shadow` across a 40-row list.

## Checklist

- [ ] Static grep sweep returned zero unexplained hits.
- [ ] Tested light mode, dark mode, `390px` mobile width, keyboard-only navigation, and `prefers-reduced-motion: reduce`.
- [ ] Verified rapid open/close interruption and initial page reload (zero mount flicker).

> Tip: Connect the Knowns UI MCP server (`https://knowns-ui.com/mcp`) to call `search_components` or `get_skill` for production React components and live motion references.
