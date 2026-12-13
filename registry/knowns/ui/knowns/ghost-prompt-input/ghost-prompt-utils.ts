/** @registry part-of="ghost-prompt-input" */
/**
 * Pure helpers for Ghost Prompt Input: normalizes suggestions, resolves inline ghost
 * completions for empty or prefix-matched input, cycles indices cleanly, and extracts
 * next words for partial acceptance. No React or DOM.
 */

export interface GhostPromptSuggestion {
  text: string;
  label?: string;
}

export type GhostPromptItem = string | GhostPromptSuggestion;

/** Normalizes string or object suggestion items and strips empty entries. */
export function normalizeSuggestions(items: readonly GhostPromptItem[] | undefined): GhostPromptSuggestion[] {
  if (!items || items.length === 0) return [];
  const out: GhostPromptSuggestion[] = [];
  for (const item of items) {
    if (typeof item === "string") {
      const trimmed = item.trim();
      if (trimmed) out.push({ text: trimmed });
    } else if (item && item.text.trim()) {
      out.push({ text: item.text.trim(), label: item.label?.trim() || undefined });
    }
  }
  return out;
}

/** Wraps suggestion index safely across [0, count - 1] for any positive or negative delta. */
export function cycleSuggestionIndex(current: number, delta: number, count: number): number {
  if (count <= 0) return 0;
  const safe = Number.isFinite(current) ? current : 0;
  const step = Number.isFinite(delta) ? delta : 0;
  return (((safe + step) % count) + count) % count;
}

/**
 * Computes the ghost suffix to show after `value` for the active `suggestion`:
 * - When `value` is empty, the full suggestion is shown as a follow-up prompt.
 * - When `value` is a case-insensitive prefix of `suggestion`, returns the remaining suffix.
 * - Returns null when already equal or when the user typed divergent text.
 */
export function resolveGhostSuffix(value: string, suggestion: string | null | undefined): string | null {
  if (!suggestion) return null;
  if (value.length === 0) return suggestion;
  if (value.length >= suggestion.length) return null;
  if (suggestion.slice(0, value.length).toLowerCase() === value.toLowerCase()) {
    return suggestion.slice(value.length);
  }
  return null;
}

/**
 * Finds the best matching suggestion when the user has typed text:
 * prefers the active index if it matches, otherwise scans forward for the first prefix match.
 */
export function matchSuggestionForValue(
  value: string,
  suggestions: readonly GhostPromptSuggestion[],
  activeIndex: number,
): { suggestion: GhostPromptSuggestion; index: number; suffix: string } | null {
  if (suggestions.length === 0) return null;
  const start = cycleSuggestionIndex(activeIndex, 0, suggestions.length);
  if (value.length === 0) {
    const item = suggestions[start]!;
    return { suggestion: item, index: start, suffix: item.text };
  }
  for (let offset = 0; offset < suggestions.length; offset++) {
    const idx = (start + offset) % suggestions.length;
    const item = suggestions[idx]!;
    const suffix = resolveGhostSuffix(value, item.text);
    if (suffix) return { suggestion: item, index: idx, suffix };
  }
  return null;
}

/** Leading whitespace plus the next word, for Ctrl/Cmd+Right single-word acceptance. */
export function nextGhostWord(ghost: string): string {
  const m = ghost.match(/^\s*\S+/);
  return m ? m[0] : ghost;
}

/** True when selection is collapsed at the end of `value`. */
export function isCaretAtEnd(value: string, start: number | null, end: number | null): boolean {
  return start === value.length && end === value.length;
}
