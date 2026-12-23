---
name: knu-accessibility
description: Audit and fix WCAG 2.2 AA interfaces: contrast, keyboard walk, visible focus, focus trapping, labels and errors, 24px target size, ARIA restraint, live regions, reduced motion, and forced colors.
version: 1.0.0
metadata:
  updatedAt: "2026-12-23"
---

# Accessibility

Accessibility is the usable default, not a layer added at the end. A keyboard user can reach and operate every control, a screen reader gets a name and a state for each one, focus is always visible and never trapped in the wrong place, and colour is never the only signal. Audit the real page with the keyboard and the accessibility tree, then fix the primitive so every instance improves.

## 1. Contrast and colour

- Body text is at least 4.5:1, large text (24px, or 18.66px bold) and UI controls, icons and focus rings at least 3:1 against their background.
- Placeholder text needs the same 4.5:1, not the muted default. Muted labels on a tinted near-white surface are the most common failure.
- Never use colour alone for state. Pair it with text, an icon or a shape.
- Check the focus ring against both the control and the surface behind it.

## 2. Keyboard and focus

- Walk the page with Tab, Shift+Tab, Enter, Space, Escape and arrow keys. Every interactive element is reachable, visible and operable.
- Focus is always visible with a 2px `:focus-visible` ring at 2px offset. Never remove the outline without a replacement.
- Focus order follows visual order. `tabindex` is 0 or -1 only, never positive.
- Dialogs and menus trap focus while open, start on a sensible control, close on Escape, and return focus to the trigger. Use `trapFocus()` from `accessibility.js`.
- Do not move focus on page load or mount unless the user opened a surface. No `autoFocus` on initial render.

## 3. Names, labels and errors

- Every control has an accessible name: a `<label for>`, `aria-label` or `aria-labelledby`. Icon-only buttons need a name.
- Images have `alt` (empty for decorative images). Links have text that makes sense out of context.
- Form errors sit beside the field, are tied with `aria-describedby`, and are announced. Never replace the label with a placeholder.
- Prefer native elements (`button`, `a`, `input`, `select`) over a `div` with a click handler. If a custom control is unavoidable, give it a role, `tabindex`, and Enter or Space handling.

## 4. Targets, motion and media

- Target size is at least 24 by 24 CSS px (WCAG 2.5.8 AA), and 44 by 44 on touch. Expand small targets with a `::before` hit area, not visible padding.
- Respect `prefers-reduced-motion: reduce`: remove travel and parallax while keeping feedback and the final state.
- Media that plays for more than 5 seconds can pause; motion that loops more than 3 times needs a pause control.
- Content reflows at 320px width and 200% zoom without horizontal scroll.

## 5. ARIA restraint and announcements

- Use ARIA only when native semantics cannot express the state. A `role` without its required states is worse than no role.
- `aria-expanded`, `aria-selected`, `aria-checked` and `aria-current` stay in sync with the visual state.
- Announce asynchronous results in a polite live region with `announce()`. Reserve `assertive` for errors that need immediate attention.
- Decorative SVG and icon components are `aria-hidden="true"` and not focusable.

## 6. Report and fix

Report each finding with the rule, the element, what a keyboard or screen reader user experiences, and the exact fix. Fix the shared primitive first, then rerun the keyboard walk and the checker.

## What never happens

- Never remove the focus outline without a visible `:focus-visible` replacement.
- Never use a positive `tabindex`.
- Never attach a click handler to a `div` or `span` without role, keyboard handling and focus.
- Never ship an icon-only button without an accessible name.
- Never use placeholder text as a label.

## Included runtime & CLI checker

- `accessibility.js`: zero-dependency ESM runtime (`FOCUSABLE_SELECTOR`, `getFocusable`, `trapFocus`, `restoreFocus`, `announce`, `hitAreaPadding`, `isTargetSize`, `isActivationKey`).
- `accessibility.css`: visually hidden text, skip link, focus ring, 44px hit-area helper, forced-colors and reduced-motion guards.
- `check-accessibility.mjs`: run `node check-accessibility.mjs ./src --strict` to catch images without alt, unnamed icon buttons, clickable divs without role, positive tabindex, outline removal without focus-visible, autofocus and empty links.
