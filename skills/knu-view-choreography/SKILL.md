---
name: knu-view-choreography
description: Open/close asymmetry for dialogs, sheets, popovers, shared-element moves, and layout-shift-free height folding. Use when animating dialogs, modals, drawers, sheets, popovers, menus, accordions, list insertions/removals, or FLIP reorders.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# View Choreography

Surfaces should feel connected to where they came from, exit faster than they enter, and never shift surrounding layout abruptly.

## 1. Open/close asymmetry and directional continuity

- **Same easing, shorter exit**: both open and close use `--kn-ease-out` (or `--kn-ease-glide` on pointer open, `--kn-ease-out` on close). Exits never spring and run at roughly two thirds of the enter duration (`--kn-dur-fast`, `120ms`).
- **Same direction**: a toast or sheet that enters from the bottom exits back to the bottom. A popover that drops `4px` below its trigger retreats `4px` up toward its trigger.
- **Never `scale(0)`**: surfaces (dialogs, cards, popovers, toasts) never start below `scale(0.92)` (use `0.96` for compact popovers and `0.94` for centered dialogs). Only a rare confirmation glyph `<= 32px` may pop from `0.3`.

## 2. Native `<dialog>` and backdrop with `@starting-style`

Modern CSS animates top-layer `<dialog>` and `::backdrop` cleanly without JS timers:

```css
dialog[data-kn-dialog] {
  opacity: 1;
  transform: scale(1) translateY(0);
  transition:
    opacity var(--kn-dur) var(--kn-ease-out),
    transform var(--kn-dur-glide) var(--kn-ease-glide),
    overlay var(--kn-dur) allow-discrete,
    display var(--kn-dur) allow-discrete;
}
dialog[data-kn-dialog]:not([open]) {
  opacity: 0;
  transform: scale(0.96) translateY(4px);
  transition-duration: var(--kn-dur-fast);
  transition-timing-function: var(--kn-ease-out);
}
@starting-style {
  dialog[data-kn-dialog][open] {
    opacity: 0;
    transform: scale(0.96) translateY(4px);
  }
}
```

## 3. Layout-shift-free height folding (`grid-template-rows`)

Animate accordions, inline errors, and expandable disclosures without reading `scrollHeight`:

```css
.kn-fold {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows var(--kn-dur-fast) var(--kn-ease-out),
    opacity var(--kn-dur-fast) var(--kn-ease-out);
}
.kn-fold[data-open="true"] {
  grid-template-rows: 1fr;
  opacity: 1;
  transition:
    grid-template-rows var(--kn-dur-glide) var(--kn-ease-glide),
    opacity var(--kn-dur) var(--kn-ease-out);
}
.kn-fold > * {
  min-height: 0;
  overflow: hidden;
}
```

Put padding on the inner child (not the grid wrapper) so `0fr` collapses cleanly to zero height.

## 4. Zero-dependency FLIP for reorders and shared-element moves

When children reorder or a card moves between columns, record layout offsets (`offsetLeft`, `offsetTop`) before commit, compute `dx = old.x - next.x` and `dy = old.y - next.y` in `useLayoutEffect`, and invert with WAAPI:

```ts
el.animate(
  [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
  { duration: 410, easing: "var(--kn-ease-glide)" },
);
```

If a previous FLIP animation is still running on that element, read its current `DOMMatrixReadOnly(getComputedStyle(el).transform)` offset, add it to `dx`/`dy`, cancel the old run, and launch the new one so mid-flight retargets never jump.

## 5. Causal stagger

When one action reveals multiple items (chips, rows, search results), stagger in the order the cause reaches them: `14ms` to `55ms` per step, squeezed so the total spread never exceeds `240ms` regardless of item count.

## Avoid

- Starting dialogs or popovers from `scale(0)` or `scale(0.5)`.
- Bouncing/springing exit transitions.
- Animating `max-height: 9999px` (causes laggy closing curves and dead delay).

## Checklist

- [ ] Surfaces start at `>= scale(0.92)` and exit faster than they enter on `--kn-ease-out`.
- [ ] Enter and exit travel in matching directions; keyboard opens fade only.
- [ ] Folds use `grid-template-rows` with inner padding and `min-height: 0`.
- [ ] Staggers stay within `14-55ms` per step and `<= 240ms` total spread.

> Tip: Connect the Knowns UI MCP server (`https://knowns-ui.com/mcp`) to call `search_components` or `get_skill` for production React components and live motion references.
