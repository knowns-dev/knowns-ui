/**
 * Pure helpers for the Layout blocks (SiteHeader, SiteFooter, AnnouncementBar): link types, keyboard
 * mapping for the top navigation, active-link matching, countdown parts and dismissal memory.
 * No React here, so tests run them directly.
 */
import type { ReactNode } from "react";

/* ── Navigation data ── */

export interface NavLink {
  label: string;
  href: string;
  /** Opens in a new tab with rel="noreferrer". */
  external?: boolean;
}

export interface NavMegaItem extends NavLink {
  description?: string;
  /** A 16px icon. */
  icon?: ReactNode;
  /** How many things the entry leads to: a small muted pill after the label. */
  count?: number;
  /** A short mark after the label, such as "New": an accent pill that follows --kn-accent (or --kn-badge) and --primary. */
  badge?: ReactNode;
}

/** A product card in a mega panel: a thumbnail, a title and one line. `image` is a light thumbnail; `imageDark` the dark one. */
export interface NavCard extends NavLink {
  description?: string;
  image: string;
  imageDark?: string;
}

export interface NavMegaGroup {
  title: string;
  items: NavMegaItem[];
}

/** One top-level entry: a link, a small dropdown list, or a mega panel with groups and an optional featured card. */
export type NavEntry =
  | ({ kind?: "link" } & NavLink)
  | { kind: "dropdown"; label: string; items: NavMegaItem[] }
  | {
      kind: "mega";
      label: string;
      groups: NavMegaGroup[];
      featured?: ReactNode;
      /** Product cards (a thumbnail, a title, one line), in a row under the groups, or the whole panel when there are no groups. */
      cards?: NavCard[];
      /** A quiet row at the bottom of the panel: a line of text and a link. */
      footer?: NavMegaFooter;
      /** The mobile drawer: "accordion" (default) folds the entry open; "flat" lists its groups and items, with icons and counts, always visible. */
      drawer?: "accordion" | "flat";
    };

export interface NavMegaFooter {
  text?: ReactNode;
  link?: NavLink;
}

export const entryKind = (e: NavEntry) => e.kind ?? "link";

/** Every href an entry leads to (for active matching). */
export function entryHrefs(e: NavEntry): string[] {
  if (e.kind === "dropdown") return e.items.map((i) => i.href);
  if (e.kind === "mega") return [...e.groups.flatMap((g) => g.items.map((i) => i.href)), ...(e.cards ?? []).map((c) => c.href)];
  return [e.href];
}

/** Whether `href` is the current page or a parent section of it: "/docs" is active on "/docs/install". */
export function isActiveHref(href: string, current: string | undefined) {
  if (!current || !href || /^[a-z]+:/i.test(href)) return false;
  // A hash route ("#/pricing") is a path after its "#"; anywhere else a query or hash is not part of the path.
  const clean = (s: string) => (s.startsWith("#/") ? s.slice(1) : s).replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";
  const h = clean(href);
  const c = clean(current);
  if (h === "/") return c === "/";
  return c === h || c.startsWith(`${h}/`);
}

/** Index of the top-level entry that holds the current page, or -1. */
export function activeEntry(entries: NavEntry[], current: string | undefined) {
  return entries.findIndex((e) => entryHrefs(e).some((h) => isActiveHref(h, current)));
}

/* ── Keyboard for the top navigation (disclosure pattern) ── */

export type TopNavKey = "next" | "prev" | "first" | "last" | "open" | "close" | null;

/** Arrow keys move between top-level items, Down opens a panel, Escape closes it. */
export function topNavKey(key: string): TopNavKey {
  switch (key) {
    case "ArrowRight":
      return "next";
    case "ArrowLeft":
      return "prev";
    case "Home":
      return "first";
    case "End":
      return "last";
    case "ArrowDown":
      return "open";
    case "Escape":
      return "close";
    default:
      return null;
  }
}

/** Wrap-around step through n items. */
export function stepIndex(i: number, n: number, dir: 1 | -1) {
  if (n <= 0) return -1;
  return (((i + dir) % n) + n) % n;
}

/** Down/Up inside an open panel: the next or previous link, wrapping. */
export function panelStep(i: number, n: number, key: string) {
  if (key === "ArrowDown") return stepIndex(i, n, 1);
  if (key === "ArrowUp") return i <= 0 ? -1 : i - 1; // -1 = back to the trigger
  if (key === "Home") return 0;
  if (key === "End") return n - 1;
  return null;
}

/* ── Sticky header ── */

/** Pixels scrolled before the header gets its blurred background and hairline. */
export const SCROLLED_AT = 4;
export const isScrolled = (y: number, at = SCROLLED_AT) => y > at;

/* ── Countdown ── */

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  done: boolean;
}

/** Time left until `end`, never negative. */
export function countdownParts(end: number | Date | string, now = Date.now()): CountdownParts {
  const t = typeof end === "number" ? end : new Date(end).getTime();
  let left = Math.max(0, Math.floor((t - now) / 1000));
  const days = Math.floor(left / 86400);
  left -= days * 86400;
  const hours = Math.floor(left / 3600);
  left -= hours * 3600;
  const minutes = Math.floor(left / 60);
  const seconds = left - minutes * 60;
  return { days, hours, minutes, seconds, done: t - now <= 0 };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "2d 04:09:07", "04:09:07" or "09:07" when under an hour. */
export function countdownText(p: CountdownParts) {
  const hms = p.days || p.hours ? `${pad(p.hours)}:${pad(p.minutes)}:${pad(p.seconds)}` : `${pad(p.minutes)}:${pad(p.seconds)}`;
  return p.days ? `${p.days}d ${hms}` : hms;
}

/** "2 days, 4 hours and 9 minutes left": for screen readers, without the ticking seconds. */
export function countdownLabel(p: CountdownParts) {
  if (p.done) return "Ended";
  const parts: string[] = [];
  const unit = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
  if (p.days) parts.push(unit(p.days, "day"));
  if (p.hours) parts.push(unit(p.hours, "hour"));
  if (p.minutes || !parts.length) parts.push(unit(p.minutes, "minute"));
  const text = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];
  return `${text} left`;
}

/* ── Dismissal memory ── */

export const dismissKey = (id: string) => `kn-announcement:${id}`;

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function storage(s?: StorageLike | null): StorageLike | null {
  if (s !== undefined) return s;
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null; // blocked storage (private mode, sandboxed frames)
  }
}

/** Whether the bar with this id was dismissed in this browser. Never throws. */
export function isDismissed(id: string, s?: StorageLike | null) {
  try {
    return storage(s)?.getItem(dismissKey(id)) === "1";
  } catch {
    return false;
  }
}

export function rememberDismissed(id: string, s?: StorageLike | null) {
  try {
    storage(s)?.setItem(dismissKey(id), "1");
  } catch {
    /* storage full or blocked: the bar just comes back next visit */
  }
}

export function forgetDismissed(id: string, s?: StorageLike | null) {
  try {
    storage(s)?.removeItem(dismissKey(id));
  } catch {
    /* ignore */
  }
}

/* ── Scroll lock for the mobile drawer ── */

/** Locks page scroll, keeping the scrollbar gap so nothing shifts. Returns the undo function. */
export function lockScroll(doc: Document = document) {
  const root = doc.documentElement;
  const prev = { overflow: root.style.overflow, paddingRight: root.style.paddingRight };
  const gap = (doc.defaultView?.innerWidth ?? 0) - root.clientWidth;
  root.style.overflow = "hidden";
  if (gap > 0) root.style.paddingRight = `${gap}px`;
  return () => {
    root.style.overflow = prev.overflow;
    root.style.paddingRight = prev.paddingRight;
  };
}

/**
 * The element id an in-page link points at, or null when the link leaves the page. "#features" and "/landing#features"
 * on /landing both give "features"; "#" alone, "#!", another path, another origin or a link without a hash give null.
 * `here` is the current location (path and search), without the hash.
 */
export function inPageHash(href: string, here: { origin: string; pathname: string; search?: string }): string | null {
  const hash = href.indexOf("#");
  if (hash < 0) return null;
  const id = decodeURIComponent(href.slice(hash + 1));
  if (!id || id.startsWith("!")) return null;
  if (hash === 0) return id;
  let url: URL;
  try {
    url = new URL(href, `${here.origin}${here.pathname}${here.search ?? ""}`);
  } catch {
    return null;
  }
  const same = url.origin === here.origin && url.pathname.replace(/\/+$/, "") === here.pathname.replace(/\/+$/, "") && url.search === (here.search ?? "");
  return same ? id : null;
}

/* ── Hover intent for the shared panel ── */

/** A mouse resting on a top item this long opens its panel (a pass across the bar opens nothing). */
export const HOVER_OPEN_MS = 80;
/** Leaving the bar and the panel closes it after this grace, so a slip of the hand does not. */
export const HOVER_GRACE_MS = 150;

interface Pt {
  x: number;
  y: number;
}

/**
 * The safe triangle: true when the pointer, moving from `prev` to `cur`, is heading into the open panel, i.e. `cur` lies
 * inside the triangle from `prev` to the panel's top corners. While it is, crossing another top item on the way does
 * not switch the panel to it.
 */
export function towardPanel(prev: Pt, cur: Pt, panel: { left: number; right: number; top: number }): boolean {
  if (cur.y <= prev.y) return false;
  const a = prev;
  const b = { x: panel.left, y: panel.top };
  const c = { x: panel.right, y: panel.top };
  const s = (p: Pt, q: Pt, r: Pt) => (p.x - r.x) * (q.y - r.y) - (q.x - r.x) * (p.y - r.y);
  const d1 = s(cur, a, b);
  const d2 = s(cur, b, c);
  const d3 = s(cur, c, a);
  const neg = d1 < 0 || d2 < 0 || d3 < 0;
  const pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
}

/**
 * Where the shared panel sits, in the container's px: a dropdown under its trigger's left edge, a mega panel centred
 * in the container; always `margin` clear of both edges (it shifts, it never overflows).
 */
export function panelX({ kind, triggerLeft, width, container, margin = 16 }: { kind: "dropdown" | "mega"; triggerLeft: number; width: number; container: number; margin?: number }): number {
  const want = kind === "mega" ? (container - width) / 2 : triggerLeft;
  const max = Math.max(margin, container - width - margin);
  return Math.round(Math.min(max, Math.max(margin, want)));
}

/* ── Fitting the top links ── */

export interface NavFit {
  /** How many top entries show in the bar; the rest go under "More". */
  count: number;
  /** Whether the wide search field shrinks to its icon button to make room. */
  compactSearch: boolean;
}

/**
 * How the top links fit the free space between the brand and the actions. `widths` are the entries' own widths,
 * `gap` the space between them, `avail` the room with the wide search field shown, `more` the More button's width and
 * `searchShrink` the px freed when the wide search becomes its icon (0 when there is no wide search). In order: all
 * fit; all fit once search is an icon; the tail folds under More (with search as an icon). Never less than 0 shown.
 */
export function fitNav({ widths, gap, avail, more, searchShrink = 0 }: { widths: number[]; gap: number; avail: number; more: number; searchShrink?: number }): NavFit {
  const n = widths.length;
  // Sub-pixel widths: half a pixel of slack so an exact fit is not folded by rounding.
  const fits = (k: number, withMore: boolean, room: number) => {
    let sum = withMore ? more : 0;
    for (let i = 0; i < k; i++) sum += widths[i]!;
    const parts = k + (withMore ? 1 : 0);
    return sum + gap * Math.max(0, parts - 1) <= room + 0.5;
  };
  if (fits(n, false, avail)) return { count: n, compactSearch: false };
  const compactSearch = searchShrink > 0;
  const room = avail + searchShrink;
  if (fits(n, false, room)) return { count: n, compactSearch };
  for (let k = n - 1; k > 0; k--) if (fits(k, true, room)) return { count: k, compactSearch };
  return { count: 0, compactSearch };
}
