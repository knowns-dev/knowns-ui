"use client";
/** @registry name="toast" type="ui" title="Toast" description="Notifications with ToastProvider and useToast(): a stack that spreads out on hover or focus, and a swipe to dismiss." */

import { createContext, useCallback, useContext, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { MOTION, decideRelease, releaseVelocity, throwDuration } from "@/registry/knowns/lib/knowns/motion-utils";
import { prefersReducedMotion } from "@/registry/knowns/lib/knowns/motion";
import { stackLayout } from "./toast-utils";
import { FLOAT_SURFACE } from "./use-floating";
import { cn } from "@/registry/knowns/lib/knowns/utils";

export type ToastTone = "neutral" | "success" | "warning" | "danger";
export interface ToastOptions {
  title: ReactNode;
  description?: ReactNode;
  tone?: ToastTone;
  /** e.g. { label: "Undo", onClick } */
  action?: { label: string; onClick: () => void };
  /** ms before it hides; hovering pauses. Default 4500. */
  duration?: number;
}
type Item = ToastOptions & { id: number; closing?: boolean };

const ToastCtx = createContext<((t: ToastOptions) => void) | null>(null);

/** `const toast = useToast(); toast({ title: "Saved" })`. Needs a <ToastProvider> above. */
export function useToast() {
  const t = useContext(ToastCtx);
  if (!t) throw new Error("useToast needs a <ToastProvider>");
  return t;
}

const DOT: Record<ToastTone, string> = {
  neutral: "bg-muted-foreground",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-red-500",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const seq = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  // Heights of the toasts, measured, for the stack; and whether the stack is spread out (hover or focus inside).
  const [heights, setHeights] = useState<Record<number, number>>({});
  const [expanded, setExpanded] = useState(false);
  // The toast being dragged sideways, and how far; `thrown` carries the exit of a swipe that committed.
  const [drag, setDrag] = useState<{ id: number; dx: number } | null>(null);
  const [thrown, setThrown] = useState<Record<number, { x: number; ms: number }>>({});
  const gesture = useRef<{ id: number; x0: number; y0: number; on: boolean; samples: { x: number; t: number }[]; width: number } | null>(null);
  const observer = useRef<ResizeObserver | null>(null);

  // Removing plays the exit first (the enter in reverse: it goes back down, or off to the side after a swipe), then
  // drops the item.
  const remove = useCallback((id: number, ms: number = MOTION.fast) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, closing: true } : x)));
    const drop = <T,>(o: Record<number, T>) => {
      const rest = { ...o };
      delete rest[id];
      return rest;
    };
    setTimeout(() => {
      setItems((xs) => xs.filter((x) => x.id !== id));
      setThrown(drop);
      setHeights(drop);
    }, ms + 20);
  }, []);
  const arm = useCallback((id: number, ms: number) => timers.current.set(id, setTimeout(() => remove(id), ms)), [remove]);

  const toast = useCallback(
    (t: ToastOptions) => {
      const id = ++seq.current;
      setItems((xs) => [...xs.slice(-3), { ...t, id }]);
      arm(id, t.duration ?? 4500);
    },
    [arm],
  );

  const measure = useCallback((id: number, el: HTMLLIElement | null) => {
    if (!el) return;
    if (!observer.current && typeof ResizeObserver !== "undefined")
      observer.current = new ResizeObserver((entries) => {
        const next: Record<number, number> = {};
        for (const e of entries) next[Number((e.target as HTMLElement).dataset.toast)] = (e.target.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0;
        setHeights((h) => ({ ...h, ...next }));
      });
    observer.current?.observe(el);
    const h = (el.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0;
    setHeights((hs) => (hs[id] === h ? hs : { ...hs, [id]: h }));
  }, []);
  useEffect(() => () => observer.current?.disconnect(), []);

  // Sideways drag on a toast: it follows the hand, and the release decides (far enough, or a shorter throw).
  const onPointerDown = (id: number) => (e: PointerEvent<HTMLLIElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    gesture.current = { id, x0: e.clientX, y0: e.clientY, on: false, samples: [{ x: e.clientX, t: e.timeStamp }], width: e.currentTarget.offsetWidth };
  };
  const onPointerMove = (e: PointerEvent<HTMLLIElement>) => {
    const g = gesture.current;
    if (!g) return;
    const dx = e.clientX - g.x0;
    if (!g.on) {
      if (Math.abs(dx) < 6 && Math.abs(e.clientY - g.y0) < 6) return;
      if (Math.abs(dx) < Math.abs(e.clientY - g.y0)) return void (gesture.current = null);
      g.on = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      clearTimeout(timers.current.get(g.id));
    }
    g.samples = [...g.samples.slice(-8), { x: e.clientX, t: e.timeStamp }];
    setDrag({ id: g.id, dx });
  };
  const onPointerUp = (e: PointerEvent<HTMLLIElement>) => {
    const g = gesture.current;
    gesture.current = null;
    if (!g?.on) return;
    const dx = e.clientX - g.x0;
    const v = releaseVelocity([...g.samples, { x: e.clientX, t: e.timeStamp }], e.timeStamp);
    const dir = decideRelease({ offset: dx, velocity: v, size: g.width });
    setDrag(null);
    if (dir === 0) return void arm(g.id, 2000);
    // Off to the side it was thrown, at the speed it was thrown.
    const x = dir * (g.width + 32);
    const ms = prefersReducedMotion() ? 0 : throwDuration(x - dx, v);
    setThrown((t) => ({ ...t, [g.id]: { x, ms } }));
    remove(g.id, ms);
  };

  // Newest first. A closing toast keeps its place while it fades; the stack closes up once it is gone.
  const live = [...items].reverse();
  const { poses, height } = stackLayout(
    live.map((t) => heights[t.id] ?? 0),
    expanded || drag !== null,
  );
  const poseOf = new Map(live.map((t, k) => [t.id, poses[k]!]));

  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <ol
        aria-live="polite"
        onPointerLeave={() => setExpanded(false)}
        onFocus={() => setExpanded(true)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setExpanded(false)}
        style={{ height }}
        className={cn(
          // The list only holds the hit area for the spread stack; the toasts move, it just takes their height.
          "fixed bottom-4 right-4 z-[100] w-[min(360px,calc(100vw-2rem))]",
          expanded ? "pointer-events-auto" : "pointer-events-none",
        )}
      >
        {items.map((t) => {
          const k = live.findIndex((x) => x.id === t.id);
          const pose = poseOf.get(t.id) ?? { y: 0, scale: 1, opacity: 0, clip: 0 };
          const dx = drag?.id === t.id ? drag.dx : (thrown[t.id]?.x ?? 0);
          const throwMs = thrown[t.id]?.ms;
          return (
            <li
              key={t.id}
              ref={(el) => measure(t.id, el)}
              data-toast={t.id}
              data-state={t.closing && !thrown[t.id] ? "closed" : "open"}
              data-dragging={drag?.id === t.id || undefined}
              onPointerEnter={() => {
                clearTimeout(timers.current.get(t.id));
                setExpanded(true);
              }}
              onPointerLeave={() => !gesture.current && arm(t.id, 2000)}
              onPointerDown={onPointerDown(t.id)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              style={{
                transform: `translate3d(${dx}px, ${-pose.y}px, 0) scale(${pose.scale})`,
                opacity: thrown[t.id] || t.closing ? 0 : pose.opacity,
                // Clip only the bottom (what would hang below the front); the sides and top leave room for the shadow.
                clipPath: `inset(-32px -32px ${pose.clip > 0 ? pose.clip : -32}px -32px)`,
                zIndex: 10 - k,
                // A throw carries the hand's speed, so it leaves on ease-out (a spring from rest would start slow).
                transitionDuration: throwMs !== undefined ? `${throwMs}ms` : undefined,
                transitionTimingFunction: throwMs !== undefined ? "var(--kn-ease-out)" : undefined,
              }}
              className={cn(
                // Stack moves (a new toast pushing the others back, the spread on hover) and the enter from below ride
                // the glide spring, so a hover that leaves mid-spread turns back without a jump; the exit falls the way
                // it came on the short ease-out; the drag follows the hand with no transition.
                "pointer-events-auto absolute inset-x-0 bottom-0 origin-top touch-pan-y transition-[opacity,translate,transform,clip-path] duration-(--kn-dur-glide) ease-(--kn-ease-glide) select-none",
                "starting:translate-y-4 starting:opacity-0 data-[state=closed]:pointer-events-none data-[state=closed]:translate-y-1 data-[state=closed]:duration-(--kn-dur-fast) data-[state=closed]:ease-(--kn-ease-out) data-[dragging]:transition-none motion-reduce:transition-none",
                FLOAT_SURFACE,
              )}
            >
              <div className="flex items-start gap-3 px-3 py-3">
                <span aria-hidden="true" className={cn("mt-1.5 size-1.5 flex-none rounded-full", DOT[t.tone ?? "neutral"])} />
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{t.title}</div>
                  {t.description && <div className="mt-0.5 text-muted-foreground">{t.description}</div>}
                </div>
                {t.action && (
                  <button
                    type="button"
                    onClick={() => {
                      t.action!.onClick();
                      remove(t.id);
                    }}
                    className="flex-none rounded-md px-2 py-0.5 text-[12.5px] font-medium text-foreground hover:bg-muted focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {t.action.label}
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Dismiss"
                  onClick={() => remove(t.id)}
                  className="-mr-1 grid size-5 flex-none place-items-center rounded text-muted-foreground hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <svg viewBox="0 0 16 16" className="size-3">
                    <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </ToastCtx.Provider>
  );
}
