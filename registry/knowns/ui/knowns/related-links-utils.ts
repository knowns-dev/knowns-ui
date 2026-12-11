/** Related links: pure helpers for groups, the "Show N more" split, focus after a removal and the resolved pattern. */

export type RelatedLinksTone = "default" | "attention" | "muted";

/** The data part of an item; the item type of the component adds React slots on top. */
export interface RelatedLinkBase {
  id: string;
  title: string;
  href: string;
  key?: string;
  done?: boolean;
}

export interface RelatedLinksGroupBase<T extends RelatedLinkBase = RelatedLinkBase> {
  id: string;
  label: string;
  tone?: RelatedLinksTone;
  items: T[];
  limit?: number;
}

export const DEFAULT_LIMIT = 5;

/** Groups that have at least one item, in order. */
export function visibleGroups<G extends RelatedLinksGroupBase>(groups: readonly G[]): G[] {
  return groups.filter((g) => g.items.length > 0);
}

/**
 * The rows shown before "Show N more" and the ones behind it. One hidden row is never worth a button, so a list of
 * limit + 1 rows shows them all. A limit below 1 counts as 1.
 */
export function splitRows<T>(items: readonly T[], limit: number = DEFAULT_LIMIT): { shown: T[]; hidden: T[] } {
  const n = Math.max(1, Math.floor(limit));
  if (items.length <= n + 1) return { shown: items.slice(), hidden: [] };
  return { shown: items.slice(0, n), hidden: items.slice(n) };
}

/** "Remove WEB-12 from Blocked by", unless the item names its own label. */
export function removeLabel(item: { key?: string; title: string; removeLabel?: string }, groupLabel: string): string {
  return item.removeLabel ?? `Remove ${item.key ?? item.title} from ${groupLabel}`;
}

/** Toggle a group id in the expanded list. */
export function toggleExpanded(expanded: readonly string[], id: string): string[] {
  return expanded.includes(id) ? expanded.filter((x) => x !== id) : [...expanded, id];
}

export type FocusTarget = { kind: "row"; groupId: string; itemId: string } | { kind: "add" } | { kind: "heading" };

/**
 * Where focus goes after an item was removed: the row that took its place in the same group, else the one before it,
 * else the first row of the next visible group (then the previous one), else the add trigger, else the heading.
 * Returns null while the item is still there (the app has not removed it yet, or asked for a confirm).
 */
export function focusAfterRemove<G extends RelatedLinksGroupBase>(
  groups: readonly G[],
  removed: { groupId: string; itemId: string; index: number },
  hasAdd: boolean,
): FocusTarget | null {
  const group = groups.find((g) => g.id === removed.groupId);
  if (group?.items.some((i) => i.id === removed.itemId)) return null;
  if (group && group.items.length > 0) {
    const at = group.items[Math.min(removed.index, group.items.length - 1)];
    if (at) return { kind: "row", groupId: group.id, itemId: at.id };
  }
  const shown = visibleGroups(groups);
  const order = groups.map((g) => g.id);
  const from = order.indexOf(removed.groupId);
  const after = shown.find((g) => order.indexOf(g.id) > from);
  const before = [...shown].reverse().find((g) => order.indexOf(g.id) < from);
  const next = after ?? before;
  const first = next?.items[0];
  if (next && first) return { kind: "row", groupId: next.id, itemId: first.id };
  return hasAdd ? { kind: "add" } : { kind: "heading" };
}

/**
 * The resolved pattern, for the app to call (the component never moves data): items of `from` that are resolved move
 * to the top of `to`, marked done, in their old order. Groups that are not named come back unchanged.
 */
export function moveResolved<G extends RelatedLinksGroupBase>(
  groups: readonly G[],
  { from, to, isResolved }: { from: string; to: string; isResolved: (item: G["items"][number]) => boolean },
): G[] {
  const source = groups.find((g) => g.id === from);
  if (!source || from === to || !groups.some((g) => g.id === to)) return groups.slice();
  const moving = source.items.filter(isResolved);
  if (moving.length === 0) return groups.slice();
  const ids = new Set(moving.map((i) => i.id));
  return groups.map((g) => {
    if (g.id === from) return { ...g, items: g.items.filter((i) => !ids.has(i.id)) };
    if (g.id === to) return { ...g, items: [...moving.map((i) => ({ ...i, done: true })), ...g.items.filter((i) => !ids.has(i.id))] };
    return g;
  });
}

/**
 * Group labels that read the same as the heading (case, accents and spaces aside): a heading Related over a group
 * Related names two things alike. Only a plain string heading is checked.
 */
export function labelsLikeHeading(heading: unknown, groups: readonly { label: string }[]): string[] {
  if (typeof heading !== "string") return [];
  const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim().toLowerCase();
  const h = norm(heading);
  if (!h) return [];
  return groups.filter((g) => norm(g.label) === h).map((g) => g.label);
}
