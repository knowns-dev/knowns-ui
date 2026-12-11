"use client";
/** @registry name="marked-heading" type="ui" title="Marked Heading" description="A display heading with marks an editor would make on it: a selection box with four handles, a hand-drawn marker stroke, accent ink, a scribbled underline and a circle, written inline as [words]{select}. A HandNote adds a short handwritten-style note with a curved arrow at any corner. Marks draw once when the heading scrolls into view; the text stays plain for screen readers." */

/**
 * MarkedHeading: "Keep [every window]{select} where you [left it]{highlight}."
 *
 * - Marks: `select` (a selection box with square handles and a pale accent fill), `highlight` (a marker stroke behind
 *   the lower half of the words), `accent` (accent ink), `scribble` (a loose underline) and `circle` (a loop drawn
 *   around the words). Write them inline in a string, or use `<Mark kind>` in your own nodes.
 * - Strokes are SVG paths seeded from the words, so a mark draws the same on the server and in the browser and two
 *   marks on one page do not look stamped.
 * - `note` puts a HandNote above or below the heading at a corner, with a curved arrow pointing into it.
 * - Marks are decoration: every stroke is hidden from screen readers and the heading reads as its plain words.
 *
 * Motion (kn-motion, rare tier): nothing on first render. With `reveal="view"` (the default) the marks play once when
 * the heading scrolls into view after load; a heading on screen at load stays at rest. The box fades in, then its
 * handles pop; strokes draw left to right over --kn-dur-slow; marks follow each other 40ms apart; the note's arrow draws
 * last. `reveal="load"` plays once on first paint, by CSS alone (for a hero that wants it), and `"off"` never plays.
 * Reduced motion shows the final state.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { MOTION, prefersReducedMotion } from "@/registry/knowns/lib/knowns/motion";
import { ARROW_HEAD, ARROW_PATH, REVEAL_STEP_MS, circlePath, highlightPath, notePlacement, parseMarks, revealStep, scalePath, scribblePath, seedOf, type MarkKind, type NoteCorner } from "./marked-heading-utils";

export * from "./marked-heading-utils";

/* Private keyframes; every time is a token with its own value as the fallback. */
const CSS = `
@keyframes kn-mh-fade { from { opacity: 0; } }
@keyframes kn-mh-pop { from { opacity: 0; transform: scale(0.92); } }
@keyframes kn-mh-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
.kn-mh-stroke { stroke-dasharray: 1; stroke-dashoffset: 0; }
[data-mh="wait"] .kn-mh-stroke { stroke-dashoffset: 1; }
[data-mh="wait"] .kn-mh-box, [data-mh="wait"] .kn-mh-handle, [data-mh="wait"] .kn-mh-note { opacity: 0; }
[data-mh="play"] .kn-mh-box { animation: kn-mh-fade var(--kn-dur, 180ms) var(--kn-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) var(--mh-d) backwards; }
[data-mh="play"] .kn-mh-handle { animation: kn-mh-pop var(--kn-dur-fast, 120ms) var(--kn-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) calc(var(--mh-d) + var(--kn-dur, 180ms)) backwards; }
[data-mh="play"] .kn-mh-stroke { animation: kn-mh-draw var(--kn-dur-slow, 280ms) var(--kn-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) var(--mh-d) backwards; }
[data-mh="play"] .kn-mh-note { animation: kn-mh-fade var(--kn-dur, 180ms) var(--kn-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) var(--mh-note) backwards; }
[data-mh="play"] .kn-mh-note .kn-mh-stroke { animation-delay: calc(var(--mh-note) + var(--kn-dur-fast, 120ms)); }
[data-mh="play"] .kn-mh-note .kn-mh-tip { animation-duration: var(--kn-dur-fast, 120ms); animation-delay: calc(var(--mh-note) + var(--kn-dur-fast, 120ms) + var(--kn-dur-slow, 280ms)); }
@media (prefers-reduced-motion: reduce) {
  [data-mh] *, [data-mh] { animation: none !important; }
  [data-mh] .kn-mh-stroke { stroke-dashoffset: 0 !important; }
  [data-mh] .kn-mh-box, [data-mh] .kn-mh-handle, [data-mh] .kn-mh-note { opacity: 1 !important; }
}
`;

/** The shared style, hoisted into the head once however many headings render it. */
function MarkStyle() {
  return (
    <style href="kn-marked-heading" precedence="default">
      {CSS}
    </style>
  );
}

const delay = (order: number) => ({ "--mh-d": `${revealStep(order) * REVEAL_STEP_MS}ms` }) as CSSProperties;

/** The ink of every mark: `--kn-mark` when the page sets one, else the accent. */
const INK = "var(--kn-mark, var(--primary))";
/** The marker colour: `--kn-marker` when the page sets one, else the ink at 30%. */
const MARKER = "var(--kn-marker, color-mix(in srgb, var(--kn-mark, var(--primary)) 30%, transparent))";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A pen stroke in a box the words stretch. On the server it is drawn in its small box at an even width; once on the
 * page it is redrawn in pixels, so it keeps one thickness, draws evenly and follows the box when the font or the width
 * changes. Only the pixel stroke draws on reveal (a dash on a stretched, non-scaling stroke would cut it short).
 */
function Pen({ d, box, weight, className }: { d: string; box: [number, number]; weight: number; className: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const [px, setPx] = useState<{ w: number; h: number; fs: number } | null>(null);
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const r = el.getBoundingClientRect();
      const fs = parseFloat(getComputedStyle(el).fontSize) || 16;
      if (r.width && r.height) setPx((p) => (p && Math.abs(p.w - r.width) < 0.5 && Math.abs(p.h - r.height) < 0.5 && p.fs === fs ? p : { w: r.width, h: r.height, fs }));
    };
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [bw, bh] = box;
  return (
    <svg ref={ref} aria-hidden viewBox={px ? `0 0 ${Math.round(px.w * 10) / 10} ${Math.round(px.h * 10) / 10}` : `0 0 ${bw} ${bh}`} preserveAspectRatio="none" className={cn("pointer-events-none absolute overflow-visible", className)}>
      {px ? (
        <path className="kn-mh-stroke" d={scalePath(d, px.w / bw, px.h / bh)} pathLength={1} fill="none" stroke={INK} strokeWidth={Math.max(2, weight * px.fs)} strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d={d} fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" style={{ strokeWidth: `max(2px, ${weight}em)` }} />
      )}
    </svg>
  );
}
const HANDLES = ["left-0 top-0", "left-full top-0", "left-0 top-full", "left-full top-full"];

export interface MarkProps {
  kind: MarkKind;
  children: ReactNode;
  /** Where it falls in the reveal: marks play 40ms apart, in this order (4 steps at most). Default 0. */
  order?: number;
  /** Seeds the hand-drawn stroke. Default: from the text, so a mark draws the same everywhere. */
  seed?: number;
  className?: string;
}

/** One mark on a run of words. Inside a MarkedHeading (or a MarkedText) it plays with the others. */
export function Mark({ kind, children, order = 0, seed, className }: MarkProps) {
  const s = seed ?? seedOf(typeof children === "string" ? children : String(order));
  if (kind === "accent") {
    return (
      <span data-mh-mark="accent" className={cn("text-(--kn-mark,var(--primary))", className)}>
        {children}
      </span>
    );
  }
  if (kind === "select") {
    return (
      <span data-mh-mark="select" style={delay(order)} className={cn("relative isolate inline-block", className)}>
        <span
          aria-hidden
          className="kn-mh-box pointer-events-none absolute -z-10 border-[length:max(1.5px,0.022em)] border-(--kn-mark,var(--primary)) bg-[color-mix(in_srgb,var(--kn-mark,var(--primary))_10%,transparent)] [inset:0.02em_-0.1em_-0.06em]"
        >
          {HANDLES.map((at) => (
            <span key={at} className={cn("kn-mh-handle absolute size-[max(6px,0.075em)] -translate-x-1/2 -translate-y-1/2 border-[length:max(1.5px,0.02em)] border-(--kn-mark,var(--primary)) bg-background", at)} />
          ))}
        </span>
        {children}
      </span>
    );
  }
  if (kind === "highlight") {
    return (
      <span data-mh-mark="highlight" style={delay(order)} className={cn("relative isolate inline-block", className)}>
        <svg aria-hidden viewBox="0 0 100 24" preserveAspectRatio="none" className="pointer-events-none absolute top-[0.4em] left-[-0.06em] -z-10 h-[calc(100%-0.4em)] w-[calc(100%+0.12em)] overflow-visible">
          <path className="kn-mh-stroke" d={highlightPath(s)} pathLength={1} fill="none" stroke={MARKER} strokeWidth={15} strokeLinecap="round" />
        </svg>
        {children}
      </span>
    );
  }
  if (kind === "scribble") {
    return (
      <span data-mh-mark="scribble" style={delay(order)} className={cn("relative inline-block", className)}>
        {children}
        <Pen d={scribblePath(s)} box={[100, 20]} weight={0.045} className="top-[calc(100%-0.02em)] left-0 h-[0.2em] w-full" />
      </span>
    );
  }
  return (
    <span data-mh-mark="circle" style={delay(order)} className={cn("relative inline-block", className)}>
      {children}
      <Pen d={circlePath(s)} box={[100, 60]} weight={0.04} className="top-[-0.17em] left-[-0.2em] h-[calc(100%+0.31em)] w-[calc(100%+0.4em)]" />
    </span>
  );
}

/** A string with `[words]{kind}` marks, as nodes. Marks are numbered in reading order for the reveal. */
export function renderMarks(text: string): ReactNode {
  let n = 0;
  return parseMarks(text).map((seg, i) =>
    seg.mark ? (
      <Mark key={i} kind={seg.mark} order={n++}>
        {seg.text}
      </Mark>
    ) : (
      seg.text
    ),
  );
}

export type MarkReveal = "view" | "load" | "off";

/** Rest until the element scrolls into view after load, then play once. On screen at load: rest. */
function useReveal(reveal: MarkReveal) {
  const ref = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState<"rest" | "wait" | "play">(reveal === "load" ? "play" : "rest");
  useEffect(() => {
    const el = ref.current;
    if (reveal !== "view" || !el || typeof IntersectionObserver === "undefined" || prefersReducedMotion()) return;
    let first = true;
    const io = new IntersectionObserver(
      ([e]) => {
        if (first) {
          first = false;
          if (e?.isIntersecting) io.disconnect();
          else setPhase("wait");
          return;
        }
        if (e?.isIntersecting) {
          setPhase("play");
          io.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reveal]);
  return { ref, phase };
}

const countMarks = (children: ReactNode) => (typeof children === "string" ? parseMarks(children).filter((s) => s.mark && s.mark !== "accent").length : 1);
/** The note comes in after the last mark has drawn. */
const rootVars = (marks: number) => ({ "--mh-d": "0ms", "--mh-note": `${revealStep(marks - 1) * REVEAL_STEP_MS + MOTION.slow}ms` }) as CSSProperties;

export interface HandNoteProps {
  children: ReactNode;
  /** The corner of the heading it sits at: above for top, below for bottom, its arrow pointing in. Default "top-right". */
  corner?: NoteCorner;
  className?: string;
}

/**
 * A short note in a handwritten style with a curved arrow into the heading. It is in the flow (above or below), so it
 * never covers other content. The face is `--kn-hand-font` when the page sets one, else the system's handwriting faces.
 */
export function HandNote({ children, corner = "top-right", className }: HandNoteProps) {
  const p = notePlacement(corner);
  return (
    <div className={cn("flex", p.align === "end" ? "justify-end pr-[8%]" : "justify-start pl-[8%]", p.side === "top" ? "mb-3" : "mt-3", className)}>
      <p className="kn-mh-note relative max-w-[18em] -rotate-2 font-[family-name:var(--kn-hand-font,'Segoe_Print','Bradley_Hand','Noteworthy','Chalkboard_SE',cursive)] [font-feature-settings:'calt','liga'] text-[17px] leading-[1.15] text-muted-foreground sm:text-[20px]">
        {children}
        <svg
          aria-hidden
          viewBox="0 0 64 48"
          className={cn("pointer-events-none absolute h-[1.8em] w-[2.4em] overflow-visible text-(--kn-mark,var(--primary))", p.align === "end" ? "right-full mr-1" : "left-full ml-1", p.side === "top" ? "top-[40%]" : "bottom-[40%]")}
          style={{ transform: `scale(${p.flipX ? -1 : 1}, ${p.flipY ? -1 : 1})` }}
        >
          <path className="kn-mh-stroke" d={ARROW_PATH} pathLength={1} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />
          <path className="kn-mh-stroke kn-mh-tip" d={ARROW_HEAD} pathLength={1} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </p>
    </div>
  );
}

const SIZE = {
  md: "text-[44px] sm:text-[56px] lg:text-[72px]",
  lg: "text-[48px] sm:text-[68px] lg:text-[88px]",
  xl: "text-[52px] sm:text-[76px] lg:text-[96px]",
  "2xl": "text-[60px] sm:text-[84px] lg:text-[124px] tracking-[-0.04em]",
} as const;
/** Same face and spacing as Display heading: `--kn-display-font` when the page sets it. */
const BASE = "font-[family-name:var(--kn-display-font,inherit)] text-balance font-semibold [line-height:1.02] tracking-[-0.035em]";

export interface MarkedHeadingProps {
  /** The heading: a string with `[words]{select}` style marks, or your own nodes with `<Mark>`. */
  children: ReactNode;
  /** The heading element. Default "h2". */
  as?: ElementType;
  /** A display size like Display heading's (48 to 124px). Unset, the heading keeps the font size you give it. */
  size?: keyof typeof SIZE;
  /** A HandNote's text, placed at `noteCorner`. */
  note?: ReactNode;
  noteCorner?: NoteCorner;
  /** When the marks play: once on scrolling into view (default), once on first paint, or never. */
  reveal?: MarkReveal;
  className?: string;
  /** Class for the wrapper that holds the heading and its note. */
  wrapperClassName?: string;
}

export function MarkedHeading({ children, as: Tag = "h2", size, note, noteCorner = "top-right", reveal = "view", className, wrapperClassName }: MarkedHeadingProps) {
  const { ref, phase } = useReveal(reveal);
  const top = note != null && notePlacement(noteCorner).side === "top";
  const hand = note != null && <HandNote corner={noteCorner}>{note}</HandNote>;
  return (
    <div ref={ref as never} data-mh={phase} style={rootVars(countMarks(children))} className={wrapperClassName}>
      <MarkStyle />
      {top && hand}
      <Tag className={cn(size && cn(BASE, SIZE[size]), className)}>{typeof children === "string" ? renderMarks(children) : children}</Tag>
      {!top && hand}
    </div>
  );
}

/** Marks inside a heading you already have (a Display heading or a Hero title): an inline run that plays the same way. */
export function MarkedText({ children, reveal = "view", className }: { children: ReactNode; reveal?: MarkReveal; className?: string }) {
  const { ref, phase } = useReveal(reveal);
  return (
    <span ref={ref as never} data-mh={phase} style={rootVars(countMarks(children))} className={className}>
      <MarkStyle />
      {typeof children === "string" ? renderMarks(children) : children}
    </span>
  );
}
