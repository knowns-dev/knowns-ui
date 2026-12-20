"use client";
/** @registry name="marketing-core" type="ui" title="Marketing core" description="Shared pieces for the marketing sections: section heading, action buttons and arrow links, a fixed-aspect media frame (lazy image, dark variant, click-to-load video, live content), and pure helpers for tilt, marquee timing, bento spans and row sides." */

/**
 * The heading every marketing section shares: an optional eyebrow, a title and a lead, left or centred.
 * Also the small action link/button and the media frame used across the blocks.
 *
 * Type follows the scale: h2 32/36 (display 40/48/56), body 16, small 14. Two weights only (400, 600).
 */
import { useState, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { buttonClass } from "../../button";
import type { MarketingAction } from "./marketing-utils";

const EYEBROW = {
  accent: "text-[14px] font-semibold text-[color:var(--kn-accent,var(--primary))]",
  mono: "font-mono text-[11px] leading-4 font-normal tracking-[0.08em] uppercase text-muted-foreground",
} as const;

const TITLE = {
  default: "text-[32px] leading-10 sm:text-[36px] sm:leading-[44px]",
  display: "text-[40px] leading-[44px] tracking-[-0.03em] sm:text-[48px] sm:leading-[52px] lg:text-[56px] lg:leading-[60px]",
} as const;

/**
 * `size="display"`: the page-level head, 40px on a phone up to 56px from lg. `eyebrowStyle="mono"`: a small uppercase
 * mono label in muted ink instead of the accent line. `layout="split"` (with align start): from lg the lead moves to
 * the right of the title, its last line on the title's baseline.
 */
export function SectionHeading({
  eyebrow,
  title,
  lead,
  align = "center",
  size = "default",
  eyebrowStyle = "accent",
  layout = "stack",
  as: Tag = "h2",
  className,
}: {
  eyebrow?: ReactNode;
  title?: ReactNode;
  lead?: ReactNode;
  align?: "start" | "center";
  size?: "default" | "display";
  eyebrowStyle?: "accent" | "mono";
  layout?: "stack" | "split";
  as?: "h1" | "h2" | "h3";
  className?: string;
}) {
  if (!eyebrow && !title && !lead) return null;
  const eyebrowNode = eyebrow && <p className={EYEBROW[eyebrowStyle]}>{eyebrow}</p>;
  const titleNode = title && <Tag className={cn("text-balance font-semibold", TITLE[size])}>{title}</Tag>;
  const leadNode = lead && <p className="text-pretty text-[16px] leading-7 text-muted-foreground">{lead}</p>;
  if (layout === "split" && align === "start")
    return (
      <div className={cn("grid w-full gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-end lg:gap-x-16", className)}>
        <div className="flex min-w-0 flex-col items-start gap-4">
          {eyebrowNode}
          {titleNode}
        </div>
        {lead && <div className="min-w-0 lg:pb-1">{leadNode}</div>}
      </div>
    );
  return (
    <div className={cn("flex flex-col gap-4", size === "display" ? "max-w-3xl" : "max-w-2xl", align === "center" ? "mx-auto items-center text-center" : "items-start text-left", className)}>
      {eyebrowNode}
      {titleNode}
      {leadNode}
    </div>
  );
}

/** A CTA as a link (href) or a button, in our Button look. */
export function ActionButton({
  action,
  variant = "primary",
  size = "lg",
  className,
}: {
  action: MarketingAction;
  variant?: "primary" | "secondary" | "ghost";
  size?: "md" | "lg";
  className?: string;
}) {
  const cls = buttonClass(variant, size, false, className);
  if (action.href)
    return (
      <a href={action.href} onClick={action.onClick} target={action.external ? "_blank" : undefined} rel={action.external ? "noreferrer" : undefined} className={cls} {...action.attrs}>
        {action.label}
      </a>
    );
  return (
    <button type="button" onClick={action.onClick} className={cls} {...action.attrs}>
      {action.label}
    </button>
  );
}

/** A text link with a learn-more arrow that slides and reveals its shaft on hover. */
export function ArrowLink({ action, className }: { action: MarketingAction; className?: string }) {
  return (
    <a
      href={action.href}
      onClick={action.onClick}
      target={action.external ? "_blank" : undefined}
      rel={action.external ? "noreferrer" : undefined}
      className={cn(
        "group/arrow inline-flex w-fit items-center gap-1.5 rounded-lg text-[14px] font-semibold text-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-[color:var(--kn-accent,var(--primary))] motion-reduce:transition-none",
        focusRing,
        className,
      )}
    >
      <span>{action.label}</span>
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="size-3.5 overflow-visible text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) group-hover/arrow:text-current motion-reduce:transition-none"
      >
        <path
          d="M3 8h9"
          className="origin-right scale-x-0 opacity-0 transition-[transform,opacity] duration-(--kn-dur-fast) ease-(--kn-ease-out) group-hover/arrow:scale-x-100 group-hover/arrow:opacity-100 motion-reduce:transition-none"
        />
        <path
          d="M6.5 4.25 10.25 8 6.5 11.75"
          className="transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-out) group-hover/arrow:translate-x-[2.5px] motion-reduce:transition-none"
        />
      </svg>
    </a>
  );
}

export interface MediaFrameProps {
  /** An image: lazy, async-decoded, in a box of the given aspect so nothing shifts when it loads. */
  src?: string;
  /** Dark-theme image, swapped with the .dark class. */
  srcDark?: string;
  alt?: string;
  /** "16/10" by default; any CSS aspect-ratio. */
  aspect?: string;
  /** A video: shows the poster with a play button, loads the video only when played. */
  video?: { src: string; poster: string; label?: string };
  /** Or any live content (a component, a demo), sized by the same frame. */
  children?: ReactNode;
  /** Window chrome (three dots) on top. */
  chrome?: boolean;
  className?: string;
}

/** The framed box for screenshots, videos and live components. Fixed aspect, so no layout shift. */
export function MediaFrame({ src, srcDark, alt = "", aspect = "16/10", video, children, chrome, className }: MediaFrameProps) {
  const [playing, setPlaying] = useState(false);
  return (
    <div className={cn("overflow-hidden rounded-xl border bg-card", className)}>
      {chrome && (
        <div aria-hidden="true" className="flex h-8 items-center gap-2 border-b px-3">
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
        </div>
      )}
      <div className="relative w-full" style={{ aspectRatio: aspect }}>
        {children ? (
          <div className="absolute inset-0 overflow-hidden">{children}</div>
        ) : video ? (
          playing ? (
            <video src={video.src} poster={video.poster} autoPlay controls playsInline className="absolute inset-0 size-full object-cover" />
          ) : (
            <button type="button" onClick={() => setPlaying(true)} aria-label={video.label ?? "Play video"} className={cn("group/play absolute inset-0 size-full cursor-pointer", focusRing)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */}
              <img src={video.poster} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
              <span className="absolute inset-0 grid place-items-center">
                <span className="grid size-14 place-items-center rounded-full bg-background text-foreground shadow-sm transition-transform duration-(--kn-dur) ease-(--kn-ease-out) group-hover/play:scale-105 motion-reduce:transition-none">
                  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="ml-0.5 size-5">
                    <path d="M5 3.5v9l7.5-4.5z" />
                  </svg>
                </span>
              </span>
            </button>
          )
        ) : src ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */}
            <img src={src} alt={alt} loading="lazy" decoding="async" className={cn("absolute inset-0 size-full object-cover", srcDark && "dark:hidden")} />
            {/* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */}
            {srcDark && <img src={srcDark} alt={alt} loading="lazy" decoding="async" className="absolute inset-0 hidden size-full object-cover dark:block" />}
          </>
        ) : null}
      </div>
    </div>
  );
}
