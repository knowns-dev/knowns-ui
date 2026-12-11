"use client";
/** @registry name="inline-object-headline" type="block" title="Inline object headline" description="A display headline with small objects set between its words (photos, glyph tiles, avatars) that pop in once the line is in view, and an optional end word that swaps together with its object. Objects can be buttons the visitor toggles. The heading reads as plain text." */

/**
 * InlineObjectHeadline: a headline made of `parts`. A string is words; an object part is a small thing set in the
 * line at the height of the type (a generated photo, a glyph tile, an avatar). Objects take their space from the
 * first render, so the line never moves when they appear.
 *
 * - Pop: when the headline comes into view, its objects pop in one after another from the first (stagger, 240ms in
 *   all), each from 0.8 and a small turn on the pop spring. Rare (once per visit), so it may delight. Server markup
 *   and reduced motion show them in place.
 * - Swap: `swap` adds an end slot whose word changes together with its object (the old pair lifts away, the new
 *   one rises in). Controlled with `value` and `onValueChange`, or it steps by itself every `interval` ms while in
 *   view; a section above can set it. The slot keeps the widest pair's width, so the line does not jump.
 * - Press: an object with `onPress` is a toggle button (aria-pressed) named by its `label`; `pressed` dims the
 *   others. Objects without it are decoration and hidden from assistive tech.
 *
 * Screen readers hear the words, the toggles by name, and every swap word as a list ("risotto, curry or ramen").
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { EASE, MOTION, stagger } from "@/registry/knowns/lib/knowns/motion";
import { useInView, useLive, useReducedMotion } from "../../illustrations/use-in-view";

export interface HeadlineObject {
  /** The thing itself: an <img>, an SVG, an avatar. It fills a square box at the object size. */
  node: ReactNode;
  /** Its name. Required when it can be pressed; otherwise only used in docs. */
  label?: string;
  /** Box shape. Default "tile" (rounded square); "round" for faces; "bare" for cut-out art with no box. */
  shape?: "tile" | "round" | "bare";
  /** A small turn in degrees, to feel placed by hand. Default 0. */
  tilt?: number;
  /** Makes the object a toggle button. */
  onPress?: () => void;
  /** Toggle state when it can be pressed. */
  pressed?: boolean;
}

export type HeadlinePart = string | HeadlineObject;

export interface HeadlineSwapItem {
  word: string;
  object?: ReactNode;
}

export interface InlineObjectHeadlineProps {
  parts: HeadlinePart[];
  /** An end slot whose word swaps with its object. */
  swap?: {
    items: HeadlineSwapItem[];
    /** Controlled index. */
    value?: number;
    onValueChange?: (index: number) => void;
    /** Ms between steps when uncontrolled. Default 2400. 0 holds. */
    interval?: number;
    /** Class of the swap word, for an accent colour. */
    className?: string;
  };
  /** Heading level. Default "h1". */
  as?: "h1" | "h2" | "h3" | "p";
  /** Object size relative to the type. Default "0.86em". */
  objectSize?: string;
  /** Play the pop when in view (default) or never (objects shown from the start). */
  pop?: boolean;
  className?: string;
}

/** The pop spring, its settle time and curve together. */
const POP = { ms: MOTION.pop, ease: EASE.pop } as const;

const POP_CSS = `
@keyframes knoh-pop { from { opacity: 0; transform: scale(.8) rotate(calc(var(--knoh-tilt, 0deg) - 8deg)); } }
[data-knoh-pop="on"] [data-knoh-obj] { animation: knoh-pop var(--kn-dur-pop, ${POP.ms}ms) var(--kn-ease-pop, ${POP.ease}) both; }
@media (prefers-reduced-motion: reduce) { [data-knoh-pop="on"] [data-knoh-obj] { animation: none; } }
`;

function ObjectBox({ obj, size, delay, dim }: { obj: HeadlineObject; size: string; delay?: number; dim: boolean }) {
  const shape = obj.shape ?? "tile";
  const box = cn(
    "relative inline-grid flex-none place-items-center overflow-hidden align-[-0.12em] [&>img]:size-full [&>img]:object-cover [&>img]:transition-transform [&>img]:duration-(--kn-dur) [&>img]:ease-(--kn-ease-out) [&>svg]:size-[62%]",
    shape === "tile" && "rounded-[0.22em] bg-muted shadow-[0_0.04em_0.12em_rgb(0_0_0/.12)]",
    shape === "round" && "rounded-full bg-muted",
    shape === "bare" && "overflow-visible [&>img]:object-contain",
  );
  const style = { width: size, height: size, "--knoh-tilt": `${obj.tilt ?? 0}deg`, transform: obj.tilt ? `rotate(${obj.tilt}deg)` : undefined, animationDelay: delay ? `${delay}ms` : undefined } as CSSProperties;
  if (obj.onPress) {
    return (
      <button
        type="button"
        data-knoh-obj=""
        aria-label={obj.label}
        aria-pressed={Boolean(obj.pressed)}
        onClick={obj.onPress}
        style={style}
        className={cn(
          box,
          "mx-[0.12em] cursor-pointer transition-[opacity,filter,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.94]",
          // Not picked (while others are): an empty dashed slot with the thing a little smaller inside it, in full colour.
          dim && !obj.pressed && "bg-transparent shadow-none outline-[0.03em] -outline-offset-[0.03em] outline-current/25 outline-dashed [&>img]:scale-[.78] [&>svg]:scale-[.78]",
          focusRing,
        )}
      >
        {obj.node}
        {obj.pressed && <span aria-hidden="true" className="absolute right-[0.06em] bottom-[0.06em] size-[0.18em] rounded-full bg-[var(--kn-accent,var(--primary))] ring-[0.03em] ring-background" />}
        {dim && !obj.pressed && (
          <span aria-hidden="true" className="absolute right-[0.05em] bottom-[0.05em] grid size-[0.2em] place-items-center rounded-full bg-background text-current/60 shadow-[0_0_0_0.02em_currentColor]">
            <svg viewBox="0 0 10 10" className="size-[60%]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M5 2v6M2 5h6" />
            </svg>
          </span>
        )}
      </button>
    );
  }
  return (
    <span data-knoh-obj="" aria-hidden="true" style={style} className={cn(box, "mx-[0.12em]")}>
      {obj.node}
    </span>
  );
}

/** "risotto, curry or ramen". */
const listOf = (words: string[]) => {
  try {
    return new Intl.ListFormat("en", { type: "disjunction" }).format(words);
  } catch {
    return words.join(", ");
  }
};

function SwapSlot({ swap, size }: { swap: NonNullable<InlineObjectHeadlineProps["swap"]>; size: string }) {
  const root = useRef<HTMLSpanElement>(null);
  const { live, reduced } = useLive(root);
  const n = swap.items.length;
  const controlled = swap.value !== undefined;
  const [own, setOwn] = useState(0);
  const cur = Math.min(Math.max(0, controlled ? (swap.value ?? 0) : own), Math.max(0, n - 1));
  // The word that just left: kept in state and moved on during render when the shown word changes.
  const [track, setTrack] = useState<{ cur: number; prev: number | null }>({ cur, prev: null });
  if (track.cur !== cur) setTrack({ cur, prev: track.cur });
  const prev = track.cur !== cur ? track.cur : track.prev;
  const interval = swap.interval ?? 2400;
  const onChange = useRef(swap.onValueChange);
  useEffect(() => {
    onChange.current = swap.onValueChange;
  });
  useEffect(() => {
    if (controlled || !live || n < 2 || interval <= 0) return;
    const t = window.setTimeout(() => {
      const next = (cur + 1) % n;
      setOwn(next);
      onChange.current?.(next);
    }, interval);
    return () => window.clearTimeout(t);
  }, [controlled, live, n, interval, cur]);

  return (
    <span ref={root} className="inline-block">
      <span className="sr-only">{listOf(swap.items.map((i) => i.word))}</span>
      <span aria-hidden="true" className="inline-grid overflow-hidden py-[.3em] -my-[.3em] align-bottom">
        {swap.items.map((item, i) => {
          const place = reduced ? (i === cur ? "in" : "wait") : i === cur ? "in" : i === prev ? "out" : "wait";
          const style: CSSProperties = {
            opacity: place === "in" ? 1 : 0,
            transform: place === "in" ? "none" : place === "out" ? "translateY(-.45em)" : "translateY(.45em)",
            transition:
              place === "wait"
                ? "none"
                : place === "out"
                  ? `transform ${MOTION.base}ms ${EASE.out}, opacity ${MOTION.fast}ms ${EASE.out}`
                  : `transform ${MOTION.slow}ms ${EASE.out} ${MOTION.fast}ms, opacity ${MOTION.base}ms ${EASE.out} ${MOTION.fast}ms`,
          };
          return (
            <span key={`${i}-${item.word}`} className={cn("inline-flex items-center gap-[0.18em] whitespace-nowrap [grid-area:1/1]", swap.className)} style={style}>
              {item.object && (
                <span className="inline-grid flex-none place-items-center overflow-hidden rounded-[0.22em] [&>img]:size-full [&>img]:object-cover" style={{ width: size, height: size }}>
                  {item.object}
                </span>
              )}
              {item.word}
            </span>
          );
        })}
      </span>
    </span>
  );
}

export function InlineObjectHeadline({ parts, swap, as = "h1", objectSize = "0.86em", pop = true, className }: InlineObjectHeadlineProps) {
  const root = useRef<HTMLElement>(null);
  const inView = useInView(root, "0px");
  const reduced = useReducedMotion();
  // The pop plays the first time the headline is in view after hydration (inView is false on the server and on the
  // first client render, so the server markup is the final state). It ends on a timer; nothing is set in an effect.
  const [played, setPlayed] = useState(false);
  const on = pop && !reduced && inView && !played;
  useEffect(() => {
    if (!on) return;
    const t = window.setTimeout(() => setPlayed(true), POP.ms + MOTION.celebrate);
    return () => window.clearTimeout(t);
  }, [on]);

  const objects = parts.filter((p): p is HeadlineObject => typeof p !== "string");
  const delays = stagger(Math.max(1, objects.length), "first");
  const anyPressed = objects.some((o) => o.onPress && o.pressed);
  // Which object each part is (for its stagger), counted without mutating anything during render.
  const objectIndex = parts.map((p, i) => parts.slice(0, i).filter((q) => typeof q !== "string").length);
  const children = parts.map((p, i) => {
    if (typeof p === "string") return <span key={i}>{p}</span>;
    const index = objectIndex[i] ?? 0;
    return (
      <span key={i}>
        {" "}
        <ObjectBox obj={p} size={objectSize} delay={delays[index]} dim={anyPressed} />{" "}
      </span>
    );
  });
  const Tag = as as "h1";
  return (
    <Tag ref={root as RefObject<HTMLHeadingElement | null>} data-slot="inline-object-headline" data-knoh-pop={on ? "on" : undefined} className={cn("text-balance", className)}>
      {on && <style>{POP_CSS}</style>}
      {children}
      {swap && swap.items.length > 0 && (
        <>
          {" "}
          <SwapSlot swap={swap} size={objectSize} />
        </>
      )}
    </Tag>
  );
}
