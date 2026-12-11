"use client";
/** @registry name="resolve-entrance" type="ui" title="Resolve Entrance" description="A one-time entrance for the hero object of a page: it comes into focus from a soft, slightly small state, an outline draws itself around it, and one sheen crosses it. Plays on mount, in view or on cue; reduced motion shows the final state." */

/**
 * ResolveEntrance: wrap the one object a page opens on (a card, a badge, a device) and it arrives in three beats:
 *
 * 1. Focus: opacity 0 to 1, scale 0.96 to 1 and a 3px blur to sharp, MOTION.travel on ease out.
 * 2. Outline: an SVG outline around the object draws itself (stroke-dashoffset), MOTION.travel on ease in-out,
 *    starting one fast beat after the focus. It stays once drawn, unless `outline` is off.
 * 3. Sheen: one light band crosses the object from left to right, MOTION.slow on ease in-out, as the outline closes.
 *
 * About 700ms in all, inside MOTION.celebrate: a rare moment, seen once per visit. Nothing replays on a re-render;
 * change `play` from false to true (or the `key`) to play it again. The content is in the DOM and readable from the
 * first render; only its look is held back until it plays, and only when JavaScript runs. Reduced motion: the final
 * state at once, no sheen.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { EASE, MOTION, prefersReducedMotion } from "@/registry/knowns/lib/knowns/motion";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export type ResolveTrigger = "mount" | "view" | "manual";

export interface ResolveEntranceProps {
  children: ReactNode;
  /** When it plays: once mounted, once a third of it is in view (default), or when `play` turns true. */
  trigger?: ResolveTrigger;
  /** With trigger "manual": play when this becomes true. Until then the object is held in its start state. */
  play?: boolean;
  /** Draw an outline around the object. Default true. */
  outline?: boolean;
  /** Gap between the object and the outline, px. Default 10. */
  outlineOffset?: number;
  /** Corner radius of the object, px; the outline adds its offset to it. Default 20. */
  radius?: number;
  /** Run the sheen beat. Default true. */
  sheen?: boolean;
  /** Called once the last beat has landed (at once under reduced motion). */
  onDone?: () => void;
  className?: string;
  /** Class of the outline stroke (colour, width). Default a hairline in the border colour. */
  outlineClassName?: string;
}

/** Start and end of each beat, ms from the start. Exported for the docs table and the tests. */
export const RESOLVE_BEATS = {
  focus: { delay: 0, duration: MOTION.travel },
  outline: { delay: MOTION.fast, duration: MOTION.travel },
  sheen: { delay: MOTION.travel, duration: MOTION.slow },
} as const;

/** When the whole entrance is over. */
export const resolveTotal = () => Math.max(...Object.values(RESOLVE_BEATS).map((b) => b.delay + b.duration));

type Phase = "held" | "playing" | "done";

export function ResolveEntrance({ children, trigger = "view", play, outline = true, outlineOffset = 10, radius = 20, sheen = true, onDone, className, outlineClassName }: ResolveEntranceProps) {
  const root = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const line = useRef<SVGRectElement>(null);
  const band = useRef<HTMLDivElement>(null);
  // "held" is only set on the client, so the server markup is the final state and readable without JavaScript.
  const [phase, setPhase] = useState<Phase>("done");
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });

  useIsoLayoutEffect(() => {
    // Reduced motion, and ?still=1 (the site's still-frame flag for screenshots): the final state at once.
    if (prefersReducedMotion() || new URLSearchParams(window.location.search).get("still") === "1") {
      doneRef.current?.();
      return;
    }
    // On mount, or in view where nothing can observe the view, it plays at once; otherwise it waits.
    const noObserver = trigger === "view" && typeof IntersectionObserver === "undefined";
    setPhase(trigger === "mount" || noObserver ? "playing" : "held");
  }, [trigger]);

  // In view: the observer's callback starts it (a manual entrance starts from `play`, below).
  useEffect(() => {
    if (phase !== "held" || trigger !== "view") return;
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          setPhase("playing");
        }
      },
      { threshold: 0.33 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [trigger, phase]);

  // A manual entrance plays while it is held and `play` is true; the others play from their state.
  const current: Phase = phase === "held" && trigger === "manual" && play ? "playing" : phase;

  // Run the beats once the playing markup is in place.
  useEffect(() => {
    if (current !== "playing") return;
    const anims: Animation[] = [];
    const b = body.current;
    if (b?.animate) {
      anims.push(
        b.animate(
          [
            { opacity: 0, transform: "scale(.96)", filter: "blur(3px)" },
            { opacity: 1, transform: "scale(1)", filter: "blur(0px)" },
          ],
          { duration: RESOLVE_BEATS.focus.duration, delay: RESOLVE_BEATS.focus.delay, easing: EASE.out, fill: "backwards" },
        ),
      );
    }
    const l = line.current;
    if (outline && l?.animate) {
      anims.push(l.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: RESOLVE_BEATS.outline.duration, delay: RESOLVE_BEATS.outline.delay, easing: EASE.inOut, fill: "backwards" }));
    }
    const s = band.current;
    if (sheen && s?.animate) {
      anims.push(
        s.animate(
          [
            { transform: "translateX(-110%)", opacity: 1 },
            { transform: "translateX(260%)", opacity: 1 },
          ],
          { duration: RESOLVE_BEATS.sheen.duration, delay: RESOLVE_BEATS.sheen.delay, easing: EASE.inOut, fill: "both" },
        ),
      );
    }
    const id = window.setTimeout(() => {
      setPhase("done");
      doneRef.current?.();
    }, resolveTotal() + 20);
    return () => {
      window.clearTimeout(id);
      anims.forEach((a) => {
        // A cancelled animation rejects `finished` with AbortError; nobody awaits it here, so swallow that rejection.
        a.finished.catch(() => {});
        a.cancel();
      });
    };
  }, [current, outline, sheen]);

  const held = current === "held";
  const ring = radius + outlineOffset;
  return (
    <div ref={root} data-slot="resolve-entrance" data-phase={current} className={cn("relative isolate", className)} style={{ "--knre-r": `${radius}px` } as CSSProperties}>
      {outline && (
        <svg aria-hidden="true" className="pointer-events-none absolute overflow-visible" style={{ inset: -outlineOffset, width: `calc(100% + ${outlineOffset * 2}px)`, height: `calc(100% + ${outlineOffset * 2}px)` }}>
          <rect
            ref={line}
            x="0"
            y="0"
            width="100%"
            height="100%"
            rx={ring}
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={held ? 1 : 0}
            fill="none"
            vectorEffect="non-scaling-stroke"
            className={cn("stroke-border [stroke-width:1px]", outlineClassName)}
          />
        </svg>
      )}
      <div ref={body} className="relative" style={held ? { opacity: 0, transform: "scale(.96)" } : undefined}>
        {children}
        {sheen && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" style={{ borderRadius: radius }}>
            <div ref={band} className="absolute inset-y-0 left-0 w-2/5 opacity-0 [background:linear-gradient(105deg,transparent_10%,rgb(255_255_255/.38)_50%,transparent_90%)] dark:[background:linear-gradient(105deg,transparent_10%,rgb(255_255_255/.16)_50%,transparent_90%)]" />
          </div>
        )}
      </div>
    </div>
  );
}
