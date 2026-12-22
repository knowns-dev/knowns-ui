"use client";
/** @registry name="heading-mark" type="ui" title="Heading Mark" description="Logos and icons that stand in for words inside a heading's sentence. Each mark sits at the cap height of the heading's font as the bare mark (or on an opt-in plate for monochrome glyphs), keeps its name for screen readers and in a tooltip, and a group stays on one line as a row, an overlapping stack or a hand of cards, with a real or or and before the last. A cycling slot rolls through marks in place. Hover spreads a group on a spring; nothing moves on first render." */

/**
 * Heading Mark: marks in place of words in a heading, e.g. "Works with [mark][mark][mark] or [mark]".
 *
 * - `HeadingMark` is one mark. `HeadingMarkGroup` is several on one line: `row` (small gaps), `stack` (overlapping, the
 *   default from three marks) or `hand` (fanned like cards held in a hand), with an optional "or" or "and" before the
 *   last. `HeadingMarkCycle` is one slot that rolls through several marks.
 * - A mark is sized from the cap height of the font around it, so it scales with the heading, and sinks 0.07em below
 *   the baseline so it sits on the line like a capital. Groups never wrap apart.
 * - Each mark carries its name as text for screen readers, so the heading reads "Works with Claude, Codex or Lovable",
 *   and shows it in a tooltip on hover and keyboard focus.
 * - The component ships no third-party logos: pass your own icons, images or emoji.
 *
 * Motion (kn-motion v2): nothing on first render. Hovering or focusing a mark lifts it and brings it to the front; a
 * stack nudges its neighbours aside and a hand opens its fan, on the glide spring. Reduced motion keeps the rest pose.
 * `reveal` pops a group's marks in one by one when it scrolls into view after load. A cycle rolls every 2.2s and pauses
 * on hover, focus, off screen and under reduced motion.
 */
import { isValidElement, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { prefersReducedMotion, useSpring } from "@/registry/knowns/lib/knowns/motion";
import { Tooltip } from "./tooltip";
import {
  CYCLE_MS,
  MARK_BARE,
  MARK_RADIUS,
  MARK_RING,
  MARK_SINK,
  MARK_SIZE_FALLBACK,
  cornerIndex,
  cycleNext,
  cycleSettle,
  defaultVariant,
  groupWidth,
  haloFilter,
  markList,
  markPose,
  markSpoken,
  revealDelay,
  type MarkJoin,
  type MarkTile,
  type MarkVariant,
} from "./heading-mark-utils";

export * from "./heading-mark-utils";

/** An emoji string, your icon node, your logo image, or a filled tile in a colour of yours. */
export type MarkIcon = string | ReactNode | { src: string; fit?: "contain" | "cover" } | { icon: ReactNode; tone: string };

export interface InlineMark {
  icon: MarkIcon;
  /** The name the mark stands for: read in the sentence by screen readers and shown in the tooltip. */
  label: string;
}

/** Tiles in units of the mark size. */
const tiles = (k: number) => `calc(var(--hm-s) * ${k})`;
const RADIUS = tiles(MARK_RADIUS);
/** The size comes from the cap height where `cap` works, from em elsewhere. */
const SIZE_CLASS = "supports-[height:1cap]:[--hm-s:calc(1cap_+_0.14em)]";
/** Opt-in plates for monochrome glyphs that need one. */
const PLATE: Record<Exclude<MarkTile, "none">, string> = {
  soft: "bg-[color-mix(in_srgb,var(--foreground)_5%,var(--background))] text-foreground/85 shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_10%,transparent)]",
  glass:
    "bg-[color-mix(in_srgb,var(--background)_55%,transparent)] text-foreground/85 backdrop-blur-sm shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_14%,transparent),inset_0_1px_0_rgb(255_255_255/0.12)]",
  outline: "text-foreground/85 shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_18%,transparent)]",
};

const isImage = (it: MarkIcon): it is { src: string; fit?: "contain" | "cover" } => typeof it === "object" && it !== null && !isValidElement(it) && "src" in it;
const isTone = (it: MarkIcon): it is { icon: ReactNode; tone: string } => typeof it === "object" && it !== null && !isValidElement(it) && "tone" in it;

/** A bare mark: the glyph alone, nearly the size of the slot, in the text colour. */
function Bare({ icon }: { icon: MarkIcon }) {
  const fill = { width: `${MARK_BARE * 100}%`, height: `${MARK_BARE * 100}%` };
  return (
    <span className="absolute inset-0 flex items-center justify-center text-foreground">
      {typeof icon === "string" ? (
        <span className="leading-none font-normal" style={{ fontSize: tiles(MARK_BARE) }}>
          {icon}
        </span>
      ) : isImage(icon) ? (
        // eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL
        <img src={icon.src} alt="" loading="lazy" decoding="async" className="object-contain" style={fill} />
      ) : (
        <span className="flex items-center justify-center [&_svg]:size-full" style={fill}>
          {icon as ReactNode}
        </span>
      )}
    </span>
  );
}

/** The mark: bare by default, on a plate when `tile` is set. `corner` puts it near a plate's left edge, for a hand's back cards. */
function Face({ icon, corner = false, tile = "none" }: { icon: MarkIcon; corner?: boolean; tile?: MarkTile }) {
  if (tile === "none" && !isTone(icon)) return <Bare icon={icon} />;
  const place = corner ? "justify-start pl-[14%]" : "justify-center";
  if (isTone(icon))
    return (
      <span
        className={cn("absolute inset-0 flex items-center text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.16),inset_0_1px_0_rgb(255_255_255/0.22)]", place)}
        style={{ borderRadius: RADIUS, background: `linear-gradient(160deg, color-mix(in srgb, ${icon.tone} 80%, white), ${icon.tone})` }}
      >
        <span className="flex items-center justify-center [&_svg]:size-full" style={{ width: corner ? "44%" : "58%", height: corner ? "44%" : "58%" }}>
          {icon.icon}
        </span>
      </span>
    );
  return (
    <span className={cn("absolute inset-0 flex items-center overflow-hidden", PLATE[tile === "none" ? "soft" : tile], place)} style={{ borderRadius: RADIUS }}>
      {typeof icon === "string" ? (
        <span className="leading-none font-normal" style={{ fontSize: tiles(corner ? 0.5 : 0.6) }}>
          {icon}
        </span>
      ) : isImage(icon) ? (
        // eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL
        <img
          src={icon.src}
          alt=""
          loading="lazy"
          decoding="async"
          className={cn(icon.fit === "cover" && !corner ? "size-full object-cover" : "object-contain")}
          style={icon.fit === "cover" && !corner ? undefined : { width: corner ? "48%" : "66%", height: corner ? "48%" : "66%" }}
        />
      ) : (
        <span className="flex items-center justify-center [&_svg]:size-full" style={{ width: corner ? "48%" : "58%", height: corner ? "48%" : "58%" }}>
          {icon as ReactNode}
        </span>
      )}
    </span>
  );
}

/** The focusable, named part of a mark: sr-only name, the tile, and a tooltip on hover and keyboard focus. */
function Target({ mark, spoken, tooltip, corner, tile, halo, className, style }: { mark: InlineMark; spoken: string; tooltip: boolean; corner?: boolean; tile: MarkTile; halo: boolean; className?: string; style?: CSSProperties }) {
  const el = (
    <span
      tabIndex={tooltip ? 0 : undefined}
      className={cn(
        "relative block size-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
      style={{ borderRadius: RADIUS, ...style }}
    >
      <span className="sr-only">{spoken}</span>
      <span aria-hidden="true" className="absolute inset-0" style={halo ? { filter: haloFilter(tiles(MARK_RING), "var(--hm-ring)") } : undefined}>
        <Face icon={mark.icon} corner={corner} tile={tile} />
      </span>
    </span>
  );
  return tooltip ? (
    <Tooltip content={mark.label} className="block size-full">
      {el}
    </Tooltip>
  ) : (
    el
  );
}

/** One positioned mark of a run: its own spring for the lift, the run's spring for the spread. */
function Card({ mark, spoken, variant, i, n, open, hot, tooltip, tile, overlap, onHot, pop }: { mark: InlineMark; spoken: string; variant: MarkVariant; i: number; n: number; open: number; hot: number; tooltip: boolean; tile: MarkTile; overlap: boolean; onHot: (i: number) => void; pop: "rest" | "wait" | "play" }) {
  const lift = useSpring(hot === i ? 1 : 0);
  const p = markPose(variant, i, n, open, lift, hot);
  // A plate (or a filled tone tile) gets a square ring; a bare mark gets a halo that follows its shape.
  const plated = tile !== "none" || isTone(mark.icon);
  return (
    <span
      data-slot="heading-mark"
      onPointerEnter={(e) => e.pointerType !== "touch" && onHot(i)}
      onFocus={() => onHot(i)}
      className="absolute top-0 left-0 flex [height:var(--hm-s)] [width:var(--hm-s)] leading-none"
      style={{
        zIndex: p.z,
        transform: `translate(${tiles(p.x)}, ${tiles(p.y)}) rotate(${p.rotate}deg)`,
        borderRadius: RADIUS,
        boxShadow: overlap && plated ? `0 0 0 ${tiles(MARK_RING)} var(--hm-ring)` : undefined,
      }}
    >
      <Target
        mark={mark}
        spoken={spoken}
        tooltip={tooltip}
        corner={plated && cornerIndex(variant, i, n)}
        tile={tile}
        halo={overlap && !plated}
        className={cn(pop === "wait" && "opacity-0", pop === "play" && "kn-pop [animation-duration:var(--kn-dur)] [animation-fill-mode:backwards] [animation-timing-function:var(--kn-ease-out)]")}
        style={pop === "play" ? { animationDelay: `${revealDelay(i)}ms` } : undefined}
      />
    </span>
  );
}

/** Pop the marks in when the run scrolls into view after load. On screen at load, it is part of the first render. */
function useReveal(on: boolean) {
  const ref = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState<"rest" | "wait" | "play">("rest");
  useEffect(() => {
    const el = ref.current;
    if (!on || !el || typeof IntersectionObserver === "undefined" || prefersReducedMotion()) return;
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
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [on]);
  return { ref, phase };
}

function Run({ marks, spoken, variant, tooltip, tile, reveal }: { marks: readonly InlineMark[]; spoken: string[]; variant: MarkVariant; tooltip: boolean; tile: MarkTile; reveal: boolean }) {
  const [hot, setHot] = useState(-1);
  const open = useSpring(hot >= 0 && variant !== "row" ? 1 : 0);
  const { ref, phase } = useReveal(reveal);
  const n = marks.length;
  const onHot = (i: number) => setHot(prefersReducedMotion() ? -1 : i);
  return (
    <span
      ref={ref}
      onPointerLeave={() => setHot(-1)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setHot(-1)}
      className="relative inline-block [height:var(--hm-s)]"
      style={{ width: tiles(groupWidth(variant, n)), verticalAlign: `-${MARK_SINK}em` }}
    >
      {marks.map((m, i) => (
        <Card key={i} mark={m} spoken={spoken[i] ?? m.label} variant={variant} i={i} n={n} open={open} hot={hot} tooltip={tooltip} tile={tile} overlap={variant !== "row" && n > 1} onHot={onHot} pop={phase} />
      ))}
    </span>
  );
}

export interface HeadingMarkGroupProps {
  marks: readonly InlineMark[];
  /** "row": small gaps. "stack": overlapping, each edged in the page colour. "hand": fanned like held cards. Default "stack" from three marks, "row" below. */
  variant?: MarkVariant;
  /** The plate behind each mark. Default "none": the bare mark. "soft", "glass" or "outline" for monochrome glyphs that need one. */
  tile?: MarkTile;
  /** A real word before the last mark, which then sits on its own: "Claude, Codex or Lovable". */
  join?: MarkJoin;
  /** Pop the marks in one by one when the group scrolls into view after load. Default false. */
  reveal?: boolean;
  /** Name tooltips on hover and keyboard focus, which make each mark a tab stop. Default true. */
  tooltip?: boolean;
  /** The edge between overlapping marks (a halo around bare marks, a ring around plates). Default the page background; use var(--card) on a card. */
  ringColor?: string;
  className?: string;
}

/** Several marks on one line that never wrap apart. */
export function HeadingMarkGroup({ marks, variant, join, tile = "none", reveal = false, tooltip = true, ringColor, className }: HeadingMarkGroupProps) {
  const n = marks.length;
  const split = !!join && n > 1;
  const run = split ? marks.slice(0, -1) : marks;
  const tail = split ? marks[n - 1] : undefined;
  const spoken = markSpoken(marks.map((m) => m.label), join);
  return (
    <span
      data-slot="heading-mark-group"
      className={cn("whitespace-nowrap", SIZE_CLASS, className)}
      style={{ "--hm-s": MARK_SIZE_FALLBACK, "--hm-ring": ringColor ?? "var(--background)" } as CSSProperties}
    >
      <Run marks={run} spoken={spoken} variant={variant ?? defaultVariant(run.length)} tooltip={tooltip} tile={tile} reveal={reveal} />
      {tail && (
        <>
          {` ${join} `}
          <Run marks={[tail]} spoken={[spoken[n - 1] ?? tail.label]} variant="row" tooltip={tooltip} tile={tile} reveal={reveal} />
        </>
      )}
    </span>
  );
}

export interface HeadingMarkProps extends InlineMark {
  /** Name tooltip on hover and keyboard focus. Default true. */
  tooltip?: boolean;
  /** The plate behind the mark. Default "none". */
  tile?: MarkTile;
  className?: string;
}

/** One mark in heading text, standing in for a word. */
export function HeadingMark({ icon, label, tooltip = true, tile, className }: HeadingMarkProps) {
  return <HeadingMarkGroup marks={[{ icon, label }]} variant="row" tooltip={tooltip} tile={tile} className={className} />;
}

export interface HeadingMarkCycleProps {
  marks: readonly InlineMark[];
  /** How the slot is named for screen readers: "Claude, Codex or Lovable". Default "or". */
  join?: MarkJoin;
  /** How long each mark stays, ms. Default 2200. */
  interval?: number;
  /** The plate behind the slot. Default "none". */
  tile?: MarkTile;
  className?: string;
}

/** One slot that rolls up through several marks in place. Screen readers hear the whole list once. */
export function HeadingMarkCycle({ marks, join = "or", interval = CYCLE_MS, tile = "none", className }: HeadingMarkCycleProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [index, setIndex] = useState(0);
  const [snap, setSnap] = useState(false);
  const [held, setHeld] = useState(false);
  const [seen, setSeen] = useState(true);
  const [calm, setCalm] = useState(false);
  const n = marks.length;

  useEffect(() => {
    const mq = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    if (!mq) return;
    const on = () => setCalm(mq.matches);
    on();
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setSeen(!!e?.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (n <= 1 || held || !seen || calm) return;
    const t = setTimeout(() => setIndex((i) => cycleNext(i, n)), interval);
    return () => clearTimeout(t);
  }, [index, n, held, seen, calm, interval]);
  useEffect(() => {
    if (!snap) return;
    let r2 = 0;
    const r1 = requestAnimationFrame(() => (r2 = requestAnimationFrame(() => setSnap(false))));
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
    };
  }, [snap]);

  const settle = () => {
    const s = cycleSettle(index, n);
    if (s !== index) {
      setSnap(true);
      setIndex(s);
    }
  };
  const column = n > 1 ? [...marks, marks[0]!] : marks;
  return (
    <span
      ref={ref}
      data-slot="heading-mark-cycle"
      data-index={index % Math.max(1, n)}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className={cn("relative inline-block overflow-hidden [height:var(--hm-s)] [width:var(--hm-s)]", tile !== "none" && PLATE[tile], SIZE_CLASS, className)}
      style={{ "--hm-s": MARK_SIZE_FALLBACK, borderRadius: RADIUS, verticalAlign: `-${MARK_SINK}em` } as CSSProperties}
    >
      <span className="sr-only">{markList(marks.map((m) => m.label), join)}</span>
      <span
        aria-hidden="true"
        onTransitionEnd={settle}
        className={cn("absolute inset-x-0 top-0 flex flex-col", !snap && "transition-transform duration-(--kn-dur-slow) ease-(--kn-ease-inout) motion-reduce:transition-none")}
        style={{ transform: `translateY(${tiles(-index)})` }}
      >
        {column.map((m, i) => (
          <span key={i} className="relative block flex-none [height:var(--hm-s)] [width:var(--hm-s)] [&>span]:bg-transparent [&>span]:shadow-none">
            <Face icon={m.icon} tile={tile} />
          </span>
        ))}
      </span>
    </span>
  );
}
