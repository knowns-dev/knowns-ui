/** @registry part-of="social-post" */

/**
 * The social post's pure parts: split a post's text into plain runs, links, @mentions and #tags (kept word for word,
 * line breaks included), where a mention or a tag points on each platform, the date line and
 * the name of the card's own link. Tested without a browser.
 */
import type { SocialKind } from "@/registry/knowns/lib/knowns/social";

export type PostSegment =
  | { kind: "text"; text: string }
  | { kind: "link"; text: string; href: string }
  | { kind: "mention"; text: string; handle: string; href?: string }
  | { kind: "tag"; text: string; tag: string; href?: string };

/** A bare handle: "@maya_ok" and "maya_ok" both give "maya_ok". */
export const cleanHandle = (handle: string) => handle.trim().replace(/^@+/, "");

/** Where a profile lives on each platform that has one at a known address. Others give undefined. */
export function profileHref(source: SocialKind | undefined, handle: string): string | undefined {
  const h = encodeURIComponent(cleanHandle(handle));
  if (!h) return undefined;
  switch (source) {
    case "x":
      return `https://x.com/${h}`;
    case "threads":
      return `https://www.threads.com/@${h}`;
    case "bluesky":
      return `https://bsky.app/profile/${h}`;
    case "instagram":
      return `https://www.instagram.com/${h}`;
    case "github":
      return `https://github.com/${h}`;
    default:
      return undefined;
  }
}

/** Where a #tag search lives on each platform. Others give undefined, and the tag stays plain text. */
export function tagHref(source: SocialKind | undefined, tag: string): string | undefined {
  const t = encodeURIComponent(tag);
  if (!t) return undefined;
  if (source === "x") return `https://x.com/hashtag/${t}`;
  if (source === "threads") return `https://www.threads.com/search?q=%23${t}`;
  if (source === "bluesky") return `https://bsky.app/hashtag/${t}`;
  return undefined;
}

// A URL (with a protocol, or a bare www. host), an @mention or a #tag. Mentions and tags need a non-word character
// (or the start) before them, so an email address or "C#" stays text.
const TOKEN = /(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?]|www\.[^\s<]+[^\s<.,:;"')\]!?])|(^|[^\w@#/])(@[A-Za-z0-9_](?:[A-Za-z0-9_.]{0,28}[A-Za-z0-9_])?)|(^|[^\w&#/])(#[\p{L}\p{N}_]*\p{L}[\p{L}\p{N}_]*)/gu;

/**
 * The text of a post as segments, in order, that join back to the exact text. `links: false` keeps everything as
 * plain text. Mentions and tags get an href only where the platform has one (`profileHref`, `tagHref`).
 */
export function postSegments(text: string, source?: SocialKind, links = true): PostSegment[] {
  if (!links || !text) return text ? [{ kind: "text", text }] : [];
  const out: PostSegment[] = [];
  let last = 0;
  const push = (seg: PostSegment) => {
    const prev = out[out.length - 1];
    if (seg.kind === "text" && prev?.kind === "text") prev.text += seg.text;
    else if (seg.kind !== "text" || seg.text) out.push(seg);
  };
  for (const m of text.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    push({ kind: "text", text: text.slice(last, at) });
    const [, url, mentionLead, mention, tagLead, tag] = m;
    if (url) {
      push({ kind: "link", text: url, href: /^www\./i.test(url) ? `https://${url}` : url });
    } else if (mention) {
      push({ kind: "text", text: mentionLead ?? "" });
      const handle = mention.slice(1);
      push({ kind: "mention", text: mention, handle, href: profileHref(source, handle) });
    } else if (tag) {
      push({ kind: "text", text: tagLead ?? "" });
      const name = tag.slice(1);
      push({ kind: "tag", text: tag, tag: name, href: tagHref(source, name) });
    }
    last = at + m[0].length;
  }
  push({ kind: "text", text: text.slice(last) });
  return out;
}

/** "Nov 30, 2026" in UTC, so the server and the browser print the same day. Invalid or missing dates give "". */
export function postDate(date: string | number | Date | undefined): string {
  if (date === undefined || date === "") return "";
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(d);
}

/** The ISO form for `<time dateTime>`, or undefined. */
export function postDateTime(date: string | number | Date | undefined): string | undefined {
  if (date === undefined || date === "") return undefined;
  const d = date instanceof Date ? date : new Date(date);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** The name of the card's own link: "Open Maya Okafor's post on X". */
export function openLabel(name: string, platform: string | undefined, noun = "post"): string {
  const who = name.trim() || "this";
  const owner = who === "this" ? "this" : `${who}${/s$/i.test(who) ? "'" : "'s"}`;
  return `Open ${owner} ${noun}${platform ? ` on ${platform}` : ""}`;
}

/** Whether the clamped text spills: its full height is taller than the box by more than a pixel of rounding. */
export const overflows = (scrollHeight: number, clientHeight: number) => scrollHeight - clientHeight > 1;
