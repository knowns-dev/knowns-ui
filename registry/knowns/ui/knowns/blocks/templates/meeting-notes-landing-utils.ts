/** @registry part-of="template-meeting-notes-landing" */
/**
 * Pure helpers for the Quorum landing (MeetingNotesLandingTemplate). No React. The highlight state (which transcript
 * lines are marked), the tasks a marked line makes, the thread drawn from a line to its task, the answer the search box
 * gives and the receipt the hours choice prints.
 */

export interface TaskFromLine {
  /** The task text. */
  text: string;
  /** Who owns it. */
  owner: string;
  /** Short due date, e.g. "Fri 28". */
  due: string;
}

export interface TranscriptLine {
  /** Stable id, also the timestamp shown in the gutter ("10:14"). */
  at: string;
  who: string;
  text: string;
  /** Marking this line makes this task. Lines without one can still be read, not marked. */
  task?: TaskFromLine;
  /** The line is a question nobody answered. */
  question?: boolean;
}

/** Toggle one line in the set of marked lines. Only lines that carry a task can be marked; others leave the set as it is. */
export function toggleMark(marked: readonly string[], line: Pick<TranscriptLine, "at" | "task">): string[] {
  if (!line.task) return [...marked];
  return marked.includes(line.at) ? marked.filter((m) => m !== line.at) : [...marked, line.at];
}

/** The tasks made by the marked lines, in transcript order. */
export function tasksFrom(lines: readonly TranscriptLine[], marked: readonly string[]): (TaskFromLine & { from: string })[] {
  return lines.flatMap((l) => (l.task && marked.includes(l.at) ? [{ ...l.task, from: l.at }] : []));
}

/** How many of the lines that carry a task are marked, as "n of m". */
export function markCount(lines: readonly TranscriptLine[], marked: readonly string[]): { n: number; of: number } {
  const withTask = lines.filter((l) => l.task);
  return { n: withTask.filter((l) => marked.includes(l.at)).length, of: withTask.length };
}

/**
 * The thread from a transcript row to a task card, as an SVG path across a gutter `width` wide. Rows and cards have fixed
 * pitches, so the ends come from the indexes alone: the line starts at the middle of row `from`, ends at the middle of
 * card `to`. A gentle S-curve, horizontal at both ends.
 */
export function threadPath(from: number, to: number, width: number, rowPitch: number, cardPitch: number, rowOffset = 0, cardOffset = 0): string {
  const y1 = rowOffset + from * rowPitch + rowPitch / 2;
  const y2 = cardOffset + to * cardPitch + cardPitch / 2;
  const mid = width / 2;
  return `M 0 ${round(y1)} C ${round(mid)} ${round(y1)}, ${round(mid)} ${round(y2)}, ${round(width)} ${round(y2)}`;
}

function round(n: number) {
  return Math.round(n * 10) / 10;
}

export interface AskEntry {
  /** Words that point at this answer. Matched case-insensitively against the question. */
  keys: string[];
  answer: string;
  /** The line the answer quotes. */
  quote: { at: string; who: string; meeting: string; text: string };
}

/** The best answer for a question: the entry whose keys match most words. Null when nothing matches. */
export function answerFor(question: string, entries: readonly AskEntry[]): AskEntry | null {
  const q = question.toLowerCase();
  let best: AskEntry | null = null;
  let score = 0;
  for (const e of entries) {
    const s = e.keys.filter((k) => q.includes(k.toLowerCase())).length;
    if (s > score) {
      best = e;
      score = s;
    }
  }
  return best;
}

export interface Receipt {
  hours: number;
  meetings: number;
  tasks: number;
  open: number;
  /** Hours the free allowance covers this month. */
  free: number;
  /** Hours charged: hours minus the free ones. */
  billable: number;
  /** Price per charged hour, in dollars. */
  rate: number;
  /** Monthly total in dollars: billable x rate, so the printed lines add up. */
  total: number;
}

/** Hours that are free every month. */
export const FREE_HOURS = 10;
/** Price per recorded hour above the free ones, in dollars. */
export const HOUR_PRICE = 1.6;

/** The receipt for a month of `hours` recorded meeting hours: the counts it prints and the charge lines, which add up to the total. */
export function receiptFor(hours: number): Receipt {
  const h = Math.max(0, Math.round(hours));
  const free = Math.min(h, FREE_HOURS);
  const billable = h - free;
  return {
    hours: h,
    meetings: Math.round(h * 1.6),
    tasks: Math.round(h * 5.3),
    open: Math.round(h * 0.225),
    free,
    billable,
    rate: HOUR_PRICE,
    total: Math.round(billable * HOUR_PRICE * 100) / 100,
  };
}

/** Dollars as "$48" or "$1.20": no cents on whole numbers. */
export function money(n: number): string {
  return Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`;
}

/** Dollars always with cents, as a receipt prints them: "$48.00". */
export function cents(n: number): string {
  return `$${n.toFixed(2)}`;
}

/** Bar widths (1 to 3) for a printed barcode of `text`: two bars per character, the same text always gives the same bars. */
export function barcode(text: string): number[] {
  return [...text].flatMap((ch) => {
    const c = ch.charCodeAt(0);
    return [(c % 3) + 1, ((c >> 2) % 3) + 1];
  });
}
