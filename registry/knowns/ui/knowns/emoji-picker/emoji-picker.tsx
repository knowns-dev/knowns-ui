"use client";
/** @registry name="emoji-picker" type="ui" title="Emoji picker" description="Native emoji picker: search by name, keyword or shortcode, category tabs with sticky headers, recently used, skin tones, a preview row and a keyboard grid. The emoji list loads on demand. Inline or in a popover." */
/**
 * EmojiPicker shows the system's own emoji (no image sprites) in a grid by category. The list (about 45 KB gzipped)
 * is a separate chunk, loaded the first time a picker mounts, so importing the picker costs a few KB.
 *
 * Keyboard: the search field takes focus first; ArrowDown moves into the grid, Enter picks the first result. In the
 * grid, the arrows move by cell and row, Home and End go to the ends of the row (with Ctrl, of the grid), PageUp and
 * PageDown jump five rows, Enter or Space picks, any letter goes back to the search, Escape closes. One cell is in
 * the Tab order (roving tabindex); the grid follows the ARIA grid pattern with a row group per category.
 */
import { cloneElement, useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactElement, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Button } from "../button";
import { Popover } from "../popover";
import { Tooltip } from "../tooltip";
import {
  EMOJI_CATEGORIES,
  GRID_KEYS,
  SKIN_LABELS,
  displayName,
  gridRows,
  moveInGrid,
  parseEmojiData,
  pushRecent,
  readStore,
  searchEmoji,
  shortcodeOf,
  stripSkin,
  supportedVersion,
  toPick,
  withSkin,
  type EmojiCategoryId,
  type EmojiItem,
  type EmojiPick,
  type EmojiStore,
  type GridKey,
  type SkinTone,
} from "./emoji-picker-utils";

export * from "./emoji-picker-utils";

/* ── Data ── */

let builtIn: Promise<EmojiItem[]> | null = null;

/** Loads the built-in English list (a separate chunk). Cached: every picker on the page shares one load. */
export function loadEmojiData(): Promise<EmojiItem[]> {
  builtIn ??= import("./emoji-data").then((m) => parseEmojiData(m.EMOJI_ROWS));
  // A failed load can be retried.
  builtIn.catch(() => {
    builtIn = null;
  });
  return builtIn;
}

let drawn: number | null = null;

/** True when the device draws `emoji` as one colour glyph: not a box, not two glyphs side by side. */
function drawsEmoji(ctx: CanvasRenderingContext2D, emoji: string, ref: number): boolean {
  const w = ctx.measureText(emoji).width;
  if (!w || w > ref * 1.4) return false;
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillText(emoji, 0, 0);
  const px = ctx.getImageData(0, 0, 32, 32).data;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] ?? 0;
    const g = px[i + 1] ?? 0;
    const b = px[i + 2] ?? 0;
    // Colour fonts ignore the black fill: any coloured pixel means a real emoji glyph.
    if ((px[i + 3] ?? 0) > 0 && (Math.abs(r - g) > 24 || Math.abs(g - b) > 24)) return true;
  }
  return false;
}

/** The newest Emoji version this device draws, measured once on a small canvas. Infinity when it cannot tell. */
export function deviceEmojiVersion(): number {
  if (drawn !== null) return drawn;
  drawn = Infinity;
  try {
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (ctx) {
      ctx.font = '24px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      ctx.textBaseline = "top";
      ctx.fillStyle = "#000";
      const ref = ctx.measureText("\u{1F600}").width;
      if (ref) drawn = supportedVersion((e) => drawsEmoji(ctx, e, ref));
    }
  } catch {
    drawn = Infinity;
  }
  return drawn;
}

type Load = { status: "loading" } | { status: "error"; retry: () => void } | { status: "ready"; items: EmojiItem[] };

/**
 * The emoji list for a picker or an autocomplete. `loader` replaces the built-in English list (other languages,
 * a trimmed set); `hideUnsupported` drops emoji newer than what the device draws.
 */
export function useEmojiData(loader: () => Promise<EmojiItem[]> = loadEmojiData, hideUnsupported = true): Load {
  const [state, setState] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(loader);
  useEffect(() => {
    latest.current = loader;
  });
  useEffect(() => {
    let alive = true;
    latest.current().then(
      (items) => {
        if (!alive) return;
        const max = hideUnsupported ? deviceEmojiVersion() : Infinity;
        setState({ status: "ready", items: max === Infinity ? items : items.filter((it) => it.version <= max) });
      },
      () => alive && setState({ status: "error", retry: () => (setState({ status: "loading" }), setAttempt((n) => n + 1)) }),
    );
    return () => {
      alive = false;
    };
  }, [attempt, hideUnsupported]);
  return state;
}

/* ── Per-browser memory ── */

const listeners = new Set<() => void>();

const readRaw = (key: string | false): string | null => {
  if (!key || typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}

/** Recents and tone in localStorage, shared by every picker on the page and other tabs. The server reads nothing. */
function useStore(key: string | false) {
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(key),
    () => null,
  );
  const store = useMemo(() => readStore(raw), [raw]);
  const save = useCallback(
    (next: Partial<EmojiStore>) => {
      if (!key) return;
      try {
        window.localStorage.setItem(key, JSON.stringify({ ...readStore(readRaw(key)), ...next }));
      } catch {
        /* full or blocked: the in-memory copy still works */
      }
      listeners.forEach((f) => f());
    },
    [key],
  );
  return [store, save] as const;
}

/* ── Glyphs ── */

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const Glyph = ({ d, className }: { d: string; className?: string }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className={cn("size-4", className)}>
    <path d={d} {...stroke} />
  </svg>
);
const G = {
  recent: "M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12zM8 4.75V8l2.25 1.5",
  smileys: "M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12zM5.75 9.5c.5.75 1.3 1.25 2.25 1.25s1.75-.5 2.25-1.25M6 6.5v.25M10 6.5v.25",
  people: "M8 7.25a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5zM3.5 13.5c.4-2.4 2.2-4 4.5-4s4.1 1.6 4.5 4",
  nature: "M13 3C7 3 3.5 6 3.5 10.5c0 1 .25 1.9.6 2.5M13 3c0 6-3 9.5-7.5 9.5-.7 0-1.3-.1-1.9-.4M13 3L6.5 9.5",
  food: "M3.5 6.5h9v1.5a4.5 4.5 0 0 1-9 0zM12.5 7h.75a1.5 1.5 0 0 1 0 3H12M6 2.5v1.5M8.5 2.5v1.5M3 14h10",
  travel: "M3 10.5l.9-3.6A1.5 1.5 0 0 1 5.35 5.75h5.3a1.5 1.5 0 0 1 1.45 1.15l.9 3.6M2.5 10.5h11V13h-11zM4.5 13v1M11.5 13v1M5 11.75h.01M11 11.75h.01",
  activities: "M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12zM2.5 6.5c2 .5 3.5 2.5 3.5 5M13.5 9.5c-2-.5-3.5-2.5-3.5-5M4 3.5c2.5 2 5.5 7 8 9",
  objects: "M6 12.25h4M6.5 14h3M8 2a4 4 0 0 0-2.4 7.2c.5.4.9 1 .9 1.6v.2h3v-.2c0-.6.3-1.2.9-1.6A4 4 0 0 0 8 2z",
  symbols: "M8 13.5S2.5 10.5 2.5 6.25A2.75 2.75 0 0 1 8 4.75a2.75 2.75 0 0 1 5.5 1.5C13.5 10.5 8 13.5 8 13.5z",
  flags: "M3.5 14V2.5M3.5 3h8l-1.5 3 1.5 3h-8",
  search: "M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10zM13.5 13.5L10.6 10.6",
  x: "M4.5 4.5l7 7M11.5 4.5l-7 7",
};

/** The raised hand that shows the current skin tone on the tone button. */
const TONE_HAND = { emoji: "✋", skin: "1" } as const;

/* ── Picker ── */

export type EmojiSection = EmojiCategoryId | "recent";

export interface EmojiPickerProps {
  /** Called with the emoji (tone applied), its base, name, shortcode and tone. */
  onSelect: (pick: EmojiPick) => void;
  /** Recently used emoji, newest first (controlled). Pass your own to sync them across devices. */
  recent?: string[];
  /** Starting recents when uncontrolled and nothing is stored yet. */
  defaultRecent?: string[];
  onRecentChange?: (recent: string[]) => void;
  /** How many recents to keep. Default 24 (three rows of eight). */
  recentLimit?: number;
  /** The localStorage key for recents and the tone, or false to keep them in memory only. Default "kn-emoji-picker". */
  persist?: string | false;
  skinTone?: SkinTone;
  defaultSkinTone?: SkinTone;
  onSkinToneChange?: (tone: SkinTone) => void;
  /** Sections to show, in order. Default: recent, then every category. */
  categories?: EmojiSection[];
  /** Cells per row. Default 8. */
  perLine?: number;
  /** Cell size: sm 32, md 36, lg 40px. Default "md". */
  size?: "sm" | "md" | "lg";
  /** Height of the scrolling grid, px. Default 288. */
  height?: number;
  /** Focus the search field on mount. Default false (a popover focuses it anyway). */
  autoFocus?: boolean;
  /** Replaces the built-in English list, for another language or a trimmed set. Same item shape. */
  data?: () => Promise<EmojiItem[]>;
  /** Drop emoji newer than the device can draw (measured once on a canvas). Default true. */
  hideUnsupported?: boolean;
  /** The row at the bottom with the big emoji, its name and shortcode. Default true. */
  preview?: boolean;
  /** Default "Search emoji". */
  placeholder?: string;
  /** Escape with an empty search. EmojiPickerPopover closes through it. */
  onClose?: () => void;
  /** Its own card (border, radius). false for a surface that already has one. Default true. */
  frame?: boolean;
  className?: string;
  "aria-label"?: string;
}

const CELL = { sm: 32, md: 36, lg: 40 } as const;
const GLYPH = { sm: "text-[20px]", md: "text-[22px]", lg: "text-[26px]" } as const;
/** Height of a sticky category header, px (h-7). Cells keep this much room when scrolled into view. */
const HEADER = 28;

interface Section {
  id: EmojiSection | "results";
  label: string;
  items: EmojiItem[];
}

const keyOf = (e: string) => stripSkin(e).replace(/️/g, "");

export function EmojiPicker({
  onSelect,
  recent: recentProp,
  defaultRecent,
  onRecentChange,
  recentLimit = 24,
  persist = "kn-emoji-picker",
  skinTone: toneProp,
  defaultSkinTone = 0,
  onSkinToneChange,
  categories,
  perLine = 8,
  size = "md",
  height = 288,
  autoFocus = false,
  data,
  hideUnsupported = true,
  preview: showPreview = true,
  placeholder = "Search emoji",
  onClose,
  frame = true,
  className,
  "aria-label": label = "Emoji picker",
}: EmojiPickerProps) {
  const id = useId();
  const load = useEmojiData(data, hideUnsupported);
  const [store, save] = useStore(persist);
  const [ownRecent, setOwnRecent] = useState<string[] | null>(null);
  const [ownTone, setOwnTone] = useState<SkinTone | null>(null);
  // Controlled wins; then the browser's copy (persist); then this picker's own memory; then the defaults.
  const stored = persist && store.recent.length ? store.recent : null;
  const recentList = recentProp ?? (persist ? stored : ownRecent) ?? defaultRecent;
  const recent = useMemo(() => recentList ?? [], [recentList]);
  const tone: SkinTone = toneProp ?? (persist ? store.skin : ownTone) ?? defaultSkinTone;

  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState<EmojiItem | null>(null);
  const [inGrid, setInGrid] = useState(false);
  const [tonesOpen, setTonesOpen] = useState(false);
  const [tab, setTab] = useState<string | null>(null);
  const [said, setSaid] = useState("");

  const searchRef = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const toneBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (autoFocus) searchRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  const items = load.status === "ready" ? load.items : null;
  const byKey = useMemo(() => new Map((items ?? []).map((it) => [keyOf(it.emoji), it])), [items]);
  const order = useMemo<EmojiSection[]>(() => categories ?? ["recent", ...EMOJI_CATEGORIES.map((c) => c.id)], [categories]);

  const sections = useMemo<Section[]>(() => {
    if (!items) return [];
    if (query.trim()) {
      const allowed = new Set(order);
      return [{ id: "results", label: "Search results", items: searchEmoji(items.filter((it) => allowed.has(it.category)), query) }];
    }
    const out: Section[] = [];
    for (const s of order) {
      if (s === "recent") {
        const list = recent.map((e) => byKey.get(keyOf(e))).filter((it): it is EmojiItem => !!it);
        if (list.length) out.push({ id: "recent", label: "Recently used", items: list });
      } else {
        const list = items.filter((it) => it.category === s);
        if (list.length) out.push({ id: s, label: EMOJI_CATEGORIES.find((c) => c.id === s)?.label ?? s, items: list });
      }
    }
    return out;
  }, [items, query, order, recent, byKey]);

  const flat = useMemo(() => sections.flatMap((s) => s.items), [sections]);
  const rows = useMemo(() => gridRows(sections.map((s) => s.items.length), perLine), [sections, perLine]);
  const total = flat.length;
  const at = Math.min(active, Math.max(0, total - 1));
  const shownTab = query.trim() ? null : (tab ?? sections[0]?.id ?? null);

  // What the live region says: the last pick or tone, else how many emoji the search found.
  const searching = !!query.trim();
  const message = said || (searching && items ? (total ? `${total} emoji found` : "No emoji found") : "");

  const cellAt = (i: number) => grid.current?.querySelector<HTMLElement>(`[data-i="${i}"]`) ?? null;

  const focusCell = (i: number) => {
    setActive(i);
    const el = cellAt(i);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView?.({ block: "nearest" });
  };

  const pick = (item: EmojiItem) => {
    const p = toPick(item, tone);
    const next = pushRecent(recent, item.emoji, recentLimit);
    if (recentProp === undefined) {
      if (persist) save({ recent: next });
      else setOwnRecent(next);
    }
    onRecentChange?.(next);
    setSaid(`Picked ${p.emoji} ${p.name}`);
    onSelect(p);
  };

  const setTone = (t: SkinTone) => {
    if (toneProp === undefined) {
      if (persist) save({ skin: t });
      else setOwnTone(t);
    }
    onSkinToneChange?.(t);
    setTonesOpen(false);
    setSaid(`Skin tone: ${SKIN_LABELS[t]}`);
    requestAnimationFrame(() => toneBtn.current?.focus());
  };

  // Track which category is under the sticky header while scrolling.
  const onScroll = () => {
    const box = scroller.current;
    if (!box || searching) return;
    let current = sections[0]?.id ?? null;
    for (const s of sections) {
      const el = box.querySelector<HTMLElement>(`[data-section="${s.id}"]`);
      if (el && el.offsetTop - box.scrollTop <= 4) current = s.id;
    }
    if (current !== tab) setTab(current);
  };

  const goTo = (sid: string) => {
    // A tab pressed during a search clears it first, so the categories are on screen to jump to.
    if (searching) flushSync(() => setQuery(""));
    const box = scroller.current;
    const el = box?.querySelector<HTMLElement>(`[data-section="${sid}"]`);
    if (box && el) box.scrollTop = el.offsetTop;
    setTab(sid);
    // The section's first cell becomes the grid's Tab stop.
    const cells = box?.querySelector<HTMLElement>(`[data-section="${sid}"] [data-i]`);
    const first = Number(cells?.dataset.i);
    if (Number.isFinite(first)) setActive(first);
  };

  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (GRID_KEYS.includes(e.key)) {
      e.preventDefault();
      if (total) focusCell(moveInGrid(rows, at, e.key as GridKey, { ctrl: e.ctrlKey || e.metaKey, page: Math.max(1, Math.floor(height / CELL[size]) - 1) }));
      return;
    }
    const item = flat[at];
    if ((e.key === "Enter" || e.key === " ") && item) {
      e.preventDefault();
      pick(item);
      return;
    }
    if (e.key === "Escape") {
      onClose?.();
      return;
    }
    // Typing goes to the search: focus moves before the key lands, so the letter goes into the field.
    if ((e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) || e.key === "Backspace") searchRef.current?.focus();
  };

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && total) {
      e.preventDefault();
      focusCell(searching ? 0 : at);
    } else if (e.key === "Enter") {
      const item = searching ? flat[0] : undefined;
      if (item) {
        e.preventDefault();
        pick(item);
      }
    } else if (e.key === "Escape") {
      if (query) {
        e.stopPropagation();
        e.preventDefault();
        setQuery("");
        setTab(null);
        scroller.current?.scrollTo({ top: 0 });
      } else onClose?.();
    }
  };

  const shown = hover ?? (inGrid ? flat[at] : null) ?? null;
  const cell = CELL[size];
  const vars = { "--knep-cell": `${cell}px`, "--knep-n": perLine } as CSSProperties;

  return (
    <div
      role="group"
      aria-label={label}
      style={vars}
      className={cn("flex w-[calc(var(--knep-n)*var(--knep-cell)+18px)] max-w-full flex-col text-foreground", frame ? "[--knep-bg:var(--card)]" : "[--knep-bg:var(--popover)]", frame && "overflow-hidden rounded-2xl border border-border bg-card shadow-xs", className)}
    >
      {/* Search and tone */}
      <div className="flex items-center gap-1.5 p-2 pb-1.5">
        {tonesOpen ? (
          <div
            role="radiogroup"
            aria-label="Skin tone"
            className="flex h-8 flex-1 items-center justify-between rounded-[9px] bg-muted/60 px-1 animate-[kn-fade-in_var(--kn-dur-fast)_var(--kn-ease-out)_both] motion-reduce:animate-none"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                setTonesOpen(false);
                requestAnimationFrame(() => toneBtn.current?.focus());
              } else if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
                const i = all.indexOf(document.activeElement as HTMLButtonElement);
                all[(i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
              }
            }}
          >
            {SKIN_LABELS.map((name, t) => (
              <button
                key={name}
                type="button"
                role="radio"
                aria-checked={t === tone}
                aria-label={name}
                tabIndex={t === tone ? 0 : -1}
                ref={(el) => {
                  if (el && t === tone) el.focus({ preventScroll: true });
                }}
                onClick={() => setTone(t as SkinTone)}
                className={cn(
                  "grid size-7 place-items-center rounded-[7px] text-[18px] leading-none outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-background focus-visible:ring-2 focus-visible:ring-ring/70 motion-reduce:transition-none",
                  t === tone && "bg-background shadow-[0_0_0_1px_color-mix(in_srgb,var(--foreground)_14%,transparent)]",
                )}
              >
                <span aria-hidden="true">{withSkin(TONE_HAND, t as SkinTone)}</span>
              </button>
            ))}
          </div>
        ) : (
          <label className="relative flex h-8 min-w-0 flex-1 items-center">
            <span className="sr-only">Search emoji</span>
            <Glyph d={G.search} className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              placeholder={placeholder}
              autoComplete="off"
              spellCheck={false}
              // Only once the grid is there: while the emoji load (or with no match) there is nothing to point at.
              aria-controls={items && total > 0 ? `${id}-grid` : undefined}
              aria-describedby={`${id}-hint`}
              onChange={(e) => {
                setQuery(e.target.value);
                setSaid("");
                setTab(null);
                setActive(0);
                setHover(null);
                scroller.current?.scrollTo({ top: 0 });
              }}
              onKeyDown={onSearchKey}
              className={cn(
                "h-8 w-full min-w-0 rounded-[9px] bg-muted/60 pr-7 pl-8 text-[13.5px] text-foreground outline-none placeholder:text-muted-foreground",
                "focus-visible:bg-card focus-visible:shadow-[0_0_0_1px_color-mix(in_srgb,var(--ring)_80%,transparent),0_0_0_4px_color-mix(in_srgb,var(--ring)_22%,transparent)]",
                "transition-[box-shadow,background-color] duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none [&::-webkit-search-cancel-button]:hidden",
              )}
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  setTab(null);
                  scroller.current?.scrollTo({ top: 0 });
                  searchRef.current?.focus();
                }}
                className="absolute right-1 grid size-6 place-items-center rounded-[6px] text-muted-foreground outline-none hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/70"
              >
                <Glyph d={G.x} className="size-3.5" />
              </button>
            )}
            <span id={`${id}-hint`} className="sr-only">
              Arrow down to move into the emoji, Enter picks the first result.
            </span>
          </label>
        )}
        {!tonesOpen && (
          <Tooltip content="Skin tone">
            <button
              ref={toneBtn}
              type="button"
              aria-label={`Skin tone: ${SKIN_LABELS[tone]}`}
              aria-expanded={false}
              onClick={() => setTonesOpen(true)}
              className="grid size-8 flex-none place-items-center rounded-[9px] text-[18px] leading-none outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/70 motion-reduce:transition-none"
            >
              <span aria-hidden="true">{withSkin(TONE_HAND, tone)}</span>
            </button>
          </Tooltip>
        )}
      </div>

      {/* Category tabs */}
      <div role="toolbar" aria-label="Categories" aria-orientation="horizontal" className="flex items-center border-b border-border px-2 pb-1.5" onKeyDown={(e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
        const i = all.indexOf(document.activeElement as HTMLButtonElement);
        all[(i + (e.key === "ArrowRight" ? 1 : -1) + all.length) % all.length]?.focus();
      }}>
        {order.map((sid, i) => {
          const name = sid === "recent" ? "Recently used" : (EMOJI_CATEGORIES.find((c) => c.id === sid)?.label ?? sid);
          const present = !items || sid !== "recent" || recent.length > 0;
          if (!present) return null;
          const on = shownTab === sid;
          return (
            <Tooltip key={sid} content={name} className="max-w-9 min-w-0 flex-1">
              <button
                type="button"
                aria-label={name}
                aria-current={on ? "true" : undefined}
                tabIndex={on || (!shownTab && i === 0) ? 0 : -1}
                disabled={!items}
                onClick={() => goTo(sid)}
                className={cn(
                  // The tabs share the row, so every category fits however narrow the picker is.
                  "grid h-8 w-full place-items-center rounded-[8px] outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) focus-visible:ring-2 focus-visible:ring-ring/70 disabled:opacity-50 motion-reduce:transition-none",
                  on ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                )}
              >
                <Glyph d={G[sid]} />
              </button>
            </Tooltip>
          );
        })}
      </div>

      {/* Grid */}
      <div ref={scroller} onScroll={onScroll} style={{ height }} className="relative overflow-y-auto overscroll-contain px-2 pb-2 [scrollbar-gutter:stable] [scrollbar-width:thin]">
        {load.status === "loading" && (
          <div role="status" aria-busy="true" aria-label="Loading emoji" className="pt-2">
            <div className="mb-1 h-3 w-20 rounded-[4px] bg-muted" />
            <div className="grid grid-cols-[repeat(var(--knep-n),minmax(0,1fr))] gap-0">
              {Array.from({ length: perLine * 5 }, (_, i) => (
                <div key={i} className="grid h-(--knep-cell) place-items-center">
                  <div className="size-[60%] rounded-full bg-muted" />
                </div>
              ))}
            </div>
          </div>
        )}
        {load.status === "error" && (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <p className="text-[13px] font-medium">Could not load the emoji</p>
            <p className="text-[12.5px] text-muted-foreground">Check the connection and try again.</p>
            <Button variant="secondary" size="sm" onClick={load.retry}>
              Try again
            </Button>
          </div>
        )}
        {items && searching && !total && (
          <div className="flex h-full flex-col items-center justify-center gap-1 px-4 text-center">
            <span aria-hidden="true" className="text-[28px] leading-none grayscale">🔍</span>
            <p className="mt-1.5 text-[13px] font-medium">No emoji for “{query.trim()}”</p>
            <p className="text-[12.5px] text-muted-foreground">Try a shorter word, like “heart” or “sun”.</p>
          </div>
        )}
        {items && total > 0 && (
          <div
            ref={grid}
            id={`${id}-grid`}
            role="grid"
            aria-label={searching ? "Search results" : "Emoji"}
            aria-colcount={perLine}
            onKeyDown={onGridKey}
            onFocus={(e) => {
              setInGrid(true);
              const i = Number((e.target as HTMLElement).dataset.i);
              if (Number.isFinite(i) && i !== at) setActive(i);
            }}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setInGrid(false);
            }}
            onPointerLeave={() => setHover(null)}
          >
            {(() => {
              let offset = 0;
              return sections.map((s) => {
                const start = offset;
                offset += s.items.length;
                const lines = Math.ceil(s.items.length / perLine);
                const hid = `${id}-h-${s.id}`;
                return (
                  <div
                    key={s.id}
                    role="rowgroup"
                    data-section={s.id}
                    aria-labelledby={hid}
                    style={{ containIntrinsicSize: `auto ${lines * cell + HEADER}px` }}
                    className="[content-visibility:auto]"
                  >
                    <div role="row" className="sticky top-0 z-[1] flex h-7 items-center bg-(--knep-bg)">
                      <span role="columnheader" id={hid} aria-colspan={perLine} className="px-1 text-[11.5px] font-medium text-muted-foreground">
                        {s.label}
                      </span>
                    </div>
                    {Array.from({ length: lines }, (_, r) => (
                      <div key={r} role="row" className="grid grid-cols-[repeat(var(--knep-n),minmax(0,1fr))]">
                        {s.items.slice(r * perLine, r * perLine + perLine).map((it, c) => {
                          const i = start + r * perLine + c;
                          const glyph = withSkin(it, tone);
                          return (
                            <div
                              key={it.emoji}
                              role="gridcell"
                              data-i={i}
                              tabIndex={i === at ? 0 : -1}
                              aria-label={displayName(it.name)}
                              aria-selected={inGrid && i === at}
                              onClick={() => pick(it)}
                              onPointerEnter={() => setHover(it)}
                              style={{ scrollMarginTop: HEADER }}
                              className="group/cell grid h-(--knep-cell) cursor-default place-items-center rounded-[8px] outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) select-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-inset motion-reduce:transition-none"
                            >
                              <span
                                aria-hidden="true"
                                data-kn-handle=""
                                className={cn(
                                  "leading-none transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-out) group-hover/cell:scale-[1.17] motion-reduce:transition-none",
                                  GLYPH[size],
                                )}
                              >
                                {glyph}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                );
              });
            })()}
          </div>
        )}
      </div>

      {/* Preview */}
      {showPreview && (
        <div aria-hidden="true" className="flex h-12 flex-none items-center gap-2.5 border-t border-border px-3">
          {shown ? (
            <>
              <span className="text-[28px] leading-none">{withSkin(shown, tone)}</span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[13px] leading-4 font-medium">{displayName(shown.name)}</span>
                <span className="truncate font-mono text-[11.5px] leading-4 text-muted-foreground">:{shortcodeOf(shown)}:</span>
              </span>
            </>
          ) : (
            <span className="text-[12.5px] text-muted-foreground">{items ? "Pick an emoji" : "Loading emoji"}</span>
          )}
        </div>
      )}

      <span className="sr-only" role="status" aria-live="polite">
        {message}
      </span>
    </div>
  );
}

/* ── Popover ── */

const SmileGlyph = () => <Glyph d={G.smileys} />;

export interface EmojiPickerPopoverProps extends Omit<EmojiPickerProps, "onClose" | "frame" | "autoFocus"> {
  /** The button that opens it. Default a ghost smile button named "Add emoji". */
  trigger?: ReactElement<{ onClick?: (e: unknown) => void }>;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  /** Close after a pick. Default true; false to add several (reactions in a row). */
  closeOnSelect?: boolean;
  /** Classes for the floating panel. */
  panelClassName?: string;
  children?: ReactNode;
}

/** The picker in a Popover from a button. Focus goes to the search field and back to the button on close. */
export function EmojiPickerPopover({ trigger, open: openProp, defaultOpen = false, onOpenChange, side = "bottom", align = "start", closeOnSelect = true, panelClassName, onSelect, "aria-label": label = "Emoji picker", ...picker }: EmojiPickerPopoverProps) {
  const [own, setOwn] = useState(defaultOpen);
  const open = openProp ?? own;
  const btn = useRef<HTMLElement | null>(null);
  const set = (v: boolean) => {
    if (openProp === undefined) setOwn(v);
    onOpenChange?.(v);
  };
  const closeAndReturn = () => {
    set(false);
    requestAnimationFrame(() => btn.current?.focus());
  };
  const el = trigger ?? <Button variant="ghost" size="sm" aria-label="Add emoji" icon={<SmileGlyph />} />;
  return (
    <Popover
      open={open}
      onOpenChange={set}
      side={side}
      align={align}
      aria-label={label}
      className={cn("min-w-0 overflow-hidden p-0", panelClassName)}
      // eslint-disable-next-line react-hooks/refs -- props handed to cloneElement, the callback ref runs at commit
      trigger={cloneElement(el, { ref: (n: HTMLElement | null) => void (btn.current = n) } as Record<string, unknown>)}
    >
      <EmojiPicker
        {...picker}
        aria-label={label}
        frame={false}
        onClose={closeAndReturn}
        onSelect={(p) => {
          // Close first: a caller that moves focus (back to a text field) runs after the return to the button.
          if (closeOnSelect) closeAndReturn();
          onSelect(p);
        }}
      />
    </Popover>
  );
}

export default EmojiPicker;
