/** @registry part-of="comment" */
/**
 * Pure helpers for Comment: the body format (mentions, links, citations), which replies a thread folds away, where the
 * unread divider goes, the @mention picker's query and insert, and reaction toggles. No React, so they are easy to test.
 */
import type { ReactNode } from "react";

/** Who wrote a comment, or who can be mentioned. Agents carry a mark (`icon`) and what they do here (`role`). */
export interface CommentAuthor {
  id: string;
  name: string;
  kind?: "person" | "agent";
  /** A face for a person (image src). Initials show while it loads and if it fails. */
  avatar?: string;
  /** An agent's mark, e.g. its model logo. */
  icon?: ReactNode;
  /** Shown after the name in muted ink: "Claude · Planner". */
  role?: string;
  /** Second line in the mention picker, e.g. a team. Defaults to the role. */
  note?: string;
}

export interface CommentReaction {
  emoji: string;
  count: number;
  /** The viewer reacted with this emoji. */
  mine?: boolean;
}

export interface CommentData {
  id: string;
  author: CommentAuthor;
  /** What the person reads: "09:12", "Jan 18", "10 min ago". */
  time: string;
  /** When it was written, in ms. Places the unread divider. */
  at?: number;
  /**
   * The text. Mentions are written `@[Mara Lind](ml)`, links `[Trial funnel](https://...)` or bare https URLs, and
   * citation markers `[1]` (an agent's sources).
   */
  body: string;
  edited?: boolean;
  reactions?: CommentReaction[];
}

export type BodyPart =
  | { type: "text"; text: string }
  | { type: "mention"; id: string; name: string }
  | { type: "link"; text: string; href: string }
  | { type: "cite"; n: number };

const TOKEN = /@\[([^\]]+)\]\(([^)\s]+)\)|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\[(\d{1,2})\]|(https?:\/\/[^\s)]+[^\s).,;:!?])/g;

/** Splits a body into text, mentions, links and citation markers. Unknown brackets stay text. */
export function parseBody(body: string): BodyPart[] {
  const parts: BodyPart[] = [];
  let last = 0;
  const push = (text: string) => {
    if (!text) return;
    const prev = parts[parts.length - 1];
    if (prev?.type === "text") prev.text += text;
    else parts.push({ type: "text", text });
  };
  for (const m of body.matchAll(TOKEN)) {
    push(body.slice(last, m.index));
    if (m[1] !== undefined) parts.push({ type: "mention", name: m[1], id: m[2]! });
    else if (m[3] !== undefined) parts.push({ type: "link", text: m[3], href: m[4]! });
    else if (m[5] !== undefined) parts.push({ type: "cite", n: Number(m[5]) });
    else parts.push({ type: "link", text: m[6]!, href: m[6]! });
    last = m.index! + m[0].length;
  }
  push(body.slice(last));
  return parts;
}

/** The body as plain text: mentions as "@Name", links as their text. For screen-reader labels, copy and previews. */
export function plainBody(body: string): string {
  return parseBody(body)
    .map((p) => (p.type === "text" ? p.text : p.type === "mention" ? `@${p.name}` : p.type === "link" ? p.text : `[${p.n}]`))
    .join("");
}

/** The ids mentioned in a body, in order, once each. */
export function mentionedIds(body: string): string[] {
  const ids: string[] = [];
  for (const p of parseBody(body)) if (p.type === "mention" && !ids.includes(p.id)) ids.push(p.id);
  return ids;
}

/* ── Threads ── */

/** The index of the first comment written after `lastReadAt` by someone other than `me`, or -1. */
export function unreadFrom(comments: CommentData[], lastReadAt?: number, me?: string): number {
  if (lastReadAt == null) return -1;
  return comments.findIndex((c) => c.at != null && c.at > lastReadAt && c.author.id !== me);
}

export interface ReplyFold {
  /** Indexes into the replies that show. */
  shown: number[];
  /** How many replies fold away, and the first names of who wrote them. */
  hidden: number;
  hiddenNames: string[];
  /** Where the "Show N more replies" row goes: before this index of `shown`. */
  at: number;
}

/**
 * Which replies a thread shows. Up to `keep` replies show in full; past that the older ones fold into one row and the
 * last `keep` stay, except that an unread reply never folds away (the fold stops before it).
 */
export function foldReplies(count: number, { keep = 3, expanded = false, unread = -1 }: { keep?: number; expanded?: boolean; unread?: number } = {}): Omit<ReplyFold, "hiddenNames"> {
  const all = Array.from({ length: count }, (_, i) => i);
  if (expanded || count <= keep) return { shown: all, hidden: 0, at: 0 };
  let cut = count - keep;
  if (unread >= 0 && unread < cut) cut = unread;
  if (cut <= 1) return { shown: all, hidden: 0, at: 0 };
  return { shown: all.slice(cut), hidden: cut, at: 0 };
}

/** "Theo, Ines and 2 others": first names, once each, the newest last. */
export function whoWrote(authors: CommentAuthor[], max = 2): string {
  const names: string[] = [];
  for (const a of authors) {
    const first = a.name.split(" ")[0]!;
    if (!names.includes(first)) names.push(first);
  }
  if (names.length <= max) return names.join(names.length === 2 ? " and " : "");
  const rest = names.length - max;
  return `${names.slice(0, max).join(", ")} and ${rest} other${rest === 1 ? "" : "s"}`;
}

/** "Show 4 more replies" / "Show 1 more reply". */
export const moreLabel = (n: number) => `Show ${n} more ${n === 1 ? "reply" : "replies"}`;

/** "9 comments", "1 comment". */
export const countLabel = (n: number, noun = "comment") => `${n} ${noun}${n === 1 ? "" : "s"}`;

/** "3 people · 1 agent" from the authors in a thread. */
export function cast(comments: CommentData[]): string {
  const seen = new Map<string, CommentAuthor>();
  for (const c of comments) seen.set(c.author.id, c.author);
  const agents = [...seen.values()].filter((a) => a.kind === "agent").length;
  const people = seen.size - agents;
  const out = [];
  if (people) out.push(`${people} ${people === 1 ? "person" : "people"}`);
  if (agents) out.push(`${agents} ${agents === 1 ? "agent" : "agents"}`);
  return out.join(" · ");
}

/* ── Reactions ── */

/** Toggles the viewer's reaction: adds one, or takes it back (a reaction at 0 goes away). */
export function toggleReaction(reactions: CommentReaction[] = [], emoji: string): CommentReaction[] {
  const hit = reactions.find((r) => r.emoji === emoji);
  if (!hit) return [...reactions, { emoji, count: 1, mine: true }];
  const next = hit.mine ? { ...hit, count: hit.count - 1, mine: false } : { ...hit, count: hit.count + 1, mine: true };
  return reactions.map((r) => (r === hit ? next : r)).filter((r) => r.count > 0);
}

/** "Mara, Theo and you reacted with 👍" style label for a reaction button. */
export function reactionLabel(r: CommentReaction): string {
  const n = r.count;
  if (r.mine) return n === 1 ? `You reacted with ${r.emoji}` : `You and ${n - 1} ${n - 1 === 1 ? "other" : "others"} reacted with ${r.emoji}`;
  return `${n} ${n === 1 ? "person" : "people"} reacted with ${r.emoji}`;
}

/* ── Mentions in the composer ── */

/** The @query the caret sits in, if any: "@ma|" gives { start: 0, query: "ma" }. A space or a line break ends it. */
export function mentionAt(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf("@");
  if (at < 0) return null;
  if (at > 0 && !/\s|\(/.test(before[at - 1]!)) return null;
  const query = before.slice(at + 1);
  if (/\s/.test(query) || query.length > 24) return null;
  return { start: at, query };
}

/** The people and agents whose name or role starts with the query (any word), people first, at most `max`. */
export function filterMentions(list: CommentAuthor[], query: string, max = 6): CommentAuthor[] {
  const q = query.trim().toLowerCase();
  const hits = list.filter((a) => !q || [a.name, a.role ?? ""].some((s) => s.toLowerCase().split(/\s+/).some((w) => w.startsWith(q))));
  return [...hits.filter((a) => a.kind !== "agent"), ...hits.filter((a) => a.kind === "agent")].slice(0, max);
}

/** Replaces "@que" before the caret with "@Name " and returns the new text and caret. */
export function insertMention(text: string, start: number, caret: number, who: CommentAuthor): { text: string; caret: number } {
  const ins = `@${who.name} `;
  const next = text.slice(0, start) + ins + text.slice(caret).replace(/^ /, "");
  return { text: next, caret: start + ins.length };
}

/**
 * The composer shows "@Mara Lind"; the body stores `@[Mara Lind](ml)`. Turns the picked names back into tokens (the
 * longest names first, so "@Mara Lindqvist" is not read as "@Mara Lind").
 */
export function toBody(text: string, picked: CommentAuthor[]): string {
  const byLength = [...picked].sort((a, b) => b.name.length - a.name.length);
  let out = text;
  for (const a of byLength) {
    const esc = a.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`(^|[\\s(])@${esc}(?![\\w])`, "g"), `$1@[${a.name}](${a.id})`);
  }
  return out.trim();
}

/** The reverse of toBody, for editing: tokens back to "@Name", with the people they name. */
export function fromBody(body: string, list: CommentAuthor[]): { text: string; picked: CommentAuthor[] } {
  const picked: CommentAuthor[] = [];
  const text = parseBody(body)
    .map((p) => {
      if (p.type !== "mention") return p.type === "text" ? p.text : p.type === "link" ? (p.text === p.href ? p.href : `[${p.text}](${p.href})`) : `[${p.n}]`;
      // Keep the id and the label stored in the body, even when the member's current name differs: the text shows the
      // stored label, so toBody has to find that label to write the same token back.
      const member = list.find((a) => a.id === p.id);
      const who: CommentAuthor = member ? { ...member, name: p.name } : { id: p.id, name: p.name };
      if (!picked.some((a) => a.id === who.id && a.name === who.name)) picked.push(who);
      return `@${p.name}`;
    })
    .join("");
  return { text, picked };
}

/* ── Deleting ── */

/** Where a delete is: nothing, asking to confirm, waiting for onDelete, or failed (the comment stays). */
export type DeleteStep = "idle" | "confirm" | "pending" | "failed";

/**
 * The next delete step. `ask` comes from the menu: it confirms first when `confirm` is set, else starts at once.
 * `yes` and `no` answer the confirm; `done` and `fail` settle the promise onDelete returned.
 */
export function deleteStep(step: DeleteStep, action: "ask" | "yes" | "no" | "done" | "fail", confirm = false): DeleteStep {
  if (action === "ask") return step === "pending" ? step : confirm ? "confirm" : "pending";
  if (action === "no") return step === "pending" ? step : "idle";
  if (action === "yes") return step === "confirm" ? "pending" : step;
  if (action === "done") return step === "pending" ? "idle" : step;
  return step === "pending" ? "failed" : step;
}

/** Whether something a callback returned is a promise to wait for. */
export const isThenable = (v: unknown): v is PromiseLike<unknown> => !!v && typeof (v as PromiseLike<unknown>).then === "function";

/** Cmd+Enter on a Mac, Ctrl+Enter elsewhere: send. */
export const isSendKey = (e: { key: string; metaKey: boolean; ctrlKey: boolean }) => e.key === "Enter" && (e.metaKey || e.ctrlKey);

/** The quick reactions in the hover bar. */
export const QUICK_REACTIONS = ["👍", "❤️", "🎉", "👀", "✅", "🙏"];
