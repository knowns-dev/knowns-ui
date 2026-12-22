---
name: knu-drag-selection
description: Build drag-to-select marquee views with a 4 px threshold, live intersect and contain selection, edge autoscroll, modifier support, count chip, bulk bar, and keyboard parity.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Drag Selection

Most drag-to-select is a rectangle that follows the mouse and nothing else is decided. A click draws a tiny box, file names highlight along with the files, every move asks hundreds of thumbnails for their rectangles so the box stutters, dragging to the bottom scrolls nothing, and overshooting a row leaves it selected when you drag back. Treat selection like a desktop app.

## Behaviours

| Moment | What the view does | Numbers |
| --- | --- | --- |
| Press on empty space and move | Nothing until the pointer is 4 px from the press point; then one box from the press point to the pointer, page text unselectable, pointer captured | box fades in 120 ms |
| Box passes over items | Items light up as the box touches them and go out when it shrinks off them; every frame recomputes from the selection at drag start | tint in 120 ms, out 160 ms |
| Alt is held | Only items wholly inside the box count; releasing Alt returns to intersect | live, without a move |
| Shift or Cmd/Ctrl is held | Shift adds a second region; Cmd/Ctrl flips what the box covers. Without modifiers the box replaces the selection | read every frame and key event |
| Pointer nears a view edge | The view scrolls toward that edge from its own frame loop while the pointer holds still; the box stretches with it | band clamp(24, 15% of view, 56) px; speed 40 + 560p^2 up to 600 px/s at the edge, up to 2400 px/s outside; 200 ms ramp |
| Count rides with the pointer | A 22 px pill shows the live selection size and flips away from edges | in 120 ms |
| Pointer is released | Box and chip fade; the bulk bar slides in with the count; the total is announced once | bar in 240 ms, out 160 ms |
| Escape mid-drag | The drag ends and selection returns to what it was at pointerdown | instant restore |
| Click | On an item: selects it and sets the anchor; Shift selects the range from the anchor; Cmd/Ctrl toggles it. On empty space: clears unless a modifier is held | immediate |
| Keys | One tab stop. Arrows move by row and column, Shift+arrows extend from the anchor, Cmd/Ctrl+arrows move focus only, Space toggles, Cmd/Ctrl+A selects all, Escape clears | immediate |

## Use the runtime

Copy `drag-selection.js` and `drag-selection.css` into the project. The content element (`el`) lives inside the scrolling viewport, and items carry `data-key`.

```html
<div class="ds-frame">
  <div class="ds-viewport" style="max-height: 280px">
    <div class="ds-canvas">
      <div class="ds-tile" data-key="dune-01"><div class="ds-thumb"></div><span>Dune 01</span></div>
      <div class="ds-tile" data-key="tide-02"><div class="ds-thumb"></div><span>Tide 02</span></div>
    </div>
  </div>
  <div class="ds-bar" aria-live="off">
    <span><span data-count>0</span> selected</span>
    <button type="button" data-ds-stop>Move</button>
  </div>
</div>
```

```js
import { marquee, hit, indexRects, gridRects } from "./drag-selection.js";
import "./drag-selection.css";

const selection = marquee(document.querySelector(".ds-canvas"), {
  scroller: document.querySelector(".ds-viewport"),
  bar: document.querySelector(".ds-bar"),
  items: "[data-key]",
  onChange: (selected, { phase }) => {
    if (phase !== "drag") store.select([...selected]);
  },
});
clearButton.addEventListener("click", () => selection.clear());
```

## Rules

- Start from empty space after a 4 px move. Ignore presses on items, controls, and the scrollbar. A press that never crosses the threshold is a click.
- Draw one crisp box inside the scrolled content using content coordinates. Keep the start point in content space so the box stays pinned to items when the view scrolls or a wheel moves mid-drag.
- Read item rectangles once at drag start in content coordinates, sort them by top, and hit-test with a binary search each frame. Coalesce pointer moves to one animation frame and repaint only items whose state changed.
- Keep selection as a set of keys, not DOM nodes. A selected item changes state, never size, so the measured rectangles remain valid for the whole drag.
- Autoscroll from its own frame loop using elapsed time, capped at 34 ms per step, with a 200 ms ramp so entering the band does not jolt the view. Stop at content ends.
- Use pointer capture so the drag survives leaving the view or window. Cancel `selectstart` and set `user-select: none` during a drag.
- Apply modifiers live on pointer moves and key events. Escape cancels and restores the selection from pointerdown.

## Accessibility

- The content is `role="listbox"` with `aria-multiselectable="true"`, and items are `role="option"` with `aria-selected`. The runtime maintains these.
- One tab stop on the view. Arrow keys move by grid geometry, Shift+arrows extend from the anchor, Cmd/Ctrl+arrows move focus only, Space toggles, Cmd/Ctrl+A selects all without selecting page text, Escape clears.
- Announce the selection once when it settles ("12 selected" or "Selection cleared") through a polite live region. Never announce every frame.
- The count chip is decorative and `aria-hidden`.

## Reduced motion

Under `prefers-reduced-motion: reduce`, the box, chip, and bar appear and leave without fading or sliding, and tiles change state immediately. The box itself and autoscroll still work because they are direct manipulation.

## Verify

Run `node check-drag-selection.mjs ./src --strict`. It flags marquee code with no autoscroll, per-move layout reads, no movement threshold, no modifier support, and missing text-selection guards.

- Click empty space: no box, selection clears. Move 3 px: no box. Move 5 px: a box appears from the press point.
- Drag over six tiles and back over three: three stay selected and `aria-selected` follows.
- Hold Alt mid-drag without moving: partially covered items drop out and return on release. Shift-drag a second region: the first stays. Cmd/Ctrl-drag flips covered items. Escape restores the start selection.
- Drag to 10 px from the bottom edge and hold still: the view keeps scrolling and the box grows. Release outside the window: the drag ends cleanly.
- Tab into the grid and use arrows, Shift+arrows, Cmd/Ctrl+A, Space, and Escape.
- Emulate reduced motion and check that the count is announced once after each gesture.
