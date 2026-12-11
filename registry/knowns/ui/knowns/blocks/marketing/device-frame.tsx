"use client";
/** @registry name="device-frame" type="block" title="Device frame" description="A laptop with a notch, an external display and a phone, drawn in CSS with no device images or marks, to show a product running inside them. The laptop is one 3D model (a lid hinged on a deck with a keyboard and trackpad) that can sit open, half shut, or open as it scrolls into view. The phone can also lie on its side in a charging stand. The screen is a positioned slot, so a Notch Island glues to its top edge." */
/**
 * Laptop3D: the one laptop model. A 16:10 lid hinged on a deck of the same width, seen from the front and a little above:
 * the deck tips back in 3D and shows its speaker grilles, a full keyboard of small backlit caps and the trackpad; the lid
 * turns around the hinge, from shut on the deck (its back facing up) to upright, or past upright leaning back. Every
 * laptop on a page should use it, so they all share one correct model.
 *
 * LaptopFrame: a front-view laptop for a layout (a bezel, the screen and a thin base of the same width), or, with `open`,
 * `angle` or `reveal="scroll"`, the Laptop3D model fitted to its width. LaptopScroll: a tall section where the laptop opens
 * as you scroll and then holds while the page plays on its screen. DisplayFrame and PhoneFrame: a display and a phone.
 *
 * Put your screen content in `children`; anything absolutely positioned at the top of the screen (a NotchIsland places
 * itself across the top of its positioned parent) sits where the hardware would. Scroll-driven parts move transforms and
 * opacity only, from one number: a scroll-driven animation where the browser has one and nothing clips it, a passive
 * scroll listener otherwise. They never pin or take over the scroll. Reduced motion, or ?still=1 in the address, shows
 * them open and still. The frames are decoration: no role of their own; the screen keeps your content's semantics.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { fitScale, frontOpacity, laptopExtent, laptopPose, openFromAngle, openProgress, stickProgress, stillFitScale } from "./device-frame-utils";

export { fitScale, frontOpacity, laptopExtent, laptopPose, openFromAngle, openProgress, stickProgress, stillFitScale } from "./device-frame-utils";

const CSS = `
/* Laptop3D: the lid angle comes from --kn3-angle, or from how open it is (--kn3-open, 0 shut to 1 upright). */
[data-kn3-lid] { transform-origin: 50% 100%; transform: rotateX(var(--kn3-angle, calc((1 - var(--kn3-open, 1)) * -106deg))); }
[data-kn3-dim] { opacity: calc((1 - var(--kn3-open, 1)) * 0.9); }
/* The deck's front edge and the screen face fade out over the last part of closing (frontOpacity: gone at 10% open,
   whole at 35%), so the shut lid shows no strip below it. The screen face too, because WebKit draws a composited child
   (a notch overlay, a video) through its parent's hidden backface. --kn3-front overrides it when the lid is set by angle. */
:is([data-kn3-front], [data-kn3-face]) { opacity: var(--kn3-front, clamp(0, calc((var(--kn3-open, 1) - 0.1) * 4), 1)); }

/* LaptopFrame reveal: --kndf-p, 0 to 1 as the frame scrolls in, opens the lid. */
@property --kndf-p { syntax: "<number>"; inherits: true; initial-value: 1; }
@keyframes kndf-open { from { --kndf-p: 0; } to { --kndf-p: 1; } }
@supports (animation-timeline: view()) {
  [data-kndf-reveal="scroll"]:not([data-kndf-driver="js"]):not([data-kndf-still]) { animation: kndf-open linear both; animation-timeline: view(); animation-range: entry 0% cover 50%; }
}
[data-kndf-reveal] { --kn3-open: var(--kndf-p, 1); }
[data-kndf-reveal][data-kndf-still] { --kndf-p: 1; }

/* LaptopScroll. The section is a named view timeline; six elements animate their own transform or opacity on it, so
   scrolling writes no inherited value (a custom property animated on the section restyled every node under it). The
   maths is laptopPose() in TypeScript. --knls-fit comes from the window size, set on resize only. */
[data-knls] { view-timeline: --knls-run block; view-timeline-inset: 64px 0px; }
@keyframes knls-lid { 0% { transform: rotateX(-106deg); } 40%, 100% { transform: rotateX(0deg); } }
@keyframes knls-dim { 0% { opacity: 0.9; } 40%, 100% { opacity: 0; } }
@keyframes knls-front { 0%, 4% { opacity: 0; } 14%, 100% { opacity: 1; } }
@keyframes knls-title { 0% { opacity: 1; transform: none; } 12%, 100% { opacity: 0; transform: translateY(-24px); } }
@keyframes knls-scene { 0% { transform: scale(calc(var(--knls-fit, 1) * 0.78)); } 40%, 90% { transform: scale(var(--knls-fit, 1)); } 100% { transform: scale(calc(var(--knls-fit, 1) * 0.94)); } }
@supports (animation-timeline: view()) {
  [data-knls]:not([data-knls-driver="js"]):not([data-knls-still]) :is([data-kn3-lid], [data-kn3-dim], [data-kn3-front], [data-kn3-face], [data-knls-title], [data-knls-scene]) { animation-timeline: --knls-run; animation-range: contain 0% contain 100%; animation-fill-mode: both; animation-timing-function: linear; }
  [data-knls]:not([data-knls-driver="js"]):not([data-knls-still]) [data-kn3-lid] { animation-name: knls-lid; }
  [data-knls]:not([data-knls-driver="js"]):not([data-knls-still]) [data-kn3-dim] { animation-name: knls-dim; }
  [data-knls]:not([data-knls-driver="js"]):not([data-knls-still]) :is([data-kn3-front], [data-kn3-face]) { animation-name: knls-front; }
  [data-knls]:not([data-knls-driver="js"]):not([data-knls-still]) [data-knls-title] { animation-name: knls-title; }
  [data-knls]:not([data-knls-driver="js"]):not([data-knls-still]) [data-knls-scene] { animation-name: knls-scene; }
}
[data-knls]:not([data-knls-still]) [data-kn3-lid], [data-knls]:not([data-knls-still]) [data-knls-scene] { will-change: transform; }
[data-knls-scene] { transform: scale(var(--knls-fit, 1)); }
/* Still: reduced motion, or ?still=1 for a screenshot. No sticky run: the copy, then the laptop open, scaled cleanly to fit above the fold. */
[data-knls][data-knls-still] { height: auto; }
[data-knls][data-knls-still] > [data-knls-stage] { position: relative; top: 0; height: auto; justify-content: flex-start; gap: 1.25rem; padding: 1.5rem 0 1.75rem; }
[data-knls][data-knls-still] [data-knls-title] { position: relative; top: auto; }
[data-knls][data-knls-still] [data-knls-scene] { display: flex; justify-content: center; height: var(--knls-still-h, auto); transform: none; }
[data-knls][data-knls-still] [data-knls-scene] > [data-kn3] { transform-origin: 50% 0%; transform: scale(var(--knls-still-fit, 0.66)); }
[data-knls][data-knls-still] [data-kn3-dim] { opacity: 0; }
@media (max-height: 760px) {
  [data-knls][data-knls-still] > [data-knls-stage] { gap: 0.75rem; padding: 1rem 0 1.25rem; }
}
@media (prefers-reduced-motion: reduce) {
  [data-knls] * { animation: none !important; }
  [data-kndf-reveal] { animation: none !important; --kndf-p: 1 !important; }
}
`;

const Style = () => (
  <style href="kndf" precedence="default">
    {CSS}
  </style>
);

const BODY = "shadow-[0_0_0_1px_rgb(0_0_0/.5),0_30px_60px_-30px_rgb(0_0_0/.45)] ring-1 ring-white/10 ring-inset dark:shadow-[0_0_0_1px_rgb(255_255_255/.08),0_30px_60px_-30px_rgb(0_0_0/.9)]";
const METAL = "bg-[linear-gradient(to_bottom,var(--color-neutral-300),var(--color-neutral-400))] dark:bg-[linear-gradient(to_bottom,var(--color-neutral-700),var(--color-neutral-800))]";
const ALU = "bg-[linear-gradient(180deg,#e4e6ea,#c9ccd2)] dark:bg-[linear-gradient(180deg,#5a5c61,#3c3e42)]";
const ALU_EDGE = "bg-[linear-gradient(180deg,#b9bcc2,#9a9ea5)] dark:bg-[linear-gradient(180deg,#2f3034,#232427)]";
const GRILLE = "bg-[radial-gradient(circle,rgb(0_0_0/.3)_1px,transparent_1.4px)] bg-[length:7px_7px] bg-center dark:bg-[radial-gradient(circle,rgb(0_0_0/.5)_1px,transparent_1.4px)]";

/**
 * Whether the page asked for a still frame: reduced motion, or `?still=1` in the address (screenshots and the templates
 * showcase use it). Scroll-driven frames then render open and static.
 */
export function wantsStill() {
  if (typeof window === "undefined") return false;
  if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
  return new URLSearchParams(window.location.search).get("still") === "1";
}

/** Whether the nearest scroll container above `el` is the page (so a view() timeline sees the page scroll). */
function scrollsWithPage(el: HTMLElement) {
  for (let n = el.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(n);
    if ([overflowX, overflowY].some((o) => o === "hidden" || o === "auto" || o === "scroll")) return false;
  }
  return true;
}

/** Calls `measure` on scroll and resize, once per animation frame, while mounted. Returns the cleanup. */
function onScrollFrames(measure: () => void) {
  let raf = 0;
  const run = () => {
    raf = 0;
    measure();
  };
  const on = () => {
    if (!raf) raf = requestAnimationFrame(run);
  };
  window.addEventListener("scroll", on, { passive: true, capture: true });
  window.addEventListener("resize", on, { passive: true });
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("scroll", on, { capture: true });
    window.removeEventListener("resize", on);
  };
}

/* ── Laptop3D: the one laptop model ── */

/** Sizes of the model in px before any zoom or scale. Lid and deck share one width, like the real thing. */
export const LAPTOP_W = 680;
/** The lid: 680 by 447 (about 1.52:1), a 15px bezel at the sides and top and 26px at the bottom, so the screen inside is 650 by 406, 16:10. */
const LID_H = 447;
const BEZEL = { side: 15, top: 15, bottom: 26 };
export const LID_RATIO = LAPTOP_W / LID_H;
const DECK_D = 430;
const DECK_TILT = 74; // degrees from upright: we look down onto the deck from the front
const EDGE = 12;
const PERSPECTIVE = 2800;
const ORIGIN_Y = -60; // the eye is a little above the lid's top
const SHADOW = 28; // room under the front edge for the contact shadow
const EXTENT = laptopExtent({ lidH: LID_H, deckD: DECK_D, tilt: DECK_TILT, edge: EDGE, width: LAPTOP_W, perspective: PERSPECTIVE, originY: ORIGIN_Y });
/** The model's drawn size: from the lid's top to below the deck's front edge (projected, with the shadow), and its widest part (the front edge). */
export const LAPTOP_H = Math.ceil(EXTENT.bottom) + SHADOW;
export const LAPTOP_DRAWN_W = Math.ceil(EXTENT.frontWidth);

const FN = ["esc", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "⏻"];
const KEYS: string[][] = [
  ["`", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "delete"],
  ["tab", "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]", "\\"],
  ["caps", "A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'", "return"],
  ["shift", "Z", "X", "C", "V", "B", "N", "M", ",", ".", "/", "shift"],
];
const WIDE: Record<string, number> = { delete: 1.6, tab: 1.6, "\\": 1.1, caps: 1.9, return: 1.9, shift: 2.4, space: 5.6, "⌘": 1.4, esc: 1.3, "⏻": 1 };

/**
 * The keyboard as one inline SVG: about 80 caps would be 80 DOM nodes in a 3D tree, each repainting while the lid turns.
 * One SVG is one painted layer. Rows: the function row, four rows of keys, then the bottom row with the arrow cluster.
 * Each cap has a faint lighter rim under it for the backlight (no filter, no shadow).
 */
const KB_W = 552;
const GAP = 4;
function keyRow(keys: string[], y: number, h: number, x0 = 0, width = KB_W) {
  const units = keys.reduce((n, k) => n + (WIDE[k] ?? 1), 0);
  const unit = (width - GAP * (keys.length - 1)) / units;
  let x = x0;
  return keys.map((k) => {
    const w = (WIDE[k] ?? 1) * unit;
    const cap = { k, x, y, w, h };
    x += w + GAP;
    return cap;
  });
}
const KB_ROWS = (() => {
  const caps = [...keyRow(FN, 0, 17)];
  let y = 17 + GAP;
  for (const row of KEYS) {
    caps.push(...keyRow(row, y, 25));
    y += 25 + GAP;
  }
  const bottom = ["fn", "ctrl", "⌥", "⌘", "space", "⌘", "⌥"];
  const arrowsW = 92;
  caps.push(...keyRow(bottom, y, 25, 0, KB_W - arrowsW - GAP));
  const ax = KB_W - arrowsW;
  const aw = (arrowsW - 2 * GAP) / 3;
  caps.push({ k: "◀", x: ax, y: y + 13.5, w: aw, h: 11.5 }, { k: "▲", x: ax + aw + GAP, y, w: aw, h: 11.5 }, { k: "▼", x: ax + aw + GAP, y: y + 13.5, w: aw, h: 11.5 }, { k: "▶", x: ax + 2 * (aw + GAP), y: y + 13.5, w: aw, h: 11.5 });
  return { caps, height: y + 25 };
})();

function LaptopKeys() {
  return (
    <svg viewBox={`-6 -6 ${KB_W + 12} ${KB_ROWS.height + 12}`} className="block w-full" aria-hidden="true">
      <rect x={-6} y={-6} width={KB_W + 12} height={KB_ROWS.height + 12} rx={12} fill="#0a0a0a" />
      {KB_ROWS.caps.map((c, i) => (
        <g key={i}>
          <rect x={c.x - 0.75} y={c.y - 0.75} width={c.w + 1.5} height={c.h + 1.5} rx={4.5} fill="rgb(255 255 255 / 0.07)" />
          <rect x={c.x} y={c.y} width={c.w} height={c.h} rx={4} fill="#171717" />
          <text
            x={c.x + c.w / 2}
            y={c.y + c.h / 2 + (c.h < 17 ? 2.2 : 3)}
            textAnchor="middle"
            fontSize={c.h < 17 ? 6 : c.k.length > 2 ? 7.5 : 9}
            fill={c.h < 17 ? "rgb(255 255 255 / 0.52)" : "rgb(255 255 255 / 0.78)"}
            fontFamily="system-ui, sans-serif"
          >
            {c.k}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** The deck, drawn flat, then tipped back: speaker grilles, the keyboard well with backlit caps, the trackpad, a thin front edge. */
function LaptopDeck({ badge }: { badge?: ReactNode }) {
  return (
    <div aria-hidden="true" data-kn3-deck="" className={cn("absolute rounded-t-[18px] rounded-b-[4px] [transform-style:preserve-3d]", ALU)} style={{ top: LID_H, left: 0, width: "var(--kn-laptop-w)", height: DECK_D, transformOrigin: "50% 0", transform: `rotateX(${DECK_TILT}deg)` }}>
      {/* The deck's back edge: the hinge line, shared with the lid's bottom edge (checked by scripts/remote/checks/laptop-align.mjs). */}
      <span data-kn3-hinge="deck" className="absolute inset-x-0 top-0 h-px" />
      <div className="mx-auto h-[9px] w-[58%] rounded-b-[6px] bg-[linear-gradient(180deg,#111214,#2a2c30)] shadow-[0_1px_2px_rgb(0_0_0/.25)] dark:bg-[linear-gradient(180deg,#09090b,#1d1e22)]" />
      <div className="mt-5 flex gap-3 px-5">
        <div className={cn("w-7 flex-none rounded-md", GRILLE)} />
        <div className="min-w-0 flex-1 rounded-[12px] shadow-[inset_0_1px_3px_rgb(0_0_0/.6)]">
          <LaptopKeys />
        </div>
        <div className={cn("w-7 flex-none rounded-md", GRILLE)} />
      </div>
      {/* Palm rest and trackpad, centred under the keyboard. */}
      <div className="mx-auto mt-6 h-[136px] w-[44%] rounded-[14px] bg-black/[.04] shadow-[inset_0_0_0_1px_rgb(0_0_0/.14)] dark:bg-white/[.03] dark:shadow-[inset_0_0_0_1px_rgb(0_0_0/.45)]" />
      {badge && <div className="absolute bottom-6 left-6">{badge}</div>}
      {/* The front edge with the lip notch, hanging vertically down from the deck's front edge so the corners join cleanly with no overhang. */}
      <div
        data-kn3-front=""
        className={cn(
          "absolute inset-x-0 top-full -mt-px rounded-b-[10px] shadow-[inset_0_1px_0_rgb(255_255_255/.35)] [backface-visibility:hidden] dark:shadow-[inset_0_1px_0_rgb(255_255_255/.12)]",
          ALU_EDGE,
        )}
        style={{ height: EDGE, transformOrigin: "50% 0%", transform: `rotateX(${-DECK_TILT}deg)` }}
      >
        <span className="absolute top-0 left-1/2 h-[5px] w-20 -translate-x-1/2 rounded-b-[5px] bg-black/28 shadow-[inset_0_-1px_0_rgb(255_255_255/.18)] dark:bg-black/50 dark:shadow-[inset_0_-1px_0_rgb(255_255_255/.08)]" />
      </div>
      {/* A soft contact shadow directly under the front edge (visible both shut and open). */}
      <div
        className="pointer-events-none absolute inset-x-[1%] top-full h-7 bg-[radial-gradient(50%_70%_at_50%_0%,rgb(0_0_0/.26),transparent_76%)] dark:bg-[radial-gradient(50%_70%_at_50%_0%,rgb(0_0_0/.62),transparent_76%)]"
        style={{ transformOrigin: "50% 0%", transform: `rotateX(${-DECK_TILT}deg) translateY(${EDGE - 3}px)` }}
      />
    </div>
  );
}

export interface Laptop3DProps {
  /** The screen content, in the 16:10 screen. */
  children?: ReactNode;
  /** Drawn on top of the screen, e.g. a NotchIsland. */
  overlay?: ReactNode;
  /** "content" (default) shows `children`; "glass" is the screen asleep: dark glass with the notch lit. */
  screen?: "content" | "glass";
  /** How open the lid is, 0 shut to 1 upright. Default: from the CSS variable --kn3-open, else 1. */
  open?: number;
  /** The lid's angle in degrees instead: 0 upright, negative toward you (closing), positive leaning back. */
  angle?: number;
  /** A mark on the back of the lid, seen while it is shut. Faint, never a logo of anyone else's. */
  mark?: ReactNode;
  /** A small badge on the deck, bottom left. */
  badge?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** The laptop model: LAPTOP_W wide (lid and deck), LAPTOP_H tall as drawn (lid top to the deck's front edge and its shadow), up to LAPTOP_DRAWN_W wide at the front. Zoom or scale it from outside to fit. */
export function Laptop3D({ children, overlay, screen = "content", open, angle, mark, badge, className, style }: Laptop3DProps) {
  const vars = { ...(open !== undefined && { "--kn3-open": Math.min(1, Math.max(0, open)) }), ...(angle !== undefined && { "--kn3-angle": `${angle}deg`, "--kn3-front": frontOpacity(openFromAngle(angle)) }) } as CSSProperties;
  return (
    <div data-kn3="" className={cn("relative flex-none", className)} style={{ "--kn-laptop-w": `${LAPTOP_W}px`, width: "var(--kn-laptop-w)", height: LAPTOP_H, perspective: PERSPECTIVE, perspectiveOrigin: `50% ${ORIGIN_Y}px`, ...vars, ...style } as CSSProperties}>
      <Style />
      <div className="absolute inset-0 [transform-style:preserve-3d]">
        <LaptopDeck badge={badge} />
        {/* The lid: the same width as the deck, in the same box, turning on its bottom edge, which is the deck's back edge. */}
        <div data-kn3-lid="" className="absolute top-0 left-0 [transform-style:preserve-3d]" style={{ width: "var(--kn-laptop-w)", height: LID_H }}>
          <span data-kn3-hinge="lid" className="absolute inset-x-0 bottom-0 h-px" />
          <span data-kn3-corner="tl" className="absolute top-0 left-0 size-px" />
          <span data-kn3-corner="tr" className="absolute top-0 right-0 size-px" />
          <div data-kn3-face="" className={cn("absolute inset-0 rounded-[18px] bg-neutral-950 [backface-visibility:hidden]", BODY)} style={{ padding: `${BEZEL.top}px ${BEZEL.side}px ${BEZEL.bottom}px` }}>
            <div className="relative h-full overflow-hidden rounded-[10px] bg-background">
              {screen === "glass" ? (
                <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(160deg,#18181d,#0b0b0f_60%,#121217)]">
                  <div className="absolute inset-x-0 top-0 h-40 bg-[radial-gradient(40%_70%_at_50%_0%,color-mix(in_srgb,var(--kn-accent,#7c6cf2)_45%,transparent),transparent_75%)]" />
                  <div className="absolute top-0 left-1/2 h-7 w-40 -translate-x-1/2 rounded-b-[12px] bg-black shadow-[0_0_24px_4px_color-mix(in_srgb,var(--kn-accent,#7c6cf2)_55%,transparent)]" />
                  <div className="absolute inset-0 bg-[linear-gradient(115deg,transparent_40%,rgb(255_255_255/.05)_50%,transparent_60%)]" />
                </div>
              ) : (
                children
              )}
              {screen === "content" && overlay}
              <div data-kn3-dim="" aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black" />
            </div>
          </div>
          <div aria-hidden="true" className={cn("absolute inset-0 grid place-items-center overflow-hidden rounded-[18px] shadow-[inset_0_1.5px_0_rgb(255_255_255/.7),inset_0_-3px_0_rgb(0_0_0/.22),inset_0_0_0_1px_rgb(0_0_0/.14)] [backface-visibility:hidden] [transform:rotateX(180deg)] dark:shadow-[inset_0_1.5px_0_rgb(255_255_255/.28),inset_0_-3px_0_rgb(0_0_0/.5),inset_0_0_0_1px_rgb(0_0_0/.5)]", ALU)}>
            <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgb(255_255_255/.32),transparent_32%,rgb(0_0_0/.1))] dark:bg-[linear-gradient(180deg,rgb(255_255_255/.12),transparent_32%,rgb(0_0_0/.22))]" />
            {mark && <span className="relative opacity-35 grayscale dark:opacity-30 [&_svg]:size-14">{mark}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Zooms a Laptop3D to the width of its parent. */
function FitLaptop({ children }: { children: (zoom: number) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // Fit the widest drawn part (the deck's front edge), not the flat width.
    const fit = () => setZoom(el.clientWidth / LAPTOP_DRAWN_W || 1);
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="flex w-full justify-center" style={{ height: LAPTOP_H * zoom }}>
      {children(zoom)}
    </div>
  );
}

/* ── LaptopFrame ── */

export interface LaptopFrameProps {
  /** The screen: your app, a wallpaper, a page. It fills the 16:10 screen and is clipped to it. */
  children?: ReactNode;
  /** A menu bar across the top of the screen, 32px tall like a notch's ears. Left items, then right items. */
  menuBar?: { left?: ReactNode; right?: ReactNode };
  /** Drawn on top of the screen (and the menu bar), e.g. a NotchIsland. */
  overlay?: ReactNode;
  /** Hide the base, for a crop of the screen only. Default false. */
  bare?: boolean;
  /** "scroll": the 3D laptop opens as the frame scrolls into view. */
  reveal?: "scroll";
  /** Show the 3D laptop with the lid this open, 0 shut to 1 upright. Ignored with `reveal`. */
  open?: number;
  /** The 3D laptop's lid angle instead of `open`: 0 upright, positive leaning back. */
  angle?: number;
  /** The 3D laptop's screen: "glass" is asleep, dark glass with the notch lit. */
  screen?: "content" | "glass";
  /** The mark on the back of the 3D laptop's lid. */
  mark?: ReactNode;
  /** Called once, when the lid is fully open (at once when still or without `reveal`). */
  onOpen?: () => void;
  className?: string;
  screenClassName?: string;
}

function MenuBar({ menuBar }: { menuBar: NonNullable<LaptopFrameProps["menuBar"]> }) {
  return (
    <div className="absolute inset-x-0 top-0 hidden h-8 items-center justify-between bg-background/85 px-4 text-[12.5px] font-medium text-foreground sm:flex">
      <div className="flex min-w-0 items-center gap-4 truncate">{menuBar.left}</div>
      <div className="flex flex-none items-center gap-3 text-muted-foreground">{menuBar.right}</div>
    </div>
  );
}

/**
 * A laptop. Without `open`, `angle` or `reveal` it is a front view for a layout: a bezel around the 16:10 screen and a
 * thin base of the same width. With any of them it is the Laptop3D model, zoomed to the frame's width.
 */
export function LaptopFrame({ children, menuBar, overlay, bare = false, reveal, open, angle, screen, mark, onOpen, className, screenClassName }: LaptopFrameProps) {
  const root = useRef<HTMLDivElement>(null);
  const fired = useRef(false);
  const cb = useRef(onOpen);
  useLayoutEffect(() => {
    cb.current = onOpen;
  });
  const hinged = reveal === "scroll" || open !== undefined || angle !== undefined;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const done = () => {
      if (fired.current) return;
      fired.current = true;
      cb.current?.();
    };
    const still = wantsStill();
    if (still && reveal === "scroll") el.dataset.kndfStill = "";
    if (reveal !== "scroll" || still) {
      if (open === undefined || open >= 1) done();
      return;
    }
    // A view() timeline follows the nearest scroll container, and overflow: hidden makes one that never scrolls. Use the
    // CSS timeline only when the nearest one is the page itself; otherwise drive the number from here.
    const native = typeof window.CSS?.supports === "function" && window.CSS.supports("animation-timeline: view()") && scrollsWithPage(el);
    if (!native) el.dataset.kndfDriver = "js";
    const measure = () => {
      const r = el.getBoundingClientRect();
      const p = openProgress(r.top, r.height, window.innerHeight);
      if (!native) el.style.setProperty("--kndf-p", String(p));
      if (p >= 0.98) done();
    };
    measure();
    return onScrollFrames(measure);
  }, [reveal, open]);

  const screenContent = (
    <>
      {children}
      {menuBar && <MenuBar menuBar={menuBar} />}
    </>
  );

  if (hinged) {
    return (
      <div ref={root} data-kndf-reveal={reveal} className={cn("relative mx-auto w-full", className)}>
        <Style />
        <FitLaptop>
          {(zoom) => (
            <Laptop3D open={reveal === "scroll" ? undefined : open} angle={angle} screen={screen} mark={mark} overlay={overlay} style={{ zoom }}>
              {screenContent}
            </Laptop3D>
          )}
        </FitLaptop>
      </div>
    );
  }
  return (
    <div ref={root} className={cn("relative mx-auto w-full", className)}>
      <div className={cn("relative rounded-[18px] bg-neutral-950 p-[clamp(6px,1.2%,12px)]", BODY)}>
        <div className={cn("relative aspect-[16/10] overflow-hidden rounded-[8px] bg-background", screenClassName)}>
          <div className="absolute inset-0">{screenContent}</div>
          {overlay}
        </div>
      </div>
      {!bare && (
        <div aria-hidden="true" className={cn("relative h-[clamp(8px,1.6vw,16px)] rounded-b-[14px] shadow-[0_10px_24px_-12px_rgb(0_0_0/.45)]", METAL)}>
          <span className="absolute top-0 left-1/2 h-[45%] w-[14%] -translate-x-1/2 rounded-b-[6px] bg-black/12 dark:bg-black/30" />
        </div>
      )}
    </div>
  );
}

/* ── DisplayFrame and PhoneFrame ── */

export interface DisplayFrameProps {
  /** The screen, clipped to a 16:9 panel. */
  children?: ReactNode;
  /** Drawn on top of the screen, e.g. a NotchIsland with shape="island" (an external display has no notch). */
  overlay?: ReactNode;
  className?: string;
  screenClassName?: string;
}

/** An external display: a thin bezel on a 16:9 panel, a neck and a foot. */
export function DisplayFrame({ children, overlay, className, screenClassName }: DisplayFrameProps) {
  return (
    <div className={cn("relative mx-auto w-full", className)}>
      <div className={cn("rounded-[12px] bg-neutral-900 p-[clamp(4px,0.7%,8px)]", BODY)}>
        <div className={cn("relative aspect-[16/9] overflow-hidden rounded-[5px] bg-background", screenClassName)}>
          {children}
          {overlay}
        </div>
      </div>
      <div aria-hidden="true" className={cn("mx-auto h-[clamp(20px,9%,64px)] w-[16%]", METAL)} />
      <div aria-hidden="true" className={cn("mx-auto h-[clamp(5px,1.2%,10px)] w-[34%] rounded-t-[4px] rounded-b-[10px] shadow-[0_10px_20px_-12px_rgb(0_0_0/.5)]", METAL)} />
    </div>
  );
}

export interface PhoneFrameProps {
  /** The screen, clipped to the phone's rounded screen. */
  children?: ReactNode;
  /** Drawn on top of the screen, e.g. a NotchIsland with shape="island". */
  overlay?: ReactNode;
  /** "landscape" lays the phone on its side (19.5:9), for a standby clock or a video. Default "portrait". */
  orientation?: "portrait" | "landscape";
  /** A charging stand under a landscape phone: a low cradle it leans in, with a short cable. Ignored in portrait. */
  stand?: boolean;
  className?: string;
  screenClassName?: string;
}

/**
 * A phone: a dark body around a tall rounded screen. Width from the parent, up to 360px by default (720px on its side).
 * On its side with `stand`, it leans back in a charging cradle, the way a phone sits on a bedside table at night.
 */
export function PhoneFrame({ children, overlay, orientation = "portrait", stand = false, className, screenClassName }: PhoneFrameProps) {
  const side = orientation === "landscape";
  if (!side) {
    return (
      <div className={cn("relative mx-auto w-full max-w-[360px] rounded-[48px] bg-neutral-950 p-[10px]", BODY, className)}>
        <div className={cn("relative aspect-[9/19.5] overflow-hidden rounded-[38px] bg-background", screenClassName)}>
          {children}
          {overlay}
        </div>
      </div>
    );
  }
  // On its side the radius and bezel follow the phone's own width (a container), so a small phone keeps its shape.
  const phone = (
    <div className={cn("relative w-full rounded-[clamp(20px,6.5cqw,48px)] bg-neutral-950 p-[clamp(5px,1.4cqw,10px)]", BODY)}>
      <div className={cn("relative aspect-[19.5/9] overflow-hidden rounded-[clamp(15px,5.2cqw,38px)] bg-background", screenClassName)}>
        {children}
        {overlay}
      </div>
    </div>
  );
  return (
    <div data-slot={stand ? "phone-stand" : undefined} className={cn("relative mx-auto w-full max-w-[720px] [container-type:inline-size]", className)}>
      {!stand && phone}
      {stand && <StandParts phone={phone} />}
    </div>
  );
}

function StandParts({ phone }: { phone: ReactNode }) {
  return (
    <>
      {/* The phone leans back a few degrees into the cradle. */}
      <div className="relative z-[1] origin-bottom [transform:perspective(1600px)_rotateX(7deg)]">{phone}</div>
      {/* The cradle: a low lip in front of the phone's lower edge, and its base on the table. */}
      <div aria-hidden="true" className="relative z-[2] mx-auto -mt-[3.2cqw] h-[4.4cqw] w-[56%] rounded-t-[1.2cqw] rounded-b-[0.8cqw] bg-[linear-gradient(to_bottom,#3a3f3d,#1f2322)] shadow-[inset_0_1px_0_rgb(255_255_255/.12)]" />
      <div aria-hidden="true" className="relative mx-auto h-[1.6cqw] w-[64%] rounded-b-[1.6cqw] bg-[#141716] shadow-[0_18px_30px_-10px_rgb(0_0_0/.7)]" />
      {/* The cable, out of the back of the base. */}
      <div aria-hidden="true" className="absolute right-[16%] bottom-[0.4cqw] h-[0.5cqw] w-[14%] rounded-full bg-[#2a2f2d]" />
    </>
  );
}

/* ── LaptopScroll ── */

export interface LaptopScrollProps {
  /** Above the laptop: it fades out as the lid opens. */
  title?: ReactNode;
  /** The screen content, in a 16:10 screen. */
  children?: ReactNode;
  /** Drawn on top of the screen, e.g. a NotchIsland. */
  overlay?: ReactNode;
  /** The mark on the back of the lid, seen while it is shut. Default none. */
  mark?: ReactNode;
  /** A small badge on the deck, bottom left. */
  badge?: ReactNode;
  /** Called once when the lid is open (40% into the section; at once when still). */
  onOpen?: () => void;
  /** Called with the progress (0 to 1) as it changes, on animation frames. Use it to scrub what plays on the screen. */
  onProgress?: (p: number) => void;
  className?: string;
}

/**
 * A section 180vh tall whose stage sticks under the header while you scroll through it: the Laptop3D model, shut at first
 * (the lid's back on the deck), opening around its hinge over the first 40% while the copy above fades. The open laptop
 * then holds while `onProgress` lets the page play on its screen, and settles a little at the end. The model is fitted to
 * the window once per resize (the smaller of a width rule and a height rule, so the open laptop takes about 85% of the
 * height under the header). Reduced motion, or ?still=1, shows the copy and the open laptop with no tall run.
 */
export function LaptopScroll({ title, children, overlay, mark, badge, onOpen, onProgress, className }: LaptopScrollProps) {
  const root = useRef<HTMLDivElement>(null);
  const fired = useRef(false);
  const cbs = useRef({ onOpen, onProgress });
  useLayoutEffect(() => {
    cbs.current = { onOpen, onProgress };
  });
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let scale = 1;
    const part = (s: string) => el.querySelector<HTMLElement>(s);
    const titleEl = part("[data-knls-title]");
    const fit = () => {
      scale = fitScale(window.innerWidth, window.innerHeight, { width: LAPTOP_DRAWN_W, height: LAPTOP_H }, 64);
      el.style.setProperty("--knls-fit", String(scale));
      if (el.hasAttribute("data-knls-still")) {
        const titleH = titleEl?.offsetHeight ?? 0;
        const stillScale = stillFitScale(window.innerWidth, window.innerHeight, { width: LAPTOP_DRAWN_W, height: LAPTOP_H }, titleH, 64);
        el.style.setProperty("--knls-still-fit", String(stillScale));
        el.style.setProperty("--knls-still-h", `${Math.ceil(LAPTOP_H * stillScale)}px`);
      }
    };
    const done = () => {
      if (fired.current) return;
      fired.current = true;
      cbs.current.onOpen?.();
    };
    if (wantsStill()) {
      el.dataset.knlsStill = "";
      fit();
      const ro = typeof ResizeObserver !== "undefined" && titleEl ? new ResizeObserver(fit) : null;
      if (ro && titleEl) ro.observe(titleEl);
      window.addEventListener("resize", fit, { passive: true });
      done();
      return () => {
        ro?.disconnect();
        window.removeEventListener("resize", fit);
      };
    }
    fit();
    const native = typeof window.CSS?.supports === "function" && window.CSS.supports("animation-timeline: view()") && scrollsWithPage(el);
    if (!native) el.dataset.knlsDriver = "js";
    const lid = part("[data-kn3-lid]");
    const dim = part("[data-kn3-dim]");
    const fronts = [...el.querySelectorAll<HTMLElement>("[data-kn3-front], [data-kn3-face]")];
    const scene = part("[data-knls-scene]");
    // Per frame: one layout read; writes only when the progress moved, and (without scroll-driven animations) straight to
    // the six elements' transform and opacity, never to an inherited value.
    let last = -1;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const p = stickProgress(r.top, r.height, window.innerHeight, 64);
      if (Math.abs(p - last) <= 0.002) return;
      last = p;
      if (!native) {
        const pose = laptopPose(p);
        if (lid) lid.style.transform = `rotateX(${pose.angle}deg)`;
        if (dim) dim.style.opacity = String((1 - pose.open) * 0.9);
        for (const f of fronts) f.style.opacity = String(pose.front);
        if (titleEl) {
          titleEl.style.opacity = String(pose.title);
          titleEl.style.transform = `translateY(${(1 - pose.title) * -24}px)`;
        }
        if (scene) scene.style.transform = `scale(${scale * (0.78 + 0.22 * Math.min(1, pose.open)) * (1 - 0.06 * pose.settle)})`;
      }
      cbs.current.onProgress?.(p);
      if (p >= 0.4) done();
    };
    measure();
    const stop = onScrollFrames(measure);
    window.addEventListener("resize", fit, { passive: true });
    return () => {
      stop();
      window.removeEventListener("resize", fit);
    };
  }, []);
  return (
    <div ref={root} data-knls="" className={cn("relative h-[180vh]", className)}>
      <Style />
      <div data-knls-stage="" className="sticky top-16 flex h-[calc(100vh-4rem)] flex-col items-center justify-center overflow-clip">
        {title && (
          <div data-knls-title="" className="absolute inset-x-0 top-[clamp(20px,5vh,52px)] z-10">
            {title}
          </div>
        )}
        <div data-knls-scene="" className="flex-none">
          <Laptop3D mark={mark} badge={badge} overlay={overlay}>
            {children}
          </Laptop3D>
        </div>
      </div>
    </div>
  );
}
