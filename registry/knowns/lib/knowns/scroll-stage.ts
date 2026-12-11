/** @registry name="scroll-stage" type="lib" title="Scroll stage" description="useScrollStage maps the scroll through a section to a progress from 0 to 1 and hands it to a render function that writes transforms and opacity. One animation frame loop per scroll source, offscreen stages skipped, all reads before all writes, beats as eased progress windows on the motion tokens, a scroll container or an outside scroll source, and the final state at once under reduced motion." */
/**
 * useScrollStage(ref, render, options): scroll-driven motion without a scroll library.
 *
 * - One loop per scroll source (the window, a scroll container, or a `subscribe` function), shared by every stage on it.
 *   A scroll or resize schedules one animation frame; in that frame every visible stage is measured first, then every
 *   stage whose progress moved is rendered, so a page of stages never interleaves reads and writes.
 * - A stage off screen (IntersectionObserver, a quarter of a view of margin) is not measured. When it leaves, it gets one
 *   last frame so a fast fling still lands it on 0 or 1.
 * - `render(progress, info)` writes styles straight to elements (transform, opacity, a CSS variable). It is not a React
 *   state update; for discrete steps use `useScrollStep`, which re-renders only when the step index changes.
 * - Reduced motion: `render(1, { reduced: true })` once, with no listener. A pinned stage should also unpin and stack its
 *   beats (read `useReducedScroll()` for the layout switch).
 * - `subscribe`: a buyer who already runs a smooth-scroll library passes its scroll event (`(fn) => lenis.on("scroll", fn)`
 *   returning the unsubscribe). Pass a stable function. We never change the page’s own scrolling.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { progressMoved, scrollDeltaTo, stageProgress, stepIndex, type StageMode } from "./scroll-stage-utils";

export { SCROLL_EASE, beat, bezierEase, mix, scrollDeltaTo, stageProgress, stepIndex } from "./scroll-stage-utils";
export type { Ease, StageMode } from "./scroll-stage-utils";

export interface ScrollStageInfo {
  /** True when the visitor asked for reduced motion: render the final state. */
  reduced: boolean;
  /** The stage element. */
  el: HTMLElement;
}

export type ScrollRender = (progress: number, info: ScrollStageInfo) => void;

export interface ScrollStageOptions {
  /** The scroll container, when the stage scrolls inside one (a docs frame, a preview pane). Default: the window. */
  root?: RefObject<HTMLElement | null>;
  /** An outside scroll source: called with a listener, returns the unsubscribe. Use for a smooth-scroll library. */
  subscribe?: (onScroll: () => void) => () => void;
  /** "pin" (default): a tall track with a sticky child. "pass": an element passing through the view. */
  mode?: StageMode;
  /** Pause the stage (no measuring, no render). */
  disabled?: boolean;
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const reducedQuery = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Whether the visitor asked for reduced motion; false on the server and on the first render, true after mount when set. */
export function useReducedScroll(): boolean {
  const [reduced, setReduced] = useState(false);
  useIsoLayoutEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return reduced;
}

interface Stage {
  el: HTMLElement;
  render: () => ScrollRender;
  mode: StageMode;
  visible: boolean;
  /** Measured this frame. */
  top: number;
  height: number;
  last?: number;
  /** Needs a frame even if off screen (it just left, or just mounted). */
  dirty: boolean;
}

interface Loop {
  stages: Set<Stage>;
  schedule: () => void;
  observe: (s: Stage) => void;
  unobserve: (s: Stage) => void;
  release: () => void;
}

const loops = new Map<unknown, Loop>();

/** The loop of one scroll source, created on first use and torn down when its last stage leaves. */
function loopFor(key: unknown, rootEl: HTMLElement | null, subscribe: ScrollStageOptions["subscribe"]): Loop {
  const found = loops.get(key);
  if (found) return found;
  const stages = new Set<Stage>();
  let raf = 0;
  const frame = () => {
    raf = 0;
    const view = rootEl ? rootEl.clientHeight : window.innerHeight;
    const rootTop = rootEl ? rootEl.getBoundingClientRect().top : 0;
    const work: Stage[] = [];
    // Read everything first.
    for (const s of stages) {
      if (!s.visible && !s.dirty) continue;
      const r = s.el.getBoundingClientRect();
      s.top = r.top - rootTop;
      s.height = r.height;
      work.push(s);
    }
    // Then write.
    for (const s of work) {
      s.dirty = false;
      const p = stageProgress(s.top, s.height, view, s.mode);
      if (!progressMoved(s.last, p)) continue;
      s.last = p;
      s.render()(p, { reduced: false, el: s.el });
    }
  };
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const io =
    typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver(
          (entries) => {
            for (const e of entries) {
              for (const s of stages) {
                if (s.el !== e.target) continue;
                if (s.visible && !e.isIntersecting) s.dirty = true; // one last frame on the way out
                s.visible = e.isIntersecting;
              }
            }
            schedule();
          },
          { root: rootEl, rootMargin: "25% 0px 25% 0px" },
        );
  const target: HTMLElement | Window = rootEl ?? window;
  const unsub = subscribe ? subscribe(schedule) : (target.addEventListener("scroll", schedule, { passive: true }), () => target.removeEventListener("scroll", schedule));
  window.addEventListener("resize", schedule, { passive: true });
  const loop: Loop = {
    stages,
    schedule,
    observe: (s) => {
      stages.add(s);
      if (io) io.observe(s.el);
      else s.visible = true;
      schedule();
    },
    unobserve: (s) => {
      stages.delete(s);
      io?.unobserve(s.el);
      if (!stages.size) loop.release();
    },
    release: () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      io?.disconnect();
      unsub();
      window.removeEventListener("resize", schedule);
      loops.delete(key);
    },
  };
  loops.set(key, loop);
  return loop;
}

/**
 * Drive `render` from the scroll through `ref`'s element. The render function may change between renders; the latest
 * one is used. Nothing runs on the server; on mount the stage renders once at its current progress (no entrance).
 */
export function useScrollStage<T extends HTMLElement>(ref: RefObject<T | null>, render: ScrollRender, options: ScrollStageOptions = {}): void {
  const { root, subscribe, mode = "pin", disabled = false } = options;
  const latest = useRef(render);
  // Keep the newest render function without restarting the loop. Layout effects run in order, so this lands before the
  // stage’s own effect below on mount, and before any frame the loop draws after an update.
  useIsoLayoutEffect(() => {
    latest.current = render;
  });
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el || disabled) return;
    if (reducedQuery()) {
      latest.current(1, { reduced: true, el });
      return;
    }
    const rootEl = root?.current ?? null;
    const loop = loopFor(subscribe ?? rootEl ?? window, rootEl, subscribe);
    const stage: Stage = { el, render: () => latest.current, mode, visible: false, top: 0, height: 0, dirty: true };
    loop.observe(stage);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => ((stage.dirty = true), loop.schedule()));
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      loop.unobserve(stage);
    };
  }, [ref, root, subscribe, mode, disabled]);
}

/**
 * A discrete step from the scroll: which of `steps` (a count, or a list of progress thresholds) the stage is on. The
 * component re-renders only when the index changes. Under reduced motion it is the last step.
 */
export function useScrollStep<T extends HTMLElement>(ref: RefObject<T | null>, steps: number | readonly number[], options: ScrollStageOptions = {}): number {
  const [index, setIndex] = useState(0);
  // The last index set, so a scroll inside the same step never even schedules a render.
  const last = useRef(0);
  const key = typeof steps === "number" ? String(steps) : steps.join(",");
  const onProgress = useCallback<ScrollRender>(
    (p) => {
      const n = stepIndex(p, typeof steps === "number" ? steps : key ? key.split(",").map(Number) : []);
      if (n === last.current) return;
      last.current = n;
      setIndex(n);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for the thresholds
    [key],
  );
  useScrollStage(ref, onProgress, options);
  return index;
}

/**
 * Scroll so the pinned stage `el` sits at `progress` (0..1): for a scrub handle, a marker that jumps to its moment, or
 * a keyboard step. Scrolls `root` when given, else the window. "smooth" is turned into "auto" under reduced motion.
 */
export function scrollStageTo(el: HTMLElement | null, progress: number, options: { root?: HTMLElement | null; behavior?: ScrollBehavior } = {}): void {
  if (!el || typeof window === "undefined") return;
  const root = options.root ?? null;
  const view = root ? root.clientHeight : window.innerHeight;
  const rootTop = root ? root.getBoundingClientRect().top : 0;
  const r = el.getBoundingClientRect();
  const delta = scrollDeltaTo(progress, r.top - rootTop, r.height, view);
  const behavior = options.behavior === "smooth" && reducedQuery() ? "auto" : (options.behavior ?? "auto");
  (root ?? window).scrollBy({ top: delta, behavior });
}
