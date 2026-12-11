"use client";
/** @registry name="template-studio-landing" type="block" title="Generation studio landing page" description="A gallery-white landing page for an image and video generation studio, in light and dark: a prompt that renders four takes onto a photo of a prism in the studio, white light split into sets that rehang the wall, a salon hang of work, a render queue that keeps going, a price sheet driven by a credits slider, and a closing on the empty studio with a giant cropped set number." */

/**
 * StudioLandingTemplate: one page for a generative image and video studio. The world is a photo studio wall: prints in
 * white mats with small wall labels, hung on a photo of a prism in the studio, on a black band where white light splits
 * into six sets, on the bare wall, on a tray and on a photo of the empty studio. The recurring device is a round
 * spectrum stamp.
 *
 * Everything you touch is shared state: Generate renders the takes in the hero and the same job finishes in the queue;
 * the set you pick on the prism rehangs its wall, moves the stamp and names the giant closing line; the credits slider
 * prices the sheet. All copy, the pictures and the spectrum live in CONFIG.
 *
 * The pictures are demo files in /demo/studio/ of the docs site, not part of the block: pass your own through `images`.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { SiteHeader } from "../site/site-header";
import { Progress } from "../../progress";
import { Slider } from "../../slider";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../../accordion";
import { buttonClass } from "../../button";
import { wantsStill } from "../marketing/device-frame";
import { Flash } from "@/registry/knowns/lib/knowns/motion";
import { cn, paletteCss, type PaletteVars } from "@/registry/knowns/lib/knowns/utils";
import { COSTS, CREDIT_STOPS, creditSplit, held, planFor, planSentence, secondsLeft, shows, spend, takeNote, takesAt, tickQueue, type QueueJob, type WallFilter } from "./studio-landing-utils";

export interface StudioLandingTemplateProps {
  /** "auto" (default) follows the host page's theme; "light" or "dark" keeps one. */
  theme?: "auto" | "light" | "dark";
  /** Product name in the header, the copy and the footer. Default CONFIG.brand. */
  brand?: string;
  /** Pictures by id (prism, room, globe, desert, ridges, greenhouse, boat, fox, marble). Default DEMO_IMAGES. */
  images?: Partial<Record<ImageId, string>>;
  className?: string;
}

export type ImageId = "prism" | "prismSmall" | "room" | "roomSmall" | "closing" | "closingSmall" | "globe" | "desert" | "ridges" | "greenhouse" | "boat" | "fox" | "marble";

/** Demo pictures in /demo/studio/ of the docs site (generated for Knowns UI, see LICENSES.txt there). Not part of the block. */
export const DEMO_IMAGES: Record<ImageId, string> = {
  prism: "/demo/studio/prism.webp",
  prismSmall: "/demo/studio/prism-800.webp",
  room: "/demo/studio/room.webp",
  roomSmall: "/demo/studio/room-800.webp",
  closing: "/demo/studio/closing.webp",
  closingSmall: "/demo/studio/closing-800.webp",
  globe: "/demo/studio/globe.webp",
  desert: "/demo/studio/desert.webp",
  ridges: "/demo/studio/ridges.webp",
  greenhouse: "/demo/studio/greenhouse.webp",
  boat: "/demo/studio/boat.webp",
  fox: "/demo/studio/fox.webp",
  marble: "/demo/studio/marble.webp",
};

/** A crop of a picture: the visible part is `s` of the width, starting at (x, y), all fractions of the picture. */
type Crop = readonly [s: number, x: number, y: number];

interface Print {
  title: string;
  meta: string;
  image: ImageId;
  crop?: Crop;
}

/* ── Config: every word, the pictures and the spectrum ── */

export const CONFIG = {
  brand: "Prism Room",
  /** The prism's six bands, red to violet: the page's one accent. */
  spectrum: ["#e5484d", "#f18f01", "#f2c200", "#30a46c", "#3e63dd", "#8e4ec6"],
  nav: [
    { label: "The wall", href: "#wall" },
    { label: "Sets", href: "#sets" },
    { label: "Queue", href: "#queue" },
    { label: "Credits", href: "#credits" },
  ],
  hero: {
    eyebrow: ["Fig. 1", "Set 7, take 1 of 4"],
    line1: "Write the light.",
    line2: "We hang the set.",
    lead: "Describe a picture in one sentence; we render four takes and hang them.",
    caption: ["Fig. 2", "White light in, six sets out"],
    prompt: "A lighthouse in a snow globe, soft studio light",
    styles: ["Matte film", "Night glass", "Soft clay"],
    ratio: "4:5",
    credits: 56,
    secondsPerTake: 4,
    takes: [
      { image: "globe" },
      { image: "globe", crop: [0.526, 0.25, 0.28] },
      { image: "globe", crop: [0.769, 0.1, 0.15] },
      { image: "globe", crop: [0.6, 0.2, 0.05] },
    ] as { image: ImageId; crop?: Crop }[],
  },
  sets: {
    label: "Sets",
    title: ["Pick a colour.", "The wall rehangs."],
    lead: "Send white light through the prism, pick a band, and the wall shows only that set.",
    list: [
      {
        name: "Snow globes",
        count: 6,
        prints: [
          { title: "Lighthouse, wide", meta: "Image · 4 s", image: "globe" },
          { title: "Keeper's window", meta: "Image · 4 s", image: "globe", crop: [0.45, 0.32, 0.3] },
          { title: "Snowfall, close", meta: "Clip · 0:04", image: "globe", crop: [0.4, 0.05, 0.08] },
        ],
      },
      {
        name: "Desert at dusk",
        count: 4,
        prints: [
          { title: "Dunes, model", meta: "Image · 4 s", image: "desert" },
          { title: "One ridge, lit", meta: "Image · 4 s", image: "desert", crop: [0.42, 0.1, 0.42] },
          { title: "Last light", meta: "Clip · 0:06", image: "desert", crop: [0.4, 0, 0.36] },
        ],
      },
      {
        name: "Dusk ridges",
        count: 9,
        prints: [
          { title: "Ridges at dusk", meta: "Clip · 0:08", image: "ridges" },
          { title: "Fold, pink", meta: "Image · 4 s", image: "ridges", crop: [0.5, 0.3, 0.25] },
          { title: "Shadow line", meta: "Image · 4 s", image: "ridges", crop: [0.45, 0.45, 0.5] },
        ],
      },
      {
        name: "Greenhouse at night",
        count: 7,
        prints: [
          { title: "Greenhouse, wide", meta: "Video · 0:05 · Night set", image: "greenhouse" },
          { title: "Door, one lamp", meta: "Image · 4 s", image: "greenhouse", crop: [0.417, 0.18, 0.36] },
          { title: "Ferns under glass", meta: "Image · 4 s", image: "greenhouse", crop: [0.385, 0.2, 0.52] },
        ],
      },
      {
        name: "Ink rivers",
        count: 5,
        prints: [
          { title: "Paper boat", meta: "Image · 4 s", image: "boat" },
          { title: "Fold and wake", meta: "Image · 4 s", image: "boat", crop: [0.45, 0.32, 0.2] },
          { title: "Night water", meta: "Clip · 0:05", image: "boat", crop: [0.42, 0.55, 0.55] },
        ],
      },
      {
        name: "Ceramics",
        count: 8,
        prints: [
          { title: "Fox, glazed", meta: "Image · 4 s", image: "fox" },
          { title: "Marble, gold edge", meta: "Image · full size", image: "marble" },
          { title: "Tail, close", meta: "Image · 4 s", image: "fox", crop: [0.42, 0.08, 0.25] },
        ],
      },
    ] as { name: string; count: number; prints: Print[] }[],
  },
  wall: {
    label: "The wall",
    title: "This month, on the wall.",
    lead: "Every render lands here with its label: what it is, which set and what it cost.",
    filters: [
      { id: "all", label: "All" },
      { id: "image", label: "Images" },
      { id: "clip", label: "Clips" },
      { id: "style", label: "Saved styles" },
    ] as { id: WallFilter; label: string }[],
    pieces: [
      { title: "Ridges at dusk", meta: "Clip · 0:08 · Dusk ridges", image: "ridges", kind: "clip", length: "0:08", at: [0, 40, 300, 375] },
      { title: "Fox, glazed", meta: "Image · Ceramics · 4 s", image: "fox", kind: "image", at: [350, 0, 250, 250] },
      { title: "Paper boat", meta: "Image · Ink rivers · 4 s", image: "boat", kind: "image", at: [650, 60, 380, 280] },
      { title: "Marble, gold edge", meta: "Image · full size · 2 credits", image: "marble", kind: "image", style: true, at: [1080, 0, 220, 275] },
      { title: "Greenhouse, wide", meta: "Clip · 0:05 · Night set", image: "greenhouse", kind: "clip", length: "0:05", style: true, at: [350, 330, 250, 162] },
      { title: "Lighthouse, take 1", meta: "Image · Snow globes · 4 s", image: "globe", kind: "image", at: [1080, 360, 220, 275] },
      { title: "Ridges, wide crop", meta: "Image · upscaled to 4K", image: "ridges", crop: [0.769, 0.1, 0.4], kind: "image", at: [650, 420, 380, 210] },
    ] as (Print & { kind: "image" | "clip"; length?: string; style?: boolean; at: readonly [x: number, y: number, w: number, h: number] })[],
    total: 39,
  },
  queue: {
    label: "Queue",
    title: "The queue keeps rendering while you write.",
    lead: "Start a clip, write the next prompt; each job shows its cost before it starts.",
    jobs: [
      { id: "hero", title: "", what: "4 takes", image: "globe", credits: 4, pct: 100, seconds: 16 },
      { id: "mountains", title: "Mountains at dusk", what: "8 s clip", image: "ridges", credits: 80, pct: 67, seconds: 60 },
      { id: "boat", title: "Paper boat", what: "to 4K", image: "boat", credits: 6, pct: 0, seconds: 12 },
    ] as (QueueJob & { title: string; what: string; image: ImageId })[],
    style: { name: "Night glass", from: "Greenhouse, wide" },
  },
  credits: {
    label: "Credits",
    title: "Credits, spent like light.",
    lead: "One standard image costs 1 credit, and the cost shows before you press Generate.",
    costs: [
      ["Image, standard", `${COSTS.image} credit`],
      ["Image, full size", `${COSTS.fullSize} credits`],
      ["Clip, per second", `${COSTS.clipSecond} credits`],
      ["Upscale to 4K", `${COSTS.upscale} credits`],
      ["Saved style", "free"],
    ],
    sheet: "Studio plan · price list",
    start: 1200,
  },
  questions: {
    label: "Questions",
    title: "Before you start.",
    lead: "Short answers to what people ask before their first set.",
    items: [
      ["What is a credit?", "One image at standard size costs 1 credit; clips cost 10 a second."],
      ["Do I own what I make?", "Yes: every piece you render is yours to use, sell and print."],
      ["Can I keep a style across a series?", "Save a style from any piece and its colour, light and grain carry to the next prompts."],
      ["What happens to my prompts?", "They stay in your account and are never used to train a model."],
      ["Can a team share one wall?", "On Lab a team shares one wall, one queue and one pool of credits."],
    ],
    helper: { label: "Studio desk", text: "Not sure which plan fits your series? Send us three prompts and we will tell you.", cta: "Ask the desk", note: "replies in a day" },
  },
  closing: {
    caption: ["07 / 07", "The room is empty"],
    title: ["Book the room.", "The first set is on us."],
    note: "60 credits a month, no card",
  },
  footer: ["Docs", "Licence", "Privacy"],
} as const;

/* ── Palette ── */

const LIGHT = {
  "--background": "#f6f5f1",
  "--foreground": "#141414",
  "--card": "#ffffff",
  "--card-foreground": "#141414",
  "--popover": "#ffffff",
  "--popover-foreground": "#141414",
  "--muted": "#f3f2ee",
  "--muted-foreground": "#6b6b66",
  "--border": "rgb(20 20 20 / 0.1)",
  "--input": "rgb(20 20 20 / 0.16)",
  "--secondary": "#f3f2ee",
  "--secondary-foreground": "#141414",
  "--accent": "#f3f2ee",
  "--accent-foreground": "#141414",
  "--primary": "#141414",
  "--primary-foreground": "#ffffff",
  "--kn-accent": "#141414",
  "--pr-stage": "#f0f0ed",
  "--pr-tray": "#e2e0da",
  "--pr-band": "#121211",
  "--pr-band-ink": "#f2f1ec",
  "--pr-band-muted": "#8d8a83",
} satisfies PaletteVars;

const DARK = {
  "--background": "#0e0e0d",
  "--foreground": "#f2f1ec",
  "--card": "#1a1a18",
  "--card-foreground": "#f2f1ec",
  "--popover": "#1a1a18",
  "--popover-foreground": "#f2f1ec",
  "--muted": "#242422",
  "--muted-foreground": "#9a978f",
  "--border": "rgb(255 255 255 / 0.1)",
  "--input": "rgb(255 255 255 / 0.14)",
  "--secondary": "#242422",
  "--secondary-foreground": "#f2f1ec",
  "--accent": "#242422",
  "--accent-foreground": "#f2f1ec",
  "--primary": "#f2f1ec",
  "--primary-foreground": "#141414",
  "--kn-accent": "#f2f1ec",
  "--pr-stage": "#1a1a18",
  "--pr-tray": "#181816",
  "--pr-band": "#1c1c1a",
  "--pr-band-ink": "#f2f1ec",
  "--pr-band-muted": "#8d8a83",
} satisfies PaletteVars;

const ID = "studio-landing";
const decl = (v: PaletteVars, scheme: "light" | "dark") => `${Object.entries(v).map(([k, val]) => `${k}:${val}`).join(";")};color-scheme:${scheme}`;
/** The page palette, plus `.pr-light`: objects on a photo stay light in either theme. */
const PALETTE_CSS = `${paletteCss(ID, LIGHT, DARK)}[data-palette="${ID}"] .pr-light{${decl(LIGHT, "light")};color:var(--foreground)}`;

/** The display face: a light, wide grotesk. `font-stretch` widens it where the system face has a width axis. */
const DISPLAY = "font-light tracking-[-0.035em] sm:[font-stretch:118%]";
const LIFT = "shadow-[0_22px_44px_rgb(0_0_0/0.18),0_2px_4px_rgb(0_0_0/0.08)]";
const LIFT_SOFT = "shadow-[0_10px_26px_rgb(0_0_0/0.1),0_2px_4px_rgb(0_0_0/0.06)]";

/* ── Small parts ── */

function Mark({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-[15px] font-medium tracking-[0.04em] uppercase [font-stretch:125%]">
      <svg aria-hidden viewBox="0 0 22 20" className="h-5 w-[22px]">
        <path d="M11 1 21 19H1Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M0 12.5 9 11" stroke="currentColor" strokeWidth="1.4" />
        {CONFIG.spectrum.map((c, i) => (
          <path key={c} d={`M13 11 22 ${7.5 + i * 1.6}`} stroke={c} strokeWidth="1.1" />
        ))}
      </svg>
      {name}
    </span>
  );
}

/** A row of tiny mono labels, the page's figure captions. */
function Mono({ parts, className }: { parts: readonly string[]; className?: string }) {
  return (
    <p className={cn("flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11px] tracking-[0.08em] uppercase", className)}>
      {parts.map((p) => (
        <span key={p}>{p}</span>
      ))}
    </p>
  );
}

/** The recurring device: a round stamp ringed by the six bands of the spectrum. */
function SpectrumDot({ top, big, size = 88, className }: { top: string; big: ReactNode; size?: number; className?: string }) {
  const ring = `conic-gradient(${CONFIG.spectrum.map((c, i) => `${c} ${(i * 100) / 6}% ${((i + 1) * 100) / 6}%`).join(",")})`;
  return (
    <div aria-hidden className={cn("grid flex-none place-items-center rounded-full p-2", LIFT_SOFT, className)} style={{ width: size, height: size, background: ring }}>
      <div className="grid size-full place-items-center rounded-full bg-[#141414] text-center text-white">
        <div>
          <p className="font-mono text-[9px] tracking-[0.08em] text-white/80 uppercase">{top}</p>
          <p className="mt-0.5 text-[18px] leading-none font-medium [font-stretch:125%]">{big}</p>
        </div>
      </div>
    </div>
  );
}

/**
 * Places an object at its spot on a stage. From 1280px up the stage is a fixed-height board and the object sits at
 * (x, y) of a `base`-wide drawing, turned by `r` degrees (Figma's sign: positive turns left). Below that it flows.
 */
function Placed({ x, y, r = 0, base = 1312, z, m, className, children }: { x: number; y: number; r?: number; base?: number; z?: number; m?: readonly [x: number, y: number, w: number, r?: number]; className?: string; children: ReactNode }) {
  const phone: Record<string, string> = m ? { "--mx": `${(m[0] / 390) * 100}%`, "--my": `${m[1]}px`, "--mw": `${(m[2] / 390) * 100}%`, "--mr": `${-(m[3] ?? 0)}deg` } : {};
  return (
    <div className={cn("relative w-full xl:absolute xl:left-(--x) xl:top-(--y) xl:w-auto xl:rotate-(--r)", m && "max-sm:absolute max-sm:top-(--my) max-sm:left-(--mx) max-sm:w-(--mw) max-sm:rotate-(--mr)", className)} style={{ "--x": `${(x / base) * 100}%`, "--y": `${y}px`, "--r": `${-r}deg`, zIndex: z, ...phone } as CSSProperties}>
      {children}
    </div>
  );
}

/** A stage: a board on wide screens, a column of objects on narrow ones. */
function Stage({ h, mh, base = 1312, className, children, label }: { h: number; /** A phone board this tall (390 wide drawing) instead of a column. */ mh?: number; base?: number; className?: string; children: ReactNode; label?: string }) {
  return (
    <div role={label ? "group" : undefined} aria-label={label} className={cn("relative mx-auto flex w-full flex-col items-center gap-6 xl:block xl:h-(--h)", mh && "max-sm:block max-sm:h-(--mh)", className)} style={{ "--h": `${h}px`, "--mh": `${mh}px`, maxWidth: base } as CSSProperties}>
      {children}
    </div>
  );
}

/**
 * A picture, cropped to the part a print shows: it covers its box, then zooms by 1/s towards the point that keeps the
 * crop's corner at (x, y), so a crop never shows past the picture's edge whatever the box's shape.
 */
function Picture({ src, crop, ratio, className }: { src: string; crop?: Crop; ratio?: number; className?: string }) {
  const [s, x, y] = crop ?? [1, 0, 0];
  const origin = (v: number) => (s >= 1 ? 50 : Math.min(100, Math.max(0, (v / (1 - s)) * 100)));
  return (
    <span className={cn("relative block overflow-hidden bg-[#e3e0d9]", className)} style={ratio ? { aspectRatio: ratio } : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */}
      <img src={src} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" style={s < 1 ? { transform: `scale(${1 / s})`, transformOrigin: `${origin(x)}% ${origin(y)}%` } : undefined} />
    </span>
  );
}

/**
 * A print in a white mat. `w` and `h` are the picture's size at 1440; it scales down with the column on narrow screens.
 * `render` (0 to 100) veils the part below the render line.
 */
function PrintMat({ src, crop, w, h, mat = 14, render, length, label, className }: { src: string; crop?: Crop; w: number; h: number; mat?: number; render?: number; length?: string; label: string; className?: string }) {
  return (
    <figure role="img" aria-label={label} className={cn("relative w-full bg-white", LIFT_SOFT, className)} style={{ maxWidth: w + mat * 2, padding: mat }}>
      <span className="relative block">
        <Picture src={src} crop={crop} ratio={w / h} className="w-full" />
        {render != null && render < 100 && (
          <span aria-hidden className="absolute inset-x-0 bottom-0" style={{ top: `${render}%` }}>
            <span className="absolute inset-0 bg-[#e3e0d9]/60 backdrop-blur-[6px]" />
            <span className="absolute inset-x-0 top-0 h-0.5 bg-[#141414]" />
          </span>
        )}
      </span>
      {length && (
        <span aria-hidden className="absolute top-(--p) left-(--p) inline-flex h-[26px] items-center gap-1.5 rounded-full bg-black/55 px-2.5 text-white" style={{ "--p": `${mat + 12}px` } as CSSProperties}>
          <span className="text-[9px]">▶</span>
          <span className="font-mono text-[11px]">{length}</span>
        </span>
      )}
    </figure>
  );
}

/** The small text under a print: the title and one mono line. */
function WallLabel({ title, meta, className, dark }: { title: string; meta: string; className?: string; dark?: boolean }) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <p className={cn("text-[13px] font-medium", dark ? "text-(--pr-band-ink)" : "text-foreground")}>{title}</p>
      <p className={cn("font-mono text-[10.5px] leading-snug", dark ? "text-(--pr-band-muted)" : "text-muted-foreground")}>{meta}</p>
    </div>
  );
}

/** A section head: an 11px figure label, a 68px line and one sentence. */
function Head({ n, label, title, lead, id, dark, className }: { n: number; label: string; title: ReactNode; lead: string; id: string; dark?: boolean; className?: string }) {
  return (
    <div className={cn("mx-auto grid w-full max-w-[1440px] items-end gap-5 px-4 pt-20 pb-10 sm:px-16 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-14 xl:pt-28 xl:pb-14", className)}>
      <div className="flex flex-col gap-4">
        <Mono parts={[`0${n} / 07`, label]} className={dark ? "text-(--pr-band-muted)" : "text-muted-foreground"} />
        <h2 id={id} className={cn("text-[clamp(38px,5.2vw,68px)] leading-[1.02] text-balance", DISPLAY)}>{title}</h2>
      </div>
      <p className={cn("text-[17px] leading-relaxed", dark ? "text-(--pr-band-ink)/65" : "text-muted-foreground")}>{lead}</p>
    </div>
  );
}

/** White light through a prism into the six bands, the chosen one lit. Drawn on a 470 by 600 board, the bands end where the set chips sit. */
function PrismSplit({ chosen, className }: { chosen: number; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 470 600" className={className}>
      <path d="M0 311 L150 298" stroke="white" strokeOpacity="0.95" strokeWidth="9" strokeLinecap="round" />
      {CONFIG.spectrum.map((c, i) => {
        const y = 60 + i * 96;
        const y0 = 293 + i * 3;
        return <path key={c} d={`M178 ${y0} L470 ${y - 10} L470 ${y + 10} L178 ${y0 + 3}Z`} fill={c} fillOpacity={i === chosen ? 0.95 : 0.3} className="transition-[fill-opacity] duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none" />;
      })}
      <path d="M140 219 213 349H67Z" fill="white" fillOpacity="0.12" stroke="white" strokeOpacity="0.55" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

/** The same split, laid flat for narrow screens: 358 by 150, the bands fanning to the right edge. */
function PrismSplitFlat({ chosen, className }: { chosen: number; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 358 150" className={className}>
      <path d="M0 80 L120 72" stroke="white" strokeOpacity="0.95" strokeWidth="6" strokeLinecap="round" />
      {CONFIG.spectrum.map((c, i) => {
        const y = 12 + i * 25.2;
        return <path key={c} d={`M150 ${70 + i * 2} L358 ${y} L358 ${y + 10} L150 ${72 + i * 2}Z`} fill={c} fillOpacity={i === chosen ? 0.95 : 0.3} className="transition-[fill-opacity] duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none" />;
      })}
      <path d="M128 30 176 112H80Z" fill="white" fillOpacity="0.12" stroke="white" strokeOpacity="0.55" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

/* ── The page ── */

export function StudioLandingTemplate({ brand = CONFIG.brand, images, theme = "auto", className }: StudioLandingTemplateProps) {
  const C = CONFIG;
  const img = (id: ImageId) => images?.[id] ?? DEMO_IMAGES[id];
  const still = useStill();

  /* Hero: the composer renders takes one after another. The page opens mid-render, as in Fig. 1. */
  const per = 1600;
  const [prompt, setPrompt] = useState<string>(C.hero.prompt);
  const [style, setStyle] = useState(0);
  const [takes, setTakes] = useState(4);
  const [credits, setCredits] = useState<number>(C.hero.credits);
  const [elapsed, setElapsed] = useState(per * 2.62);
  const [rendering, setRendering] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const heroSeen = useSeen(heroRef);
  const takeStates = takesAt(elapsed, takes, per);
  const done = takeStates.every((t) => t.status === "done");
  const current = takeStates.findIndex((t) => t.status === "rendering");
  const afterCurrent = current >= 0 && current + 1 < takes ? current + 2 : undefined;

  // The hero renders while it is on screen and has takes left.
  if (!still && heroSeen && !done && !rendering) setRendering(true);
  if (done && rendering) setRendering(false);
  useEffect(() => {
    if (still || !heroSeen || done) return;
    const t = setInterval(() => setElapsed((e) => e + 100), 100);
    return () => clearInterval(t);
  }, [still, heroSeen, done, rendering]);

  const generate = () => {
    const left = spend(credits, takes);
    if (left == null || rendering) return;
    setCredits(left);
    setElapsed(still ? takes * per : 0);
    setRendering(!still);
  };
  const enough = spend(credits, takes) != null;

  /* Sets: the band you pick rehangs the wall and names the closing. */
  const [chosen, setChosen] = useState(3);
  const set = C.sets.list[chosen]!;

  /* The wall: filters dim what does not match. */
  const [filter, setFilter] = useState<WallFilter>("all");
  const wallTotal = (f: WallFilter) => (f === "all" ? C.wall.total : C.wall.pieces.filter((p) => shows(p, f)).length);

  /* The queue keeps going while it is on screen; the first job is the hero's render. */
  const [jobs, setJobs] = useState<QueueJob[]>(() => C.queue.jobs.map(({ id, credits: c, pct, seconds }) => ({ id, credits: c, pct, seconds })));
  const [paused, setPaused] = useState(false);
  const queueRef = useRef<HTMLElement>(null);
  const queueSeen = useSeen(queueRef);
  const heroPct = done ? 100 : Math.round(takeStates.reduce((s, t) => s + t.pct, 0) / takes);
  const live = jobs.map((j) => (j.id === "hero" ? { ...j, pct: heroPct, credits: takes } : j));
  const queueBusy = live.some((j) => j.id !== "hero" && j.pct < 100);
  useEffect(() => {
    if (still || !queueSeen || paused || !queueBusy) return;
    const t = setInterval(() => setJobs((js) => tickQueue(js.map((j) => (j.id === "hero" ? { ...j, pct: 100 } : j)), 100 / 60)), 1000);
    return () => clearInterval(t);
  }, [still, queueSeen, paused, queueBusy]);
  const mountains = live.find((j) => j.id === "mountains")!;

  /* Credits: the slider walks the stops and prices the sheet. */
  const [stop, setStop] = useState<number>(CREDIT_STOPS.indexOf(C.credits.start as (typeof CREDIT_STOPS)[number]));
  const month = CREDIT_STOPS[stop]!;
  const plan = planFor(month);
  const split = creditSplit(month);
  const splitColour = [C.spectrum[0], C.spectrum[2], C.spectrum[4], C.spectrum[5]];

  const shortPrompt = prompt.split(",")[0]!.trim() || "Untitled";

  return (
    <div data-palette={ID} data-theme={theme === "auto" ? undefined : theme} className={cn("relative isolate w-full overflow-x-clip bg-background text-foreground", theme === "dark" && "dark", className)}>
      <style href="kn-palette-studio-landing" precedence="default">{PALETTE_CSS}</style>
      <SiteHeader brand={<Mark name={brand} />} brandLabel={brand} nav={[...C.nav]} signIn={{ label: "Sign in", href: "#" }} cta={{ label: "Start creating", href: "#start" }} variant="minimal" />

      <main>
        {/* Hero: architectural two-column masthead calibrated so both headline and Fig. 2 studio wall frame cleanly in 1440x900. */}
        <section ref={heroRef} aria-labelledby="pr-hero" className="mx-auto grid w-full max-w-[1440px] gap-5 px-4 pt-6 pb-6 sm:px-16 sm:pt-7 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-end lg:gap-12 xl:pt-8 xl:pb-7">
          <div className="flex flex-col gap-3">
            <Mono parts={C.hero.eyebrow} className="text-muted-foreground" />
            <h1 id="pr-hero" className={cn("text-[clamp(38px,11vw,52px)] leading-[0.98] sm:text-[clamp(52px,5.6vw,78px)] sm:leading-[0.95]", DISPLAY)}>
              <span className="block">{C.hero.line1}</span>
              <span className="block text-muted-foreground/75">{C.hero.line2}</span>
            </h1>
          </div>
          <div className="flex flex-col gap-4 lg:pb-1">
            <p className="max-w-[400px] text-[15.5px] leading-relaxed text-muted-foreground sm:text-[16.5px]">{C.hero.lead}</p>
            <div className="flex flex-wrap items-center gap-4">
              <a href="#start" className={cn(buttonClass("primary", "lg"), "rounded-[10px] max-sm:h-11 max-sm:text-[15px]")}>Start creating</a>
              <a href="#wall" className="text-[14px] font-medium underline decoration-foreground/30 underline-offset-4 transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:decoration-foreground">See the wall</a>
            </div>
          </div>
        </section>

        {/* Fig. 2: the takes and live prompt composer, hung on a full-bleed photo of the prism in the studio. */}
        <section aria-label="Fig. 2, the takes on the wall" className="pr-light relative isolate overflow-hidden border-y border-border bg-(--pr-stage) py-10 text-foreground max-sm:py-0 sm:px-8 xl:px-0 xl:py-0">
          {/* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */}
          <img src={img("prism")} srcSet={`${img("prismSmall")} 800w, ${img("prism")} 1344w`} sizes="100vw" alt="" width={1344} height={768} fetchPriority="high" className="absolute inset-0 -z-10 size-full object-cover object-left" />
          <Stage h={596} mh={620} base={1440} label="Four takes of one prompt">
            <Mono parts={C.hero.caption} className="w-full text-[#121211] max-sm:absolute max-sm:top-[18px] max-sm:left-4 xl:absolute xl:top-7 xl:left-16" />
            <Placed x={776} y={40} base={1440} z={2} m={[20, 56, 216, 1]} className="xl:w-[356px]">
              <PrintMat src={img(C.hero.takes[0]!.image)} crop={C.hero.takes[0]!.crop} w={328} h={410} mat={14} render={takeStates[0]!.pct} label={`Take 1: ${prompt}`} className="max-sm:p-2.5!" />
              <WallLabel title={`Take 1 of ${takes}`} meta={`${prompt} · ${C.hero.styles[style]} · ${C.hero.ratio} · ${takeNote(takeStates[0]!, C.hero.secondsPerTake)}`} className="mt-2.5 px-3 [&_p:last-child]:text-[#141414]/78 max-sm:mx-2.5 max-sm:-mt-1 max-sm:bg-white max-sm:px-2.5 max-sm:py-2 max-sm:[&_p:last-child]:line-clamp-1" />
            </Placed>
            {takes > 1 && (
              <Placed x={1168} y={40} base={1440} z={2} m={[250, 44, 126, -3]} className="xl:w-[208px]">
                <PrintMat src={img(C.hero.takes[1]!.image)} crop={C.hero.takes[1]!.crop} w={188} h={198} mat={10} render={takeStates[1]!.pct} label="Take 2, closer" className="max-sm:p-[7px]!" />
                <WallLabel title="Take 2" meta={takeNote(takeStates[1]!, C.hero.secondsPerTake, takeStates[1]!.status === "rendering" ? afterCurrent : undefined)} className="mt-1.5 px-0.5 [&_p:last-child]:text-[#141414]/78 max-sm:hidden" />
              </Placed>
            )}
            {takes > 2 && (
              <Placed x={1168} y={302} base={1440} z={2} m={[252, 206, 126, 2]} className="xl:w-[208px]">
                <div className="relative">
                  <PrintMat src={img(C.hero.takes[2]!.image)} crop={C.hero.takes[2]!.crop} w={188} h={198} mat={10} render={takeStates[2]!.pct} label="Take 3" className="max-sm:p-[7px]!" />
                  {takeStates[2]!.status === "rendering" && (
                    <div className={cn("absolute inset-x-[18px] top-[92px] rounded-[8px] bg-white px-3 py-2 max-sm:inset-x-1 max-sm:top-[96px] max-sm:px-2 max-sm:py-2", LIFT_SOFT)}>
                      <Progress value={takeStates[2]!.pct} size="sm" label="Rendering" valueLabel="top" className="text-[11.5px]" />
                    </div>
                  )}
                </div>
                <WallLabel title="Take 3" meta={takeNote(takeStates[2]!, C.hero.secondsPerTake, afterCurrent)} className="mt-1.5 px-0.5 [&_p:last-child]:text-[#141414]/78 max-sm:hidden" />
              </Placed>
            )}
            <Placed x={64} y={292} r={-1} base={1440} z={3} m={[16, 396, 358, -1]} className="xl:w-[388px]">
              <form
                aria-label="Prompt"
                onSubmit={(e) => {
                  e.preventDefault();
                  generate();
                }}
                className={cn("w-full rounded-[14px] bg-card p-5 sm:max-w-[388px] sm:rounded-[12px]", LIFT)}
              >
                <label className="block">
                  <span className="font-mono text-[10.5px] tracking-[0.08em] text-muted-foreground uppercase">Prompt</span>
                  <textarea value={prompt} onChange={(e) => setPrompt(e.target.value.slice(0, 120))} rows={2} className="mt-2 block w-full resize-none bg-transparent text-[19px] leading-snug font-medium outline-none" />
                </label>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setStyle((s) => (s + 1) % C.hero.styles.length)} className="inline-flex h-9 sm:h-7 items-center gap-1.5 rounded-[7px] bg-muted px-2.5 text-[12px]">
                    <span className="text-muted-foreground">Style</span> <span className="font-medium">{C.hero.styles[style]}</span>
                  </button>
                  <span className="inline-flex h-9 sm:h-7 items-center gap-1.5 rounded-[7px] bg-muted px-2.5 text-[12px]">
                    <span className="text-muted-foreground">Ratio</span> <span className="font-medium">{C.hero.ratio}</span>
                  </span>
                  <button type="button" aria-label={`Takes: ${takes}`} onClick={() => !rendering && setTakes((t) => (t % 4) + 1)} className="inline-flex h-9 sm:h-7 items-center gap-1.5 rounded-[7px] bg-muted px-2.5 text-[12px]">
                    <span className="text-muted-foreground">Takes</span> <span className="font-medium">{takes}</span>
                  </button>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <span aria-live="polite" className="font-mono text-[11.5px] text-muted-foreground">
                    {takes * COSTS.image} credits · <Flash value={credits}>{credits}</Flash> left
                  </span>
                  <button type="submit" disabled={!enough || rendering} className={cn(buttonClass("primary", "sm"), "rounded-[8px] max-sm:h-11 max-sm:px-4 max-sm:text-[15px]")}>
                    {rendering ? "Rendering…" : enough ? "Generate" : "Out of credits"}
                  </button>
                </div>
              </form>
            </Placed>
            <Placed x={1094} y={14} r={-8} base={1440} z={4} m={[206, 30, 64, -8]} className="hidden max-sm:block xl:block">
              <SpectrumDot top="Take" big={`${done ? takes : Math.max(1, current + 1)}/${takes}`} size={86} className="max-sm:size-16! max-sm:p-[7px]" />
            </Placed>
            <Mono parts={["01 / 07"]} className="w-full text-[#121211] max-sm:hidden xl:absolute xl:left-16 xl:bottom-6 xl:w-auto" />
          </Stage>
        </section>

        {/* 02: sets, the black band. White light splits; the band you pick rehangs its wall. */}
        <section id="sets" aria-labelledby="pr-sets" className="mt-16 bg-(--pr-band) pb-16 text-(--pr-band-ink) xl:mt-0 xl:pb-24">
          <Head n={2} id="pr-sets" label={C.sets.label} dark title={<>{C.sets.title[0]}<br />{C.sets.title[1]}</>} lead={C.sets.lead} />
          <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-16">
            <Stage h={650} className="grid grid-cols-2 items-start gap-x-4 gap-y-6 xl:block">
              <PrismSplitFlat chosen={chosen} className="col-span-2 w-full max-w-[520px] xl:hidden" />
              <Placed x={0} y={0} className="hidden xl:block xl:w-[470px]">
                <PrismSplit chosen={chosen} className="h-[600px] w-[470px]" />
              </Placed>
              <div role="radiogroup" aria-label="Sets" className="col-span-2 mb-2 grid w-full grid-cols-2 gap-2 sm:flex sm:flex-wrap xl:contents">
                {C.sets.list.map((s, i) => {
                  const on = i === chosen;
                  return (
                    <Placed key={s.name} x={482} y={42 + i * 96} className="sm:w-auto">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setChosen(i)}
                        className={cn("inline-flex h-11 w-full items-center gap-2 rounded-full px-3 text-[13px] font-medium sm:w-auto sm:gap-2.5 sm:px-3.5 sm:text-[14px] xl:h-9 transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)", on ? "bg-(--pr-band-ink) text-[#141414]" : "text-(--pr-band-ink)/80 ring-1 ring-white/15 hover:text-(--pr-band-ink) xl:ring-0")}
                      >
                        <span aria-hidden className="size-2.5 flex-none rounded-full" style={{ background: C.spectrum[i] }} />
                        <span className="truncate">{s.name}</span>
                        <span className={cn("font-mono text-[11px]", on ? "text-[#6b6b66]" : "text-(--pr-band-muted)")}>{s.count}</span>
                      </button>
                    </Placed>
                  );
                })}
              </div>
              <Placed x={800} y={30} className="col-span-2 xl:w-[420px]">
                <Flash value={chosen} className="block">
                  <PrintMat src={img(set.prints[0]!.image)} crop={set.prints[0]!.crop} w={420} h={273} mat={0} label={set.prints[0]!.title} />
                </Flash>
                <WallLabel dark title={set.prints[0]!.title} meta={set.prints[0]!.meta} className="mt-3" />
              </Placed>
              <Placed x={800} y={370} className="xl:w-[200px]">
                <Flash value={chosen} className="block">
                  <PrintMat src={img(set.prints[1]!.image)} crop={set.prints[1]!.crop} w={200} h={250} mat={0} label={set.prints[1]!.title} />
                </Flash>
                <WallLabel dark title={set.prints[1]!.title} meta={set.prints[1]!.meta} className="mt-3" />
              </Placed>
              <Placed x={1020} y={370} className="xl:w-[200px]">
                <Flash value={chosen} className="block">
                  <PrintMat src={img(set.prints[2]!.image)} crop={set.prints[2]!.crop} w={200} h={160} mat={0} label={set.prints[2]!.title} />
                </Flash>
                <WallLabel dark title={set.prints[2]!.title} meta={set.prints[2]!.meta} className="mt-3" />
                <p aria-live="polite" className="mt-5 font-mono text-[11px] text-(--pr-band-muted)">
                  {set.count} pieces · showing 3
                </p>
              </Placed>
              <Placed x={1180} y={0} r={8} className="col-span-2 -mt-14 flex justify-end xl:mt-0 xl:block">
                <SpectrumDot top="Set" big={set.count} size={84} className="max-sm:size-16! max-sm:p-[7px]" />
              </Placed>
            </Stage>
          </div>
        </section>

        {/* 03: the wall, a salon hang on the bare page. */}
        <section id="wall" aria-labelledby="pr-wall">
          <div className="mx-auto flex w-full max-w-[1440px] flex-col justify-between gap-6 px-4 pt-20 pb-10 sm:px-16 lg:flex-row lg:items-end xl:pt-28 xl:pb-12">
            <div className="flex flex-col gap-4">
              <Mono parts={["03 / 07", C.wall.label]} className="text-muted-foreground" />
              <h2 id="pr-wall" className={cn("text-[clamp(38px,5.2vw,68px)] leading-[1.02]", DISPLAY)}>{C.wall.title}</h2>
              <p className="max-w-[520px] text-[17px] leading-relaxed text-muted-foreground">{C.wall.lead}</p>
            </div>
            <div role="radiogroup" aria-label="Show on the wall" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:gap-1.5 sm:overflow-visible sm:px-0 sm:pb-0">
              {C.wall.filters.map((f) => {
                const on = f.id === filter;
                return (
                  <button key={f.id} type="button" role="radio" aria-checked={on} onClick={() => setFilter(f.id)} className={cn("inline-flex h-11 flex-none items-center rounded-full px-4 text-[14px] font-medium whitespace-nowrap transition-colors sm:h-[30px] sm:px-3 sm:text-[12.5px] duration-(--kn-dur-fast) ease-(--kn-ease-out)", on ? "bg-foreground text-background" : "bg-card text-muted-foreground ring-1 ring-border hover:text-foreground")}>
                    {f.label} {on && <span className="ml-1.5 font-mono text-[11px] opacity-70">{wallTotal(f.id)}</span>}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mx-auto w-full max-w-[1440px] px-4 pb-8 sm:px-16 xl:pb-24">
            <Stage h={720} className="block columns-2 gap-4 sm:columns-3 xl:columns-auto">
              {C.wall.pieces.map((p) => {
                const [x, y, w, h] = p.at;
                const lit = shows(p, filter);
                return (
                  <Placed key={p.title} x={x} y={y} className={cn("mb-6 break-inside-avoid xl:mb-0", "transition-opacity duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none", !lit && "opacity-20")}>
                    <div className="xl:w-(--w)" style={{ "--w": `${w}px` } as CSSProperties}>
                      <PrintMat src={img(p.image)} crop={p.crop} w={w} h={h} mat={0} length={p.length} label={p.title} />
                      <WallLabel title={p.title} meta={p.meta} className="mt-3.5" />
                    </div>
                  </Placed>
                );
              })}
              <Placed x={230} y={360} r={-6} z={3} className="hidden xl:block">
                <SpectrumDot top={filter === "all" ? "All" : C.wall.filters.find((f) => f.id === filter)!.label} big={wallTotal(filter)} size={84} />
              </Placed>
            </Stage>
          </div>
        </section>

        {/* 04: the queue, on the tray. */}
        <section ref={queueRef} id="queue" aria-labelledby="pr-queue">
          <Head n={4} id="pr-queue" label={C.queue.label} title={C.queue.title} lead={C.queue.lead} className="xl:pt-12" />
          <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-16">
            <div className="rounded-[6px] bg-(--pr-tray) px-4 py-10 sm:px-8 xl:p-0">
              <Stage h={620}>
                <Placed x={60} y={70} className="xl:w-[640px]">
                  <div className={cn("w-full overflow-hidden rounded-2xl bg-card ring-1 ring-border", LIFT)}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-5 py-4">
                      <p className="text-[16px] font-semibold">Render queue</p>
                      <p className="font-mono text-[12px] text-muted-foreground">
                        {live.length} jobs · {held(live)} credits held
                      </p>
                      <button type="button" aria-pressed={paused} onClick={() => setPaused((p) => !p)} className={cn(buttonClass("secondary", "sm"), "ml-auto rounded-[8px] max-sm:h-11 max-sm:px-3.5 max-sm:text-[14px]")}>
                        {paused ? "Resume" : "Pause all"}
                      </button>
                    </div>
                    <ul aria-live="polite">
                      {live.map((j, i) => {
                        const meta = C.queue.jobs[i]!;
                        const ready = j.pct >= 100;
                        const first = live.findIndex((x) => x.pct < 100);
                        const running = !ready && first === i;
                        const place = i - first;
                        const title = j.id === "hero" ? `${shortPrompt}, ${takes} take${takes === 1 ? "" : "s"}` : `${meta.title}, ${meta.what}`;
                        return (
                          <li key={j.id} className="flex items-center gap-3 border-t border-border px-4 py-3 first:border-t-0 sm:gap-4 sm:px-5 sm:py-4">
                            <Picture src={img(meta.image)} className="size-11 flex-none rounded-[8px] sm:size-[60px]" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[14px] font-medium sm:text-[15px]">{title}</p>
                              <p className="text-[13px] text-muted-foreground">{ready ? `Done in ${Math.round(j.seconds / (j.id === "hero" ? takes : 1))} s` : running ? (paused ? "paused" : `about ${secondsLeft(j)} s left`) : place === 1 ? "next in line" : `${place === 2 ? "third" : `${place + 1}th`} in line`}</p>
                              {running && <Progress value={j.pct} size="sm" valueLabel="none" aria-label={title} className="mt-2 max-w-[260px]" />}
                            </div>
                            <div className="flex flex-none flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-4">
                            <span className={cn("rounded-[5px] px-1.5 py-0.5 text-[11px] font-medium", ready ? "bg-[#dcefe6] text-[#1d7a5f]" : running ? "bg-[#dcebf6] text-[#1f6fa8]" : "bg-muted text-muted-foreground")}>{ready ? "Ready" : running ? (paused ? "Paused" : "Rendering") : "In queue"}</span>
                            <span className="text-right font-mono text-[12px] text-muted-foreground sm:w-11">{j.credits} cr</span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </Placed>
                <Placed x={140} y={450} r={1} className="max-sm:z-10 max-sm:order-3 max-sm:-mt-24 max-sm:w-[86%] max-sm:self-start max-sm:-rotate-1 xl:w-[420px]">
                  <div className={cn("flex w-full items-center gap-4 rounded-[14px] bg-card p-4", LIFT_SOFT)}>
                    <Picture src={img("greenhouse")} crop={[0.556, 0.2, 0.25]} className="size-[72px] flex-none rounded-[8px]" />
                    <div>
                      <p className="flex items-baseline gap-2">
                        <span className="font-mono text-[10.5px] tracking-[0.08em] text-muted-foreground uppercase">Style</span>
                        <span className="text-[15px] font-semibold">{C.queue.style.name}</span>
                      </p>
                      <p className="mt-1 text-[13px] leading-snug text-muted-foreground">Colour, light and grain from &ldquo;{C.queue.style.from}&rdquo;, applied to the next prompts.</p>
                    </div>
                  </div>
                </Placed>
                <Placed x={820} y={70} r={2} className="max-sm:order-2 max-sm:w-[66%] max-sm:self-end max-sm:rotate-2 xl:w-[388px]">
                  <PrintMat src={img("ridges")} w={360} h={450} mat={14} render={mountains.pct} label="Mountains at dusk, rendering" />
                  <WallLabel title="Mountains at dusk, 8 s" meta={mountains.pct >= 100 ? "Clip · ready · 80 credits" : `Clip · about ${secondsLeft(mountains)} s left · 80 credits`} className="mt-3 px-4 max-sm:hidden" />
                </Placed>
                <Placed x={1150} y={40} r={10} className="hidden xl:block">
                  <SpectrumDot top="Held" big={held(live)} size={88} />
                </Placed>
              </Stage>
            </div>
          </div>
        </section>

        {/* 05: credits, the tray-coloured band with the price sheet. */}
        <section id="credits" aria-labelledby="pr-credits" className="mt-20 bg-(--pr-tray) xl:mt-28">
          <div className="mx-auto grid w-full max-w-[1440px] gap-8 px-4 py-16 sm:gap-12 sm:px-16 xl:grid-cols-[500px_1fr] xl:grid-rows-[auto_1fr] xl:gap-x-16 xl:gap-y-8 xl:py-[104px]">
              <div className="flex flex-col gap-4 xl:col-start-1 xl:row-start-1 xl:pt-8">
                <Mono parts={["05 / 07", C.credits.label]} className="text-muted-foreground" />
                <h2 id="pr-credits" className={cn("text-[clamp(38px,5.2vw,68px)] leading-[1.02]", DISPLAY)}>{C.credits.title}</h2>
                <p className="max-w-[400px] text-[16px] leading-relaxed text-muted-foreground sm:text-[17px]">{C.credits.lead}</p>
              </div>
              <dl className="max-w-[400px] max-sm:order-3 xl:col-start-1 xl:row-start-2">
                {C.credits.costs.map(([what, cost]) => (
                  <div key={what} className="flex min-h-11 items-center justify-between border-t border-foreground/10 py-2.5">
                    <dt className="text-[14px]">{what}</dt>
                    <dd className="font-mono text-[12.5px] text-muted-foreground">{cost}</dd>
                  </div>
                ))}
              </dl>
            <div className="relative max-sm:order-2 xl:col-start-2 xl:row-span-2 xl:row-start-1">
              <div className={cn("w-full max-w-[680px] rounded-[4px] bg-card px-5 py-6 sm:p-10 xl:mt-5 xl:ml-10 xl:-rotate-1", LIFT)}>
                <Mono parts={[C.credits.sheet]} className="text-muted-foreground" />
                <p aria-live="polite" className={cn("mt-5 text-[clamp(22px,2.2vw,30px)] leading-[1.25] sm:mt-6", DISPLAY, "tracking-[-0.02em]")}>{planSentence(month)}</p>
                <Slider
                  value={stop}
                  onValueChange={setStop}
                  min={0}
                  max={CREDIT_STOPS.length - 1}
                  step={1}
                  label="Credits a month"
                  formatValue={(i) => (CREDIT_STOPS[i] ?? 0).toLocaleString("en-US")}
                  marks={[
                    { value: 0, label: "60 free" },
                    { value: 5, label: "1,200 Studio" },
                    { value: CREDIT_STOPS.length - 1, label: "6,000 Lab" },
                  ]}
                  className="mt-7"
                />
                <Mono parts={[`How ${month.toLocaleString("en-US")} credits might split`]} className="mt-8 text-muted-foreground" />
                <div className="mt-3 flex h-[34px] gap-[3px]">
                  {split.map((p, i) => (
                    <span key={p.id} className="flex items-center rounded-[4px] px-2 font-mono text-[11.5px] font-medium text-white transition-[flex-grow] duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none" style={{ flexGrow: Math.max(p.credits, month / 40), flexBasis: 0, background: splitColour[i], opacity: 0.88 }}>
                      {p.credits >= month / 10 ? p.credits.toLocaleString("en-US") : ""}
                    </span>
                  ))}
                </div>
                <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4">
                  {split.map((p, i) => (
                    <li key={p.id} className="flex items-start gap-1.5 text-[12px] leading-snug text-muted-foreground">
                      <span aria-hidden className="mt-1 size-2 flex-none rounded-full" style={{ background: splitColour[i] }} />
                      {p.label}
                    </li>
                  ))}
                </ul>
                <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <a href="#start" className={cn(buttonClass("primary", "lg"), "rounded-[10px] max-sm:h-11 max-sm:w-full max-sm:text-[15px]")}>{plan.yearly === 0 ? "Start free" : "Start the 7-day trial"}</a>
                  <span className="text-[13px] text-muted-foreground">{plan.yearly === 0 ? "60 a month, no card" : `$${plan.monthly} if billed monthly · Free plan: 60 a month, no card`}</span>
                </div>
              </div>
              <div className="absolute -top-7 right-2 rotate-[-10deg] xl:-top-2 xl:right-[2%]">
                <SpectrumDot top={plan.name} big={`$${plan.yearly}`} size={96} className="max-sm:size-16! max-sm:p-[7px]" />
              </div>
            </div>
          </div>
        </section>

        {/* 06: questions, with the studio desk. */}
        <section aria-labelledby="pr-questions" className="mx-auto grid w-full max-w-[1440px] gap-12 px-4 py-20 sm:px-16 xl:grid-cols-[800px_1fr] xl:gap-24 xl:py-28">
          <div>
            <div className="flex flex-col gap-4">
              <Mono parts={["06 / 07", C.questions.label]} className="text-muted-foreground" />
              <h2 id="pr-questions" className={cn("text-[clamp(38px,5.2vw,68px)] leading-[1.02]", DISPLAY)}>{C.questions.title}</h2>
              <p className="max-w-[520px] text-[17px] leading-relaxed text-muted-foreground">{C.questions.lead}</p>
            </div>
            <Accordion type="single" defaultValue="q0" className="mt-8">
              {C.questions.items.map(([q, a], i) => (
                <AccordionItem key={q} value={`q${i}`} className="border-border">
                  <AccordionTrigger className={cn("py-6 text-[clamp(19px,1.7vw,24px)] font-normal [font-stretch:115%]")}>
                    <span className="flex items-center gap-3.5">
                      <span aria-hidden className="size-2.5 flex-none rounded-full bg-(--q) transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none in-[[aria-expanded=false]]:bg-foreground/15" style={{ "--q": C.spectrum[(i + 3) % 6] } as CSSProperties} />
                      {q}
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="max-w-[640px] pl-6 text-[17px]">{a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
          <div className="relative self-start xl:mt-[180px]">
            <div className={cn("w-full max-w-[360px] overflow-hidden rounded-[14px] bg-card xl:rotate-[-1deg]", LIFT)}>
              <Picture src={img("room")} className="aspect-[360/200] w-full" />
              <div className="p-5">
                <Mono parts={[C.questions.helper.label]} className="text-muted-foreground" />
                <p className="mt-3 text-[16px] leading-snug">{C.questions.helper.text}</p>
                <div className="mt-4 flex items-center gap-3">
                  <a href="#" className={cn(buttonClass("primary", "sm"), "rounded-[8px]")}>{C.questions.helper.cta}</a>
                  <span className="font-mono text-[11px] text-muted-foreground">{C.questions.helper.note}</span>
                </div>
              </div>
            </div>
            <div className="absolute -top-8 right-0 hidden xl:block xl:right-[18%] xl:rotate-[-8deg]">
              <SpectrumDot top="Set" big={set.count} size={80} />
            </div>
          </div>
        </section>

        {/* 07: the closing. The empty studio, the booking line, and the set you picked, giant. */}
        <section id="start" aria-labelledby="pr-close" className="overflow-hidden">
          <div className="mx-auto w-full max-w-[1440px] sm:px-16">
            <div className="pr-light relative isolate overflow-hidden bg-(--pr-stage) px-4 pt-10 text-foreground max-sm:h-[600px] sm:px-10 sm:py-14 xl:h-[750px] xl:p-0">
              {/* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */}
              <img src={img("closing")} srcSet={`${img("closingSmall")} 800w, ${img("closing")} 1344w`} sizes="(min-width: 1440px) 1312px, 100vw" alt="" width={1344} height={756} loading="lazy" className="absolute inset-0 -z-10 size-full object-cover max-sm:object-[64%_50%]" />
              <div className="flex flex-col gap-6 xl:absolute xl:top-[70px] xl:left-[690px] xl:w-[600px]">
                <Mono parts={C.closing.caption} className="text-[#141414]" />
                <h2 id="pr-close" className={cn("text-[clamp(32px,9.2vw,60px)] leading-[1.1] sm:leading-[1.05]", DISPLAY)}>
                  {C.closing.title[0]}
                  <br />
                  {C.closing.title[1]}
                </h2>
                <div className="flex flex-wrap items-center gap-4">
                  <a href="#" className={cn(buttonClass("primary", "lg"), "rounded-[10px] max-sm:h-11 max-sm:text-[15px]")}>Start creating</a>
                  <span className="text-[13px] text-[#141414]/75 sm:text-[14px]">{C.closing.note}</span>
                </div>
              </div>
              <div className="mt-8 max-sm:absolute max-sm:top-[330px] max-sm:right-6 max-sm:mt-0 max-sm:rotate-[-10deg] xl:absolute xl:right-14 xl:bottom-10 xl:mt-0">
                <SpectrumDot top="Set" big={set.count} size={92} className="max-sm:size-16! max-sm:p-[7px]" />
              </div>
            </div>
          </div>
          <div aria-hidden className="relative mt-0 h-[clamp(150px,23vw,330px)] overflow-hidden">
            <div className="flex">
              {C.spectrum.map((c) => (
                <span key={c} className="h-2.5 flex-1" style={{ background: c }} />
              ))}
            </div>
            <p className={cn("pointer-events-none mt-[-0.12em] text-center text-[clamp(180px,51vw,460px)] leading-[1] whitespace-nowrap select-none", DISPLAY)}>Set {set.count}</p>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center gap-x-7 gap-y-2 border-t border-border px-4 py-8 sm:px-16">
        <span className="text-[14px] font-medium tracking-[0.04em] uppercase [font-stretch:125%]">{brand}</span>
        {C.footer.map((l) => (
          <a key={l} href="#" className="text-[13px] text-muted-foreground hover:text-foreground">{l}</a>
        ))}
        <span className="ml-auto font-mono text-[12px] text-muted-foreground">© {brand}. Demo content.</span>
      </footer>
    </div>
  );
}

/** Still for shots and reduced motion: `?still=1` or prefers-reduced-motion. Read after mount so SSR matches. */
function useStill() {
  const [still, setStill] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read after mount so SSR and hydration match
  useEffect(() => setStill(wantsStill()), []);
  return still;
}

/** Whether an element is on screen, so timers only run while someone can see them. */
function useSeen(ref: React.RefObject<HTMLElement | null>) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== "function") return;
    const io = new IntersectionObserver(([e]) => setSeen(!!e?.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return seen;
}
