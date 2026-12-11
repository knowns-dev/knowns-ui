"use client";
/** @registry name="effort-control" type="ui" title="Effort control" description="A four-stop effort throttle inside a full-height 36px pill channel: circular handle follows the hand 1:1 with spring-glide detents, thermal pixel-matrix density, ignited redline state, rising micro-embers, and a clean neutral readout." */

/**
 * Effort control. A calibrated four-stop throttle (Fast, Balanced, Deep, Max) housed in a full-height 36px
 * recessed channel. Dragging follows the hand 1:1 across the rail with subtle edge rubber-band and momentum
 * release into SPRING.glide detents (zero per-pixel React re-renders). Clicking, tapping or using arrow keys
 * glides smoothly on the same interruptible spring. Reduced motion lands immediately and freezes the thermal
 * matrix to one static frame.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import {
  EASE,
  MOTION,
  MotionStyle,
  Odometer,
  RELEASE_WINDOW,
  SPRING,
  SwapText,
  createSpring,
  prefersReducedMotion,
  releaseVelocity,
  rubberBand,
  stretchFor,
  useChangeCount,
  type SpringHandle,
} from "@/registry/knowns/lib/knowns/motion";
import { EffortEmbers } from "./effort-control-embers";
import { EffortTrackMatrix } from "./effort-control-matrix";
import {
  DEFAULT_EFFORT_LEVELS,
  EFFORT_FALLBACK,
  clampIndex,
  creditsAt,
  formatCredits,
  heatColor,
  heatFillGradient,
  heatTier,
  indexAtFraction,
  indexFromKey,
  indexOnRelease,
  multiplierLabel,
  percentAt,
  type EffortLevel,
} from "./effort-control-utils";

/** One-shot containment ring pulse when engaging the top redline tier (never on first render, off in reduced motion). */
const ENGAGE_CSS = `
@keyframes effort-engage {
  from { opacity: 0.65; transform: scale(0.94); }
  to { opacity: 0; transform: scale(1.45); }
}
.effort-engage {
  animation: effort-engage var(--kn-dur-travel, ${MOTION.travel}ms) var(--kn-ease-out, ${EASE.out}) both;
}
@media (prefers-reduced-motion: reduce) {
  .effort-engage { animation: none !important; opacity: 0 !important; }
}
`;

const HANDLE = { "data-kn-handle": "", hover: "[@media(hover:hover)]:hover:scale-[1.05]", held: "scale-[0.9] hover:scale-[0.9]" } as const;
/** Spring precision in 0..100 percent space (0.04% is sub-pixel on a 360px rail). */
const RAIL_SPRING = { ...SPRING.glide, rest: 0.04 } as const;
/** Max velocity carried into the release spring (percent per second), preventing wild flings from jittery pointers. */
const MAX_RELEASE_VEL = 520;

export interface EffortControlProps {
  /** The chosen level id. Leaves the control controlled. */
  value?: string;
  /** The level id to start on when uncontrolled. */
  defaultValue?: string;
  /** Every change of level, by pointer or keyboard. */
  onValueChange?: (id: string) => void;
  /** Alias of onValueChange, for forms that expect it. */
  onChange?: (id: string) => void;
  /** The levels, in order. Defaults to Fast, Balanced, Deep and Max. */
  levels?: readonly EffortLevel[];
  /** Credits a Fast turn costs. Given it, the readout also shows the count for each level. */
  baseCredits?: number;
  label?: ReactNode;
  /** A muted line under the readout. */
  hint?: ReactNode;
  /** Submitted with forms, as the level id in a hidden input. */
  name?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
}

/**
 * A four-stop effort throttle housed in a full-height 36px recessed channel. Follows the hand 1:1 while dragged
 * and settles into stops on SPRING.glide with release momentum, escalating from calm slate through amber and
 * ember into molten crimson redline with a thermal pixel-matrix texture, ignited handle, rising micro-embers
 * and a calm neutral readout.
 */
export function EffortControl({
  value,
  defaultValue,
  onValueChange,
  onChange,
  levels = DEFAULT_EFFORT_LEVELS,
  baseCredits,
  label,
  hint,
  name,
  disabled = false,
  className,
  id,
  "aria-label": ariaLabel,
}: EffortControlProps) {
  const list = levels.length >= 2 ? levels : DEFAULT_EFFORT_LEVELS;
  const base = useId();
  const labelId = `${base}-label`;
  const descId = `${base}-desc`;
  const indexOf = (levelId: string | undefined) => {
    const found = levelId === undefined ? -1 : list.findIndex((level) => level.id === levelId);
    return found < 0 ? 0 : found;
  };
  const [ownId, setOwnId] = useState(() => (list[indexOf(defaultValue)] ?? EFFORT_FALLBACK).id);
  const current = indexOf(value ?? ownId);
  const level = list[current] ?? EFFORT_FALLBACK;
  const last = list.length - 1;
  const pct = percentAt(current, list.length);

  // Frozen initial SSR position so React never fights direct DOM writes from the spring or 1:1 pointer drag.
  const [initialPct] = useState(pct);
  const channel = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const carriage = useRef<HTMLSpanElement>(null);
  const fillEl = useRef<HTMLSpanElement>(null);
  const [dragging, setDragging] = useState(false);
  const held = useRef(false);
  const moved = useRef(false);
  const downX = useRef(0);
  const activePointerId = useRef<number | null>(null);
  const dragCleanup = useRef<(() => void) | null>(null);
  const samples = useRef<{ x: number; t: number }[]>([]);
  const mounted = useRef(false);
  const springRef = useRef<SpringHandle | null>(null);
  const latestRef = useRef({ current, list, value, onValueChange, onChange });
  useLayoutEffect(() => {
    latestRef.current = { current, list, value, onValueChange, onChange };
  });

  // Lazily create the spring inside useLayoutEffect so no DOM refs are ever captured or read during render.
  useLayoutEffect(() => {
    let spring = springRef.current;
    if (!spring) {
      let handle: SpringHandle | null = null;
      const paint = (x: number, moving: boolean) => {
        const c = carriage.current;
        const f = fillEl.current;
        const k = knob.current;
        if (c) c.style.transform = `translateX(${x.toFixed(3)}%)`;
        if (f) {
          const clampedPct = Math.max(0, Math.min(100, x));
          const remain = (1 - clampedPct / 100).toFixed(4);
          f.style.clipPath = `inset(0 calc((100% - 36px) * ${remain}) 0 0 round 999px)`;
          f.style.backgroundImage = heatFillGradient(clampedPct / 100);
        }
        if (k) {
          if (!moving || prefersReducedMotion() || !handle) {
            k.style.transform = "";
          } else {
            // Subtle volume-preserving stretch along travel while gliding fast (capped well within 10%).
            const pxPerSec = handle.velocity * 3.4;
            const extra = stretchFor(pxPerSec, 28, 0.1, 0.0025);
            const s = extra / 28;
            k.style.transform = s > 0.004 ? `scale(${(1 + s).toFixed(3)}, ${(1 - s * 0.5).toFixed(3)})` : "";
          }
        }
      };
      handle = createSpring(pct, {
        config: RAIL_SPRING,
        onUpdate: (x) => paint(x, true),
        onRest: (x) => paint(x, false),
      });
      springRef.current = handle;
      spring = handle;
    }

    if (!mounted.current) {
      mounted.current = true;
      spring.jump(pct);
      return;
    }
    if (!held.current) spring.set(pct);
  }, [pct]);

  useEffect(() => {
    // Non-passive touchmove guard for iOS Safari: prevents vertical scroll or swipe-back from cancelling an active drag.
    const el = channel.current;
    const onTouchMove = (ev: TouchEvent) => {
      if (held.current && ev.cancelable) ev.preventDefault();
    };
    el?.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      el?.removeEventListener("touchmove", onTouchMove);
      dragCleanup.current?.();
      dragCleanup.current = null;
      springRef.current?.stop();
    };
  }, []);

  const select = (next: number) => {
    const { current: cur, list: items, value: controlled, onValueChange: onVal, onChange: onCh } = latestRef.current;
    const i = clampIndex(next, items.length);
    if (i === cur) return;
    latestRef.current.current = i;
    const nextId = (items[i] ?? EFFORT_FALLBACK).id;
    if (controlled === undefined) setOwnId(nextId);
    onVal?.(nextId);
    onCh?.(nextId);
  };

  /** Maps a clientX to a continuous percent on the rail, with subtle rubber-band elasticity past 0 and 100. */
  const pointerPct = (clientX: number): { clamped: number; shown: number; width: number } => {
    const el = rail.current;
    if (!el) return { clamped: 0, shown: 0, width: 1 };
    const box = el.getBoundingClientRect();
    const width = Math.max(1, box.width);
    const raw = (clientX - box.left) / width;
    const clamped = Math.min(1, Math.max(0, raw));
    let shown = clamped * 100;
    if (!prefersReducedMotion()) {
      if (raw < 0) shown = (rubberBand(raw * width, 10) / width) * 100;
      else if (raw > 1) shown = 100 + (rubberBand((raw - 1) * width, 10) / width) * 100;
    }
    return { clamped, shown, width };
  };

  const pushSample = (clientX: number, timeStamp: number) => {
    const listSamples = samples.current;
    listSamples.push({ x: clientX, t: timeStamp });
    while (listSamples.length > 12 || (listSamples.length > 2 && timeStamp - listSamples[0]!.t > RELEASE_WINDOW * 2)) {
      listSamples.shift();
    }
  };

  const finishDrag = (clientX: number, timeStamp: number, pointerId?: number) => {
    if (!held.current) return;
    held.current = false;
    activePointerId.current = null;
    dragCleanup.current?.();
    dragCleanup.current = null;
    setDragging(false);

    const ch = channel.current;
    if (ch && pointerId !== undefined) {
      try {
        if (ch.hasPointerCapture(pointerId)) ch.releasePointerCapture(pointerId);
      } catch {}
    }

    const count = latestRef.current.list.length;
    const { clamped, width } = pointerPct(clientX);
    if (moved.current) {
      // Release decides: carry hand speed from the last 80ms into the spring settle.
      const pxPerMs = releaseVelocity(samples.current, timeStamp);
      const fracPerSec = (pxPerMs * 1000) / width;
      const pctPerSec = Math.max(-MAX_RELEASE_VEL, Math.min(MAX_RELEASE_VEL, fracPerSec * 100));
      const targetIdx = prefersReducedMotion() ? indexAtFraction(clamped, count) : indexOnRelease(clamped, fracPerSec, count);
      const targetPct = percentAt(targetIdx, count);
      select(targetIdx);
      springRef.current?.set(targetPct, { velocity: pctPerSec });
    } else {
      springRef.current?.set(percentAt(latestRef.current.current, count));
    }
    moved.current = false;
    samples.current = [];
  };

  const handleMove = (clientX: number, timeStamp: number) => {
    if (!held.current) return;
    pushSample(clientX, timeStamp);
    if (!moved.current && Math.abs(clientX - downX.current) >= 3) moved.current = true;
    if (!moved.current) return;
    const { clamped, shown } = pointerPct(clientX);
    // 1:1 continuous tracking under the hand with zero CSS lag.
    springRef.current?.jump(shown);
    select(indexAtFraction(clamped, latestRef.current.list.length));
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || held.current || e.isPrimary === false || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (e.pointerType !== "touch") e.preventDefault();
    held.current = true;
    moved.current = false;
    downX.current = e.clientX;
    activePointerId.current = e.pointerId ?? null;
    samples.current = [{ x: e.clientX, t: e.timeStamp }];
    setDragging(true);
    try {
      if (e.pointerId !== undefined) e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    // Avoid programmatic focus during touchstart/pointerdown on iOS Safari, which can scroll or cancel the touch.
    if (e.pointerType !== "touch") knob.current?.focus({ preventScroll: true });

    // Window listeners keep 1:1 tracking alive on mobile WebKit even when element pointer capture drops mid-drag.
    dragCleanup.current?.();
    const onWinMove = (ev: globalThis.PointerEvent) => {
      if (activePointerId.current !== null && ev.pointerId !== activePointerId.current) return;
      handleMove(ev.clientX, ev.timeStamp);
    };
    const onWinUp = (ev: globalThis.PointerEvent) => {
      if (activePointerId.current !== null && ev.pointerId !== activePointerId.current) return;
      finishDrag(ev.clientX, ev.timeStamp, ev.pointerId);
    };
    window.addEventListener("pointermove", onWinMove);
    window.addEventListener("pointerup", onWinUp);
    window.addEventListener("pointercancel", onWinUp);
    dragCleanup.current = () => {
      window.removeEventListener("pointermove", onWinMove);
      window.removeEventListener("pointerup", onWinUp);
      window.removeEventListener("pointercancel", onWinUp);
    };

    const hitKnob = knob.current?.contains(e.target as Node) ?? false;
    const { clamped } = pointerPct(e.clientX);
    if (!hitKnob) {
      // Pressing directly on the track glides smoothly toward the chosen stop instead of teleporting harshly.
      const targetIdx = indexAtFraction(clamped, list.length);
      springRef.current?.set(percentAt(targetIdx, list.length));
      select(targetIdx);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (disabled) return;
    const next = indexFromKey(e.key, current, list.length);
    if (next === null) return;
    e.preventDefault();
    select(next);
  };

  const fraction = current / Math.max(1, last);
  const tier = heatTier(fraction);
  const isRedline = tier === 3;
  const heat = heatColor(fraction);
  const credits = creditsAt(level, baseCredits);
  const multiplier = multiplierLabel(level.multiplier);
  const valueText = `${level.label}, ${multiplier} multiplier, ${level.time}${credits === null ? "" : `, ${formatCredits(credits)} credits`}`;

  const changeCount = useChangeCount(current);
  const engagePulse = isRedline && changeCount > 0;
  const initialRemain = (1 - Math.max(0, Math.min(100, initialPct)) / 100).toFixed(4);

  return (
    <div
      data-disabled={disabled || undefined}
      style={{ "--effort-heat": heat } as CSSProperties}
      className={cn("flex w-full min-w-[240px] flex-col", disabled && "opacity-50", className)}
    >
      <MotionStyle />
      <style href="effort-control-engage" precedence="default">
        {ENGAGE_CSS}
      </style>
      {label && (
        <span id={labelId} className="mb-2 text-[13px] leading-5 font-medium text-foreground">
          {label}
        </span>
      )}

      {/* Full-height 36px recessed pill channel (h-9 rounded-full): concentric with the 28px circular handle (4px uniform margin). */}
      <div
        ref={channel}
        id={id}
        onPointerDown={onPointerDown}
        className={cn(
          "relative flex h-9 w-full touch-none items-center rounded-full bg-[color-mix(in_srgb,var(--foreground)_7%,transparent)] px-4.5 select-none [-webkit-user-select:none] [-webkit-touch-callout:none]",
          "pointer-coarse:before:absolute pointer-coarse:before:inset-x-0 pointer-coarse:before:-inset-y-1.5",
          "shadow-[inset_0_1px_2px_rgb(0_0_0/0.09),inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_8%,transparent)]",
          "dark:bg-[color-mix(in_srgb,var(--foreground)_10%,transparent)] dark:shadow-[inset_0_1px_3px_rgb(0_0_0/0.48),inset_0_0_0_1px_rgb(255_255_255/0.07)]",
          disabled ? "cursor-not-allowed" : dragging ? "cursor-grabbing" : "cursor-pointer",
        )}
      >
        {/* Smooth redline gradient fading in from Deep toward Max with no hard vertical seam. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-[38%] rounded-r-full bg-[linear-gradient(90deg,transparent_0%,rgb(239_68_68/0.06)_55%,rgb(239_68_68/0.14)_100%)] dark:bg-[linear-gradient(90deg,transparent_0%,rgb(239_68_68/0.10)_55%,rgb(239_68_68/0.22)_100%)]"
        />

        {/* Full-height thermal fill + crisp thermal pixel-matrix lattice, wrapping concentrically around the circular handle. */}
        <span
          ref={fillEl}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-full shadow-[inset_0_1px_0_rgb(255_255_255/0.28),inset_0_0_0_1px_color-mix(in_srgb,var(--effort-heat)_38%,transparent)]"
          style={{
            backgroundImage: heatFillGradient(initialPct / 100),
            clipPath: `inset(0 calc((100% - 36px) * ${initialRemain}) 0 0 round 999px)`,
          }}
        >
          <EffortTrackMatrix tier={tier} />
        </span>

        {/* Inner travel rail (px-4.5 = 18px inset on each side -> 28px thumb sits with exact 4px concentric gap at both ends). */}
        <div ref={rail} className="relative h-full w-full touch-none">
          {/* Recessed stop detent dots centered vertically inside the 36px channel. */}
          {list.map((item, i) => {
            const active = i === current;
            const passed = i < current;
            const isEnd = i === last;
            return (
              <span
                key={`detent-${item.id}`}
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[background-color,opacity] duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
                  active && !dragging
                    ? "opacity-0"
                    : passed
                      ? "bg-white/55"
                      : isEnd
                        ? "bg-red-500/45 dark:bg-red-400/50"
                        : "bg-[color-mix(in_srgb,var(--foreground)_22%,transparent)] dark:bg-[color-mix(in_srgb,var(--foreground)_28%,transparent)]",
                )}
                style={{ left: `${percentAt(i, list.length)}%` }}
              />
            );
          })}

          {/* Full-width GPU carriage driven directly by createSpring / 1:1 pointermove (zero layout transition). */}
          <span
            ref={carriage}
            className="pointer-events-none absolute inset-0 z-10 will-change-transform"
            style={{ transform: `translateX(${initialPct}%)` }}
          >
            {/* Embers rise cleanly above the 36px channel from the heated handle at Deep and Max; absent under reduced motion. */}
            <EffortEmbers level={current} count={list.length} />

            {/* One-shot crisp containment ripple when engaging the top redline tier. */}
            {engagePulse && (
              <span
                key={changeCount}
                aria-hidden="true"
                className="effort-engage pointer-events-none absolute top-1/2 left-0 size-8 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[color:var(--effort-heat)]"
              />
            )}

            {/* Sculpted 28x28 circular machined handle (rounded-full, exact concentric 4px margin inside the 36px pill channel). */}
            <span
              ref={knob}
              role="slider"
              tabIndex={disabled ? -1 : 0}
              aria-valuemin={0}
              aria-valuemax={last}
              aria-valuenow={current}
              aria-valuetext={valueText}
              aria-orientation="horizontal"
              aria-disabled={disabled || undefined}
              aria-label={label ? undefined : (ariaLabel ?? "Effort")}
              aria-labelledby={label ? labelId : undefined}
              aria-describedby={descId}
              onKeyDown={onKeyDown}
              data-kn-handle={HANDLE["data-kn-handle"]}
              className={cn(
                "pointer-events-auto absolute top-1/2 left-0 flex size-7 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center gap-0.5 rounded-full outline-none",
                !disabled && (dragging ? "cursor-grabbing" : "cursor-grab"),
                isRedline
                  ? "bg-red-950/85 shadow-[0_0_0_1.5px_rgb(255_244_214/0.8),0_2px_8px_rgb(0_0_0/0.4),inset_0_1px_0_rgb(255_255_255/0.25)] dark:bg-red-950/90"
                  : tier === 2
                    ? "bg-card shadow-[0_0_0_1.5px_var(--effort-heat),0_2px_6px_rgb(0_0_0/0.2),inset_0_1px_0_rgb(255_255_255/0.9)] dark:bg-popover dark:shadow-[0_0_0_1.5px_var(--effort-heat),0_2px_8px_rgb(0_0_0/0.55),inset_0_1px_0_rgb(255_255_255/0.16)]"
                    : "bg-card shadow-[0_0_0_1px_color-mix(in_srgb,var(--foreground)_14%,transparent),0_1px_3px_rgb(0_0_0/0.14),inset_0_1px_0_rgb(255_255_255/0.9)] dark:bg-popover dark:shadow-[0_0_0_1px_rgb(255_255_255/0.16),0_2px_5px_rgb(0_0_0/0.5),inset_0_1px_0_rgb(255_255_255/0.14)]",
                "before:absolute before:-inset-1.5 before:rounded-full pointer-coarse:before:-inset-3",
                "transition-[scale,background-color] duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
                !disabled && HANDLE.hover,
                dragging && HANDLE.held,
                "motion-reduce:scale-100 motion-reduce:hover:scale-100",
                focusRing,
              )}
            >
              {/* 3 machined grip / thermal bars inside the handle that light up progressively from center outward. */}
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none h-2.5 w-0.5 rounded-full transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
                  isRedline
                    ? "bg-red-50/90"
                    : tier === 2
                      ? "bg-[color:var(--effort-heat)]"
                      : "bg-[color-mix(in_srgb,var(--foreground)_26%,transparent)]",
                )}
              />
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none h-3.5 w-0.5 rounded-full transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
                  isRedline
                    ? "bg-red-50"
                    : tier >= 1
                      ? "bg-[color:var(--effort-heat)]"
                      : "bg-[color-mix(in_srgb,var(--foreground)_42%,transparent)]",
                )}
              />
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none h-2.5 w-0.5 rounded-full transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
                  isRedline
                    ? "bg-red-50/90"
                    : tier === 2
                      ? "bg-[color:var(--effort-heat)]"
                      : "bg-[color-mix(in_srgb,var(--foreground)_26%,transparent)]",
                )}
              />
            </span>
          </span>
        </div>
      </div>

      {/* Stop labels: flush outer ends (x=0 and x=100%) on the card grid; interior stops centered under their detents. */}
      <div aria-hidden="true" className="relative mt-2 h-4 text-[12px] leading-4">
        {list.map((item, i) => {
          const stopPct = percentAt(i, list.length);
          const isStart = i === 0;
          const isEnd = i === last;
          const active = i === current;
          return (
            <button
              key={item.id}
              type="button"
              tabIndex={-1}
              disabled={disabled}
              onClick={() => select(i)}
              className={cn(
                "absolute top-0 whitespace-nowrap bg-transparent p-0 font-medium transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
                "pointer-coarse:-top-2 pointer-coarse:inline-flex pointer-coarse:min-h-9 pointer-coarse:min-w-9 pointer-coarse:items-start pointer-coarse:pt-2",
                isStart ? "left-0 pointer-coarse:justify-start" : isEnd ? "right-0 pointer-coarse:justify-end" : "-translate-x-1/2 pointer-coarse:justify-center",
                active ? "text-foreground" : "text-muted-foreground",
                !disabled && !active && "cursor-pointer [@media(hover:hover)]:hover:text-foreground",
                disabled && "cursor-not-allowed",
              )}
              style={isStart || isEnd ? undefined : { left: `calc(18px + (100% - 36px) * ${stopPct / 100})` }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Flat typographic readout on the exact same left/right rail (x=0 to x=100%), no nested card box, 0px CLS. */}
      <div className="mt-4 border-t border-border/60 pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="min-w-0 truncate text-[13px] leading-5 font-medium text-foreground">
            <SwapText value={level.id}>{level.label}</SwapText>
          </span>

          <span className="inline-flex flex-none items-center gap-2 text-[12px] leading-4 whitespace-nowrap text-muted-foreground tabular-nums">
            <span
              className={cn(
                "transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
                isRedline && "font-medium text-red-600 dark:text-red-400",
              )}
            >
              <span className="sr-only">Multiplier </span>
              {multiplier}
            </span>
            <span aria-hidden="true">·</span>
            <span>{level.time}</span>
            {credits !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  {dragging ? formatCredits(credits) : <Odometer value={credits} format={formatCredits} ms={MOTION.slow} />}
                  <span>credits</span>
                </span>
              </>
            )}
          </span>
        </div>

        {/* Grid-stacked descriptions keep the readout height rock-solid (0px CLS) across all stops. */}
        <div className="mt-1 grid text-[12px] leading-5 text-muted-foreground">
          {list.map((item, i) =>
            i === current ? (
              <p key={item.id} id={descId} className="col-start-1 row-start-1">
                {item.description}
              </p>
            ) : (
              <p key={item.id} aria-hidden="true" className="invisible col-start-1 row-start-1 select-none">
                {item.description}
              </p>
            ),
          )}
        </div>
      </div>

      {hint && <p className="mt-2 text-[12px] leading-4 text-muted-foreground">{hint}</p>}
      {name && <input type="hidden" name={name} value={level.id} disabled={disabled} />}
    </div>
  );
}
