"use client";
/** @registry name="segmented-control" type="ui" title="Segmented control" description="Mutually exclusive options with a draggable spring thumb and optional trailing overflow menu." */

import { cva } from "class-variance-authority";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { createSpring, prefersReducedMotion, SPRING, stretchFor, type SpringHandle } from "@/registry/knowns/lib/knowns/motion";
import { Menu, type MenuItem } from "./menu";
import {
  clampDragLeft,
  computeContentOverflow,
  createVelocityTracker,
  DRAG_SCALE,
  DRAG_THRESHOLD_PX,
  nearestPillIndex,
  projectCoastCenter,
  SCROLL_INSET_PX,
} from "./pill-track-utils";

export interface SegmentedOption {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  /** Optional count printed muted beside the label inside the segment. */
  count?: number | null;
  /** Optional native hover tooltip (useful for icon-only options). */
  title?: string;
  /** Optional explicit accessible name for icon-only options. */
  ariaLabel?: string;
  /** `role="tablist"` only: the id of this tab, so a panel can point back with aria-labelledby. */
  id?: string;
  /** `role="tablist"` only: the id of the panel this tab controls (aria-controls). */
  controls?: string;
}

export interface SegmentedOverflow {
  /** Label shown on the trailing button while none of its options is active (e.g. "More"). */
  label: string;
  /** Remaining options shown inside the trailing dropdown menu. */
  options: readonly SegmentedOption[];
  /** Accessible name for the dropdown menu. Defaults to `overflow.label`. */
  ariaLabel?: string;
}

export type SegmentedTone = "neutral" | "accent";

const PILL_ITEM_SELECTOR = "[data-pill-item]:not([disabled]):not([data-disabled])";

/**
 * The sliding thumb as a cva map. `accent` fills it with `--kn-accent` (default `--primary`)
 * and the chosen label with `--kn-accent-foreground`.
 *
 * The thumb rides `SPRING.glide` to the chosen option, stretches slightly along travel when
 * moving fast, and can be dragged directly across segments with rubber-band edge resistance
 * and 80ms release velocity projection. Before the first measure it sits by CSS.
 */
export const segmentedThumbVariants = cva("pointer-events-none absolute inset-y-0 left-0 rounded-[8px] will-change-transform", {
  variants: {
    tone: {
      neutral: "bg-card shadow-[0_0_0_1px_var(--border),0_1px_3px_rgb(0_0_0/0.08)] dark:bg-[color-mix(in_srgb,var(--foreground)_12%,var(--card))]",
      accent: "bg-[color:var(--kn-accent,var(--primary))] shadow-[0_1px_3px_rgb(0_0_0/0.12)]",
    },
  },
  defaultVariants: { tone: "neutral" },
});

function ChevronDownIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn(
        "size-3.5 flex-none transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
        open && "rotate-180",
      )}
    >
      <path d="M4.5 6.5L8 10l3.5-3.5" />
    </svg>
  );
}

function SegmentCount({ count, active, tone }: { count: number | null | undefined; active: boolean; tone: SegmentedTone }) {
  if (count === null || count === undefined) return null;
  return (
    <span
      className={cn(
        "text-[11px] font-medium tabular-nums",
        active && tone === "accent" ? "text-[color:var(--kn-accent-foreground,var(--primary-foreground))]/80" : "text-muted-foreground",
      )}
    >
      {count}
    </span>
  );
}

type ThumbSprings = {
  x: SpringHandle;
  y: SpringHandle;
  w: SpringHandle;
  h: SpringHandle;
  scale: SpringHandle;
  stop: () => void;
};

/** A row of mutually exclusive options (role="radiogroup") with a draggable sliding thumb and optional overflow menu. */
export function SegmentedControl({
  options,
  value,
  defaultValue,
  onValueChange,
  size = "md",
  tone = "neutral",
  role = "radiogroup",
  draggable = true,
  overflow,
  disabled,
  className,
  "aria-label": label,
}: {
  options: SegmentedOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  size?: "sm" | "md";
  /** `accent` fills the selected segment with --kn-accent. */
  tone?: SegmentedTone;
  /**
   * `radiogroup` (default): a choice. `tablist`: the options are tabs that switch a panel; give each option an
   * `id` and `controls`, and mark the panel role="tabpanel" with aria-labelledby. Same thumb, same arrow keys.
   */
  role?: "radiogroup" | "tablist";
  /** Lets the user drag the selected thumb directly across segments with spring release physics. Default true. */
  draggable?: boolean;
  /** Optional trailing dropdown segment for extra choices that adopt the sliding thumb while selected. */
  overflow?: SegmentedOverflow;
  /** Shows the current value but takes no input. */
  disabled?: boolean;
  className?: string;
  "aria-label": string;
}) {
  const [own, setOwn] = useState(defaultValue ?? options[0]?.value);
  const [menuOpen, setMenuOpen] = useState(false);
  const current = value ?? own;
  const name = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const placedRef = useRef(false);
  const isDraggingRef = useRef(false);
  const pendingVelocityRef = useRef<number | undefined>(undefined);
  const hasScrolledRef = useRef(false);

  const tabs = role === "tablist";
  const foundPrimary = options.findIndex((o) => o.value === current);
  const chosenOverflow = overflow?.options.find((o) => o.value === current) ?? null;
  const hasSelection = foundPrimary >= 0 || chosenOverflow !== null;
  const index = foundPrimary >= 0 ? foundPrimary : chosenOverflow ? options.length : 0;

  const set = useCallback(
    (v: string) => {
      if (disabled) return;
      if (value === undefined) setOwn(v);
      onValueChange?.(v);
    },
    [disabled, value, onValueChange],
  );

  const latestRef = useRef({ current, set, disabled, draggable });
  useLayoutEffect(() => {
    latestRef.current = { current, set, disabled, draggable };
  });

  const [springs] = useState<ThumbSprings>(() => {
    const paint = () => {
      const el = thumbRef.current;
      if (!el) return;
      const x = sx.value;
      const y = sy.value;
      const w = sw.value;
      const h = sh.value;
      const sc = scale.value;
      const dragging = isDraggingRef.current;
      const pull = dragging ? 0 : stretchFor(sx.velocity, w);
      const back = !dragging && sx.velocity < 0 ? pull : 0;
      el.style.transform =
        Math.abs(sc - 1) > 0.0005
          ? `translate3d(${x - back}px, ${y}px, 0) scale(${sc})`
          : `translate3d(${x - back}px, ${y}px, 0)`;
      el.style.width = `${w + pull}px`;
      el.style.height = `${h}px`;
    };
    const cfg = { ...SPRING.glide, rest: 0.1 };
    const sx = createSpring(0, { config: cfg, onUpdate: paint });
    const sy = createSpring(0, { config: cfg, onUpdate: paint });
    const sw = createSpring(0, { config: cfg, onUpdate: paint });
    const sh = createSpring(0, { config: cfg, onUpdate: paint });
    const scale = createSpring(1, { config: { ...SPRING.glide, rest: 0.001 }, onUpdate: paint });
    return {
      x: sx,
      y: sy,
      w: sw,
      h: sh,
      scale,
      stop: () => {
        sx.stop();
        sy.stop();
        sw.stop();
        sh.stop();
        scale.stop();
      },
    };
  });

  useEffect(() => () => springs.stop(), [springs]);

  const moveThumb = useCallback(
    (target: HTMLElement | null, instant: boolean, velocity?: number) => {
      const thumb = thumbRef.current;
      if (!thumb) return;
      thumb.style.opacity = target ? "" : "0";
      if (!target) return;
      if (!placedRef.current) {
        Object.assign(thumb.style, { top: "0px", left: "0px", bottom: "auto", gridColumnStart: "auto", gridColumnEnd: "auto", gridRowStart: "auto", gridRowEnd: "auto" });
        placedRef.current = true;
      }
      if (instant || prefersReducedMotion()) {
        springs.x.jump(target.offsetLeft);
        springs.y.jump(target.offsetTop);
        springs.w.jump(target.offsetWidth);
        springs.h.jump(target.offsetHeight);
        springs.scale.jump(1);
      } else {
        springs.x.set(target.offsetLeft, velocity !== undefined ? { velocity } : undefined);
        springs.y.set(target.offsetTop);
        springs.w.set(target.offsetWidth);
        springs.h.set(target.offsetHeight);
        springs.scale.set(1);
      }
    },
    [springs],
  );

  const findSelectedElement = useCallback((root: HTMLElement, val: string | undefined): HTMLElement | null => {
    if (!val) return null;
    return root.querySelector<HTMLElement>(`${PILL_ITEM_SELECTOR}[data-value="${CSS.escape(val)}"]`);
  }, []);

  const updateOverflowAttributes = useCallback((root: HTMLElement) => {
    const items = Array.from(root.querySelectorAll<HTMLElement>("[data-segment-slot]"));
    const last = items[items.length - 1];
    const padRight = Number.parseFloat(getComputedStyle(root).paddingRight) || 0;
    const lastRight = last ? last.offsetLeft + last.offsetWidth : null;
    const state = computeContentOverflow(lastRight, padRight, root.clientWidth, root.scrollLeft, root.scrollWidth);
    root.toggleAttribute("data-overflowing", state.overflowing);
    root.toggleAttribute("data-at-start", state.atStart);
    root.toggleAttribute("data-at-end", state.atEnd);
    const startFade = state.overflowing && !state.atStart;
    const endFade = state.overflowing && !state.atEnd;
    const mask =
      !startFade && !endFade
        ? ""
        : `linear-gradient(to right, ${startFade ? "transparent, #000 20px" : "#000"}, ${endFade ? "#000 calc(100% - 20px), transparent" : "#000"})`;
    root.style.maskImage = mask;
    root.style.webkitMaskImage = mask;
  }, []);

  // Place or spring the thumb whenever the selected option changes.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || isDraggingRef.current) return;
    const velocity = pendingVelocityRef.current;
    pendingVelocityRef.current = undefined;
    const target = findSelectedElement(root, current);
    moveThumb(target, !placedRef.current, velocity);
  }, [current, options, overflow, findSelectedElement, moveThumb]);

  // Observe root + item resizes and data-pill-item mutations, plus content-based overflow edges.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const handleResize = () => {
      updateOverflowAttributes(root);
      if (!isDraggingRef.current) {
        moveThumb(findSelectedElement(root, latestRef.current.current), true);
      }
    };

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(handleResize) : null;
    const observeAll = () => {
      if (ro) {
        ro.disconnect();
        ro.observe(root);
        for (const item of root.querySelectorAll<HTMLElement>(PILL_ITEM_SELECTOR)) ro.observe(item);
      }
      updateOverflowAttributes(root);
    };

    observeAll();
    const mo =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(() => {
            observeAll();
            if (!isDraggingRef.current) {
              moveThumb(findSelectedElement(root, latestRef.current.current), false);
            }
          })
        : null;
    mo?.observe(root, { childList: true, attributes: true, subtree: true, attributeFilter: ["data-pill-item"] });

    const onScroll = () => updateOverflowAttributes(root);
    root.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      ro?.disconnect();
      mo?.disconnect();
      root.removeEventListener("scroll", onScroll);
    };
  }, [findSelectedElement, moveThumb, updateOverflowAttributes]);

  // Keep the selected segment in view when the track scrolls horizontally.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const target = findSelectedElement(root, current);
    if (!target) return;
    const start = target.offsetLeft - SCROLL_INSET_PX;
    const end = target.offsetLeft + target.offsetWidth + SCROLL_INSET_PX - root.clientWidth;
    const left = root.scrollLeft > start ? start : root.scrollLeft < end ? end : null;
    const smooth = hasScrolledRef.current && !prefersReducedMotion();
    hasScrolledRef.current = true;
    if (left !== null && typeof root.scrollTo === "function") {
      root.scrollTo({ left: Math.max(0, left), behavior: smooth ? "smooth" : "instant" });
    }
  }, [current, findSelectedElement]);

  // Direct manipulation: drag the selected thumb across segments with rubber-band and 80ms release velocity.
  useEffect(() => {
    const root = rootRef.current;
    const thumb = thumbRef.current;
    if (!root || !thumb || !draggable || disabled) return;

    let drag: { pointerId: number; startX: number; target: HTMLElement | null } | null = null;
    let active = false;
    const tracker = createVelocityTracker();
    const toContentX = (event: PointerEvent) => event.clientX - root.getBoundingClientRect().left + root.scrollLeft;
    const getItems = () => Array.from(root.querySelectorAll<HTMLElement>(PILL_ITEM_SELECTOR));

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || !event.isPrimary || latestRef.current.disabled || !latestRef.current.draggable) return;
      const item = (event.target as Element | null)?.closest<HTMLElement>(PILL_ITEM_SELECTOR);
      if (!item || item.dataset.value !== latestRef.current.current) return;
      drag = { pointerId: event.pointerId, startX: event.clientX, target: item };
      tracker.reset();
      tracker.push(toContentX(event));
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      const contentX = toContentX(event);
      if (!active) {
        if (Math.abs(event.clientX - drag.startX) < DRAG_THRESHOLD_PX) return;
        active = true;
        isDraggingRef.current = true;
        try {
          root.setPointerCapture(event.pointerId);
        } catch {}
        thumb.toggleAttribute("data-dragging", true);
        if (!prefersReducedMotion()) springs.scale.set(DRAG_SCALE);
      }

      const items = getItems();
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;

      tracker.push(contentX);
      const nearestIdx = nearestPillIndex(
        items.map((el) => ({ left: el.offsetLeft, width: el.offsetWidth })),
        contentX,
      );
      const nearest = nearestIdx >= 0 ? items[nearestIdx] ?? null : null;
      if (nearest && nearest !== drag.target) {
        drag.target = nearest;
        springs.w.set(nearest.offsetWidth);
      }

      const thumbWidth = springs.w.value || nearest?.offsetWidth || first.offsetWidth;
      const rawLeft = contentX - thumbWidth / 2;
      const min = first.offsetLeft;
      const max = last.offsetLeft + last.offsetWidth - thumbWidth;
      springs.x.jump(clampDragLeft(rawLeft, min, max));
    };

    const onPointerEnd = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      const cancelled = event.type === "pointercancel";
      drag = null;
      if (!active) return;

      active = false;
      isDraggingRef.current = false;
      thumb.removeAttribute("data-dragging");
      try {
        if (root.hasPointerCapture(event.pointerId)) root.releasePointerCapture(event.pointerId);
      } catch {}

      const velocity = cancelled ? 0 : tracker.velocity();
      const items = getItems();
      const projected = projectCoastCenter(springs.x.value, springs.w.value, velocity);
      const nearestIdx = cancelled
        ? -1
        : nearestPillIndex(
            items.map((el) => ({ left: el.offsetLeft, width: el.offsetWidth })),
            projected,
          );
      const target = nearestIdx >= 0 ? items[nearestIdx] ?? null : null;
      const nextVal = target?.dataset.value;

      if (nextVal && nextVal !== latestRef.current.current) {
        pendingVelocityRef.current = velocity;
        latestRef.current.set(nextVal);
      } else {
        moveThumb(findSelectedElement(root, latestRef.current.current), false, velocity);
      }
    };

    root.addEventListener("pointerdown", onPointerDown);
    root.addEventListener("pointermove", onPointerMove);
    root.addEventListener("pointerup", onPointerEnd);
    root.addEventListener("pointercancel", onPointerEnd);
    return () => {
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerup", onPointerEnd);
      root.removeEventListener("pointercancel", onPointerEnd);
    };
  }, [draggable, disabled, findSelectedElement, moveThumb, springs]);

  // Server and first-paint placement before the spring measures: in the grid column of the chosen option.
  const thumbStyle = {
    "--seg-i": index,
    gridColumnStart: "calc(var(--seg-i) + 1)",
    gridColumnEnd: "calc(var(--seg-i) + 2)",
    gridRowStart: 1,
    gridRowEnd: 2,
    width: "100%",
  } as CSSProperties;

  const onKeyDown = (e: KeyboardEvent) => {
    if (disabled) return;
    const primaryCount = options.length;
    if (primaryCount === 0) return;
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const edge = options[e.key === "Home" ? 0 : primaryCount - 1];
      if (!edge) return;
      set(edge.value);
      rootRef.current?.querySelector<HTMLButtonElement>(`[data-value="${CSS.escape(edge.value)}"]`)?.focus();
      return;
    }
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const baseIndex = foundPrimary >= 0 ? foundPrimary : d > 0 ? -1 : primaryCount;
    const next = options[((baseIndex + d) % primaryCount + primaryCount) % primaryCount];
    if (!next) return;
    set(next.value);
    rootRef.current?.querySelector<HTMLButtonElement>(`[data-value="${CSS.escape(next.value)}"]`)?.focus();
  };

  const overflowMenuItems: MenuItem[] =
    overflow?.options.map((item) => ({
      id: item.value,
      label: item.label,
      icon: item.icon,
      kind: "radio",
      checked: item.value === current,
      trailing:
        item.count !== null && item.count !== undefined ? (
          <span className="text-xs font-medium text-muted-foreground tabular-nums">{item.count}</span>
        ) : undefined,
    })) ?? [];

  const segmentClass = (on: boolean) =>
    cn(
      "relative z-10 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[8px] font-medium whitespace-nowrap select-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) [&_svg]:size-3.5",
      size === "sm" ? "h-6 px-2.5 text-xs pointer-coarse:h-8" : "h-7 px-3 text-[13px] pointer-coarse:h-9",
      on ? (tone === "accent" ? "text-[color:var(--kn-accent-foreground,var(--primary-foreground))]" : "text-foreground") : "text-muted-foreground",
      !on && !disabled && "hover:text-foreground",
      disabled && "cursor-not-allowed",
      focusRing,
    );

  // Equal columns, but never narrower than their label: a tight row scrolls instead of running one label under the next.
  return (
    <div
      ref={rootRef}
      role={role}
      aria-label={label}
      aria-disabled={disabled || undefined}
      onKeyDown={onKeyDown}
      className={cn(
        "relative inline-grid max-w-full auto-cols-[minmax(max-content,1fr)] grid-flow-col overflow-x-auto rounded-[10px] bg-muted p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        disabled && "opacity-55",
        className,
      )}
    >
      <span
        aria-hidden="true"
        ref={thumbRef}
        data-thumb=""
        style={{ ...thumbStyle, opacity: hasSelection ? undefined : 0 }}
        className={segmentedThumbVariants({ tone })}
      />
      {options.map((o, i) => {
        const on = o.value === current;
        return (
          <button
            key={o.value}
            type="button"
            id={tabs ? o.id : undefined}
            role={tabs ? "tab" : "radio"}
            aria-checked={tabs ? undefined : on}
            aria-selected={tabs ? on : undefined}
            aria-controls={tabs ? o.controls : undefined}
            aria-label={o.ariaLabel}
            title={o.title}
            data-value={o.value}
            data-pill-item=""
            data-segment-slot=""
            data-disabled={disabled ? "" : undefined}
            name={tabs ? undefined : name}
            disabled={disabled}
            tabIndex={on || (!hasSelection && i === 0) ? 0 : -1}
            onClick={() => set(o.value)}
            className={segmentClass(on)}
          >
            {o.icon}
            {o.label}
            <SegmentCount count={o.count} active={on} tone={tone} />
          </button>
        );
      })}
      {overflow && overflow.options.length > 0 ? (
        <Menu
          aria-label={overflow.ariaLabel ?? overflow.label}
          align="end"
          open={menuOpen}
          onOpenChange={setMenuOpen}
          items={overflowMenuItems}
          onSelect={(picked) => set(picked.id)}
          trigger={
            <button
              type="button"
              data-segment-slot=""
              data-overflow-trigger=""
              data-value={chosenOverflow ? chosenOverflow.value : undefined}
              data-pill-item={chosenOverflow ? "" : undefined}
              data-disabled={disabled ? "" : undefined}
              aria-current={chosenOverflow ? "true" : undefined}
              disabled={disabled}
              className={segmentClass(chosenOverflow !== null)}
            >
              {chosenOverflow ? (
                <>
                  <span className="sr-only">{overflow.label}: </span>
                  {chosenOverflow.icon}
                  {chosenOverflow.label}
                  <SegmentCount count={chosenOverflow.count} active tone={tone} />
                </>
              ) : (
                overflow.label
              )}
              <ChevronDownIcon open={menuOpen} />
            </button>
          }
        />
      ) : null}
    </div>
  );
}
