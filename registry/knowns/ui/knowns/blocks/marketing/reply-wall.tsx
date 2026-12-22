"use client";
/** @registry name="reply-wall" type="block" title="Reply Wall" description="Real posts and replies people wrote about you, as a wall: columns of Social Post cards that drift up at different speeds behind faded edges, each card opening the original. Pauses on hover, focus, offscreen and with its Pause button; reduced motion shows every card still. One column on a phone. Free." */

/**
 * Reply wall: the posts people wrote about you, as columns of Social Post cards that drift slowly, each at its own
 * pace, so the wall reads as a crowd rather than a carousel. Built on Marquee (the seamless vertical loop, offscreen
 * stop, hidden loop copies and the still layout under reduced motion) and Social Post (the card).
 *
 * The whole wall pauses while the pointer is over it or focus is inside, and with its Pause button (WCAG 2.2.2).
 * Each card is one link to the original, in a new tab. The posts are split into columns by their length, so the
 * columns end about even; a phone gets one column, 640px two, 1024px `columns`. Each layout is chosen by CSS, so the
 * server HTML is already right for the screen and nothing jumps when the page hydrates.
 */
import { useId, useMemo, useState, type FocusEvent, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Marquee, MarqueeToggle } from "../../marquee/marquee";
import { SocialPost, type SocialPostData } from "../../social-post";
import { SectionHeading } from "./section-heading";
import { columnReverse, columnSpeed, wallColumns, wallLayouts, type WallShow } from "./reply-wall-utils";

export interface ReplyWallProps {
  /** The posts, in the order you want them read. Keep the text exactly as written. */
  posts: SocialPostData[];
  eyebrow?: ReactNode;
  title?: ReactNode;
  lead?: ReactNode;
  align?: "start" | "center";
  /** How the heading is set: `size` "display" for a landing page, `layout` "split" puts the lead beside the title (with align "start"), `eyebrowStyle` "mono" for a quiet label. */
  heading?: { size?: "default" | "display"; layout?: "stack" | "split"; eyebrowStyle?: "accent" | "mono" };
  /** Columns from 1024px wide: 2, 3 or 4. Default 3. A phone always gets one, 640px two. */
  columns?: 2 | 3 | 4;
  /** Height of the moving wall in px from 640px. Default 640. */
  height?: number;
  /** Height on a phone. Default 520. */
  phoneHeight?: number;
  /** Drift speed of the first column in px per second; the others run a little faster or slower. Default 20. */
  speed?: number;
  /** Every second column drifts down instead of up. Default false. */
  alternate?: boolean;
  /** Cut each post after this many lines, with Show more. Default 7; 0 shows it all. */
  clamp?: number;
  /** Card size. Default "compact". */
  size?: "default" | "compact";
  /** The word in each card's link name: "Open Maya Okafor's reply on X". Default "reply". */
  noun?: string;
  /** Hold the wall still (controlled), as the Pause button would. */
  paused?: boolean;
  /** Show the still layout: every card once, no motion. Reduced motion does this on its own. */
  still?: boolean;
  /** Section padding: "default" 64 / 96px (phone / desktop), "tight" 40 / 56px inside a page or a frame. */
  spacing?: "default" | "tight";
  /** Small print under the wall, such as where the posts come from. */
  footnote?: ReactNode;
  className?: string;
}

const SHOW: Record<WallShow, string> = {
  all: "grid",
  phone: "grid sm:hidden",
  tablet: "hidden sm:grid lg:hidden",
  "tablet-up": "hidden sm:grid",
  desktop: "hidden lg:grid",
};
const COLS: Record<number, string> = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" };

export function ReplyWall({
  posts,
  eyebrow,
  title,
  lead,
  align = "center",
  heading,
  columns = 3,
  height = 640,
  phoneHeight = 520,
  speed = 20,
  alternate = false,
  clamp = 7,
  size = "compact",
  noun = "reply",
  paused: pausedProp,
  still,
  spacing = "default",
  footnote,
  className,
}: ReplyWallProps) {
  const titleId = useId();
  const [hover, setHover] = useState(false);
  const [focusIn, setFocusIn] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const held = pausedProp ?? userPaused;
  const layouts = useMemo(() => wallLayouts(columns).map((l) => ({ ...l, plan: wallColumns(posts, l.cols, clamp) })), [posts, columns, clamp]);

  if (posts.length === 0) return null;

  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusIn(false);
  };

  return (
    <section
      data-slot="reply-wall"
      aria-labelledby={title ? titleId : undefined}
      className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6 [content-visibility:auto] [contain-intrinsic-size:auto_620px]", spacing === "tight" ? "py-10 sm:py-14" : "py-16 sm:py-24", className)}
    >
      <SectionHeading {...heading} eyebrow={eyebrow} title={title && <span id={titleId}>{title}</span>} lead={lead} align={align} className={cn("mb-8 sm:mb-10", align === "start" && "max-w-2xl")} />
      {!still && (
        <div className={cn("mb-3 flex motion-reduce:hidden", align === "center" ? "justify-center sm:justify-end" : "justify-end")}>
          <MarqueeToggle playing={!held} onToggle={() => setUserPaused((p) => !p)} label="reply wall" />
        </div>
      )}
      <div
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        onFocus={() => setFocusIn(true)}
        onBlur={onBlur}
        style={{ ["--rw-h" as string]: `${height}px`, ["--rw-ph" as string]: `${phoneHeight}px` }}
      >
        {layouts.map((l) => (
          <div
            key={l.show}
            data-cols={l.cols}
            className={cn(SHOW[l.show], COLS[l.cols], "grid-rows-[minmax(0,1fr)] gap-4", !still && "h-(--rw-ph) sm:h-(--rw-h) motion-reduce:h-auto")}
          >
            {l.plan.map((idx, c) => (
              <Marquee
                key={c}
                vertical
                list
                gap={16}
                speed={columnSpeed(c, speed)}
                reverse={columnReverse(c, alternate)}
                paused={held || hover || focusIn}
                pauseOnHover={false}
                controls={false}
                still={still}
                className="h-full min-w-0"
              >
                {idx.map((i) => {
                  const p = posts[i];
                  return p ? <SocialPost key={p.id ?? `${p.href ?? p.name}-${i}`} {...p} size={size} clamp={clamp} noun={noun} /> : null;
                })}
              </Marquee>
            ))}
          </div>
        ))}
      </div>
      {footnote && <p className="mt-6 text-center text-[13px] leading-5 text-muted-foreground">{footnote}</p>}
    </section>
  );
}

export default ReplyWall;
