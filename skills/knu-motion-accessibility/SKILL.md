---
name: knu-motion-accessibility
description: prefers-reduced-motion, interruptibility, zero first-render mount noise, and focus-safe transitions. Use when building accessible animations, reduced-motion fallbacks, mount-safe React components, or keyboard-navigable overlays.
version: 1.0.0
metadata:
  updatedAt: "2026-12-22"
---

# Motion Accessibility

Accessible motion means the interface is immediately usable at frame 0, never surprises the user on page load, stays interruptible mid-flight, and turns off movement cleanly when `prefers-reduced-motion: reduce` is active.

## 1. Zero first-render animation

Initial mount, SSR hydration, and re-renders with an unchanged value must play nothing. Animate only real state changes after mount.

```tsx
import { useState } from "react";

/** Returns 0 on first render, incrementing only when `value` actually changes. */
export function useChangeCount(value: unknown): number {
  const [state, setState] = useState({ value, count: 0 });
  if (state.value !== value) {
    const next = { value, count: state.count + 1 };
    setState(next);
    return next.count;
  }
  return state.count;
}
```

- Track previous values in state adjusted during render (not refs read during render and not `useEffect` + `setState`) so SSR markup and first client paint match byte for byte.
- Never hide server-rendered content behind `opacity: 0` waiting for hydration to fade it in.
- If using an animation library's presence wrapper, always pass `initial={false}`.

## 2. prefers-reduced-motion removes motion, never replaces it

Do not swap a slide for a slower bounce. Under `prefers-reduced-motion: reduce`, every transition and keyframe finishes instantaneously while the final visual state remains identical.

```css
@media (prefers-reduced-motion: reduce) {
  [class*="kn-"],
  [class*="kn-"]::before,
  [class*="kn-"]::after,
  [data-kn-m],
  [data-kn-m] * {
    animation-duration: 0.01ms !important;
    animation-delay: 0ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    transition-delay: 0ms !important;
  }
}
```

In JavaScript (WAAPI, springs, `requestAnimationFrame` counters), guard every animation start:

```ts
export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
```

When `prefersReducedMotion()` is `true`, snap springs straight to `target`, skip exit timers (`0ms`), and disable blur, stretch, and squash effects.

## 3. State is true at frame 0 (never block input)

- Apply the new ARIA state (`aria-expanded`, `aria-checked`, `aria-pressed`) and commit application state immediately on click or keypress. The animation only catches up visually.
- Never disable buttons or swallow pointer/keyboard events while an exit or collapse finishes.
- Keep `aria-live` regions intact; never rely on a visual flash or shake as the sole error or status signal.

## 4. Input-aware opens (keyboard vs pointer)

A menu, dropdown, or popover opened by the **keyboard** should only fade (`opacity`, `120ms`) with zero scale or travel so keyboard users are not slowed down. The same panel opened by a **pointer** may grow subtly from its trigger (`scale(0.96)` + `4px`).

```ts
export type OpenVia = "pointer" | "key";

export function openedBy(e: { detail?: number; type?: string }): OpenVia {
  if (e.type?.startsWith("key") || e.detail === 0) return "key";
  return "pointer";
}
```

## 5. Interruptibility and focus safety

- Closing a dialog or drawer mid-open must reverse smoothly from its current rendered value without snapping to `100%` first.
- Move focus to the opened surface immediately (never inside a `setTimeout` waiting for a transition end), and restore focus to the trigger when dismissed.
- Mark exiting list rows `aria-hidden="true"` and `pointer-events: none` so screen readers and clicks never hit a row that is collapsing out.

## Avoid

- Animations that play on mount, SSR hydration, or polling refreshes with identical data.
- `setTimeout` delays before updating state or moving keyboard focus.
- Removing focus rings during transitions or hiding `aria-live` text behind `display: none` too early.

## Checklist

- [ ] First render and unchanged re-renders play zero animations.
- [ ] Both CSS (`@media (prefers-reduced-motion: reduce)`) and JS paths snap cleanly to the final state.
- [ ] Keyboard-opened overlays fade only; focus moves and restores without waiting for timers.
- [ ] Exiting elements are `aria-hidden` and `pointer-events: none`, and rapid toggling interrupts cleanly.

> Tip: Connect the Knowns UI MCP server (`https://knowns-ui.com/mcp`) to call `search_components` or `get_skill` for production React components and live motion references.
