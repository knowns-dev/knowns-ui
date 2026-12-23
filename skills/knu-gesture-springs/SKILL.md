---
name: knu-gesture-springs
description: 1:1 pointer & touch tracking, velocity-carrying spring throw-back, flick projection, rubber-banding, and iOS Safari touch guards. Use when building draggable cards, swipe-to-dismiss toasts, bottom sheets, scrubbers, or touch gestures on mobile web.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Gesture Springs

Direct manipulation feels alive when the element tracks the finger 1:1, resists past bounds with rubber-banding, decides the outcome immediately on release, and carries the hand's velocity straight into an analytic spring.

## 1. 1:1 tracking while the hand is down

Never apply CSS transitions or easing while dragging. Write `transform: translate3d(x, y, 0)` directly to the DOM element inside pointer move handlers (never `setState` on every move frame).

## 2. Rubber-banding past limits

Instead of a hard wall, damp overshoot asymptotically with `tanh`:

```ts
/** Damp overshoot beyond a bound; `limit` sets the soft max displacement (e.g. 48px to 120px). */
export function rubberBand(over: number, limit: number): number {
  if (limit <= 0) return 0;
  return limit * Math.tanh(over / limit);
}
```

## 3. Release velocity from the last 80ms only

Track recent `{ x, t }` samples. On release, compute velocity **only from the last 80ms**. If the hand paused for more than `80ms` before lifting, velocity is `0` (a careful placement is not a flick). Cap velocity (e.g. `+/- 3000 px/s`) so a single jittery touch sample cannot launch the element off screen.

```ts
export const RELEASE_WINDOW_MS = 80;
const MAX_VELOCITY = 3000; // px/s

export function releaseVelocity(samples: { x: number; t: number }[], now: number): number {
  const recent = samples.filter((s) => now - s.t <= RELEASE_WINDOW_MS);
  if (recent.length < 2) return 0;
  const first = recent[0];
  const last = recent[recent.length - 1];
  const dt = (last.t - first.t) / 1000;
  if (dt <= 0.004) return 0;
  const v = (last.x - first.x) / dt;
  return Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, v));
}
```

## 4. The release decides immediately (distance + flick projection)

- Movement under `6px` is a tap, not a drag.
- Commit dismissal/snap if drag distance exceeds the distance threshold (e.g. `70px` for a card or `35%` of sheet height) **OR** a smaller distance (`24px`) paired with speed (`> 600 px/s` = `0.6 px/ms`).
- For multi-detent sheets or carousels, project where it would coast to: `projected = x + v * 0.12`, then snap to the nearest detent.
- Carry `velocity` into a closed-form damped spring (`SPRING.glide`: `stiffness: 380, damping: 34`) so stepping at 60Hz or 120Hz lands identically, and grabbing mid-flight interrupts with zero jolt.

## 5. Speed shows as shape (only while moving)

While dragged fast or flying, subtle stretch keeps volume constant: `scale(1 + s, 1 - 0.6 * s)` with `s <= 0.15`. Return to `scale(1, 1)` at rest. Disable stretch completely under `prefers-reduced-motion: reduce`.

## 6. iOS Safari and touch web guards

- Set `touch-action: pan-y` on horizontal swipe tracks (or `touch-action: none` on 2D handles) so Safari does not hijack gestures into page scroll.
- Capture pointer with `el.setPointerCapture(e.pointerId)` on `pointerdown` and handle BOTH `pointerup` and `pointercancel` (iOS fires `pointercancel` on system edge swipes and notifications).
- Prevent accidental text selection during drag with `select-none`.
- Avoid `position: fixed` inside transformed ancestors on iOS Safari.

## Avoid

- Putting `transition: transform` on an element while the user is actively dragging it.
- Using average velocity across the whole drag instead of the last `80ms`.
- Ignoring `pointercancel`, leaving cards stuck mid-screen on iOS.

## Checklist

- [ ] Dragging tracks 1:1 via direct DOM transform updates, with `rubberBand` past bounds.
- [ ] Release velocity uses only the last `80ms`, zeroes out when paused, and caps extreme spikes.
- [ ] Grabbing mid-flight interrupts smoothly; `pointercancel` settles cleanly.
- [ ] `touch-action` is set appropriately and reduced motion jumps directly to the decided outcome.

> Tip: Connect the Knowns UI MCP server (`https://knowns-ui.com/mcp`) to call `search_components` or `get_skill` for production React components and live motion references.
