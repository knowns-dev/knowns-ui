/** @registry part-of="emoji-picker" */
/**
 * Pure logic for the emoji picker: the data model, search, skin tones, recents and the grid's key moves. Nothing
 * here touches the DOM, so it is tested without rendering.
 */

export type EmojiCategoryId = "smileys" | "people" | "nature" | "food" | "travel" | "activities" | "objects" | "symbols" | "flags";
/** 0 is the default yellow; 1 to 5 are light to dark (Fitzpatrick 1-2 to 6). */
export type SkinTone = 0 | 1 | 2 | 3 | 4 | 5;

export interface EmojiItem {
  /** The emoji with no skin tone, fully qualified. */
  emoji: string;
  /** Lowercase name, such as "thumbs up". Shown capitalised in the preview. */
  name: string;
  /** Shortcodes without colons, the preferred one first: ["+1", "thumbsup"]. */
  shortcodes: string[];
  /** Search words besides the name. Any language: pass your own data to the picker. */
  keywords: string[];
  category: EmojiCategoryId;
  /** The Emoji version it came in (0.6 to 16). Used to hide emoji this device cannot draw. */
  version: number;
  /** How a skin tone applies: "1" right after the first character, a template with "~" per tone, or none. */
  skin?: string;
}

/** What `onSelect` receives. */
export interface EmojiPick {
  /** The emoji as it should be inserted, with the skin tone applied when it takes one. */
  emoji: string;
  /** The emoji without a tone. */
  base: string;
  name: string;
  /** The preferred shortcode, without colons. */
  shortcode: string;
  /** The tone applied: 0 when the emoji takes none or the default is on. */
  skin: SkinTone;
}

export const EMOJI_CATEGORIES: { id: EmojiCategoryId; label: string }[] = [
  { id: "smileys", label: "Smileys" },
  { id: "people", label: "People" },
  { id: "nature", label: "Animals and nature" },
  { id: "food", label: "Food and drink" },
  { id: "travel", label: "Travel and places" },
  { id: "activities", label: "Activities" },
  { id: "objects", label: "Objects" },
  { id: "symbols", label: "Symbols" },
  { id: "flags", label: "Flags" },
];

export const SKIN_MODIFIERS = ["", "\u{1F3FB}", "\u{1F3FC}", "\u{1F3FD}", "\u{1F3FE}", "\u{1F3FF}"] as const;
export const SKIN_LABELS = ["Default", "Light", "Medium light", "Medium", "Medium dark", "Dark"] as const;

/** Reads the generated rows (see emoji-data.ts) into items, in category order. */
export function parseEmojiData(rows: Record<string, string>): EmojiItem[] {
  const out: EmojiItem[] = [];
  for (const { id } of EMOJI_CATEGORIES) {
    const block = rows[id];
    if (!block) continue;
    for (const line of block.split("\n")) {
      const [emoji = "", name = "", short = "", keys = "", version = "0", skin = ""] = line.split("\t");
      if (!emoji) continue;
      const item: EmojiItem = { emoji, name, shortcodes: short ? short.split(" ") : [], keywords: keys ? keys.split(" ") : [], category: id, version: Number(version) || 0 };
      if (skin) item.skin = skin;
      out.push(item);
    }
  }
  return out;
}

/** The emoji in a skin tone. Emoji that take none, and tone 0, come back as they are. */
export function withSkin(item: Pick<EmojiItem, "emoji" | "skin">, tone: SkinTone): string {
  if (!tone || !item.skin) return item.emoji;
  const mod = SKIN_MODIFIERS[tone];
  if (item.skin !== "1") return item.skin.replaceAll("~", mod);
  const [first = "", ...rest] = [...item.emoji];
  const tail = rest.join("");
  return first + mod + (tail.startsWith("️") ? tail.slice(1) : tail);
}

/** Drops skin tone modifiers, so a picked "👍🏽" is remembered as "👍". */
export const stripSkin = (emoji: string) => emoji.replace(/[\u{1F3FB}-\u{1F3FF}]/gu, "");

/** The preferred shortcode, or the name in snake case when the data has none. */
export const shortcodeOf = (item: Pick<EmojiItem, "name" | "shortcodes">) =>
  item.shortcodes[0] ??
  item.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

export function toPick(item: EmojiItem, tone: SkinTone): EmojiPick {
  const emoji = withSkin(item, tone);
  return { emoji, base: item.emoji, name: item.name, shortcode: shortcodeOf(item), skin: emoji === item.emoji ? 0 : tone };
}

/** "thumbs up" to "Thumbs up". */
export const displayName = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

export const normalizeQuery = (q: string) =>
  q
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .replace(/^:+|:+$/g, "")
    .replace(/[_\s]+/g, " ")
    .trim();

/** Each item's fields in the search's own form, worked out once per item. */
const folded = new WeakMap<EmojiItem, { name: string; words: string[]; codes: string[]; keys: string[] }>();
function foldOf(item: EmojiItem) {
  let f = folded.get(item);
  if (!f) {
    const name = normalizeQuery(item.name);
    f = { name, words: name.split(/[\s:,-]+/), codes: item.shortcodes.map(normalizeQuery), keys: item.keywords.flatMap((k) => normalizeQuery(k).split(" ")) };
    folded.set(item, f);
  }
  return f;
}

/** How well one word of the query matches an item. Lower is better; null is no match. */
function wordScore(item: EmojiItem, word: string): number | null {
  const { name, words, codes, keys } = foldOf(item);
  if (name === word || codes.includes(word)) return 0;
  // The preferred shortcode is what people type, so it beats the others and the name.
  if (codes[0]?.startsWith(word)) return 1;
  if (name.startsWith(word) || codes.some((c) => c.startsWith(word))) return 2;
  if (words.some((w) => w.startsWith(word))) return 3;
  if (keys.some((k) => k.startsWith(word))) return 4;
  if (name.includes(word) || codes.some((c) => c.includes(word))) return 5;
  return null;
}

/**
 * About 200 emoji people use most, most used first: among equal matches these come first, so ":ta" offers 🎉 before
 * 🌮. Written without variation selectors; compared the same way.
 */
export const POPULAR: readonly string[] = [
  ..."😂❤😍🤣😊🙏💕😭😘👍😅👏😁🔥🥰💔💖💙😢🤔😆🙄💪😉☺👌🤗💜😔😎😇🌹🤦🎉💞✌✨🤷😱😌🌸🙌😋💗💚😏💛🙂💓🤩😄😀🖤😃💯🙈👇🎶😒🤭❣😜💋👀😪😑💥🙋😞😩😡🤪👊🥳😥🤤👉💃😳✋😚😝😴🌟😬🙃🍀🌷😻😓⭐✅🥺🌈😈🤘💦✔😣🏃💐☹🎊💘😠☝😕🌺🎂🌻😐🖕💝🙊😹🗣💫💀👑🎵🤞😛🔴😤🌼😫⚽🤙☕🏆🤫👈😮🙆🍻🍃🐶💁😲🌿🧡🎁⚡🌞🎈❌✊👋😰🤨😶🤝🚶💰🍓💢🤟🙁🚨💨🤬✈🎀🍺🤓😙💟🌱😖👶🥴▶➡❓💎💸⬇😨🌚🦋😷🕺⚠🙅😟😵👎🤲🤠🤧📌🔵💅🧐🐾🍒😗🤑🌊🤯🐷☎💧😯💆👆🎤🙇🍑❄🌴💣🐸💌📍🥀🤢👅💡💩👐📸👻🤐🤮🎼🥵🚩🍎🍊👼💍📣🥂🚀🌮🍕☀🌙",
];
const POP_RANK = new Map(POPULAR.map((e, i) => [e, i]));
const popRank = (e: string) => POP_RANK.get(e.replace(/\uFE0F/g, "")) ?? Infinity;

/**
 * Items matching the query, best first: an exact name or shortcode, then a prefix of the preferred shortcode, then a prefix of the name or another shortcode, then
 * a word of the name, then a keyword, then a substring; among equals the more used emoji first (POPULAR). Every word
 * of the query must match. A pasted emoji finds itself.
 */
export function searchEmoji(items: EmojiItem[], query: string, limit = Infinity): EmojiItem[] {
  const raw = query.trim();
  if (!raw) return [];
  const base = stripSkin(raw);
  const exact = items.find((it) => it.emoji === base || it.emoji.replace(/️/g, "") === base.replace(/️/g, ""));
  if (exact) return [exact];
  const q = normalizeQuery(raw);
  if (!q) return [];
  const words = q.split(" ");
  const scored: { item: EmojiItem; score: number; pop: number; i: number }[] = [];
  items.forEach((item, i) => {
    let score = 0;
    for (const w of words) {
      const s = wordScore(item, w);
      if (s === null) return;
      score += s;
    }
    scored.push({ item, score, pop: popRank(item.emoji), i });
  });
  scored.sort((a, b) => a.score - b.score || (a.pop === b.pop ? 0 : a.pop < b.pop ? -1 : 1) || a.i - b.i);
  return scored.slice(0, limit).map((s) => s.item);
}

/** Puts `emoji` first (without its tone), drops an older copy and keeps at most `limit`. */
export function pushRecent(list: readonly string[], emoji: string, limit = 24): string[] {
  const base = stripSkin(emoji);
  return [base, ...list.filter((e) => e !== base)].slice(0, Math.max(0, limit));
}

/** What the picker keeps per browser. Anything malformed reads as empty. */
export interface EmojiStore {
  recent: string[];
  /** Unset until a tone is chosen, so a default from props still applies. */
  skin?: SkinTone;
}

export function readStore(raw: string | null | undefined): EmojiStore {
  try {
    const v = raw ? (JSON.parse(raw) as Partial<EmojiStore>) : {};
    const recent = Array.isArray(v.recent) ? v.recent.filter((e): e is string => typeof e === "string" && e.length > 0 && e.length < 32) : [];
    const skin = typeof v.skin === "number" && v.skin >= 0 && v.skin <= 5 ? (Math.round(v.skin) as SkinTone) : undefined;
    return skin === undefined ? { recent } : { recent, skin };
  } catch {
    return { recent: [] };
  }
}

/* ── Grid ── */

export interface GridRow {
  /** Index of the section the row is in. */
  section: number;
  /** Flat index of the row's first cell across every section. */
  start: number;
  /** Cells in the row. */
  length: number;
}

/** Splits sections of `lengths` cells into rows of `perLine`. An empty section has no rows. */
export function gridRows(lengths: readonly number[], perLine: number): GridRow[] {
  const per = Math.max(1, Math.floor(perLine));
  const rows: GridRow[] = [];
  let start = 0;
  lengths.forEach((n, section) => {
    for (let i = 0; i < n; i += per) rows.push({ section, start: start + i, length: Math.min(per, n - i) });
    start += n;
  });
  return rows;
}

/** The row a flat index sits in (binary search). -1 when out of range. */
export function rowOf(rows: readonly GridRow[], index: number): number {
  let lo = 0;
  let hi = rows.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const r = rows[mid];
    if (!r) break;
    if (index < r.start) hi = mid - 1;
    else if (index >= r.start + r.length) lo = mid + 1;
    else return mid;
  }
  return -1;
}

export type GridKey = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Home" | "End" | "PageUp" | "PageDown";
export const GRID_KEYS: readonly string[] = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"];

/**
 * Where focus goes from `index` on `key`. Left and Right walk every cell in order, across sections. Up and Down keep
 * the column, clamped to a shorter row. Home and End go to the ends of the row, or of the grid with Ctrl. PageUp and
 * PageDown move `page` rows. At an edge, focus stays.
 */
export function moveInGrid(rows: readonly GridRow[], index: number, key: GridKey, { ctrl = false, page = 5 }: { ctrl?: boolean; page?: number } = {}): number {
  const last = rows[rows.length - 1];
  if (!last) return index;
  const total = last.start + last.length;
  const r = rowOf(rows, index);
  const row = rows[r];
  if (!row) return 0;
  const col = index - row.start;
  const toRow = (n: number) => {
    const target = rows[Math.min(Math.max(n, 0), rows.length - 1)];
    return target ? target.start + Math.min(col, target.length - 1) : index;
  };
  switch (key) {
    case "ArrowRight":
      return Math.min(index + 1, total - 1);
    case "ArrowLeft":
      return Math.max(index - 1, 0);
    case "ArrowDown":
      return toRow(r + 1);
    case "ArrowUp":
      return toRow(r - 1);
    case "PageDown":
      return toRow(r + page);
    case "PageUp":
      return toRow(r - page);
    case "Home":
      return ctrl ? 0 : row.start;
    case "End":
      return ctrl ? total - 1 : row.start + row.length - 1;
  }
}

/* ── Device support ── */

/** One emoji per Emoji version, newest first, to find the newest version this device draws. */
export const VERSION_PROBES: readonly [number, string][] = [
  [16, "\u{1FAE9}"],
  [15.1, "\u{1F426}‍\u{1F525}"],
  [15, "\u{1FAE8}"],
  [14, "\u{1FAE0}"],
  [13.1, "\u{1F636}‍\u{1F32B}️"],
  [13, "\u{1F972}"],
  [12.1, "\u{1F9D1}‍\u{1F9B0}"],
  [12, "\u{1F971}"],
  [11, "\u{1F970}"],
];

/** The newest version whose probe `draws` accepts. When none does (no canvas, a test), every emoji stays. */
export function supportedVersion(draws: (emoji: string) => boolean): number {
  for (const [v, e] of VERSION_PROBES) if (draws(e)) return v;
  return Infinity;
}
