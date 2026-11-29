/** @registry part-of="save-state" */
/** Pure helpers for Save State: what each state says, and how long ago the last save was. */

export type SaveStatus = "idle" | "saving" | "saved" | "failed" | "offline" | "conflict";
export type SaveChoice = "mine" | "theirs";

export const SAVE_STATUSES: readonly SaveStatus[] = ["idle", "saving", "saved", "failed", "offline", "conflict"];

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** "just now", "2m ago", "3h ago", "yesterday", "4d ago". A time in the future (clock skew) reads as just now. */
export function relativeSaved(at: number, now: number): string {
  const d = now - at;
  if (d < 45_000) return "just now";
  if (d < HOUR) return `${Math.max(1, Math.round(d / MIN))}m ago`;
  if (d < DAY) return `${Math.floor(d / HOUR)}h ago`;
  const days = Math.floor(d / DAY);
  return days === 1 ? "yesterday" : `${days}d ago`;
}

/** Epoch ms of a Date or a number; undefined stays undefined. */
export const toMs = (t: number | Date | undefined) => (t === undefined ? undefined : typeof t === "number" ? t : t.getTime());

export interface SaveCopyOptions {
  lastSavedAt?: number;
  now: number;
  /** Edits waiting while offline. */
  queued?: number;
  /** Who changed it elsewhere, for the conflict line. */
  conflictBy?: string;
}

export interface SaveCopy {
  /** The words in the live region: what happened, said once per change. */
  label: string;
  /** The quieter words after it (time, queue, who). Not announced, since it changes on its own. */
  detail?: string;
}

/** What a state says. The label is stable within a state, so a ticking time never re-announces. */
export function saveCopy(state: SaveStatus, o: SaveCopyOptions): SaveCopy {
  const ago = o.lastSavedAt === undefined ? undefined : relativeSaved(o.lastSavedAt, o.now);
  const q = o.queued ?? 0;
  switch (state) {
    case "saving":
      return { label: "Saving" };
    case "saved":
      return { label: "Saved", detail: ago ?? "just now" };
    case "failed":
      return { label: "Couldn't save", detail: ago ? `Last saved ${ago}` : undefined };
    case "offline":
      return { label: "Offline", detail: q > 0 ? `${q} ${q === 1 ? "edit" : "edits"} will save when back online` : "Will save when back online" };
    case "conflict":
      return { label: "Edited elsewhere", detail: o.conflictBy ? `by ${o.conflictBy}` : undefined };
    default:
      return ago ? { label: "Saved", detail: ago } : { label: "No changes yet" };
  }
}

/** Autosave churn: these flip several times a minute while a person types, so they stay quiet (kn-motion, frequent tier). */
export function isRoutine(prev: SaveStatus, next: SaveStatus): boolean {
  return (prev === "saving" && next === "saved") || (prev === "saved" && next === "saving") || (prev === "idle" && next === "saving");
}

/**
 * The one icon beat for a change of state (kn-motion). A routine save plays nothing; a save that recovers from a failure,
 * from offline or from a conflict draws its check. `settled` is the last state before the save started (a retry goes
 * failed, saving, saved), and defaults to `prev`. A failure shakes, a conflict pulses once.
 */
export function savePlay(prev: SaveStatus, next: SaveStatus, settled: SaveStatus = prev): "draw" | "shake" | "pulse" | undefined {
  if (next === "saved") return settled === "failed" || settled === "offline" || settled === "conflict" ? "draw" : undefined;
  return next === "failed" ? "shake" : next === "conflict" ? "pulse" : undefined;
}

/** How the label changes: a routine swap crossfades (opacity only, 120ms), any other change settles with a 4px rise. */
export function labelSwap(prev: SaveStatus, next: SaveStatus): "fade" | "rise" | undefined {
  if (prev === next) return undefined;
  return isRoutine(prev, next) ? "fade" : "rise";
}
