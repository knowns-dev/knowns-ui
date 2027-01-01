/** Pure helpers for ListingEditor: section states, the "what is left" line and the section a field lives in. */

export type ListingSectionState = "done" | "todo" | "optional";

/** A required field that is still empty or wrong. `field` is the id of its control, `section` the id of its section. */
export interface ListingMissing {
  field: string;
  /** Short words for the bar: "screenshot", "minimum macOS". */
  label: string;
  section: string;
}

/** A section as the helpers see it. */
export interface ListingSectionInfo {
  id: string;
  optional?: boolean;
  /** An optional section with something in it: shown as done. Ignored for required sections. */
  filled?: boolean;
}

/**
 * The state shown beside a section: "todo" while any missing field belongs to it, else "optional" for an optional
 * section with nothing in it, else "done".
 */
export function sectionState(section: ListingSectionInfo, missing: readonly ListingMissing[]): ListingSectionState {
  if (missing.some((m) => m.section === section.id)) return "todo";
  if (section.optional && !section.filled) return "optional";
  return "done";
}

/** How many required sections are complete, out of how many: { done: 3, total: 5 }. Optional sections do not count. */
export function sectionProgress(sections: readonly ListingSectionInfo[], missing: readonly ListingMissing[]): { done: number; total: number } {
  const required = sections.filter((s) => !s.optional);
  return { done: required.filter((s) => sectionState(s, missing) === "done").length, total: required.length };
}

/**
 * The bar line: the count and the first `max` items, in section order and then in the order given.
 * { count: 4, shown: [3 items], more: 1 }. Items whose section is not in `order` go last.
 */
export function leftSummary(missing: readonly ListingMissing[], order: readonly string[], max = 3): { count: number; shown: ListingMissing[]; more: number } {
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i === -1 ? order.length : i;
  };
  const sorted = missing
    .map((m, i) => ({ m, i }))
    .sort((a, b) => rank(a.m.section) - rank(b.m.section) || a.i - b.i)
    .map((x) => x.m);
  const cap = Math.max(0, Math.floor(max));
  const shown = sorted.slice(0, cap);
  return { count: sorted.length, shown, more: sorted.length - shown.length };
}

/** What a screen reader hears for the bar: "3 left: screenshot, minimum macOS, price" or "Nothing left, ready to submit". */
export function leftSentence(missing: readonly ListingMissing[], order: readonly string[], max = 3): string {
  const { count, shown, more } = leftSummary(missing, order, max);
  if (count === 0) return "Nothing left, ready to submit";
  const list = shown.map((m) => m.label).join(", ");
  return `${count} left: ${list}${more > 0 ? ` and ${more} more` : ""}`;
}

/** The section to open first: the one in `wanted` if it exists, else the first section. Null for an empty list. */
export function pickSection(sections: readonly { id: string }[], wanted: string | undefined): string | null {
  if (wanted && sections.some((s) => s.id === wanted)) return wanted;
  return sections[0]?.id ?? null;
}

/** "2 of 9": the place of a section in the list, for the folded phone header. */
export function sectionPosition(sections: readonly { id: string }[], id: string | null): string {
  const i = id ? sections.findIndex((s) => s.id === id) : -1;
  return i === -1 ? "" : `${i + 1} of ${sections.length}`;
}

/** Loading timing, not motion: a spinner waits this long before it shows, so a quick save shows nothing. */
export const SPIN_DELAY = 300;
/** Once shown, a spinner stays at least this long, so it never flashes. */
export const SPIN_MIN = 500;

/**
 * A spinner flag for one wait: `show(true)` runs only if the wait passes `delay`. Await `done()` when the work ends;
 * it resolves at once if the spinner never showed, else once it has been up for `min`. Then set your final state.
 */
export function delayedFlag(show: (on: boolean) => void, delay = SPIN_DELAY, min = SPIN_MIN): { done: () => Promise<void> } {
  let shownAt: number | null = null;
  const timer = setTimeout(() => {
    shownAt = Date.now();
    show(true);
  }, delay);
  return {
    done: () => {
      clearTimeout(timer);
      if (shownAt === null) return Promise.resolve();
      const wait = Math.max(0, min - (Date.now() - shownAt));
      return new Promise((resolve) => setTimeout(resolve, wait));
    },
  };
}

/** The short names of server errors for the bar: its own label, else the title of its section, else "the listing". */
export function errorLabels(errors: { label?: string; section?: string; field?: string }[], titles: Record<string, string>): string[] {
  return errors.map((e) => e.label?.trim() || (e.section && titles[e.section]) || "the listing");
}
