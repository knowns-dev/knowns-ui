---
name: knu-route-motion
description: Build direction-aware page transitions with the View Transitions API, persistent chrome, shared elements, a readiness budget, and a reduced-motion crossfade.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Route Motion

Most apps change pages in one frame. You click a person and the list becomes a profile, the sidebar blinks as it re-renders, and nothing says where you went. Or someone adds the View Transitions API and now every navigation crossfades for half a second, Back slides the same way as forward, and the header slides off with the page. Decide how each navigation moves before adding motion.

## Transitions

| Navigation | What moves | Timing |
| --- | --- | --- |
| Forward (a link, row, Next) | The page slides on one axis: old page leaves 40 px left and is gone in the first 35%; new page fades in from 40 px right | 280 ms |
| Back (browser Back, back button, breadcrumb, link up the hierarchy) | Same slide mirrored: old page leaves right, new page arrives from the left | 280 ms |
| Tab to tab | Only the panel moves 24 px, left or right by tab index; the tab bar stays | 240 ms |
| Into a nested page (settings to integrations, thread, mobile stack) | Push: new page covers the old one from the right edge; old page parallaxes 25% under it and dims to 96% | 300 ms |
| Out of a nested page | Top page slides off right; the page under it returns from -25% | 300 ms |
| List item to detail and back | The item's parts (avatar, title) travel from their box to their counterpart; the rest of the page slides | page duration |
| Unrelated sections (sidebar sections) | Crossfade in place, no direction | 150 ms |
| Page took longer than 100 ms to be ready | No slide: old page stays live, then new page fades in | 160 ms |
| Header, sidebar, tab bar | Nothing. Each has its own view-transition name, its old picture is dropped, and the live element stays | none |

## Use the runtime

Copy `route-motion.js` and `route-motion.css` into the project. Mark the page region, persistent chrome, and shared parts in markup.

```html
<header data-knu-chrome="header">...</header>
<nav data-knu-chrome="sidebar">...</nav>
<main data-knu-page>
  <li data-knu-key="nora">
    <img data-knu-share="avatar" src="..." alt="">
    <a data-knu-share="title" href="/people/nora">Nora Vale</a>
  </li>
</main>
<!-- detail page -->
<main data-knu-page>
  <article data-knu-key="nora">
    <img data-knu-share="avatar" src="..." alt="">
    <h1 data-knu-share="title">Nora Vale</h1>
  </article>
</main>
```

```js
import { navigate, directionFor, tabDirection, crossDocument } from "./route-motion.js";
import "./route-motion.css";

await navigate(() => renderPerson(person), { direction: "forward", key: "nora" });
await navigate(() => renderPeople(), { direction: "back", key: "nora" });
await navigate(() => showTab(to), { kind: "tab", direction: tabDirection(from, to) });
await navigate(() => showIntegrations(), { kind: "push", direction: "forward" });
await navigate(() => showSettings(), { direction: "fade" });

// Multi-page sites
crossDocument();
```

In React, wrap the state update in `flushSync` inside the update callback so the new DOM is present before the transition snapshot is taken. In Next.js App Router, React Router, SvelteKit, and Astro, follow the framework's built-in view-transition support and use this skill's CSS and rules for direction, chrome names, and timing.

## Rules

- One thing moves: the page region. Header, sidebar, and tab bars get their own view-transition names and stay live. Never animate the whole viewport including the chrome.
- Direction comes from where the user is going: deeper or next is forward; shallower, previous, or Back is back. Tabs move by index, never by history. Unrelated sections crossfade.
- Keep slides short and on one axis: 40 px for pages, 24 px for tabs, 200 to 300 ms total. The old page leaves in the first 35% and the new page fades in after, so both pages never show through each other at half opacity.
- Name shared parts for one item at a time, just before the transition starts, and clear them when it ends. A static `view-transition-name` on every row duplicates the name and aborts the transition.
- Clip the page snapshot to the page box with `overflow: clip` so slides never draw over the sidebar or past a rounded corner.
- Load data first. Start the transition only when the new page is ready. If loading took longer than 100 ms, skip the slide and crossfade the new page instead. Never await the network inside the update callback: the browser freezes the page while waiting.
- A newer navigation skips the running transition and starts its own; stale loads never render. A second click on the same link does nothing new.
- Restore scroll before the snapshot is taken, not after the animation. Move focus to the new page's `h1` (with `tabindex="-1"`) after the update, or back to the opened item on Back.

## Reduced motion

Under `prefers-reduced-motion: reduce`, every navigation crossfades in place in about 150 ms. Nothing slides, pushes, parallaxes, or travels; shared parts are not named. Navigation still has a visible change.

## Without the View Transitions API

Where `document.startViewTransition` is missing, the runtime renders the new page and slides it in from 40 px while fading over 200 ms with the Web Animations API. There is no old page snapshot and no shared element travel.

## Verify

Run `node check-route-motion.mjs ./src --strict`. It flags static view-transition names on lists, transitions over 300 ms, missing reduced-motion fallbacks, and network calls awaited inside the transition update.

- Navigate forward, then Back: slides reverse direction. Open a list item and go back: the avatar and title travel both ways.
- Switch tabs: only the panel moves by index; the header and sidebar stay completely still.
- Throttle the network past 100 ms: the old page stays live and usable, then the new page crossfades without a slide.
- Click two links quickly: the first transition is skipped and the second lands. A stale load never renders.
- Scroll down, open an item, press Back: scroll position returns before the snapshot, with no jump after the animation. Focus lands on the new heading or the item that was opened.
- Emulate reduced motion: every navigation crossfades in place in 150 ms.
