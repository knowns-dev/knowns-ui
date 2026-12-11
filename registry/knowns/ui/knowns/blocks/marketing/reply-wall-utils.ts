/** @registry part-of="reply-wall" */

/**
 * The reply wall's numbers: how tall a post card roughly is, which posts go in which column so the columns come out
 * about even, and how fast and which way each column drifts. Pure, so they are tested without a browser.
 */
import { masonry } from "./marketing-2b-utils";

/** The fields the plan reads. */
export interface WallPost {
  text: string;
  media?: unknown[];
}

/** Rough height of a compact post card, in text lines: the text (cut at `clamp` lines when set), the header and the date, and a picture as five lines. */
export function postWeight(post: WallPost, clamp = 0, charsPerLine = 38): number {
  const lines = post.text.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / charsPerLine)), 0);
  return (clamp > 0 ? Math.min(lines, clamp + 1) : lines) + 3 + (post.media?.length ? 5 : 0);
}

/** The posts of each column, as indexes into `posts`, shortest column first so the columns end about even. */
export function wallColumns(posts: WallPost[], columns: number, clamp = 0): number[][] {
  return masonry(posts, Math.max(1, Math.floor(columns)), (p) => postWeight(p, clamp));
}

/** Each column's own pace, so the wall never moves as one sheet: the base speed times 1, 1.3, 0.8, 1.15 in turn. */
const PACE = [1, 1.3, 0.8, 1.15];
export function columnSpeed(column: number, base: number): number {
  const pace = PACE[((column % PACE.length) + PACE.length) % PACE.length] ?? 1;
  return Math.round(base * pace * 10) / 10;
}

/** Whether a column drifts down: only with `alternate`, every second column. */
export const columnReverse = (column: number, alternate: boolean) => alternate && column % 2 === 1;

/** Where a layout shows: every size, under 640px, 640 to 1023px, from 640px, from 1024px. */
export type WallShow = "all" | "phone" | "tablet" | "tablet-up" | "desktop";

/** The layouts the wall renders, one per screen size: 1 column on a phone, 2 from 640px, `columns` from 1024px. Equal ones are merged. */
export function wallLayouts(columns: number): { cols: number; show: WallShow }[] {
  const max = Math.min(4, Math.max(1, Math.floor(columns)));
  if (max === 1) return [{ cols: 1, show: "all" }];
  if (max === 2) return [{ cols: 1, show: "phone" }, { cols: 2, show: "tablet-up" }];
  return [
    { cols: 1, show: "phone" },
    { cols: 2, show: "tablet" },
    { cols: max, show: "desktop" },
  ];
}
