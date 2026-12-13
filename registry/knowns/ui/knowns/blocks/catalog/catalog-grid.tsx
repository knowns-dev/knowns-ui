"use client";
/** @registry name="catalog-grid" type="block" title="Catalog grid" description="A catalogue page: category tabs with counts over a grid of thumbnail cards with New and Pro badges, plus a Sketch kit for quiet monochrome thumbnails in one visual language and skeleton placeholders for cards waiting to go live." */

import { memo, startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { Autopilot, type AutoStep } from "./autopilot";
import { Toggle } from "../../toggle-group";
import { SegmentedControl } from "../../segmented-control";
import { Input } from "../../input";
import { CATALOG_TIERS, categoryCounts, countLabel, effectiveMaxLive, filterCatalog, gridColumns, orderCategories, pickLiveRowGroups, posterFor, posterMode, sampleScale, tierCounts, type CatalogTier, type LiveCard, type PosterMode } from "./catalog-utils";
export { CatalogPlaceholder, type CatalogPlaceholderShape } from "./placeholder";

export interface CatalogShot {
  light: string;
  dark?: string;
  /** Optional smaller first-screen poster for touch and narrow mobile screens. */
  posterLight?: string;
  posterDark?: string;
  /** What the page looks like, for the image. */
  alt: string;
  /** Natural size of the image, so the card reserves its space without layout shift. */
  width: number;
  height: number;
}

export interface CatalogItem {
  id: string;
  title: string;
  /** Tab it belongs to, e.g. "Forms". */
  category: string;
  href?: string;
  /** One line under the title, e.g. a short description. Optional: the grid stays scannable without it. */
  description?: string;
  /** e.g. the number of examples on the item's page. Shown from 2 up. */
  count?: number;
  /** A kind label on the thumbnail's top left, e.g. "Block", for grids that mix kinds. */
  kind?: string;
  /** Badges on the thumbnail. */
  isNew?: boolean;
  pro?: boolean;
  /** A Free item with Pro variants: an outline "Pro variants" badge. Ignored when `pro` is set. */
  proVariants?: boolean;
  /** One line under the description on how to use the real component ("Drag to zoom"). Plain text, 5 words or fewer, for items that answer to input only. */
  hint?: string;
  /** The drawing: an <img>, an SVG, or a <Sketch> from ./sketch. */
  thumb?: ReactNode;
  /**
   * `variant="template"` only: a 16:10 (1440x900) first-screen hero preview of the template. `dark` is shown when the
   * site is dark.
   */
  shot?: CatalogShot;
  /**
   * The poster while the card waits to go live or its preview is still loading, instead of `thumb`, e.g. a
   * <CatalogPlaceholder />. Shown only before a live preview mounts (and on the server render): a device that never goes
   * live (reduced motion, Save-Data) keeps a real picture, the item's still demo frame when `pausable` makes one, else
   * `thumb`. The live preview fades in over it with no layout shift.
   */
  placeholder?: ReactNode;
  /**
   * The live preview, mounted when the card comes into view (the thumbnail is the poster until then). Laid out
   * at `previewWidth` px and scaled to the card's width, top left anchored. A demo taller than the card keeps its size
   * and is cropped at the bottom, never shrunk to fit. Inert and hidden from assistive tech: a card is one link.
   */
  preview?: (state: { live: boolean; paused?: boolean }) => ReactNode;
  /**
   * The preview takes `paused` and renders its still, finished frame. On a device that never goes live the card shows
   * that frame, inert and motionless, instead of `thumb`; without it, the card shows `thumb` there. It is still never
   * something to operate. Off on devices that do go live: they run the demo in place.
   */
  pausable?: boolean;
  /**
   * Render `preview` in the card itself, unscaled, instead of as a scaled overlay on the thumbnail. It is called with
   * `live: false` until the card goes live (and always with Save-Data and reduced motion), so it shows its still,
   * finished state as the poster and plays only when live. For text samples, which must never be scaled.
   */
  inline?: boolean;
  /**
   * Design width of the live preview in px (default 720): it is laid out that wide and scaled to the card, top
   * anchored. "fit": measure the preview at its own size and centre it, scaled up (at most 1.75x) to fill about 65% of
   * the width (a single small sample, such as a button or an input). A sample bigger than the card keeps its own size
   * and shows its top left corner, cropped.
   */
  previewWidth?: number | "fit";
  /** "top" (default): the preview's top edge sits at the top of the card and the bottom is cropped, like a thumbnail. "center": centred, for small components shown at their natural size. */
  previewAlign?: "top" | "center";
}

export interface CatalogGridProps {
  items: CatalogItem[];
  /** Tab order (category ids). Categories not listed come after, in order of first use. */
  categories?: string[];
  /** Tab labels when they differ from the ids. */
  labels?: Record<string, string>;
  /** Controlled tab ("all" or a category). */
  category?: string;
  defaultCategory?: string;
  onCategoryChange?: (category: string) => void;
  /** Show the tabs. Default true. */
  tabs?: boolean;
  /** Noun for `count`, e.g. "example" or "variant". Default "example". */
  countNoun?: string;
  /** Called for items without href, or to track clicks. */
  onSelect?: (item: CatalogItem) => void;
  /** Shown when a tab has no items. */
  empty?: ReactNode;
  /**
   * Card size. "card" (default): 2 / 3 / 5 columns. "page": page-sized cards for full-page items such as
   * templates, 1 / 2 wide columns, so a desktop-shaped (16:10) thumbnail reads at a useful size.
   */
  size?: "card" | "page";
  /**
   * Card columns per breakpoint. Default: today docs behaviour (2 / 3 / 5). A number, never a class string: the grid
   * is container-query driven, and the mapping lives in gridColumns so callers cannot break the house scale. 2 gives one
   * column under 950px and two from 950px (a gallery of big previews); 3 is the middle step; 5 is the default.
   */
  columns?: 2 | 3 | 5;
  /**
   * Live previews for items that have `preview`. On by default; off for good on Save-Data and reduced motion (the
   * posters stay). A phone gets them too: a coarse pointer and a narrow screen are no reason to freeze a card.
   */
  live?: boolean;
  /**
   * A script of real input the demo plays by itself, once, when its card comes into view, keyed by item id. A card
   * no longer takes input, so this is how a still demo shows its effect. Only ids present here move; the rest stay still.
   */
  autopilot?: Record<string, AutoStep[]>;
  /**
   * Most live previews mounted at once; the least recently seen is unmounted first. Default 12, and 2 at most on a
   * narrow screen, where the cards take turns as they scroll into view.
   */
  maxLive?: number;
  /**
   * @deprecated A card is never interactive: its demo is inert and the whole card is one link to its page. Accepted and
   * ignored, so existing callers keep compiling.
   */
  interactive?: boolean;
  /** A line above the tabs. A function gets whether demos play on this device and whether the screen is narrow. */
  liveNotice?: ReactNode | ((state: { live: boolean; narrow: boolean }) => ReactNode);
  /**
   * When a live preview mounts. "view" (default): when the card scrolls into view, a row at a time. "hover": only
   * while a card is hovered or has focus inside it, and it unmounts on leave or blur; nothing at load, so no demo
   * code runs until someone points at a card. Both: never with Save-Data or reduced motion.
   */
  liveOn?: "view" | "hover";
  /** A search box over the titles. Controlled with `query`, or uncontrolled. */
  search?: boolean;
  query?: string;
  onQueryChange?: (query: string) => void;
  /** Tier pills (All, New, Free, Pro) with counts, from each item's `isNew` and `pro`. Controlled with `tier`. */
  tiers?: boolean;
  tier?: CatalogTier;
  onTierChange?: (tier: CatalogTier) => void;
  /**
   * "tabs" (default): category tabs over one grid. "sections": no tabs, one titled section per category with its
   * count, so a long catalogue reads as a page. Empty sections are dropped.
   */
  layout?: "tabs" | "sections";
  /**
   * "card" (default): the thumbnail cards above. "template": big cards for whole products, each a bright shot of the page
   * that scrolls through on hover, with a name, a one-line purpose (`description`), a Free or Pro badge and a screen
   * count (`count`). Sets `size="page"` and `countNoun="screen"` unless you pass them.
   */
  variant?: "card" | "template";
  /** Link for a section title in "sections" layout, e.g. its category page. */
  sectionHref?: (category: string) => string | undefined;
  className?: string;
}

/* ── Live previews ── */

/**
 * Whether this device should play live previews: motion allowed and no Save-Data. A phone is allowed, coarse pointer and
 * narrow screen included; only calm turns live off, so a device that asks for it keeps the still frame.
 */
function useLiveAllowed(enabled: boolean): { allowed: boolean; known: boolean } {
  // null until the device has been checked (the first paint and the server render).
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const check = () => {
      const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
      setOk(!saveData && !motion.matches);
    };
    check();
    motion.addEventListener("change", check);
    return () => {
      motion.removeEventListener("change", check);
    };
  }, [enabled]);
  return { allowed: enabled && ok === true, known: ok !== null };
}

/** True below 640px: the one-column phone layout. */
function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = matchMedia("(max-width: 639px)");
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return narrow;
}

/** The poster layer: a thumbnail drawing scaled to the card, or a placeholder. */
const POSTER = "absolute inset-0 grid place-items-center p-3 [&>img]:size-full [&>img]:object-contain [&>svg]:size-full";

type LiveCtx = { mode: "view"; observe: (id: string, el: Element) => () => void; mounted: ReadonlySet<string>; inView: ReadonlySet<string> } | { mode: "hover" };

/** Rows of cards mounted as soon as the grid hydrates, before any scroll or observer callback. */
const EAGER_ROWS = 2;

/** Card columns at a container width, matching the breakpoints in gridColumns. */
function columnsAt(size: "card" | "page", width: number, columns?: 2 | 3 | 5): number {
  if (size === "page") return width >= 640 ? 2 : 1;
  if (columns === 2) return width >= 950 ? 2 : 1;
  if (columns === 3) return width >= 900 ? 3 : width >= 640 ? 2 : 1;
  return width >= 1080 ? 5 : width >= 640 ? 3 : 2;
}

/** The grid's own width, which its container queries read, so the first rows can be counted without a viewport guess. */
function useColumns(size: "card" | "page", max?: 2 | 3 | 5) {
  const ref = useRef<HTMLElement>(null);
  const [columns, setColumns] = useState(() => columnsAt(size, 0, max));
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setColumns(columnsAt(size, el.clientWidth, max));
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, [size, max]);
  return { ref, columns };
}

/**
 * One IntersectionObserver for the grid; mounts cards that come near the viewport, at most `max` at once (LRU).
 * `eager` holds the ids of the rows at the top of the page: they mount at hydration, in one update, and are never
 * unmounted, so the first screen is never waiting on an observer callback or on the scroll settle. With
 * `eagerRotates` they are only the opening set: on a phone the cap is 2, so they take turns with the rows that scroll
 * into view instead of holding every slot for good.
 */
function useLiveManager(allowed: boolean, max: number, eager: readonly string[], eagerRotates = false): LiveCtx | null {
  const [mounted, setMounted] = useState<ReadonlySet<string>>(new Set());
  // Has the observer reported at all? Until it has, the eager cards are taken as on screen (no flash of posters).
  const [seen, setSeen] = useState(false);
  // What the observer can see right now, for cards that are in view but not mounted yet: they show their own still
  // frame instead of the skeleton, so nothing in view is ever a grey poster.
  const [inView, setInView] = useState<ReadonlySet<string>>(new Set());
  const visible = useRef(new Set<string>());
  const current = useRef<ReadonlySet<string>>(new Set());
  const ids = useRef(new Map<Element, string>());
  const io = useRef<IntersectionObserver | null>(null);
  const eagerKey = eager.join("|");
  useEffect(() => {
    if (!allowed) return;
    const eagerIds = new Set(eagerKey ? eagerKey.split("|") : []);
    const seen = visible.current;
    // Mount and unmount only once scrolling settles, and as a transition, so a fast scroll never pays for
    // mounting previews it is already past and frames keep their budget.
    let idle = 0;
    let lastScroll = 0;
    let stagger: number[] = [];
    const apply = (next: ReadonlySet<string>) => {
      current.current = next;
      startTransition(() => setMounted(next));
    };
    const commit = () => {
      window.clearTimeout(idle);
      const first = lastScroll === 0;
      if (!first) {
        const wait = 150 - (performance.now() - lastScroll);
        if (wait > 0) {
          idle = window.setTimeout(commit, wait);
          return;
        }
      }
      // Mount whole rows: a row never shows some cards live and some posters. Rows nearest the middle of the
      // viewport go first, and rows are added while they fit under the cap (always at least one row). The eager
      // rows are already live, so they do not spend the cap and are not counted here (except where `eagerRotates`
      // says otherwise: then the eager cards on screen do spend it, and nothing more mounts on top of them).
      const eagerLive = eagerRotates ? [...eagerIds].filter((id) => visible.current.has(id)).length : 0;
      const budget = Math.max(0, max - eagerLive);
      const cards: LiveCard[] = [];
      for (const [el, id] of ids.current) {
        if (!visible.current.has(id) || eagerIds.has(id)) continue;
        const r = el.getBoundingClientRect();
        cards.push({ id, top: Math.round(r.top + scrollY), height: r.height });
      }
      const groups = budget > 0 ? pickLiveRowGroups(cards, scrollY + innerHeight / 2, budget) : [];
      if (first) {
        // No scroll yet: every row in view goes live in one update, with the eager rows already live, no delay.
        apply(new Set(groups.flat()));
        return;
      }
      // Rows go live whole, one row every 160ms (nearest first), so the mounting work is spread over frames.
      // Rows that left the set are unmounted at once; the eager rows stay (unless they take turns).
      stagger.forEach((t) => window.clearTimeout(t));
      stagger = [];
      const keep = new Set([...groups.flat(), ...(eagerRotates ? [] : eagerIds)]);
      const acc = new Set([...current.current].filter((id) => keep.has(id)));
      let step = 0;
      for (const g of groups) {
        const fresh = g.some((id) => !acc.has(id));
        const mount = () => {
          g.forEach((id) => acc.add(id));
          apply(new Set(acc));
        };
        if (!fresh) continue;
        if (step === 0) mount();
        else stagger.push(window.setTimeout(mount, Math.min(step, 3) * 40));
        step++;
      }
      if (step === 0 && acc.size !== current.current.size) apply(new Set(acc));
    };
    const onScroll = () => {
      lastScroll = performance.now();
    };
    addEventListener("scroll", onScroll, { passive: true });
    io.current = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = ids.current.get(e.target);
          if (!id) continue;
          if (e.isIntersecting) visible.current.add(id);
          else visible.current.delete(id);
        }
        setSeen(true);
        setInView(new Set(visible.current));
        // Out of view: back to the poster. Rows that no longer fit under the cap go too (an evicted card keeps its poster).
        commit();
      },
      { rootMargin: "0px 0px 120px 0px" },
    );
    for (const el of ids.current.keys()) io.current.observe(el);
    return () => {
      window.clearTimeout(idle);
      stagger.forEach((t) => window.clearTimeout(t));
      removeEventListener("scroll", onScroll);
      io.current?.disconnect();
      io.current = null;
      seen.clear();
      current.current = new Set();
      setMounted(new Set());
      setInView(new Set());
    };
  }, [allowed, max, eagerKey, eagerRotates]);
  const observe = useCallback((id: string, el: Element) => {
    ids.current.set(el, id);
    io.current?.observe(el);
    return () => {
      ids.current.delete(el);
      io.current?.unobserve(el);
    };
  }, []);
  // The eager rows are live from the first render, before any observer callback: a render-time union, not a setState in
  // an effect, so nothing cascades. Where they take turns, one that is scrolled away gives its slot back.
  const live = useMemo(() => {
    if (!eagerKey) return mounted;
    const next = new Set(mounted);
    for (const id of eagerKey.split("|")) if (!eagerRotates || !seen || inView.has(id)) next.add(id);
    return next;
  }, [mounted, eagerKey, eagerRotates, seen, inView]);
  return useMemo(() => (allowed ? ({ mode: "view", observe, mounted: live, inView } as const) : null), [allowed, observe, live, inView]);
}

/** The live preview layer: laid out at `width`, scaled to the card, faded in over the poster. */
/**
 * The tight box around what a sample actually shows, in its own (unscaled) pixels relative to `el`: every visible
 * descendant counts, empty boxes and screen-reader-only text do not. `scale` is the transform now applied to `el`.
 */
function contentBox(el: HTMLElement, scale: number): { w: number; h: number; x: number; y: number } | null {
  const o = el.getBoundingClientRect();
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const n of el.querySelectorAll("*")) {
    const r = n.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    const cs = getComputedStyle(n);
    if (cs.visibility === "hidden" || cs.display === "none") continue;
    // A box shows something when it paints (a background, border or shadow), is an image or control, or holds text directly.
    const paints = cs.backgroundColor !== "rgba(0, 0, 0, 0)" || cs.backgroundImage !== "none" || parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0 || cs.boxShadow !== "none";
    const own = [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent?.trim());
    const media = /^(svg|img|canvas|input|textarea|select|button|video|path|circle|rect|line)$/i.test(n.tagName);
    if (!paints && !own && !media) continue;
    x0 = Math.min(x0, r.left);
    y0 = Math.min(y0, r.top);
    x1 = Math.max(x1, r.right);
    y1 = Math.max(y1, r.bottom);
  }
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: (x0 - o.left) / scale, y: (y0 - o.top) / scale, w: (x1 - x0) / scale, h: (y1 - y0) / scale };
}

function LivePreview({ width, render, align = "top", onShown }: { width: number | "fit"; render: () => ReactNode; align?: "top" | "center"; onShown?: (shown: boolean) => void }) {
  const box = useRef<HTMLSpanElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  // "fit": the sample's visible content (a tight box around it, not its declared width), measured once rendered.
  const [nat, setNat] = useState<{ w: number; h: number; x: number; y: number } | null>(null);
  // Small samples grow (up to 1.75x) so a row of samples reads evenly; a sample bigger than the card keeps its own size.
  const fitScale = size && nat ? sampleScale(size, nat) : 0;
  // Too big for the card: a sample shaped taller than the card shrinks to fit (so no row is cut in half), one flatter
  // or squarer keeps its own size and shows its top left corner, cropped, with the fades softening the edges.
  const overflow = Boolean(size && nat && ((size.w * 0.84) / nat.w < 1 || (size.h * 0.84) / nat.h < 1));
  const cropped = Boolean(size && nat && overflow && nat.h / nat.w <= size.h / size.w);
  // The scale now applied, for the measure below; written before it runs in the same commit.
  const applied = useRef(1);
  useLayoutEffect(() => {
    applied.current = fitScale || 1;
  }, [fitScale]);
  const unsized = size === null;
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el || width !== "fit") return;
    const measure = () => {
      const b = contentBox(el, applied.current);
      if (b) setNat((p) => (p && Math.abs(p.w - b.w) < 0.5 && Math.abs(p.h - b.h) < 0.5 && Math.abs(p.x - b.x) < 0.5 && Math.abs(p.y - b.y) < 0.5 ? p : b));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, [width, unsized]);
  const [shown, setShown] = useState(false);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Give the preview a moment to mount and lay out before it covers the poster.
  useEffect(() => {
    const t = window.setTimeout(() => setShown(true), 120);
    return () => window.clearTimeout(t);
  }, []);
  const scale = size && width !== "fit" ? size.w / width : 0;
  const ready = width === "fit" ? fitScale > 0 : true;
  // A lazy preview mounts empty first (and a docs page mounts hidden until its example is placed): wait until something
  // visible has painted in it, so the layer never fades in over the poster while still blank.
  // For fixed-width block previews (width !== "fit"), check the slot child in O(1) instead of running contentBox()
  // across 600+ descendant nodes with getComputedStyle().
  const [has, setHas] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let raf = 0;
    const isPainted = () => {
      const first = el.querySelector("[data-live-slot] > *") as HTMLElement | null;
      if (!first) return false;
      if (width !== "fit") {
        if (first.offsetWidth > 0 || first.offsetHeight > 0) return true;
        const r = first.getBoundingClientRect();
        return r.width > 1 || r.height > 1;
      }
      return Boolean(contentBox(el, 1));
    };
    const check = () => {
      raf = 0;
      if (isPainted()) {
        setHas(true);
        mo.disconnect();
      }
    };
    const mo = new MutationObserver(() => {
      if (!raf) raf = requestAnimationFrame(check);
    });
    mo.observe(el, { childList: true, subtree: true });
    check();
    return () => {
      mo.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [width]);
  const visible = shown && ready && has;
  useEffect(() => {
    onShown?.(visible);
    return () => onShown?.(false);
  }, [visible, onShown]);
  return (
    <span
      ref={box}
      // A card is one link: its demo is only a picture, so it is out of the tab order and hidden from assistive tech.
      aria-hidden="true"
      inert
      data-cropped={cropped ? "" : undefined}
      data-catalog-live=""
      // A live page inside a card: its headings are not this page's sections (kept out of "On this page" and the page markdown).
      data-toc="false"
      data-docs-preview-body=""
      className={cn(
        // Same inner padding as the poster (12px). The fade at the bottom edge is a static overlay on the card
        // (a mask here would re-composite the animating preview on every frame).
        // contain: strict keeps each live card's layout, paint and style work inside its own box.
        "pointer-events-none absolute inset-3 overflow-hidden [contain:strict]",
      )}
    >
      {width === "fit" && (
        <span
          ref={inner}
          className="absolute block w-max"
          style={{
            // The content's own centre sits on the card's centre, whatever its place inside the sample's box. Cropped:
            // its top left corner sits on the card's top left corner at its own size.
            left: nat ? (cropped ? `${-nat.x}px` : `calc(50% - ${nat.x + nat.w / 2}px)`) : "50%",
            top: nat ? (cropped ? `${-nat.y}px` : `calc(50% - ${nat.y + nat.h / 2}px)`) : "50%",
            transformOrigin: nat ? (cropped ? "0 0" : `${nat.x + nat.w / 2}px ${nat.y + nat.h / 2}px`) : "0 0",
            transform: `scale(${fitScale || 1})`,
            willChange: "transform",
          }}
        >
          <span data-live-slot="" className="contents">
            {render()}
          </span>
        </span>
      )}
      {width !== "fit" && size && scale > 0 && (
        <span
          className={cn("absolute top-0 left-0 grid origin-top-left justify-items-center", align === "top" ? "items-start" : "items-center")}
          style={{ width, height: size.h / scale, transform: `scale(${scale})`, willChange: "transform" }}
        >
          <span data-live-slot="" className="block w-full">
            {render()}
          </span>
        </span>
      )}
    </span>
  );
}

const PRO_STAR_PATH = "M8 1.25c.55 3.9 2.85 6.2 6.75 6.75-3.9.55-6.2 2.85-6.75 6.75-.55-3.9-2.85-6.2-6.75-6.75 3.9-.55 6.2-2.85 6.75-6.75Z";

function ProStar({ variants, className }: { variants?: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      data-kn-pro-star={variants ? undefined : ""}
      data-kn-pro-variants={variants ? "" : undefined}
      className={cn(
        "size-3.5 flex-none text-indigo-500 transition-transform duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none dark:text-indigo-300",
        !variants && "group-hover:rotate-12 group-hover/live:rotate-12",
        className,
      )}
    >
      {variants ? (
        <path fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" d={PRO_STAR_PATH} />
      ) : (
        <path fill="currentColor" d={PRO_STAR_PATH} />
      )}
    </svg>
  );
}

function Badge({ children, tone }: { children: ReactNode; tone: "new" | "pro" | "variants" | "kind" }) {
  return (
    <span
      className={cn(
        "rounded-full px-1.5 py-px text-[11px] leading-4",
        tone === "kind" ? "bg-card text-muted-foreground shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_10%,transparent)]" : tone === "new" ? "bg-[color-mix(in_srgb,var(--kn-accent,#6366f1)_14%,var(--card))] text-[color-mix(in_srgb,var(--kn-accent,#6366f1)_70%,var(--foreground))]" : tone === "pro"
            ? "bg-card text-foreground/80 shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_18%,transparent)]"
            : "border border-dashed border-[color-mix(in_srgb,var(--foreground)_28%,transparent)] bg-card py-0 text-foreground/70",
      )}
    >
      {children}
    </span>
  );
}

type CardLiveState = "live" | "inView" | "hover" | "off";

/** One card: the thumbnail, then the title and count. The whole card is the link. Memoized so scrolling only re-renders cards whose live slot changed. */
export const CatalogCard = memo(function CatalogCard({
  item,
  countNoun = "example",
  onSelect,
  autopilot,
  autopilotSteps,
  liveState = "off",
  observe,
  posterMode: mode = "still",
}: {
  item: CatalogItem;
  countNoun?: string;
  onSelect?: (item: CatalogItem) => void;
  autopilot?: Record<string, AutoStep[]>;
  autopilotSteps?: AutoStep[];
  liveState?: CardLiveState;
  observe?: (id: string, el: Element) => () => void;
  posterMode?: PosterMode;
}) {
  const count = countLabel(item.count, countNoun);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const hasPreview = Boolean(item.preview);
  // "hover" mode: live while the pointer is on the card (a mouse only) or focus is inside it.
  const [hot, setHot] = useState(false);
  const hover = liveState === "hover";
  // A true crossfade: the poster is never touched. The live layer (backdrop and preview as one) fades in over it once it has content, and fades back out on leave before it unmounts, so no frame is emptier than the poster.
  const [shownLive, setShownLive] = useState(false);
  useEffect(() => {
    const el = thumbRef.current;
    if (!observe || !hasPreview || !el) return;
    return observe(item.id, el);
  }, [observe, hasPreview, item.id]);
  const isLive = Boolean(item.preview && (hover ? hot : liveState === "live"));
  const inline = Boolean(item.inline && item.preview);
  // A real picture instead of a grey poster, whenever the demo cannot be live here: on a device that never goes live,
  // and for a card in view that is still waiting its turn under the cap. Uses the item's own still frame when it can
  // freeze one, else the poster (thumb, then placeholder).
  const waitingInView = mode === "live" && liveState === "inView" && !isLive;
  const stillFrame = (mode === "still" || waitingInView) && Boolean(item.preview) && !inline && Boolean(item.pausable);
  const running = isLive || stillFrame;
  const steps = autopilotSteps ?? autopilot?.[item.id];
  const [mounted, setMounted] = useState(false);
  if (running && !mounted) setMounted(true);
  useEffect(() => {
    if (running) return;
    const t = window.setTimeout(() => setMounted(false), 140);
    return () => window.clearTimeout(t);
  }, [running]);
  // In view but not live yet: a drawing, never the skeleton (the still frame above covers cards that can freeze).
  const poster = waitingInView ? (item.thumb ? "thumb" : "placeholder") : posterFor(mode, { preview: hasPreview, inline, placeholder: item.placeholder != null });
  // Extras go in visually hidden text after the visible title, count and description, so the accessible name starts with what is shown (WCAG 2.5.3, label in name).
  const extras = [item.kind ?? null, item.pro ? "Pro" : item.proVariants ? "Pro variants" : null, item.isNew ? "New" : null, count].filter(Boolean).join(", ");
  const body = (
    <>
      <span ref={thumbRef} className="relative block aspect-[16/10] w-full overflow-hidden rounded-[12px] bg-[color-mix(in_srgb,var(--foreground)_3%,var(--card))] text-foreground shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_8%,transparent)] transition-[box-shadow,background-color] duration-(--kn-dur) ease-(--kn-ease-out) group-hover:bg-[color-mix(in_srgb,var(--foreground)_5%,var(--card))] group-hover:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_16%,transparent)]">
        {inline ? (
          <span className={POSTER}>
            <span inert className="block w-full">{item.preview?.({ live: isLive })}</span>
          </span>
        ) : poster === "either" ? (
          // Not known yet whether this device goes live: paint both and let CSS show the likely one, so the first paint
          // already matches (motion allowed).
          <>
            <span className={cn(POSTER, "hidden motion-safe:grid")}>{item.placeholder}</span>
            <span className={cn(POSTER, "motion-safe:hidden")}>{item.thumb}</span>
          </>
        ) : (
          <span className={POSTER}>{poster === "placeholder" ? item.placeholder : item.thumb}</span>
        )}
      </span>
      <span className="mt-2.5 block min-w-0 px-0.5">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="min-w-0 truncate text-[14px] leading-5 font-semibold text-foreground">{item.title}</span>
          {item.isNew && <span aria-hidden="true" title="New" className="size-1.5 flex-none translate-y-[-2px] rounded-full bg-[color-mix(in_srgb,var(--kn-accent,#6366f1)_75%,var(--foreground))]" />}
          {count && <span className="ml-auto flex-none text-[12.5px] leading-5 text-muted-foreground tabular-nums">{item.count}</span>}
        </span>
        {item.description && <span className="mt-0.5 block truncate text-[13px] leading-5 text-muted-foreground">{item.description}</span>}
        {item.hint && <span data-slot="catalog-hint" className="mt-0.5 block truncate text-[12px] leading-4 text-muted-foreground/80">{item.hint}</span>}
        {extras && <span className="sr-only">{`, ${extras}`}</span>}
      </span>
    </>
  );
  const cls = cn("group flex w-full min-w-0 flex-col rounded-[12px] text-left transition-transform duration-(--kn-dur) ease-(--kn-ease-out) active:scale-[.97] motion-reduce:transition-none motion-reduce:active:scale-100", focusRing);
  // Over the thumbnail and click-through: a click lands on the card link underneath.
  const overlay = mounted && item.preview && !inline && (
    <span className={cn("group/ov pointer-events-none absolute inset-x-0 top-0 block aspect-[16/10] overflow-hidden rounded-[12px] bg-[color-mix(in_srgb,var(--foreground)_3%,var(--card))] text-foreground transition-opacity ease-(--kn-ease-out) motion-reduce:transition-none", "duration-(--kn-dur-fast)", running && shownLive ? "opacity-100" : "opacity-0")} data-catalog-state={isLive ? "live" : "still"}>
      <LivePreview width={item.previewWidth ?? 720} align={item.previewAlign} render={() => (
          <Autopilot steps={steps ?? []}>{item.preview?.({ live: isLive, paused: !isLive })}</Autopilot>
        )} onShown={setShownLive} />
      {/* Soft edges, so a sliced demo reads as "more there" instead of a guillotine: a bottom fade, and a narrower one
          on the right where a demo wider than the frame runs off it. A "fit" sample only fades where it is cropped. */}
      <span aria-hidden="true" className={cn("absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[color-mix(in_srgb,var(--foreground)_3%,var(--card))] to-transparent", item.previewWidth === "fit" && "hidden group-has-[[data-cropped]]/ov:block")} />
      <span aria-hidden="true" className={cn("absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[color-mix(in_srgb,var(--foreground)_3%,var(--card))] to-transparent", item.previewWidth === "fit" && "hidden group-has-[[data-cropped]]/ov:block")} />
      <span aria-hidden="true" className="absolute inset-0 rounded-[12px] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_8%,transparent)]" />
    </span>
  );
  const card = item.href ? (
    <a href={item.href} className={cls} onClick={onSelect ? () => onSelect(item) : undefined}>
      {body}
    </a>
  ) : (
    <button type="button" className={cls} onClick={() => onSelect?.(item)}>
      {body}
    </button>
  );
  return (
    <div
      className="group/live relative flex w-full min-w-0"
      onPointerEnter={hover ? (e) => e.pointerType === "mouse" && setHot(true) : undefined}
      onPointerLeave={hover ? () => setHot(false) : undefined}
      onFocus={hover ? () => setHot(true) : undefined}
      onBlur={hover ? (e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setHot(false) : undefined}
    >
      {card}
      {overlay}
      {item.kind && (
        <span className="pointer-events-none absolute top-2 left-2 flex">
          <Badge tone="kind">{item.kind}</Badge>
        </span>
      )}
      {/* Above the live preview, so Pro star always shows. Click-through: the card link underneath stays the target. */}
      {(item.pro || item.proVariants) && (
        <span
          aria-hidden="true"
          title={item.pro ? "Pro" : "Pro variants"}
          className={cn(
            "pointer-events-none absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-card/95",
            item.pro
              ? "shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_12%,transparent)]"
              : "border border-dashed border-[color-mix(in_srgb,var(--foreground)_26%,transparent)]",
          )}
        >
          <ProStar variants={!item.pro} />
        </span>
      )}
    </div>
  );
});

/**
 * A template card: a crisp 16:10 (1440x900) first-screen hero preview, the template's name with a Free or Pro badge,
 * one line on what it is for and how many screens it has. Static preview with subtle hover ring/elevation and tactile
 * press feedback; no tall full-page hover scroll. The whole card is the link.
 */
const MOBILE_POSTER_MEDIA = "(hover: none), (max-width: 767px)";

export function TemplateCard({ item, countNoun = "screen", onSelect, eager = false, priority = false }: { item: CatalogItem; countNoun?: string; onSelect?: (item: CatalogItem) => void; eager?: boolean; priority?: boolean }) {
  const count = countLabel(item.count, countNoun);
  const shot = item.shot;
  const shotRef = useRef<HTMLSpanElement>(null);
  const lightImgRef = useRef<HTMLImageElement>(null);
  const darkImgRef = useRef<HTMLImageElement>(null);
  const [nearView, setNearView] = useState(eager);
  const [pendingReveal, setPendingReveal] = useState(false);

  // Flip lazy cards to eager well before they enter the viewport so fast scrolls never reveal blank boxes.
  useEffect(() => {
    if (nearView || !shot) return;
    const el = shotRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setNearView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNearView(true);
          io.disconnect();
        }
      },
      { rootMargin: "900px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [nearView, shot]);

  // Only fade in images that are not yet decoded on the client; SSR and already-cached shots paint immediately at opacity-100.
  useLayoutEffect(() => {
    if (!shot) return;
    const isDark = typeof document !== "undefined" && document.documentElement.classList.contains("dark");
    const activeImg = isDark && shot.dark ? darkImgRef.current : lightImgRef.current;
    if (activeImg && !(activeImg.complete && activeImg.naturalWidth > 0)) {
      setPendingReveal(true);
    }
  }, [shot]);

  const markLoaded = useCallback(() => setPendingReveal(false), []);
  const loading = nearView ? "eager" : "lazy";
  const fetchPriority = priority ? "high" : undefined;
  const imgReveal = cn("transition-opacity duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none", pendingReveal ? "opacity-0" : "opacity-100");
  const body = (
    <>
      <span
        ref={shotRef}
        data-slot="template-shot"
        className="relative block aspect-[16/10] w-full overflow-hidden rounded-2xl bg-muted/40 text-foreground shadow-[0_0_0_1px_color-mix(in_srgb,var(--foreground)_10%,transparent),0_1px_2px_color-mix(in_srgb,var(--foreground)_6%,transparent)] transition-shadow duration-(--kn-dur) ease-(--kn-ease-out) group-hover:shadow-[0_0_0_1px_color-mix(in_srgb,var(--foreground)_22%,transparent),0_10px_28px_-14px_color-mix(in_srgb,var(--foreground)_24%,transparent)] motion-reduce:transition-none"
      >
        {shot && pendingReveal && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-muted/55 motion-safe:animate-pulse" />
        )}
        {shot ? (
          <>
            {shot.posterLight ? (
              <picture>
                <source media={MOBILE_POSTER_MEDIA} srcSet={shot.posterLight} />
                <img ref={lightImgRef} src={shot.light} alt={shot.alt} width={shot.width} height={shot.height} loading={loading} fetchPriority={fetchPriority} decoding="async" onLoad={markLoaded} onError={markLoaded} className={cn("block h-full w-full object-cover object-top", imgReveal, shot.dark && "dark:hidden")} />
              </picture>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */
              <img ref={lightImgRef} src={shot.light} alt={shot.alt} width={shot.width} height={shot.height} loading={loading} fetchPriority={fetchPriority} decoding="async" onLoad={markLoaded} onError={markLoaded} className={cn("block h-full w-full object-cover object-top", imgReveal, shot.dark && "dark:hidden")} />
            )}
            {shot.dark &&
              (shot.posterDark ? (
                <picture>
                  <source media={MOBILE_POSTER_MEDIA} srcSet={shot.posterDark} />
                  <img ref={darkImgRef} src={shot.dark} alt="" aria-hidden="true" width={shot.width} height={shot.height} loading={loading} fetchPriority={fetchPriority} decoding="async" onLoad={markLoaded} onError={markLoaded} className={cn("hidden h-full w-full object-cover object-top dark:block", imgReveal)} />
                </picture>
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */
                <img ref={darkImgRef} src={shot.dark} alt="" aria-hidden="true" width={shot.width} height={shot.height} loading={loading} fetchPriority={fetchPriority} decoding="async" onLoad={markLoaded} onError={markLoaded} className={cn("hidden h-full w-full object-cover object-top dark:block", imgReveal)} />
              ))}
          </>
        ) : (
          <span className={POSTER}>{item.thumb}</span>
        )}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-2xl shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_6%,transparent)] transition-shadow duration-(--kn-dur) ease-(--kn-ease-out) group-hover:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_14%,transparent)] motion-reduce:transition-none" />
      </span>
      <span className="mt-3 block min-w-0 px-0.5">
        <span className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 truncate text-[16px] leading-6 font-semibold text-foreground">{item.title}</span>
          {item.pro ? (
            <span title="Pro" className="inline-flex flex-none items-center">
              <ProStar />
              <span className="sr-only">Pro</span>
            </span>
          ) : (
            <Badge tone="kind">Free</Badge>
          )}
          {count && <span className="ml-auto flex-none text-[12.5px] leading-5 text-muted-foreground tabular-nums">{count}</span>}
        </span>
        {item.description && <span className="mt-0.5 block text-[13.5px] leading-5 text-muted-foreground">{item.description}</span>}
      </span>
    </>
  );
  const cls = cn("group flex w-full min-w-0 flex-col rounded-2xl text-left transition-transform duration-(--kn-dur) ease-(--kn-ease-out) active:scale-[.97] motion-reduce:transition-none motion-reduce:active:scale-100", focusRing);
  return item.href ? (
    <a href={item.href} className={cls} onClick={onSelect ? () => onSelect(item) : undefined}>
      {body}
    </a>
  ) : (
    <button type="button" className={cls} onClick={() => onSelect?.(item)}>
      {body}
    </button>
  );
}

/**
 * A catalogue page: category tabs with counts over a grid of thumbnail cards (2 columns on phones, 3 on
 * tablets, 5 on wide screens), each with New and Pro badges. Bring your own thumbnails, or draw them with
 * the Sketch kit so they share one quiet visual language.
 */
export function CatalogGrid({
  items,
  categories: order,
  labels = {},
  category: categoryProp,
  defaultCategory = "all",
  onCategoryChange,
  tabs = true,
  countNoun,
  onSelect,
  empty,
  size: sizeProp,
  columns: columnsProp,
  live: liveProp = true,
  maxLive = 12,
  autopilot,
  liveNotice,
  liveOn = "view",
  search = false,
  query: queryProp,
  onQueryChange,
  tiers = false,
  tier: tierProp,
  onTierChange,
  layout = "tabs",
  sectionHref,
  variant = "card",
  className,
}: CatalogGridProps) {
  const narrow = useNarrow();
  const templates = variant === "template";
  const size = sizeProp ?? (templates ? "page" : "card");
  const { ref: gridRef, columns } = useColumns(size, columnsProp);
  const wantLive = liveProp && !templates && items.some((i) => i.preview);
  const { allowed: liveAllowed, known } = useLiveAllowed(wantLive);
  const mode = posterMode({ enabled: wantLive, hover: liveOn === "hover", known, allowed: liveAllowed });
  const noun = countNoun ?? (templates ? "screen" : undefined);
  const [own, setOwn] = useState(defaultCategory);
  const [ownQuery, setOwnQuery] = useState("");
  const [ownTier, setOwnTier] = useState<CatalogTier>("all");
  const category = categoryProp ?? own;
  const query = queryProp ?? ownQuery;
  const tier = tierProp ?? ownTier;
  const setCategory = (c: string) => {
    if (categoryProp === undefined) setOwn(c);
    onCategoryChange?.(c);
  };
  const setQuery = (q: string) => {
    if (queryProp === undefined) setOwnQuery(q);
    onQueryChange?.(q);
  };
  const setTier = (t: CatalogTier) => {
    if (tierProp === undefined) setOwnTier(t);
    onTierChange?.(t);
  };
  const sections = layout === "sections";
  const cats = useMemo(() => orderCategories(items, order), [items, order]);
  // Pills count what the search matches; tabs and sections count what both filters leave.
  const tierBase = useMemo(() => filterCatalog(items, "all", query), [items, query]);
  const tierN = useMemo(() => tierCounts(tierBase), [tierBase]);
  const base = useMemo(() => filterCatalog(items, "all", query, tier), [items, query, tier]);
  const counts = useMemo(() => categoryCounts(base, cats), [base, cats]);
  const shown = useMemo(() => filterCatalog(base, sections ? "all" : category), [base, sections, category]);
  // The opening rows at the top of the page (at most liveMax, following section order) go live immediately on
  // hydration and rotate out once scrolled away, so total mounted live cards strictly stays within liveMax.
  const liveMax = effectiveMaxLive(maxLive, narrow);
  const eagerCount = narrow ? liveMax : Math.min(liveMax, columns * EAGER_ROWS);
  const eagerOrder = useMemo(() => (sections ? cats.flatMap((c) => filterCatalog(base, c)) : shown), [sections, cats, base, shown]);
  const eager = useMemo(() => eagerOrder.slice(0, eagerCount).map((i) => i.id), [eagerOrder, eagerCount]);
  const viewCtx = useLiveManager(liveAllowed && liveOn === "view", liveMax, eager, true);
  const liveCtx = useMemo<LiveCtx | null>(() => (liveAllowed && liveOn === "hover" ? { mode: "hover" } : viewCtx), [liveAllowed, liveOn, viewCtx]);
  const observeCard = liveCtx?.mode === "view" ? liveCtx.observe : undefined;
  const labelOf = (id: string) => (id === "all" ? "All" : (labels[id] ?? id));
  const gridCls = gridColumns(size, columnsProp);
  // Before the device is checked (first paint, server render) the notice says what most devices will do, matching the
  // placeholders CSS shows then; a device that never goes live switches to its own line once checked.
  const notice = typeof liveNotice === "function" ? liveNotice({ live: mode !== "still", narrow }) : liveNotice;
  // Template grids hold ~30 static images; skipping content-visibility:auto lets near-viewport images preload smoothly instead of flashing empty dark boxes on scroll.
  const cardVis = templates
    ? "-m-1 p-1 [contain:layout_style]"
    : size === "page"
      ? "-m-1 p-1 [content-visibility:auto] [contain-intrinsic-size:auto_320px]"
      : "-m-1 p-1 [content-visibility:auto] [contain-intrinsic-size:auto_240px]";
  const crispCount = templates ? 6 : 4;
  const cardLiveState = (id: string): CardLiveState => {
    if (!liveCtx) return "off";
    if (liveCtx.mode === "hover") return "hover";
    if (liveCtx.mounted.has(id)) return "live";
    if (liveCtx.inView.has(id)) return "inView";
    return "off";
  };
  const grid = (list: typeof shown, offset = 0) => (
    <ul data-size={size} className={gridCls}>
      {list.map((item, idx) => {
        const globalIdx = offset + idx;
        return (
          <li key={item.id} className={cn("flex min-w-0", globalIdx >= crispCount && cardVis)}>
            {templates ? (
              <TemplateCard item={item} countNoun={noun} onSelect={onSelect} eager={globalIdx < 6} priority={globalIdx < 2} />
            ) : (
              <CatalogCard
                item={item}
                countNoun={noun}
                onSelect={onSelect}
                autopilotSteps={autopilot?.[item.id]}
                liveState={cardLiveState(item.id)}
                observe={observeCard}
                posterMode={mode}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
  const visibleSections = useMemo(() => {
    if (!sections) return [];
    let offset = 0;
    const out: { category: string; list: typeof shown; offset: number }[] = [];
    for (const c of cats) {
      const list = filterCatalog(base, c);
      if (!list.length) continue;
      out.push({ category: c, list, offset });
      offset += list.length;
    }
    return out;
  }, [sections, cats, base]);
  const status = [query.trim() || tier !== "all" || (!sections && category !== "all") ? `${shown.length} shown` : ""].filter(Boolean).join("");

  return (
    <section aria-label="Catalog" ref={gridRef} className={cn("@container w-full", className)}>
      {notice ? (
        <div data-slot="catalog-live-notice" className="mb-5 text-[13.5px] text-muted-foreground">
          {notice}
        </div>
      ) : null}
      {(search || tiers) && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          {tiers && (
            <SegmentedControl
              size="sm"
              aria-label="Tier"
              value={tier}
              onValueChange={(v) => setTier(v as CatalogTier)}
              options={CATALOG_TIERS.map((t) => ({ value: t, label: (<>{t === "all" ? "All" : t === "new" ? "New" : t === "free" ? "Free" : "Pro"} <span className="ml-0.5 text-muted-foreground tabular-nums">{tierN[t]}</span></>) }))}
            />
          )}
          {search && <Input type="search" aria-label="Search" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} className="w-full sm:ml-auto sm:max-w-[240px]" />}
        </div>
      )}
      {!sections && tabs && cats.length > 1 && (
        <div role="group" aria-label="Category" className="mb-6 flex flex-wrap gap-1.5">
          {counts.map((c) => (
            <Toggle key={c.id} size="sm" variant="outline" pressed={category === c.id} onPressedChange={() => setCategory(c.id)}>
              {labelOf(c.id)} <span className="text-muted-foreground tabular-nums">{c.count}</span>
            </Toggle>
          ))}
        </div>
      )}
      {shown.length ? (
        sections ? (
          <div className="flex flex-col gap-10">
            {visibleSections.map(({ category: c, list, offset }) => {
              const href = sectionHref?.(c);
              return (
                <section key={c} aria-label={labelOf(c)} className="flex flex-col gap-3">
                  <div className="flex items-baseline gap-2">
                    <h2 id={c.toLowerCase().replace(/[^a-z0-9]+/g, "-")} className="scroll-mt-24 text-[19px] font-semibold tracking-tight">
                      {href ? (
                        <a href={href} className="hover:underline">
                          {labelOf(c)}
                        </a>
                      ) : (
                        labelOf(c)
                      )}
                    </h2>
                    <span className="text-[13px] text-muted-foreground tabular-nums">{list.length}</span>
                  </div>
                  {grid(list, offset)}
                </section>
              );
            })}
          </div>
        ) : (
          grid(shown)
        )
      ) : (
        <div className="rounded-[12px] bg-[color-mix(in_srgb,var(--foreground)_3%,transparent)] px-6 py-12 text-center text-[14px] text-muted-foreground">{empty ?? "Nothing here yet."}</div>
      )}
      <p className="sr-only" aria-live="polite">
        {status}
      </p>
    </section>
  );
}

export default CatalogGrid;
