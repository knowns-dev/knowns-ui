---
name: knu-pointer-intent
description: Make menus, tooltips, and hover cards read pointer intent with safe triangles, grace periods, grouped tooltips, and full keyboard and touch parity.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Pointer Intent

Hover is the one input where the interface has to guess. Most products react to every pixel: the pointer crosses Share on its way to Move to, so the submenu is replaced; the dropdown closes in the gap under its trigger; every icon in a toolbar waits on its own tooltip; and on touch a tap leaves a tooltip stuck over the button. Read intent instead of position.

## Timings

| Moment | What happens | Timing |
| --- | --- | --- |
| Submenu or mega menu opens | When the pointer slows down on the item: under 0.1 px/ms measured over the last 100 ms. Passing through never opens it; stopping opens it about 100 ms later | intent, not a fixed delay |
| Pointer heads for the open panel | Safe triangle from the last point inside the item to the panel's near edge, stretched 8 px. Highlight and panel hold while the pointer is inside it, whatever items it crosses | every move extends hold |
| Pointer leaves the menu | Panel and highlight stay for a grace period; returning cancels it | 300 ms |
| First tooltip | Shows after the pointer rests on a trigger | 500 ms, fades and scales from .98 in 140 ms |
| Next tooltip in the group | Shows at once while one is open or within the skip window; slides from trigger to trigger and crossfades its label | slide 200 ms, out 90 ms, in 140 ms |
| Pointer leaves a tooltip trigger | Stays briefly so the pointer can move onto it | 100 ms |
| Scroll, Escape, press | Tooltip hides and stays shut until the pointer leaves that trigger; the group goes cold | next tooltip waits 500 ms again |
| Keyboard focus | Tooltips show at once on focus-visible; menus open at once and arrow keys, Enter, Escape walk them | immediate |
| Touch | Tooltips and hover cards never open. Menus open on tap and close on a second tap | none |
| Hover card | Opens after the pointer settles and waits, stays open while traveling to the card inside the safe triangle | 400 ms after intent, grace 300 ms |

## Use the runtime

Copy `pointer-intent.js` and `pointer-intent.css` into the project. Panels stay in the DOM and are hidden with `data-open` so they can be measured before showing.

```html
<div class="knu-menu-wrap">
  <div class="knu-menu" role="menu">
    <button type="button" class="knu-menu-item" role="menuitem">Share</button>
    <button type="button" class="knu-menu-item" role="menuitem" aria-haspopup="menu" aria-controls="move-panel" aria-expanded="false">Move to</button>
    <button type="button" class="knu-menu-item" role="menuitem">Duplicate</button>
  </div>
  <div class="knu-intent-panel knu-submenu" id="move-panel" role="menu">
    <button type="button" class="knu-subitem" role="menuitem">Archive</button>
    <button type="button" class="knu-subitem" role="menuitem">Drafts</button>
  </div>
</div>

<button type="button" aria-label="Bold" data-tooltip="Bold" data-shortcut="Cmd B">B</button>
```

```js
import { menuAim, tooltips, hoverCard, prefetchOnIntent } from "./pointer-intent.js";
import "./pointer-intent.css";

const menu = menuAim(document.querySelector(".knu-menu-wrap"));
const tips = tooltips(document.querySelector(".knu-toolbar"));
const card = hoverCard(nameLink, document.getElementById("nora-card"));
const prefetch = prefetchOnIntent(document, { load: (href) => router.prefetch(href) });

// Tear everything down on unmount
menu.destroy();
tips.destroy();
card.destroy();
prefetch.destroy();
```

## Rules

- Highlight menu items from runtime state (`data-active`), not `:hover`. A hover highlight follows the pointer across the items the safe triangle is ignoring and contradicts the open panel.
- The safe triangle apex is the last pointer position inside the open item. The near edge is the panel edge facing the apex. Inside the triangle alone is not enough: the pointer should also be moving toward the panel. Moving straight down or back switches at once.
- Use one tooltip element per group. It is fixed-position and moves with `transform`, so sliding between triggers moves nothing else on the page. Wait once for 500 ms, then skip the delay until the group cools down for 300 ms.
- Tooltips are short and never carry essential information. Icon buttons keep the same words in `aria-label`. Avoid native `title` tooltips.
- Never open tooltips or hover cards on touch. Check `pointerType` per event so hybrid laptops still get hover from a mouse and taps from a finger.
- Everything hover opens, keyboard opens too: submenus with arrow keys, Enter, Space, Escape; tooltips on focus-visible; hover cards on focus with Tab access.
- A click on a hover-opened trigger never closes the panel. Touch has no hover, so a second tap closes there.
- Hover-revealed row actions need a `:focus-within` twin and must be visible under `@media (hover: none)`.

## Reduced motion

Keep all timings: intent, safe triangle, and grace periods are about the hand, not decoration. Under `prefers-reduced-motion: reduce`, panels and tooltips fade without scaling and the tooltip jumps to the next trigger while its label still crossfades.

## Verify

Run `node check-pointer-intent.mjs ./src --strict`. It flags native title tooltips, submenus opened directly on mouse enter, closes without a grace period, ungrouped tooltips without delay, and hover-only reveals.

- Open a submenu, then cut diagonally to its lowest item across two other items. The highlight stays on the open item and nothing switches. Move straight down instead: the next item takes over after intent.
- Leave the menu and return within 300 ms: it stays open. Leave longer: it closes once.
- Hover the first toolbar icon: the tooltip appears after 500 ms. Move to the next icon: the tooltip slides over at once. Press Escape and scroll: it hides and the next one waits again.
- Emulate touch: no tooltip or hover card opens, and menus open and close on tap.
- Tab through the toolbar and walk the menu with arrow keys, Enter, and Escape. Focus never falls to body.
- Emulate reduced motion: panels fade without scaling and every timing is unchanged.
