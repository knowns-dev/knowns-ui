---
name: knu-loading-states
description: Make interfaces feel fast with delayed spinners, layout-matched skeletons, optimistic updates, and monotonic progress.
version: 1.0.0
metadata:
  updatedAt: "2026-12-26"
---

# Loading States

Slow is often a feeling, not a duration. A spinner that flashes for one frame, a skeleton that changes height when data lands, a heart that waits for the server, or a progress bar that jumps back to zero all make a quick product feel broken.

## Use it on an existing component

1. **Inspect.** Find every wait: first load, refresh, each save. For each, note what is on screen before, during, and after.
2. **List the problems** you can point to in the code: a spinner tied to a raw loading flag, a loading state with a different height than the content, a refresh that clears what was already there, a control that waits for the server, an error that replaces the view or pushes the content when it appears.
3. **Fix each one in place.** Keep the props, data, copy, and brand styles. Leave out rules that have no matching problem.
4. **Check** with the steps under Verify. Say which ones you could not run.

Finish with a short before/after list, one line per fix ("Before: ... After: ..."), then anything you could not check.

## Classify every wait

Use the response-time limits as a decision table:

| Wait | What the person needs | What to render |
| --- | --- | --- |
| Under 100 ms | Instant confirmation | The result, with no loading indicator at all. |
| 100 ms to 1 s | The flow still holds | Keep the current content, set `aria-busy` on the region, and ignore repeat clicks. |
| 1 s to 10 s | Attention starts to drift | A skeleton in the final layout, or a spinner after 300 ms that stays for at least 500 ms. |
| Over 10 s | The person may leave | Real progress, a description of the current step, a cancel action, and the rest of the UI stays usable. |

## Follow six rules

1. Never flash a spinner. Wait 300 ms before showing one, then keep it visible for at least 500 ms. If work finishes inside the delay, nothing should ever have appeared.
2. Shape skeletons like the content. Reuse the same grid, padding, line heights, avatar sizes, and item count. Render skeleton and content in the same grid cell so the swap moves nothing. If the item count is unknown, use the last count or the page size, and say which you chose. A refresh keeps the current content on screen and never goes back to a skeleton.
3. Hand off instead of swapping. Each line resolves into place with a short blur-to-focus rise, staggered by 40 ms and capped at 240 ms. Freeze the sheen the moment content lands.
4. An error never moves the content. Show it in space that is already there, such as the header row or a line that is always reserved, or in a layer above the content. The height with the error must equal the height without it.
5. Apply optimistic changes in the same frame. Likes, toggles, sends, and renames should show immediately, commit in the background, and roll back gently on failure with one polite message. Only the latest change for a key may roll back.
6. Progress never moves backwards. Targets only increase. The visible fill follows a critically damped spring, and a completed bar holds briefly before collapsing without changing layout.

## Use the runtime

Copy the sibling `loading-states.js` and `loading-states.css` files into the project. Keep one instance of each helper per screen or feature.

```js
import {
  TIMING,
  delayedSpinner,
  createOptimistic,
  createProgress,
  handoffPlan,
} from "./loading-states.js";
import "./loading-states.css";

const spinner = document.querySelector("[data-spinner]");
spinner.hidden = true;
const results = await delayedSpinner(() => fetch("/api/search").then((r) => r.json()), {
  onShow: () => { spinner.hidden = false; },
  onHide: () => { spinner.hidden = true; },
});

const optimistic = createOptimistic({
  announce: (text) => { liveRegion.textContent = text; },
});
const result = await optimistic.run({
  key: "card-42",
  apply: () => { heart.dataset.on = "true"; count.textContent = String(n + 1); },
  commit: () => fetch("/api/likes", { method: "POST" }),
  message: "Could not save that like. Try again.",
});

const bar = createProgress({ onUpdate: (value) => fill.style.setProperty("--knu-progress", value) });
bar.set(0.4);
bar.set(0.25); // ignored: targets never move backwards
await bar.done();
```

For skeletons, render the skeleton and the real content in the same `.knu-skeleton-slot` grid cell. Apply `.knu-bone` to placeholder bars and use `handoffPlan(lines)` for the staggered `.knu-skeleton-handoff` delays. Add `data-landed` to the skeleton when content arrives.

## Accessibility

- Put `aria-busy="true"` on the region while it loads and remove it when the result is shown.
- Skeleton elements are decorative: mark the skeleton wrapper `aria-hidden="true"`.
- A visible spinner is `role="status"` with a label such as "Loading results". Announce nothing for waits under one second.
- Progress uses `role="progressbar"` with `aria-valuemin`, `aria-valuemax`, and `aria-valuenow`. Announce milestones, not every percent.
- Optimistic failures are announced in words, not only with color or motion.

## Reduced motion

Keep every timing rule under `prefers-reduced-motion: reduce`. Remove the motion instead: no sheen, no blur, no pop or deflate, and a spinner that changes opacity instead of spinning. The content still appears and the state still changes.

## Verify

Run `node check-loading-states.mjs ./src --strict`. The checker flags unsized images, raw loading flags that render spinners, blank fallbacks, full-screen loaders, and missing font-display rules.

- Fake latency at 50 ms, 400 ms, and 3 s. At 50 ms no indicator appears; at 400 ms the spinner stays visible for at least 500 ms; at 3 s the skeleton resolves without shifting the layout.
- Measure `getBoundingClientRect().height` of the skeleton and the loaded content at desktop and phone widths. They must match.
- Force the mutation endpoint to fail. Nothing below the message may move. The heart deflates, the count rolls back, and one polite message is announced. Tap twice quickly and fail the first request: the second state must survive.
- Feed progress a lower value and a long silence. It must never step backwards or pass 90% before completion.
