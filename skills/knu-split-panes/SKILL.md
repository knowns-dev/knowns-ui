---
name: knu-split-panes
description: Build resizable split panes with one-frame drag updates, constraint solving, snapping, collapsible rails, keyboard separators, and remembered sizes.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Split Panes

Most splitters are a one-pixel line with a mousemove handler. The target is impossible to grab, every move re-renders the app, the panel follows the pointer late because of a CSS transition, and a reload forgets the size. Treat the divider like a desktop split view.

## Behaviours

| Moment | What the layout does | Numbers |
| --- | --- | --- |
| Pointer nears a divider | A 12 px invisible hit area takes it (24 px on touch); the 2 px bar fades in only after the pointer rests | bar in after 120 ms intent |
| Divider is dragged | The edge follows the pointer 1:1. The container is measured once on pointerdown and sizes are written once per frame | one rAF write per frame |
| Edge nears a snap point or default size | The edge eases onto the point and holds while the pointer moves on; the bar turns to the focus color | 140 ms ease, 8 px zone |
| Collapsible panel is pulled past its minimum | It gives up to 16 px of rubber band and its labels dim. Release in the band and it springs back to the minimum | rubber max 16 px |
| Pull passes halfway from minimum to collapsed size | The panel springs shut to its rail or to zero. Pulling a collapsed panel past the same threshold opens it | threshold = (min + collapsed) / 2 |
| Hard limit reached | The edge stops; the cursor stays directional | min / max |
| Double-click on a divider | The panel returns to its default size, opening it if collapsed | 260 ms ease |
| Escape during a drag | Every panel returns to where the drag started | instant restore |
| Arrow keys on a focused divider | Move 8 px, or 40 px with Shift. Home and End go to min and max. Enter collapses or reopens | 120 ms step |
| Container resizes | Fixed panels keep their pixels and the fill panel absorbs the difference | ResizeObserver |

## Use the runtime

Copy `split-panes.js` and `split-panes.css` into the project. Mark panels and dividers with the classes and data attributes:

```html
<div class="knu-panes" id="workbench">
  <aside class="knu-panel" data-id="sidebar" data-label="Sidebar"
    data-size="232" data-min="200" data-max="320" data-collapsible data-collapsed-size="52">
    <div class="knu-pin">...</div>
  </aside>
  <div class="knu-handle"></div>
  <main class="knu-panel" data-id="main" data-fill data-min="320">
    <div class="knu-pin">...</div>
  </main>
  <div class="knu-handle"></div>
  <aside class="knu-panel" data-id="inspector" data-label="Inspector"
    data-size="272" data-min="240" data-max="400" data-snaps="340">
    <div class="knu-pin">...</div>
  </aside>
</div>
```

```js
import { createPanels } from "./split-panes.js";
import "./split-panes.css";

const panes = createPanels(document.getElementById("workbench"), {
  id: "workbench",
  onChange: (sizes) => track("panes", sizes),
  onCollapse: (id, collapsed) => track("collapse", { id, collapsed }),
});

// Optional app-level toggles
toggleSidebarButton.onclick = () => panes.toggle("sidebar");
```

## Rules

- Keep the visible divider thin and its hit area wide. Never make the target as thin as the line.
- Solve constraints across the pair being dragged: a panel at its minimum pushes its neighbor instead of overlapping it. The fill panel absorbs slack.
- Store pointer coordinates on move and do all math and DOM writes in one `requestAnimationFrame`. Measure the container once on pointerdown, then solve from the sizes at drag start so errors never accumulate.
- Pin panel content with `.knu-pin` and `--knu-panel-min` so labels never rewrap while a panel collapses. Fade labels on collapse instead of changing layout.
- Persist expanded sizes and collapsed ids in storage. The runtime restores them before applying the first render. In server-rendered apps, read the saved layout from a cookie and render `data-size` in HTML to avoid a flash.
- Never put a width transition on a panel that can be dragged.

## Accessibility

- Every divider is `role="separator"`, `tabindex="0"`, with `aria-orientation`, `aria-controls`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, and `aria-valuetext` ("Sidebar 232 pixels" or "Sidebar collapsed"). The runtime maintains these.
- Arrow keys resize, Shift increases the step, Home and End jump to limits, Enter toggles collapse.
- A panel collapsed to zero should become `inert`; a collapsed icon rail stays usable and its icon buttons keep labels.

## Reduced motion

Under `prefers-reduced-motion: reduce`, snapping, keyboard steps, reset, and collapse land immediately with no spring or ease. Dragging still follows the pointer and all state still changes.

## Verify

Run `node check-split-panes.mjs ./src --strict`. It flags dividers without separator roles, state writes inside move handlers, transitions on dragged sizes, thin hit targets, and missing pointer capture.

- Hover 6 px either side of each divider: the resize cursor appears. Sweep across quickly: no bar flashes. Rest: the bar appears.
- Drag a collapsible panel past its minimum and release in the band: it returns to the minimum. Pull past the halfway threshold: it snaps to the rail.
- Double-click a divider to reset. Start a drag and press Escape: sizes return to the start.
- Tab to each divider and resize with arrows, Shift+arrows, Home, End, and Enter. Check the announced values.
- Reload the page: sizes and collapsed state return. Shrink the container: the fill pane yields to its minimum.
- Emulate reduced motion: everything still works and nothing animates.
