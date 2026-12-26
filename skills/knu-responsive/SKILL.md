---
name: knu-responsive
description: Adaptive multi-pane AI workspace layouts, keyboard-safe pinned composers, anti-overflow flex/grid rules (overflow-x clip, min-w-0), and pointer-vs-touch ergonomics. Use when building responsive SaaS shells, AI chat + artifact split views, mobile sheets, or auditing layout overflow.
version: 1.0.0
metadata:
  updatedAt: "2026-12-26"
---

# Knowns UI Responsive

Responsive architecture for modern AI products and dense SaaS apps means preserving live state across viewport sizes. A 3-pane agent workspace (sidebar, chat stream, artifact preview) must collapse cleanly to a 2-pane drawer and a mobile bottom sheet without unmounting the active stream, breaking `position: sticky`, or letting a mobile keyboard bury the prompt composer.

## Use it on an existing component

1. **Inspect.** Read the layout at 390, 768, and 1280 px. Note fixed widths, `100vh`, hover-only actions, and what sits next to the main task.
2. **List the problems** a person would hit: sideways scroll, a crushed column, an input under the keyboard, an action they cannot reach by touch.
3. **Fix each one in place.** Keep the props, data, copy, brand styles, and the desktop layout. On a phone, the main task fills the screen and every other pane stays one tap away.
4. **Check** the same widths again: no sideways scroll, and a typed draft survives a resize. Run the checker. Say what you could not run.

Finish with a short before/after list, one line per fix ("Before: ... After: ..."), then anything you could not check.

## 1. Multi-pane workspace collapse without remounting state

Define three clean workspace shell bands driven by available container width (`resolveWorkspaceMode(width)` in `responsive.js`):

- **Desktop (`>= 1024px`, `3-pane`)**: Navigation rail + main conversation/work column + docked artifact or inspector panel side by side.
- **Tablet (`640px to 1023px`, `2-pane`)**: Collapsible rail + primary column; the secondary artifact opens as a slide-over drawer so the reading measure never gets crushed below `45ch`.
- **Mobile (`< 640px`, `sheet`)**: Single primary column with a pinned bottom composer; secondary panels rise as dismissible bottom sheets.

Keep the streaming transcript mounted in the same React tree across all three modes so resizing or rotating never restarts an active agent run.

## 2. Keyboard-safe pinned composers and dynamic viewports

Classic `100vh` traps pinned chat composers behind iOS Safari toolbars and virtual keyboards.

- Use `min-height: 100svh; min-height: 100dvh;` on full-screen app shells (`.kn-ws-shell`).
- Track the live keyboard height into `--kn-kb` with `bindKeyboardInset()` from `responsive.js` and offset sticky composers with `padding-bottom: calc(env(safe-area-inset-bottom, 0px) + var(--kn-kb, 0px))`.
- Keep `<input>`, `<textarea>`, and `<select>` font sizes at `>= 16px` on touch devices so iOS Safari never auto-zooms the viewport on focus.

## 3. Zero horizontal overflow without breaking `position: sticky`

Two classic Tailwind/CSS mistakes break dense app layouts:

- **`overflow-x-hidden` kills `position: sticky`**: Setting `overflow-x: hidden` on a page shell turns `overflow-y` into `auto` per the CSS spec and disables sticky headers and sidebars. Always use `overflow-x: clip` (`.kn-ws-clip`) instead.
- **Missing `min-w-0` on flex/grid children**: Code blocks, long URLs, and streaming tables blow out flex/grid columns unless their parent carries `min-w-0`.
- **Hardcoded pixel widths**: Never ship `w-[560px]` or `width: 640px` without `max-w-full` (`max-width: 100%`).

## 4. Pointer vs touch ergonomics

Hover is a hardware capability, not a viewport width.

- Gate hover-only row actions behind `@media (hover: hover) and (pointer: fine)` (`.kn-ws-hover-action`). Keep actions reachable by default on touch screens.
- Enforce `>= 44px x 44px` hit areas on `(pointer: coarse)` controls (`.kn-ws-touch`).
- Use `grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr))` for card grids so columns wrap cleanly before squeezing content.

## What never happens

- Never put `overflow-x-hidden` on an ancestor of a `position: sticky` header or sidebar (use `overflow-x-clip`).
- Never use `100vh` without a `100dvh` or `100svh` companion.
- Never hardcode fixed widths `>= 320px` without `max-w-full`.
- Never drop mobile input font sizes below `16px`.
- Never hide critical row actions behind `:hover` without `@media (hover: hover) and (pointer: fine)`.

## Included runtime & CLI checker

- `responsive.js`: zero-dependency ESM helpers (`resolveWorkspaceMode`, `observeWorkspaceShell`, `bindKeyboardInset`, `getInputCapabilities`).
- `responsive.css`: drop-in `.kn-ws-shell`, `.kn-ws-clip`, `.kn-ws-composer`, `.kn-ws-hover-action`, and coarse-pointer touch utilities.
- `check-responsive.mjs`: run `node check-responsive.mjs ./src --strict` in CI to catch sticky-breaking `overflow-x-hidden`, uncapped pixel widths, `100vh` traps, `< 16px` touch inputs, and unguarded hover reveals.
