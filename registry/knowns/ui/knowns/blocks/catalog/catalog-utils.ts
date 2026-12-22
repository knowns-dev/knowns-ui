/** @registry part-of="catalog-grid" */
/** Pure helpers for Catalog Grid: category order, counts and filtering. No React, so they are easy to test. */

export interface CatalogEntry {
  id: string;
  category: string;
  title: string;
  /** Filters by tier read these. Both optional: an entry with neither is Free and not new. */
  pro?: boolean;
  isNew?: boolean;
}

/** The tier filter: everything, what is new, Free (not Pro) or Pro. */
export type CatalogTier = "all" | "new" | "free" | "pro";
export const CATALOG_TIERS: CatalogTier[] = ["all", "new", "free", "pro"];

/** Whether an entry belongs to a tier filter. */
export function inTier(item: Pick<CatalogEntry, "pro" | "isNew">, tier: CatalogTier): boolean {
  return tier === "all" || (tier === "new" ? Boolean(item.isNew) : tier === "pro" ? Boolean(item.pro) : !item.pro);
}

/** How many entries each tier filter holds. */
export function tierCounts(items: Pick<CatalogEntry, "pro" | "isNew">[]): Record<CatalogTier, number> {
  return { all: items.length, new: items.filter((i) => inTier(i, "new")).length, free: items.filter((i) => inTier(i, "free")).length, pro: items.filter((i) => inTier(i, "pro")).length };
}

/** Categories in the given order, then any others in order of first use. Empty given categories are dropped. */
export function orderCategories<T extends CatalogEntry>(items: T[], order: string[] = []): string[] {
  const used = new Set(items.map((i) => i.category));
  const rest = [...new Set(items.map((i) => i.category))].filter((c) => !order.includes(c));
  return [...order.filter((c) => used.has(c)), ...rest];
}

/** Counts per category, with "all" first. */
export function categoryCounts<T extends CatalogEntry>(items: T[], categories: string[]): { id: string; count: number }[] {
  return [{ id: "all", count: items.length }, ...categories.map((id) => ({ id, count: items.filter((i) => i.category === id).length }))];
}

/** Items in a category ("all": every item), optionally narrowed by a text query on the title and by tier. */
export function filterCatalog<T extends CatalogEntry>(items: T[], category: string, query = "", tier: CatalogTier = "all"): T[] {
  const q = query.trim().toLowerCase();
  return items.filter((i) => (category === "all" || i.category === category) && (!q || i.title.toLowerCase().includes(q)) && inTier(i, tier));
}

/** "3 examples", "1 example"; nothing for 0 or 1 unless `always`. */
export function countLabel(count: number | undefined, noun = "example", always = false): string | undefined {
  if (count === undefined || (!always && count < 2)) return undefined;
  return `${count} ${count === 1 ? noun : `${noun}s`}`;
}

/** A card on screen: its id, the page-space top of its row, and the card's height. */
export interface LiveCard {
  id: string;
  top: number;
  height: number;
}

/**
 * Which cards go live: whole rows only (a row never mixes live and poster cards), nearest to `mid` (the middle of
 * the viewport, in page space) first, adding rows while they fit under `max`. The nearest row always goes live, even
 * when it alone is over the cap.
 */
export function pickLiveRows(cards: LiveCard[], mid: number, max: number): Set<string> {
  return new Set(pickLiveRowGroups(cards, mid, max).flat());
}

/** The same rows as pickLiveRows, as one list of ids per row, nearest row first (so mounting can be staggered row by row). */
export function pickLiveRowGroups(cards: LiveCard[], mid: number, max: number): string[][] {
  const rows = new Map<number, { dist: number; ids: string[] }>();
  for (const c of cards) {
    const row = rows.get(c.top) ?? { dist: Math.abs(c.top + c.height / 2 - mid), ids: [] };
    row.ids.push(c.id);
    rows.set(c.top, row);
  }
  const out: string[][] = [];
  let n = 0;
  for (const row of [...rows.values()].sort((x, y) => x.dist - y.dist)) {
    if (n > 0 && n + row.ids.length > max) continue;
    out.push(row.ids);
    n += row.ids.length;
  }
  return out;
}

/**
 * The scale for a sample shown at its own size ("fit"), in a card area `box`. A sample that does not fit in 84% of
 * the card either crops or shrinks, by its own shape: a sample flatter or squarer than the card keeps its own size (1)
 * and shows its top left corner, cropped (a wide row of controls, a picker of tiles), while one shaped taller than the
 * card shrinks to fit (a month grid, a date picker, a table), so its natural bottom lands inside the card instead of a
 * crop cutting a row in half. A small one grows so it fills about 65% of the width or 60% of the height (whichever
 * binds first), by at most `maxUp` (1.75), so a row of small and large samples looks even. 0 only when there is nothing
 * to measure.
 */
export function sampleScale(box: { w: number; h: number }, nat: { w: number; h: number }, maxUp = 1.75): number {
  if (box.w <= 0 || box.h <= 0 || nat.w <= 0 || nat.h <= 0) return 0;
  const cap = Math.min((box.w * 0.84) / nat.w, (box.h * 0.84) / nat.h);
  if (cap < 1) return nat.h / nat.w > box.h / box.w ? cap : 1;
  const target = Math.min((box.w * 0.65) / nat.w, (box.h * 0.6) / nat.h);
  return Math.min(maxUp, cap, Math.max(1, target));
}

/**
 * Live previews on a narrow screen. A phone is not asked to run a desktop grid: two cards at once, which is one row
 * of two or two rows of one. The cap is what the grid mounts, and what its notice promises.
 */
export const NARROW_MAX_LIVE = 2;

/** Default desktop live-demo cap across a catalog page. */
export const DEFAULT_MAX_LIVE = 8;

/** Tighter desktop cap applied whenever a heavy WebGL or Canvas card is visible. */
export const HEAVY_MAX_LIVE = 6;

/** Fallback delay before activating live demos after initial hydration settles. */
export const LIVE_IDLE_TIMEOUT_MS = 180;

/** Number of newly visible live cards mounted per stagger tick. */
export const LIVE_STAGGER_BATCH = 2;

/** Cadence in ms between staggered live-demo mount batches. */
export const LIVE_STAGGER_MS = 60;

/** Default number of category sections rendered initially in unfiltered sections layout. */
export const DEFAULT_INITIAL_SECTIONS = 3;

/** Default number of sections added per progressive scroll reveal. */
export const DEFAULT_SECTION_BATCH = 3;

/** Default number of cards rendered initially in large unfiltered flat grids. */
export const DEFAULT_INITIAL_ITEMS = 36;

/** Default number of cards added per progressive scroll reveal in flat grids. */
export const DEFAULT_ITEM_BATCH = 36;

/** Flat unfiltered grids larger than this enable progressive reveal automatically. */
export const DEFAULT_FLAT_PROGRESSIVE_THRESHOLD = 48;

/** How many previews may run at once: `max`, at least 1, and never more than NARROW_MAX_LIVE on a narrow screen. */
export function effectiveMaxLive(max: number, narrow = false): number {
  const n = Math.max(1, Math.floor(Number.isFinite(max) ? max : 1));
  return narrow ? Math.min(n, NARROW_MAX_LIVE) : n;
}

/**
 * Runtime budget for live previews: applies NARROW_MAX_LIVE on narrow screens, and tightens the desktop cap to
 * `heavyMax` whenever any heavy WebGL/Canvas card is in the visible candidate pool.
 */
export function effectiveLiveBudget(max: number, narrow = false, hasHeavy = false, heavyMax = HEAVY_MAX_LIVE): number {
  const base = effectiveMaxLive(max, narrow);
  if (narrow || !hasHeavy) return base;
  return Math.min(base, effectiveMaxLive(heavyMax, false));
}

/**
 * Picks up to `max` card ids, ordered nearest to `mid` by row, strictly honoring the `max` ceiling even if a single
 * row contains more cards than `max`.
 */
export function pickLiveIds(cards: LiveCard[], mid: number, max: number): string[] {
  if (max <= 0 || cards.length === 0) return [];
  const groups = pickLiveRowGroups(cards, mid, max);
  const out: string[] = [];
  for (const g of groups) {
    for (const id of g) {
      out.push(id);
      if (out.length >= max) return out;
    }
  }
  return out;
}

/**
 * Column classes of the grid. `columns` is the most columns the grid grows to, for a gallery of big previews; without
 * it the card grid follows its container and page cards go two at most. The mapping:
 *   2 -> grid-cols-1 @[950px]:grid-cols-2
 *   3 -> grid-cols-1 @[640px]:grid-cols-2 @[900px]:grid-cols-3
 *   5 -> grid-cols-2 @[640px]:grid-cols-3 @[1080px]:grid-cols-5 (the default: docs today)
 * The container queries are the house scale, which is why this takes a number and not a class string.
 */
export function gridColumns(size: "card" | "page", columns?: 2 | 3 | 5): string {
  if (size === "page") return "grid grid-cols-1 gap-x-6 gap-y-8 @[640px]:grid-cols-2";
  if (columns === 2) return "grid grid-cols-1 gap-x-4 gap-y-6 @[950px]:grid-cols-2";
  if (columns === 3) return "grid grid-cols-1 gap-x-4 gap-y-6 @[640px]:grid-cols-2 @[900px]:grid-cols-3";
  return "grid grid-cols-2 gap-x-4 gap-y-6 @[640px]:grid-cols-3 @[1080px]:grid-cols-5";
}

/**
 * What a card's poster is before its live preview shows. "unknown": the grid has not checked the device yet (first
 * paint, server render). "live": cards go live as they come into view, so a waiting card shows its placeholder.
 * "still": cards never go live here (reduced motion, Save-Data, live off, or hover mode, where a card that is not
 * hovered stays as it is), so the thumbnail is the picture.
 */
export type PosterMode = "unknown" | "live" | "still";

export function posterMode({ enabled, hover, known, allowed }: { enabled: boolean; hover: boolean; known: boolean; allowed: boolean }): PosterMode {
  if (!enabled || hover) return "still";
  if (!known) return "unknown";
  return allowed ? "live" : "still";
}

/**
 * Which poster a card paints: its thumbnail, its placeholder, or "either" (both, CSS shows the one this device will
 * want, while the mode is still unknown). Only a card with a scaled live preview and a placeholder ever shows the
 * placeholder; inline text cards render their own still frame.
 */
export function posterFor(mode: PosterMode, card: { preview: boolean; inline: boolean; placeholder: boolean }): "thumb" | "placeholder" | "either" {
  if (!card.preview || card.inline || !card.placeholder || mode === "still") return "thumb";
  return mode === "live" ? "placeholder" : "either";
}
