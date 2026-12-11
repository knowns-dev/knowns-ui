"use client";
/** @registry part-of="catalog-grid" */

/**
 * Autopilot: make a still catalog demo show its effect by itself, once, when its card comes into view.
 *
 * The catalog cards are links and no longer take input, so a demo that waits for a hover, a click or a typed
 * line is a picture of nothing. An autopilot script is a short list of real input events (see
 * `src/docs/catalog-autopilot.ts`) that plays once per mount, only while the demo is on screen, and never for
 * someone who asked for reduced motion or is saving data. It is a wrapper, not a demo: it owns no visuals.
 *
 *   <Autopilot steps={AUTOPILOT[item.id]}>{preview}</Autopilot>
 *
 * The root carries `data-autopilot="idle" | "playing" | "done"`, so a test or a screenshot can see the state.
 * Nothing runs when the script is empty, when IntersectionObserver is missing, when the caller disables it, when
 * the device asks for calm, or when the root never enters the viewport. The script is opt-in: only a slug with an
 * entry in the map has one, so blocks stay still unless someone writes a script for them on purpose.
 *
 * Budget: no more than four scripts play at once across the page, however many cards are on screen. The rest wait
 * their turn; a card that leaves the viewport or a tab that hides gives its slot back at once. No timers exist while
 * a card is idle or waiting, every timer and listener is cleared on unmount, and the component exposes nothing global.
 */
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";

export type AutoStep =
  | { at: number; click: string }
  /** A real secondary press: pointerdown and mousedown with button 2, then contextmenu at the element's centre. */
  | { at: number; rightClick: string }
  | { at: number; type: string; into: string }
  | { at: number; key: string; on?: string }
  | { at: number; hover?: string; wheel?: number }
  /**
   * End by putting the demo back where it started. Escape and a blur close menus, popovers and dialogs; a string also
   * clicks that selector (a reverse click on the control that resets); `"fresh"` remounts the demo subtree, which
   * restores uncontrolled state, for components with no reset control of their own.
   */
  | { at: number; reset: string | true | "fresh" };

export type AutopilotState = "idle" | "playing" | "done";

export interface AutopilotProps {
  /** The script to play, in order. `at` is milliseconds after the run starts. */
  steps: readonly AutoStep[];
  children?: ReactNode;
  /** Extra class for the root; it adds no box of its own. */
  className?: string;
  /** Set false to leave the demo still, e.g. for a poster card. */
  enabled?: boolean;
  /** How long after the last step before the state reads `done`, so the final transition can land. Default 900. */
  settle?: number;
}

/** Fraction of the element a scripted pointer sits at, so a hover is not always dead centre. */
const HOVER_X = 0.7;
const HOVER_Y = 0.34;

/** At most four scripts play at once, page-wide: each runs its own timers and moves its own card. */
const MAX_PLAYING = 4;
let playingCount = 0;
const waiting: Array<{ run: () => void }> = [];

/** Take one of the four slots, or wait in line. The returned function gives the slot back (or leaves the line). */
function claim(run: () => void): () => void {
  const slot = { run };
  if (playingCount < MAX_PLAYING) {
    playingCount += 1;
    run();
  } else {
    waiting.push(slot);
  }
  let done = false;
  return () => {
    if (done) return;
    done = true;
    const i = waiting.indexOf(slot);
    if (i >= 0) {
      waiting.splice(i, 1);
      return;
    }
    playingCount = Math.max(0, playingCount - 1);
    while (playingCount < MAX_PLAYING && waiting.length) {
      const next = waiting.shift()!;
      playingCount += 1;
      next.run();
    }
  };
}

function centerOf(el: Element) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width * HOVER_X, y: r.top + r.height * HOVER_Y };
}

/** PointerEvent in browsers, MouseEvent in DOMs that lack it (happy-dom ships it, but be safe). */
function pointer(el: Element, type: string, init: MouseEventInit & { pointerType?: string; pointerId?: number; isPrimary?: boolean }) {
  const { x, y } = centerOf(el);
  const base = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, view: window, ...init } as MouseEventInit;
  if (typeof PointerEvent === "function") return new PointerEvent(type, { ...base, pointerType: "mouse", pointerId: 1, isPrimary: true } as PointerEventInit);
  return new MouseEvent(type, base);
}

function mouse(el: Element, type: string, extra: MouseEventInit = {}) {
  const { x, y } = centerOf(el);
  return new MouseEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, view: window, ...extra });
}

function keyEvent(type: "keydown" | "keyup", key: string) {
  return new KeyboardEvent(type, { key, code: key, bubbles: true, cancelable: true, composed: true });
}

/** The setter React listens for, so a value written to a controlled input is not ignored. */
function setFieldValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
}

/** Somewhere the wheel step can actually move: the target or its nearest scrollable ancestor. */
function scrollable(from: Element) {
  let el: Element | null = from;
  while (el) {
    if (el.scrollHeight > el.clientHeight + 1 && el.clientHeight > 0) return el as HTMLElement;
    el = el.parentElement;
  }
  return null;
}

export function Autopilot({ steps, children, className, enabled = true, settle = 900 }: AutopilotProps) {
  const root = useRef<HTMLDivElement>(null);
  // Bumped by a `reset: "fresh"` step: a new key remounts the demo subtree, back to its first render.
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    const el = root.current;
    if (!el || !enabled || steps.length === 0) return;
    if (typeof window === "undefined" || typeof IntersectionObserver !== "function") return;

    // Calm devices get nothing at all: not a shorter run, no run.
    const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (media?.matches || connection?.saveData) return;

    let started = false;
    let armed = false;
    let finished = false;
    let release: (() => void) | null = null;
    const timers = new Set<ReturnType<typeof setTimeout>>();

    const state = (next: AutopilotState) => {
      if (root.current) root.current.dataset.autopilot = next;
    };

    const later = (ms: number, fn: () => void) => {
      const id = setTimeout(() => {
        timers.delete(id);
        if (finished) return;
        fn();
      }, ms);
      timers.add(id);
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      started = false;
      for (const id of timers) clearTimeout(id);
      timers.clear();
      const give = release;
      release = null;
      if (give) give();
      state("done");
    };

    const dispatchClick = (target: Element) => {
      // The full press a real pointer makes, so pointerdown-driven demos and click-driven ones both answer.
      target.dispatchEvent(pointer(target, "pointerdown", { button: 0, buttons: 1 }));
      target.dispatchEvent(mouse(target, "mousedown", { button: 0, buttons: 1 }));
      target.dispatchEvent(pointer(target, "pointerup", { button: 0, buttons: 0 }));
      target.dispatchEvent(mouse(target, "mouseup", { button: 0, buttons: 0 }));
      target.dispatchEvent(mouse(target, "click", { button: 0, detail: 1 }));
    };

    const dispatchType = (target: Element, value: string) => {
      if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) return;
      const last = value.slice(-1);
      // A person reaches the field and starts typing: focus, the last key, the value, change, keyup.
      if (typeof target.focus === "function") target.focus({ preventScroll: true });
      target.dispatchEvent(keyEvent("keydown", last));
      setFieldValue(target, value);
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        try {
          target.setSelectionRange(value.length, value.length);
        } catch {
          // Some input types (email, number) have no selection API; the value is what matters.
        }
      }
      const input = typeof InputEvent === "function" ? new InputEvent("input", { bubbles: true, composed: true, inputType: "insertText", data: value }) : new Event("input", { bubbles: true, composed: true });
      target.dispatchEvent(input);
      target.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
      target.dispatchEvent(keyEvent("keyup", last));
    };

    const dispatchKey = (target: Element, key: string) => {
      if (target instanceof HTMLElement && typeof target.focus === "function") target.focus({ preventScroll: true });
      target.dispatchEvent(keyEvent("keydown", key));
      target.dispatchEvent(keyEvent("keyup", key));
    };

    const dispatchRightClick = (target: Element) => {
      const { x, y } = centerOf(target);
      const init = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 2, buttons: 2, view: window };
      if (typeof PointerEvent === "function") {
        target.dispatchEvent(new PointerEvent("pointerdown", { ...init, pointerType: "mouse", pointerId: 1, isPrimary: true, buttons: 2 } as PointerEventInit));
      } else {
        target.dispatchEvent(new MouseEvent("pointerdown", init));
      }
      target.dispatchEvent(new MouseEvent("mousedown", init));
      // The menu that opens on a region listens for this, not for click, and places itself at the pointer.
      target.dispatchEvent(new MouseEvent("contextmenu", init));
    };

    const dispatchHover = (target: Element) => {
      target.dispatchEvent(pointer(target, "pointerover", {}));
      target.dispatchEvent(pointer(target, "pointerenter", { bubbles: false }));
      target.dispatchEvent(mouse(target, "mouseover"));
      target.dispatchEvent(mouse(target, "mouseenter", { bubbles: false }));
      target.dispatchEvent(pointer(target, "pointermove", {}));
      target.dispatchEvent(mouse(target, "mousemove"));
    };

    const dispatchWheel = (target: Element, delta: number) => {
      const host = scrollable(target);
      target.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, composed: true, deltaY: delta, view: window }));
      if (!host) return;
      // A synthetic wheel does not scroll by itself, so do the one thing a wheel does here and let the demo's
      // own scroll handler read it.
      host.scrollTop = Math.max(0, Math.min(host.scrollHeight - host.clientHeight, host.scrollTop + delta));
      host.dispatchEvent(new Event("scroll", { bubbles: false }));
    };

    const play = (step: AutoStep) => {
      if ("reset" in step) {
        const active = document.activeElement;
        if (active instanceof HTMLElement) active.blur();
        // Escape first: a menu or dialog listens for it, and it leaves nothing open when the run is over.
        const keyTarget = active instanceof HTMLElement && active !== document.body ? active : document.body;
        keyTarget.dispatchEvent(keyEvent("keydown", "Escape"));
        keyTarget.dispatchEvent(keyEvent("keyup", "Escape"));
        if (typeof step.reset === "string" && step.reset !== "fresh") {
          const target = el.querySelector(step.reset);
          if (target) dispatchClick(target);
        }
        // Nothing in the demo has a reset control: a remount is the only honest way back to the initial state.
        if (step.reset === "fresh") setGeneration((g) => g + 1);
        return;
      }
      if ("rightClick" in step) {
        const target = el.querySelector(step.rightClick);
        if (!target) return;
        dispatchRightClick(target);
        return;
      }
      if ("click" in step) {
        const target = el.querySelector(step.click);
        // A selector that no longer matches (markup changed, a menu did not open) skips this step, never throws.
        if (!target) return;
        dispatchClick(target);
        return;
      }
      if ("type" in step) {
        const target = el.querySelector(step.into);
        if (!target) return;
        dispatchType(target, step.type);
        return;
      }
      if ("key" in step) {
        const target = step.on ? el.querySelector(step.on) : document.activeElement instanceof Element && el.contains(document.activeElement) ? document.activeElement : el;
        if (!target) return;
        dispatchKey(target, step.key);
        return;
      }
      // A hover and a wheel can share a step: move the pointer to the frame, then turn the wheel over it.
      const target = step.hover ? el.querySelector(step.hover) : el;
      if (!target) return;
      if (step.hover) dispatchHover(target);
      if (typeof step.wheel === "number") dispatchWheel(target, step.wheel);
    };

    const run = () => {
      if (finished) return;
      state("playing");
      const ordered = [...steps].sort((a, b) => a.at - b.at);
      let last = 0;
      for (const step of ordered) {
        last = Math.max(last, step.at);
        later(step.at, () => play(step));
      }
      later(last + Math.max(0, settle), finish);
    };

    const start = () => {
      if (started || finished) return;
      started = true;
      // Over budget: wait in line with no timers, and start when one of the four finishes or leaves.
      release = claim(run);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            armed = true;
            start();
          } else if (armed) {
            // Gone before it finished, or gone before it even got a slot: give the slot back and end its one run.
            finish();
          }
        }
      },
      // A little below the fold: a card starts as it is properly on screen, not as its top edge appears.
      { threshold: 0.35, rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(el);

    const onVisibility = () => {
      if (document.visibilityState === "hidden" && armed) finish();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      finished = true;
      for (const id of timers) clearTimeout(id);
      timers.clear();
      const give = release;
      release = null;
      if (give) give();
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
    // `steps` is data, not a rendered value: a new array identity must not restart a run that already finished.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, settle]);

  return (
    <div ref={root} data-autopilot="idle" className={className}>
      <Fragment key={generation}>{children}</Fragment>
    </div>
  );
}
