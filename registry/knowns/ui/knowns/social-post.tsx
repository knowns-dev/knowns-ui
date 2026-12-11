"use client";
/** @registry name="social-post" type="ui" title="Social Post" description="One post or reply from X, Threads or another network as a card: avatar or initials, name, verified mark, handle, the text word for word with its links and line breaks, optional media, the date and a source mark. The whole card opens the original in a new tab. Long text clamps with Show more; a compact size for walls. Free." */

/**
 * A post as people saw it: who wrote it, what they wrote and where. Presentational: pass the post's fields, nothing
 * is fetched. The text is kept exactly as written; links, @mentions and #tags become links (mentions and tags only
 * where the platform has an address for them) and line breaks stay.
 *
 * With `href` the whole card is one link to the original (new tab). It is a stretched link: one anchor named
 * "Open Maya Okafor's post on X" covers the card, and the links inside the text and the Show more button sit above
 * it, so each is reached on its own by pointer and by Tab. With `clamp` the text is cut after that many lines and a
 * Show more button (aria-expanded) opens it; the button appears only when the text really is longer.
 */
import { useId, useLayoutEffect, useEffect, useRef, useState, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { SocialIcon, SOCIAL_LABEL, socialKindOf, type SocialKind } from "@/registry/knowns/lib/knowns/social";
import { Avatar } from "./avatar";
import { cleanHandle, openLabel, overflows, postDate, postDateTime, postSegments } from "./social-post-utils";

export type { PostSegment } from "./social-post-utils";
export { postSegments, postDate, profileHref, tagHref } from "./social-post-utils";

export interface SocialPostMedia {
  src: string;
  /** Describe the image. An empty string marks it as decoration. */
  alt: string;
  /** Intrinsic size, so the box keeps its shape before the image loads. A single image uses it for its ratio. */
  width?: number;
  height?: number;
}

export interface SocialPostData {
  /** Stable id when the post sits in a list. */
  id?: string;
  /** Display name. */
  name: string;
  /** "maya_ok" or "@maya_ok"; shown as @maya_ok. */
  handle?: string;
  /** Photo URL. Without it (or if it fails) the avatar shows initials. */
  avatar?: string;
  /** Shows a check after the name, announced as "Verified". */
  verified?: boolean;
  /** The post, word for word. Line breaks are kept. */
  text: string;
  /** Up to four images under the text. */
  media?: SocialPostMedia[];
  /** When it was posted: an ISO string, a timestamp or a Date. Printed as "Nov 30, 2026" (UTC). */
  date?: string | number | Date;
  /** The original post. The whole card links there, in a new tab. */
  href?: string;
  /** The network. Default: read from `href` (x.com is X, threads.com is Threads). Sets the source mark and where mentions point. */
  source?: SocialKind;
}

export interface SocialPostProps extends SocialPostData {
  /** "default" for a feed or a page, "compact" for a wall or a narrow column. */
  size?: "default" | "compact";
  /** Cut the text after this many lines and offer Show more. 0 (default) shows it all. */
  clamp?: number;
  /** Whether clamped text is open (controlled). */
  expanded?: boolean;
  /** The first state when `expanded` is not set. */
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  /** Turn links, mentions and tags in the text into links. Default true. */
  linkify?: boolean;
  /** The word in the card link's name: "Open Maya Okafor's reply on X". Default "post". */
  noun?: string;
  /** Hide the source mark in the corner. */
  hideSource?: boolean;
  /** Anything under the date, such as a reply count you keep yourself. */
  footer?: ReactNode;
  className?: string;
}

const useLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The check after a verified name: a filled disc in the accent with a check, 16px. */
export function VerifiedMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" role="img" aria-label="Verified" className={cn("size-4 flex-none text-primary", className)}>
      <title>Verified</title>
      <path fill="currentColor" d="M8 .9l1.6 1.3 2-.3.8 1.9 1.9.8-.3 2L15.1 8l-1.3 1.6.3 2-1.9.8-.8 1.9-2-.3L8 15.1l-1.6-1.3-2 .3-.8-1.9-1.9-.8.3-2L.9 8l1.3-1.6-.3-2 1.9-.8.8-1.9 2 .3z" />
      <path d="m5.2 8.2 1.9 1.9 3.8-4" fill="none" className="stroke-primary-foreground" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const inline = cn("relative z-[1] rounded-sm font-medium text-primary underline decoration-[color-mix(in_srgb,currentColor_35%,transparent)] underline-offset-2 transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:decoration-current", focusRing);

function PostText({ text, source, linkify }: { text: string; source?: SocialKind; linkify: boolean }) {
  return (
    <>
      {postSegments(text, source, linkify).map((s, i) =>
        s.kind === "text" ? (
          s.text
        ) : s.kind === "link" ? (
          <a key={i} href={s.href} target="_blank" rel="noopener noreferrer" className={cn(inline, "break-all")}>
            {s.text.replace(/^https?:\/\//i, "")}
          </a>
        ) : s.href ? (
          <a key={i} href={s.href} target="_blank" rel="noopener noreferrer" className={inline}>
            {s.text}
          </a>
        ) : (
          <span key={i} className="font-medium text-primary">
            {s.text}
          </span>
        ),
      )}
    </>
  );
}

function Media({ items, compact }: { items: SocialPostMedia[]; compact: boolean }) {
  const shown = items.slice(0, 4);
  const one = shown.length === 1 ? shown[0] : undefined;
  return (
    <div className={cn("grid gap-1 overflow-hidden rounded-xl border", shown.length > 1 && "grid-cols-2")}>
      {shown.map((m, i) => (
        // The kit is framework-neutral, so a plain img: in Next, pass an optimized URL.
        // eslint-disable-next-line @next/next/no-img-element -- see above
        <img
          key={`${m.src}-${i}`}
          src={m.src}
          alt={m.alt}
          width={m.width}
          height={m.height}
          loading="lazy"
          decoding="async"
          className={cn(
            "block w-full bg-muted object-cover",
            one ? (compact ? "max-h-56" : "max-h-80") : "aspect-[4/3]",
            shown.length === 3 && i === 0 && "row-span-2 h-full aspect-auto",
          )}
          style={one && m.width && m.height ? { aspectRatio: `${m.width} / ${m.height}` } : undefined}
        />
      ))}
    </div>
  );
}

export function SocialPost({
  name,
  handle,
  avatar,
  verified,
  text,
  media,
  date,
  href,
  source,
  size = "default",
  clamp = 0,
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  linkify = true,
  noun = "post",
  hideSource,
  footer,
  className,
}: SocialPostProps) {
  const id = useId();
  const nameId = `${id}-name`;
  const textId = `${id}-text`;
  const textRef = useRef<HTMLDivElement>(null);
  const [openState, setOpenState] = useState(defaultExpanded);
  const open = expandedProp ?? openState;
  const [spills, setSpills] = useState(false);
  const compact = size === "compact";
  const kind: SocialKind | undefined = source ?? (href ? socialKindOf(href) : undefined);
  const platform = kind && kind !== "site" && kind !== "email" ? SOCIAL_LABEL[kind] : undefined;
  const at = handle ? cleanHandle(handle) : "";
  const when = postDate(date);
  const clamped = clamp > 0 && !open;

  // Measure while clamped: the button shows only when the text is really cut. Once open it stays, to close again.
  useLayout(() => {
    const el = textRef.current;
    if (!el || clamp <= 0 || open) return;
    const measure = () => setSpills(overflows(el.scrollHeight, el.clientHeight));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [clamp, open, text]);

  const toggle = () => {
    const next = !open;
    if (expandedProp === undefined) setOpenState(next);
    onExpandedChange?.(next);
  };

  return (
    <article
      data-slot="social-post"
      data-size={size}
      aria-labelledby={nameId}
      className={cn(
        "relative flex min-w-0 flex-col rounded-2xl border bg-card text-card-foreground shadow-xs",
        compact ? "gap-2.5 p-4" : "gap-3 p-5",
        href && "transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-[color-mix(in_srgb,var(--foreground)_2.5%,var(--card))]",
        className,
      )}
    >
      {/* First, so Tab reaches the card before the links inside it. Positioned, it paints over the text; the inner links sit above it. */}
      {href && (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={openLabel(name, platform, noun)}
          className={cn("absolute inset-0 rounded-2xl", focusRing)}
        />
      )}
      <header className="flex min-w-0 items-start gap-3">
        <Avatar label={name} src={avatar} size="md" shape="circle" decorative loading="lazy" className={compact ? undefined : "size-10 text-[13px]"} />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1">
            <span id={nameId} className={cn("truncate font-semibold text-foreground", compact ? "text-[13.5px] leading-5" : "text-[14px] leading-5")}>
              {name}
            </span>
            {verified && <VerifiedMark className={compact ? "size-3.5" : undefined} />}
          </div>
          {at && <span className={cn("block truncate text-muted-foreground", compact ? "text-[12.5px] leading-[18px]" : "text-[13px] leading-5")}>@{at}</span>}
        </div>
        {kind && !hideSource && kind !== "site" && kind !== "email" && (
          <span data-source={kind} className="flex-none pt-0.5 text-muted-foreground">
            <SocialIcon kind={kind} className={compact ? "size-3.5" : "size-4"} />
          </span>
        )}
      </header>

      <div
        id={textId}
        ref={textRef}
        data-clamp={clamped ? clamp : undefined}
        className={cn("break-words whitespace-pre-line text-pretty text-foreground", compact ? "text-[13.5px] leading-[22px]" : "text-[15px] leading-6")}
        style={clamped ? { display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: clamp, overflow: "hidden" } : undefined}
      >
        <PostText text={text} source={kind} linkify={linkify} />
      </div>
      {clamp > 0 && (spills || open) && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={textId}
          onClick={toggle}
          className={cn("relative z-[1] -mt-1 w-fit rounded-sm text-[13px] leading-5 font-medium text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground", focusRing)}
        >
          {open ? "Show less" : "Show more"}
        </button>
      )}

      {media && media.length > 0 && <Media items={media} compact={compact} />}

      {(when || footer) && (
        <footer className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] leading-[18px] text-muted-foreground">
          {when && <time dateTime={postDateTime(date)}>{when}</time>}
          {footer}
        </footer>
      )}
    </article>
  );
}

export default SocialPost;
