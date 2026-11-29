/** @registry part-of="marked-heading" */
/* Pure helpers for MarkedHeading (no React), exported for tests: the mark syntax, the hand-drawn paths, the note's place. */

export type MarkKind = "select" | "highlight" | "accent" | "scribble" | "circle";
export const MARK_KINDS: readonly MarkKind[] = ["select", "highlight", "accent", "scribble", "circle"];

export type MarkSegment = { text: string; mark?: MarkKind };

const isKind = (k: string): k is MarkKind => (MARK_KINDS as readonly string[]).includes(k);

/**
 * Splits "Keep [every window]{select} in its place" into plain and marked runs. A bracket that is not followed by a
 * known `{kind}` stays as written, and `\[` is a literal bracket. Marks do not nest.
 */
export function parseMarks(text: string): MarkSegment[] {
  const out: MarkSegment[] = [];
  let plain = "";
  const push = (seg: MarkSegment) => {
    if (plain) out.push({ text: plain });
    plain = "";
    out.push(seg);
  };
  let i = 0;
  while (i < text.length) {
    const c = text[i]!;
    if (c === "\\" && (text[i + 1] === "[" || text[i + 1] === "]")) {
      plain += text[i + 1];
      i += 2;
      continue;
    }
    if (c === "[") {
      const close = text.indexOf("]", i + 1);
      const m = close > i ? /^\{([a-z]+)\}/.exec(text.slice(close + 1)) : null;
      const inner = close > i ? text.slice(i + 1, close) : "";
      if (m && isKind(m[1]!) && inner && !inner.includes("[")) {
        push({ text: inner, mark: m[1] });
        i = close + 1 + m[0].length;
        continue;
      }
    }
    plain += c;
    i++;
  }
  if (plain) out.push({ text: plain });
  return out;
}

/** The text a screen reader gets: the words, with the syntax gone. */
export const plainText = (text: string) =>
  parseMarks(text)
    .map((s) => s.text)
    .join("");

/** A small stable hash, so a mark draws the same stroke on the server and in the browser. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A wobble in [-amp, amp] for step `i` of seed `seed`. */
export function jitter(seed: number, i: number, amp: number): number {
  const x = Math.sin(seed * 0.0001 + i * 12.9898) * 43758.5453;
  return (x - Math.floor(x) - 0.5) * 2 * amp;
}

const r = (n: number) => Math.round(n * 10) / 10;

/** Marker stroke in a 100 by 24 box: a slightly rising pass with a wobble, as a marker drawn by hand. */
export function highlightPath(seed: number): string {
  const j = (i: number, a = 1.6) => jitter(seed, i, a);
  return `M${r(3 + j(0, 1))} ${r(15 + j(1))} C${r(24 + j(2, 3))} ${r(12 + j(3))}, ${r(46 + j(4, 3))} ${r(15.5 + j(5))}, ${r(66 + j(6, 3))} ${r(12.5 + j(7))} S${r(90 + j(8, 2))} ${r(12 + j(9))}, ${r(97 + j(10, 1))} ${r(10.5 + j(11))}`;
}

/** Scribble underline in a 100 by 20 box: a loose wave out, then a lighter pass back under it. */
export function scribblePath(seed: number): string {
  const j = (i: number, a = 1.5) => jitter(seed, i, a);
  return `M${r(2 + j(0, 1))} ${r(9 + j(1))} C${r(22 + j(2, 3))} ${r(15 + j(3))}, ${r(40 + j(4, 3))} ${r(3 + j(5))}, ${r(60 + j(6, 3))} ${r(9 + j(7))} S${r(88 + j(8, 2))} ${r(13 + j(9))}, ${r(98 + j(10, 1))} ${r(6 + j(11))} C${r(80 + j(12, 3))} ${r(12 + j(13))}, ${r(50 + j(14, 3))} ${r(17 + j(15))}, ${r(18 + j(16, 3))} ${r(15 + j(17))}`;
}

/** Hand-drawn circle in a 100 by 60 box: one loop that overshoots its start, as a pen that does not lift. */
export function circlePath(seed: number): string {
  const j = (i: number, a = 2) => jitter(seed, i, a);
  return `M${r(14 + j(0))} ${r(13 + j(1))} C${r(36 + j(2))} ${r(2 + j(3, 1))}, ${r(82 + j(4))} ${r(3 + j(5, 1))}, ${r(95 + j(6, 1.5))} ${r(23 + j(7))} C${r(103 + j(8, 1))} ${r(41 + j(9))}, ${r(80 + j(10))} ${r(57 + j(11, 1))}, ${r(48 + j(12))} ${r(57 + j(13, 1))} C${r(18 + j(14))} ${r(56 + j(15, 1))}, ${r(-1 + j(16, 1))} ${r(45 + j(17))}, ${r(4 + j(18, 1))} ${r(28 + j(19))} C${r(7 + j(20))} ${r(15 + j(21))}, ${r(26 + j(22))} ${r(6 + j(23, 1))}, ${r(48 + j(24))} ${r(5 + j(25, 1))}`;
}

/** The note's arrow in a 64 by 48 box, drawn for a note at the top right: from the note's left down to the heading. */
export const ARROW_PATH = "M58 8 C40 4, 18 10, 12 38";
export const ARROW_HEAD = "M4 30 L12 40 L21 33";

export type NoteCorner = "top-left" | "top-right" | "bottom-left" | "bottom-right";

export interface NotePlacement {
  /** Above the heading or below it. */
  side: "top" | "bottom";
  /** The note's edge of the heading. */
  align: "start" | "end";
  /** Mirror the arrow left to right (a note on the left points right). */
  flipX: boolean;
  /** Mirror it top to bottom (a note below points up). */
  flipY: boolean;
}

/** Where a note sits for a corner, and how its arrow turns to point into the heading. */
export function notePlacement(corner: NoteCorner = "top-right"): NotePlacement {
  const side = corner.startsWith("top") ? "top" : "bottom";
  const left = corner.endsWith("left");
  return { side, align: left ? "start" : "end", flipX: left, flipY: side === "bottom" };
}

/** Reveal order: marks one after another, 40ms apart, never more than four steps. */
export const REVEAL_STEP_MS = 40;
export const revealStep = (i: number) => Math.min(Math.max(0, i), 3);

/**
 * Scales a path drawn in a small box to the pixels it is shown at, so a stroke keeps one thickness and draws evenly
 * however the words stretch the box. Paths here use absolute commands with x,y pairs only (M, L, C, S).
 */
export function scalePath(d: string, sx: number, sy: number): string {
  let i = 0;
  return d.replace(/-?\d+(?:\.\d+)?/g, (n) => {
    const v = Number(n) * (i++ % 2 === 0 ? sx : sy);
    return String(Math.round(v * 10) / 10);
  });
}
