/** @registry part-of="heading-mark" */
/**
 * Heading Mark geometry, with no DOM. Every length here is in tiles: 1 is one mark's size, which the component sets in
 * CSS from the cap height of the heading's font, so the same numbers work from a 20px line to a 96px display heading.
 */
import { fanSlot } from "./fan-stack";

export type MarkVariant = "row" | "stack" | "hand";
export type MarkJoin = "or" | "and";
/** The plate behind a mark. "none" draws the bare mark: a logo or an emoji carries its own shape. */
export type MarkTile = "none" | "soft" | "glass" | "outline";

/** The tile: cap height plus a little overshoot. `cap` falls back to em where it is not supported (Geist cap is 0.71em). */
export const MARK_SIZE = "calc(1cap + 0.14em)";
export const MARK_SIZE_FALLBACK = "0.85em";
/** Radius as a share of the tile, and how far the tile sinks below the baseline (em). */
export const MARK_RADIUS = 0.22;
export const MARK_SINK = 0.07;
/** The ring in the page colour around overlapping tiles, in tiles. */
export const MARK_RING = 0.07;
/** A bare mark's glyph as a share of the slot: emoji, icon or image fill nearly all of it. */
export const MARK_BARE = 0.92;

/**
 * A halo in the page colour that follows the glyph's own shape, for bare marks that overlap: four hard drop shadows,
 * one per side, so a round or star-shaped mark gets a round or star-shaped edge, never a square one.
 */
export const haloFilter = (width: string, color: string) => [`${width} 0`, `-${width} 0`, `0 ${width}`, `0 -${width}`].map((o) => `drop-shadow(${o} 0 ${color})`).join(" ");

/** Distance between tile starts at rest and when spread. */
export const STEP: Record<MarkVariant, { rest: number; open: number }> = {
  row: { rest: 1.12, open: 1.12 },
  stack: { rest: 0.8, open: 0.8 },
  hand: { rest: 0.55, open: 0.62 },
};
/** How far a hovered mark lifts, and how far its neighbours in a stack move aside. */
export const LIFT = 0.08;
export const NUDGE = 0.1;
/**
 * A hand also moves the cards either side of the hovered one aside, more to the right, so the card under the hovered
 * one keeps its corner index and the first card never reaches the word before the group.
 */
export const HAND_NUDGE = { before: 0.03, after: 0.14 };
/** A hand pivots around a point this far below it, so its middle cards sit higher on an arc. */
export const HAND_RADIUS = 2.4;
/** Room on each side of a hand for the tilted corners. */
export const HAND_PAD = 0.18;

/** Total spread of a hand from its middle to an outer card, in degrees, by count: 4 cards land at -10, -3.3, 3.3, 10. */
export function handAngle(n: number): number {
  if (n <= 1) return 0;
  return [5, 8, 10][n - 2] ?? 12;
}

/** The default for a group: overlapping from three marks, a plain row for two. */
export const defaultVariant = (n: number): MarkVariant => (n >= 3 ? "stack" : "row");

export interface MarkPose {
  x: number;
  y: number;
  rotate: number;
  z: number;
}

/**
 * Where mark i of n sits. `open` (0 to 1) is how far the group has spread on hover or focus, `lift` (0 to 1) how far
 * this mark has risen, and `hot` the hovered mark (-1 for none), which comes to the front.
 */
export function markPose(variant: MarkVariant, i: number, n: number, open = 0, lift = 0, hot = -1): MarkPose {
  const { rest: r, open: o } = STEP[variant];
  // A stack opens from its first mark; a hand opens around its middle, so it spreads both ways.
  let x = variant === "hand" ? i * r + (i - (n - 1) / 2) * (o - r) * open : i * (r + (o - r) * open);
  let y = -LIFT * lift;
  let rotate = 0;
  // A stack keeps the first mark on top; a hand lays each card over the one before, as cards are held.
  let z = variant === "hand" ? i + 1 : n - i;
  if (hot >= 0 && i !== hot && variant === "stack") x += (i < hot ? -NUDGE : NUDGE) * open;
  if (hot >= 0 && i !== hot && variant === "hand") x += (i < hot ? -HAND_NUDGE.before : HAND_NUDGE.after) * open;
  if (variant === "hand") {
    x += HAND_PAD;
    rotate = round(fanSlot(i, n) * handAngle(n) * (1 + 0.5 * open));
    y += HAND_RADIUS * (1 - Math.cos((rotate * Math.PI) / 180));
  }
  if (i === hot) z = n + 1;
  return { x: round(x), y: round(y), rotate, z };
}

/** Width of a group at rest, in tiles, so the words beside it never move when it spreads. */
export function groupWidth(variant: MarkVariant, n: number): number {
  if (n <= 0) return 0;
  return round((n - 1) * STEP[variant].rest + 1 + (variant === "hand" ? HAND_PAD * 2 : 0));
}

/** A hand's back cards show their mark near the visible left edge, like the index in a card's corner. */
export const cornerIndex = (variant: MarkVariant, i: number, n: number) => variant === "hand" && i < n - 1;

const round = (v: number) => Math.round(v * 1000) / 1000;

/**
 * What a screen reader hears for each mark of a group, so "Works with" + the group reads "Works with Claude, Codex,
 * Antigravity or Lovable". The "or" itself is real text on the page.
 */
export function markSpoken(labels: readonly string[], join?: MarkJoin): string[] {
  const n = labels.length;
  return labels.map((l, i) => (i === n - 1 || (join && i === n - 2) ? l : `${l},`));
}

/** One name for a cycling slot: "Claude, Codex or Lovable". */
export function markList(labels: readonly string[], join: MarkJoin = "or"): string {
  if (labels.length <= 1) return labels[0] ?? "";
  return `${labels.slice(0, -1).join(", ")} ${join} ${labels[labels.length - 1]}`;
}

/** Pop-in when a group scrolls into view later: one mark after another, 60ms apart, the last starting by 240ms. */
export const REVEAL_STEP_MS = 60;
export const REVEAL_CAP_MS = 240;
export const revealDelay = (i: number) => Math.min(i * REVEAL_STEP_MS, REVEAL_CAP_MS);

/**
 * The cycle rolls one slot per tick, past the last mark onto a copy of the first, so it always rolls the same way;
 * once that roll ends it snaps back to the real first mark without motion.
 */
export const cycleNext = (index: number, count: number) => (count <= 1 ? 0 : Math.min(index + 1, count));
export const cycleSettle = (index: number, count: number) => (index >= count ? 0 : index);
/** How long each mark stays, ms. */
export const CYCLE_MS = 2200;
