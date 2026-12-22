"use client";
/** @registry name="skeleton" type="ui" title="Skeleton" description="Loading placeholder. Every skeleton on a page shares ONE light sweep, like a single light passing over the layout. Content-shaped presets (text, profile card, list, media grid) and a gate that crossfades into the real content without shifting the layout." */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";

/**
 * GPU-composited shared light sweep. Every skeleton starts on the shared document clock (a negative animation
 * delay set on mount, inherited by the ::after sheen layer), so blocks mounted at different moments sweep in
 * step using pure transform: translate3d (zero fixed-attachment scroll repaints or main-thread gradient paints).
 * Offscreen or suspended containers marked [data-off] pause all animations immediately. Reduced motion: still block.
 */
const SWEEP_MS = 2600;

const CSS = `
@keyframes knsk-sweep { from { transform: translate3d(-100%, 0, 0) } to { transform: translate3d(100%, 0, 0) } }
.knsk {
  position: relative;
  overflow: hidden;
  contain: paint style;
  --knsk-band: color-mix(in oklab, var(--background) 96%, transparent);
}
.dark .knsk {
  --knsk-band: color-mix(in oklab, var(--foreground) 9%, transparent);
}
.knsk::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image: linear-gradient(100deg, transparent 22%, var(--knsk-band) 50%, transparent 78%);
  transform: translate3d(-100%, 0, 0);
  will-change: transform;
  animation: knsk-sweep ${SWEEP_MS}ms linear infinite;
  animation-delay: inherit;
}
.knsk-fade { transition: opacity var(--kn-dur,180ms) var(--kn-ease-out,cubic-bezier(.22,1,.36,1)); }
[data-off] *, [data-off] ::before, [data-off] ::after, [data-off].knsk::after {
  animation-play-state: paused !important;
}
@media (prefers-reduced-motion: reduce) {
  .knsk::after { animation: none; display: none; }
  .knsk-fade { transition: none; }
}
`;

/** The page-wide style, hoisted once by React however many skeletons render. */
function SweepStyle() {
  return (
    <style href="kn-skeleton" precedence="default">
      {CSS}
    </style>
  );
}

/** Starts the sweep on the shared clock: every skeleton gets the delay that puts it in the document's phase. */
function useSharedClock<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const t = typeof document !== "undefined" ? document.timeline?.currentTime : null;
    if (ref.current && typeof t === "number") ref.current.style.animationDelay = `${-(t % SWEEP_MS)}ms`;
  }, []);
  return ref;
}

export interface SkeletonProps {
  className?: string;
  style?: CSSProperties;
}

/** Placeholder while content loads. Size it with classes: <Skeleton className="h-4 w-32" />. */
export function Skeleton({ className, style }: SkeletonProps) {
  const ref = useSharedClock<HTMLDivElement>();
  return (
    <>
      <SweepStyle />
      <div ref={ref} aria-hidden="true" style={style} className={cn("knsk rounded-md bg-muted [--knsk-band:color-mix(in_oklab,var(--background)_96%,transparent)] dark:[--knsk-band:color-mix(in_oklab,var(--foreground)_9%,transparent)]", className)} />
    </>
  );
}

/* ── Presets: the shape of the content that is loading ── */

interface PresetProps {
  className?: string;
  /** The accessible name of the loading region. Default "Loading". */
  label?: string;
}

const region = (label: string | undefined) => ({ role: "status" as const, "aria-busy": true, "aria-label": label ?? "Loading" });

/** Lines of text; the last one is shorter. */
export function SkeletonText({ lines = 3, className, label }: PresetProps & { lines?: number }) {
  return (
    <div {...region(label)} className={cn("flex w-full flex-col gap-2", className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn("h-3", i === lines - 1 && lines > 1 ? "w-3/5" : "w-full")} />
      ))}
    </div>
  );
}

/** A profile card: avatar, name and handle, then a few lines of bio. */
export function SkeletonProfile({ lines = 3, className, label }: PresetProps & { lines?: number }) {
  return (
    <div {...region(label)} className={cn("flex w-full max-w-sm flex-col gap-4", className)}>
      <div className="flex items-center gap-3">
        <Skeleton className="size-12 flex-none rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-3.5 w-2/5" />
          <Skeleton className="h-3 w-1/4" />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className={cn("h-3", i === lines - 1 ? "w-3/5" : "w-full")} />
        ))}
      </div>
    </div>
  );
}

/** A list of rows: a leading tile, two lines and a small trailing pill. */
export function SkeletonList({ rows = 4, className, label }: PresetProps & { rows?: number }) {
  return (
    <div {...region(label)} className={cn("flex w-full flex-col", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 border-b py-3 first:pt-0 last:border-0 last:pb-0">
          <Skeleton className="size-9 flex-none rounded-lg" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className={cn("h-3.5", i % 2 ? "w-1/2" : "w-2/3")} />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-5 w-12 flex-none rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** A grid of media cards: a 16:9 thumbnail and a caption line under each. */
export function SkeletonMediaGrid({ items = 6, columns = 3, className, label }: PresetProps & { items?: number; columns?: 2 | 3 | 4 }) {
  const cols = columns === 2 ? "grid-cols-2" : columns === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3";
  return (
    <div {...region(label)} className={cn("grid w-full gap-4", cols, className)}>
      {Array.from({ length: items }, (_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="aspect-video w-full rounded-lg" />
          <Skeleton className="h-3 w-4/5" />
          <Skeleton className="h-3 w-2/5" />
        </div>
      ))}
    </div>
  );
}

/* ── The gate: skeleton out, content in, no shift ── */

export interface SkeletonGateProps {
  /** True while loading. When it turns false the skeleton fades out as the content fades in. */
  loading: boolean;
  /** The placeholder, usually a preset sized like the content. */
  skeleton: ReactNode;
  /**
   * The content. Render it while loading too (with empty or placeholder data) so the box is already its final
   * size: it is hidden from sight and from assistive tech until `loading` is false.
   */
  children: ReactNode;
  className?: string;
}

/**
 * Stacks the skeleton and the content in one grid cell, so swapping them never moves anything: the cell is
 * as big as the bigger of the two. The skeleton leaves the layout after its 220 ms fade (instantly under
 * reduced motion).
 */
export function SkeletonGate({ loading, skeleton, children, className }: SkeletonGateProps) {
  const [mounted, setMounted] = useState(loading);
  // Loading again mounts the skeleton on this render; leaving it unmounts after the fade.
  if (loading && !mounted) setMounted(true);
  useEffect(() => {
    if (loading) return;
    const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setMounted(false), reduced ? 0 : 240);
    return () => clearTimeout(t);
  }, [loading]);
  return (
    <div data-slot="skeleton-gate" data-loading={loading} className={cn("grid", className)}>
      <SweepStyle />
      <div className={cn("knsk-fade [grid-area:1/1] min-w-0", loading ? "opacity-0" : "opacity-100")} aria-hidden={loading || undefined} inert={loading || undefined}>
        {children}
      </div>
      {mounted && (
        <div className={cn("knsk-fade pointer-events-none [grid-area:1/1] min-w-0", loading ? "opacity-100" : "opacity-0")}>{skeleton}</div>
      )}
    </div>
  );
}

/**
 * Shared preview skeleton for catalog cards, template shots, motion clips, and preview iframes.
 * Uses ONE GPU-composited sheen layer on the root over lightweight static bars (1 shared clock hook instead of 6)
 * so large grids stay silky at 60-120fps with zero main-thread gradient repaints.
 */
export function PreviewPlaceholder({ className, slot = "preview-placeholder" }: { className?: string; slot?: string }) {
  const ref = useSharedClock<HTMLSpanElement>();
  return (
    <>
      <SweepStyle />
      <span
        ref={ref}
        aria-hidden="true"
        data-slot={slot}
        data-shape="card"
        className={cn("knsk flex size-full flex-col gap-[7%] self-stretch [contain:layout_paint_style]", className)}
      >
        <span className="flex items-center gap-[4%]">
          <span className="size-4 flex-none rounded-full bg-muted" />
          <span className="flex flex-1 flex-col gap-1.5">
            <span className="h-2 w-2/5 rounded-[3px] bg-muted" />
            <span className="h-1.5 w-1/4 rounded-[3px] bg-muted" />
          </span>
        </span>
        <span className="flex flex-col gap-1.5">
          <span className="h-1.5 w-full rounded-[3px] bg-muted" />
          <span className="h-1.5 w-5/6 rounded-[3px] bg-muted" />
        </span>
        <span className="min-h-0 w-full flex-1 rounded-[8px] bg-muted" />
      </span>
    </>
  );
}
