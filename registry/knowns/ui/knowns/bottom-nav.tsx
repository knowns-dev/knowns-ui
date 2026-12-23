"use client";
/** @registry name="bottom-nav" type="ui" title="Bottom Nav" description="Mobile bottom navigation bar with a draggable spring icon capsule, bar and floating pill variants, capped unread badges and virtual keyboard auto-hide." */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEventHandler,
  type ReactNode,
} from "react";
import { cn, localRect } from "@/registry/knowns/lib/knowns/utils";
import {
  createSpring,
  EASE,
  MOTION,
  prefersReducedMotion,
  SPRING,
  stretchFor,
  useChangeCount,
  type SpringHandle,
} from "@/registry/knowns/lib/knowns/motion";
import {
  clampDragLeft,
  createVelocityTracker,
  DRAG_SCALE,
  DRAG_THRESHOLD_PX,
  nearestPillIndex,
  projectCoastCenter,
  RELEASE_COAST_SECONDS,
} from "./pill-track-utils";
import {
  formatBadgeCount,
  isTextEntryElement,
  nextBottomNavIndex,
  shouldHideBottomNav,
  type BottomNavPosition,
  type BottomNavTone,
  type BottomNavVariant,
} from "./bottom-nav-utils";

export {
  formatBadgeCount,
  isTextEntryElement,
  nextBottomNavIndex,
  shouldHideBottomNav,
  type BottomNavPosition,
  type BottomNavTone,
  type BottomNavVariant,
} from "./bottom-nav-utils";

const ITEM_SELECTOR = '[data-slot="bottom-nav-item"]:not([disabled]):not([aria-disabled="true"])';
const SLOT_SELECTOR = '[data-slot="bottom-nav-icon-slot"]';
const INSET_FOCUS_RING =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";
/** Rubber-band resistance limit (px) past first/last destination (knu-tactile-controls). */
const BAR_RUBBER_BAND_PX = 12;
/** Subtle volume-preserving cushion while pressing the active capsule before drag (<= 15%). */
const PRESS_STRETCH_X = 1.07;
const PRESS_SQUASH_Y = 0.94;

const CAPSULE_TONE: Record<BottomNavTone, string> = {
  neutral:
    "bg-[color-mix(in_srgb,var(--foreground)_9%,transparent)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_6%,transparent)] dark:bg-[color-mix(in_srgb,var(--foreground)_14%,transparent)] dark:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_10%,transparent)]",
  accent:
    "bg-[color:var(--kn-accent,var(--primary))] shadow-[0_1px_3px_rgb(0_0_0/0.14)]",
};

const BottomNavCtx = createContext<{ tone: BottomNavTone; variant: BottomNavVariant; measured: boolean }>({
  tone: "neutral",
  variant: "bar",
  measured: false,
});

type CapsuleSprings = {
  x: SpringHandle;
  y: SpringHandle;
  w: SpringHandle;
  h: SpringHandle;
  scaleX: SpringHandle;
  scaleY: SpringHandle;
  stop: () => void;
};

/**
 * Tracks whether an editable text input, textarea or contentEditable element currently has focus,
 * so fixed mobile bottom navigation can step aside while the virtual keyboard is open.
 * Checks `focusout.relatedTarget` so moving straight between two text fields never flickers.
 */
export function useTextEntryFocus(): boolean {
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const sync = () => setEditing(isTextEntryElement(document.activeElement));
    const onFocusIn = (e: FocusEvent) => {
      setEditing(isTextEntryElement(e.target ?? document.activeElement));
    };
    const onFocusOut = (e: FocusEvent) => {
      if (isTextEntryElement(e.relatedTarget)) {
        setEditing(true);
        return;
      }
      setEditing(isTextEntryElement(document.activeElement));
    };
    sync();
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  return editing;
}

export interface BottomNavProps {
  /** Accessible name for the navigation landmark, e.g. "Workspace navigation". */
  label: string;
  /** "fixed" pins to the viewport bottom with safe-area padding; "static" renders inline inside a container or preview frame. Default "fixed". */
  position?: BottomNavPosition;
  /** "bar" spans edge-to-edge with a top hairline; "floating" renders an elevated rounded pill dock. Default "bar". */
  variant?: BottomNavVariant;
  /** "neutral" uses a quiet tonal capsule; "accent" fills the active capsule with `--kn-accent`. Default "neutral". */
  tone?: BottomNavTone;
  /** Lets the user drag the active capsule horizontally across destinations with spring release physics. Default true. */
  draggable?: boolean;
  /** Hide the bar while a text input has focus so virtual keyboards never collide with it. Defaults to true when position="fixed". */
  hideOnTextFocus?: boolean;
  /** Only display below the `md` breakpoint (`md:hidden`). Default false. */
  mobileOnly?: boolean;
  className?: string;
  children?: ReactNode;
}

/**
 * Mobile bottom navigation bar (3-5 items, 52px touch targets, safe-area inset padding).
 * Drives one shared `SPRING.glide` capsule across active icon slots, supports 1:1 horizontal
 * scrubbing with rubber-band edges and 80ms release velocity carry, and steps aside while a
 * text field has focus via `useTextEntryFocus`.
 */
export function BottomNav({
  label,
  position = "fixed",
  variant = "bar",
  tone = "neutral",
  draggable = true,
  hideOnTextFocus,
  mobileOnly = false,
  className,
  children,
}: BottomNavProps) {
  const textEntryFocused = useTextEntryFocus();
  const hidden = shouldHideBottomNav(position, hideOnTextFocus, textEntryFocused);

  const navRef = useRef<HTMLElement>(null);
  const capsuleRef = useRef<HTMLSpanElement>(null);
  const baseSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const placedRef = useRef(false);
  const isDraggingRef = useRef(false);
  const caughtUpRef = useRef(true);
  const suppressClickRef = useRef(false);
  const programmaticClickRef = useRef(false);
  const pendingVelocityRef = useRef<number | undefined>(undefined);
  const settleRafRef = useRef<number | null>(null);
  const [measured, setMeasured] = useState(false);

  const latestRef = useRef({ draggable, hidden });
  useLayoutEffect(() => {
    latestRef.current = { draggable, hidden };
  });

  const [springs] = useState<CapsuleSprings>(() => {
    const paint = () => {
      const el = capsuleRef.current;
      if (!el) return;
      const base = baseSizeRef.current;
      if (base.w <= 0 || base.h <= 0) return;
      const x = sx.value;
      const y = sy.value;
      const w = sw.value;
      const h = sh.value;
      const dragging = isDraggingRef.current && caughtUpRef.current;
      const reduced = prefersReducedMotion();
      const pull = dragging || reduced ? 0 : stretchFor(sx.velocity, w);
      const stretch = w > 0 ? Math.min(0.15, pull / w) : 0;
      const wRatio = w / base.w;
      const hRatio = h / base.h;
      const fx = wRatio * scX.value * (1 + stretch);
      const fy = hRatio * scY.value * (1 - 0.6 * stretch);
      const tx = x + (w - base.w) / 2;
      const ty = y + (h - base.h) / 2;
      const scaled = Math.abs(fx - 1) > 0.0005 || Math.abs(fy - 1) > 0.0005;
      el.style.transform = scaled
        ? `translate3d(${tx}px, ${ty}px, 0) scale(${fx}, ${fy})`
        : `translate3d(${tx}px, ${ty}px, 0)`;
    };
    const cfg = { ...SPRING.glide, rest: 0.1 };
    const scaleCfg = { ...SPRING.glide, rest: 0.001 };
    const sx = createSpring(0, { config: cfg, onUpdate: paint });
    const sy = createSpring(0, { config: cfg, onUpdate: paint });
    const sw = createSpring(0, { config: cfg, onUpdate: paint });
    const sh = createSpring(0, { config: cfg, onUpdate: paint });
    const scX = createSpring(1, { config: scaleCfg, onUpdate: paint });
    const scY = createSpring(1, { config: scaleCfg, onUpdate: paint });
    return {
      x: sx,
      y: sy,
      w: sw,
      h: sh,
      scaleX: scX,
      scaleY: scY,
      stop: () => {
        sx.stop();
        sy.stop();
        sw.stop();
        sh.stop();
        scX.stop();
        scY.stop();
      },
    };
  });

  useEffect(() => () => springs.stop(), [springs]);

  const activeSlotIn = useCallback((nav: HTMLElement): HTMLElement | null => {
    const activeItem = nav.querySelector<HTMLElement>('[data-slot="bottom-nav-item"][data-active]');
    return activeItem?.querySelector<HTMLElement>(SLOT_SELECTOR) ?? null;
  }, []);

  const syncCapsule = useCallback(
    (nav: HTMLElement, instant: boolean, velocity?: number) => {
      const capsule = capsuleRef.current;
      if (!capsule) return;
      const slot = activeSlotIn(nav);
      if (!slot) {
        capsule.style.opacity = "0";
        return;
      }
      const box = localRect(slot, nav);
      if (box.width <= 0 || box.height <= 0) return;

      const firstPlacement = !placedRef.current;
      if (firstPlacement || instant || baseSizeRef.current.w <= 0) {
        if (baseSizeRef.current.w !== box.width || baseSizeRef.current.h !== box.height) {
          baseSizeRef.current = { w: box.width, h: box.height };
          capsule.style.width = `${box.width}px`;
          capsule.style.height = `${box.height}px`;
        }
      }
      if (firstPlacement) {
        placedRef.current = true;
        setMeasured(true);
      }
      capsule.style.opacity = "";

      if (firstPlacement || instant || prefersReducedMotion()) {
        springs.x.jump(box.left);
        springs.y.jump(box.top);
        springs.w.jump(box.width);
        springs.h.jump(box.height);
        springs.scaleX.jump(1);
        springs.scaleY.jump(1);
      } else {
        springs.x.set(box.left, velocity !== undefined ? { velocity } : undefined);
        springs.y.set(box.top);
        springs.w.set(box.width);
        springs.h.set(box.height);
        springs.scaleX.set(1);
        springs.scaleY.set(1);
      }
    },
    [activeSlotIn, springs],
  );

  // Sync capsule position whenever children, variant or active item changes.
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav || hidden || isDraggingRef.current) return;
    const velocity = pendingVelocityRef.current;
    pendingVelocityRef.current = undefined;
    syncCapsule(nav, !placedRef.current, velocity);
  }, [children, variant, hidden, syncCapsule]);

  // Keep capsule aligned only when nav dimensions genuinely change or items are added/removed.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    let lastW = nav.offsetWidth;
    let lastH = nav.offsetHeight;

    const handleResize = () => {
      if (isDraggingRef.current || latestRef.current.hidden) return;
      const w = nav.offsetWidth;
      const h = nav.offsetHeight;
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      syncCapsule(nav, true);
    };

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(handleResize) : null;
    const observeAll = () => {
      if (!ro) return;
      ro.disconnect();
      ro.observe(nav);
      for (const item of nav.querySelectorAll<HTMLElement>(ITEM_SELECTOR)) ro.observe(item);
    };

    observeAll();
    const mo =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver((records) => {
            const listChanged = records.some((r) => r.type === "childList");
            if (listChanged) observeAll();
            if (!isDraggingRef.current && !latestRef.current.hidden) {
              const velocity = pendingVelocityRef.current;
              pendingVelocityRef.current = undefined;
              syncCapsule(nav, false, velocity);
            }
          })
        : null;
    mo?.observe(nav, { childList: true, attributes: true, subtree: true, attributeFilter: ["data-active"] });

    return () => {
      ro?.disconnect();
      mo?.disconnect();
    };
  }, [syncCapsule]);

  // Direct manipulation: tactile press cushion on the active capsule + 1:1 horizontal scrubbing across destinations.
  useEffect(() => {
    const nav = navRef.current;
    const capsule = capsuleRef.current;
    if (!nav || !capsule || !draggable) return;

    let drag: {
      pointerId: number;
      startX: number;
      lastNavX: number;
      startItem: HTMLElement;
      startedOnActive: boolean;
      target: HTMLElement;
    } | null = null;
    let active = false;
    const tracker = createVelocityTracker();

    const cancelPendingSettle = () => {
      if (settleRafRef.current !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(settleRafRef.current);
      }
      settleRafRef.current = null;
    };

    const toNavX = (event: PointerEvent) => {
      const r = nav.getBoundingClientRect();
      const sx = nav.offsetWidth ? r.width / nav.offsetWidth : 1;
      return (event.clientX - r.left) / (sx || 1);
    };
    const getItems = () => Array.from(nav.querySelectorAll<HTMLElement>(ITEM_SELECTOR));
    const slotBox = (item: HTMLElement) => {
      const slot = item.querySelector<HTMLElement>(SLOT_SELECTOR) ?? item;
      return localRect(slot, nav);
    };
    const setDragTarget = (next: HTMLElement | null) => {
      for (const el of nav.querySelectorAll<HTMLElement>("[data-drag-target]")) {
        if (el !== next) el.removeAttribute("data-drag-target");
      }
      if (next) next.setAttribute("data-drag-target", "");
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || !event.isPrimary || !latestRef.current.draggable || latestRef.current.hidden) return;
      const item = (event.target as Element | null)?.closest<HTMLElement>(ITEM_SELECTOR);
      if (!item) return;
      cancelPendingSettle();
      const startedOnActive = item.hasAttribute("data-active");
      const navX = toNavX(event);
      drag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        lastNavX: navX,
        startItem: item,
        startedOnActive,
        target: item,
      };
      caughtUpRef.current = startedOnActive;
      tracker.reset();
      tracker.push(navX);
      if (startedOnActive && !prefersReducedMotion()) {
        if (!placedRef.current) syncCapsule(nav, true);
        springs.scaleX.set(PRESS_STRETCH_X);
        springs.scaleY.set(PRESS_SQUASH_Y);
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      const navX = toNavX(event);
      drag.lastNavX = navX;
      if (!active) {
        if (Math.abs(event.clientX - drag.startX) < DRAG_THRESHOLD_PX) return;
        active = true;
        isDraggingRef.current = true;
        suppressClickRef.current = true;
        if (!placedRef.current) syncCapsule(nav, true);
        try {
          nav.setPointerCapture(event.pointerId);
        } catch {}
        nav.setAttribute("data-scrubbing", "");
        capsule.toggleAttribute("data-dragging", true);
        setDragTarget(drag.target);
        if (!prefersReducedMotion()) {
          springs.scaleX.set(DRAG_SCALE);
          springs.scaleY.set(DRAG_SCALE);
        }
      }

      const items = getItems();
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;

      tracker.push(navX);
      const itemMeasures = items.map((el) => {
        const b = localRect(el, nav);
        return { left: b.left, width: b.width };
      });
      const nearestIdx = nearestPillIndex(itemMeasures, navX);
      const nearest = nearestIdx >= 0 ? (items[nearestIdx] ?? null) : null;
      if (nearest && nearest !== drag.target) {
        drag.target = nearest;
        setDragTarget(nearest);
        const b = slotBox(nearest);
        if (b.width > 0) {
          if (prefersReducedMotion()) springs.w.jump(b.width);
          else springs.w.set(b.width);
        }
      }

      const firstBox = slotBox(first);
      const lastBox = slotBox(last);
      const thumbWidth = springs.w.value || firstBox.width || 56;
      const rawLeft = navX - thumbWidth / 2;
      const min = firstBox.left;
      const max = Math.max(min, lastBox.left + lastBox.width - thumbWidth);
      const clampedLeft = clampDragLeft(rawLeft, min, max, BAR_RUBBER_BAND_PX);

      // When dragging starts from an inactive tab, glide the capsule from the current active side
      // toward the pointer first; once caught up (or under reduced motion), lock 1:1 to the finger.
      if (!caughtUpRef.current && !prefersReducedMotion()) {
        if (Math.abs(springs.x.value - clampedLeft) <= 6) {
          caughtUpRef.current = true;
          springs.x.jump(clampedLeft);
        } else {
          springs.x.set(clampedLeft);
        }
      } else {
        caughtUpRef.current = true;
        springs.x.jump(clampedLeft);
      }
    };

    const onPointerEnd = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      const cancelled = event.type === "pointercancel";
      const { startedOnActive, lastNavX } = drag;
      drag = null;
      if (!active) {
        if (startedOnActive && !prefersReducedMotion()) {
          springs.scaleX.set(1);
          springs.scaleY.set(1);
        }
        return;
      }

      const wasCaughtUp = caughtUpRef.current;
      active = false;
      isDraggingRef.current = false;
      caughtUpRef.current = true;
      nav.removeAttribute("data-scrubbing");
      capsule.removeAttribute("data-dragging");
      setDragTarget(null);
      try {
        if (nav.hasPointerCapture(event.pointerId)) nav.releasePointerCapture(event.pointerId);
      } catch {}

      const velocity = cancelled ? 0 : tracker.velocity();
      const items = getItems();
      const projected = wasCaughtUp
        ? projectCoastCenter(springs.x.value, springs.w.value, velocity)
        : lastNavX + velocity * RELEASE_COAST_SECONDS;
      const itemMeasures = items.map((el) => {
        const b = localRect(el, nav);
        return { left: b.left, width: b.width };
      });
      const nearestIdx = cancelled ? -1 : nearestPillIndex(itemMeasures, projected);
      const target = nearestIdx >= 0 ? (items[nearestIdx] ?? null) : null;

      if (target && !target.hasAttribute("data-active")) {
        const targetBox = slotBox(target);
        pendingVelocityRef.current = velocity;
        // Start gliding directly into the landed destination immediately (never bounce back to the old tab).
        if (targetBox.width > 0 && targetBox.height > 0) {
          if (prefersReducedMotion()) {
            springs.x.jump(targetBox.left);
            springs.y.jump(targetBox.top);
            springs.w.jump(targetBox.width);
            springs.h.jump(targetBox.height);
            springs.scaleX.jump(1);
            springs.scaleY.jump(1);
          } else {
            springs.x.set(targetBox.left, { velocity });
            springs.y.set(targetBox.top);
            springs.w.set(targetBox.width);
            springs.h.set(targetBox.height);
            springs.scaleX.set(1);
            springs.scaleY.set(1);
          }
        }
        programmaticClickRef.current = true;
        try {
          target.click();
        } finally {
          programmaticClickRef.current = false;
        }
        queueMicrotask(() => {
          suppressClickRef.current = false;
        });
        // Wait for React commit before falling back if the consumer rejected the selection.
        if (typeof requestAnimationFrame === "function") {
          settleRafRef.current = requestAnimationFrame(() => {
            settleRafRef.current = null;
            if (!target.hasAttribute("data-active") && !isDraggingRef.current) {
              syncCapsule(nav, false);
            }
          });
        }
      } else {
        syncCapsule(nav, false, velocity);
        queueMicrotask(() => {
          suppressClickRef.current = false;
        });
      }
    };

    const onClickCapture = (event: MouseEvent) => {
      if (programmaticClickRef.current) return;
      if (!suppressClickRef.current) return;
      suppressClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    };

    nav.addEventListener("pointerdown", onPointerDown);
    nav.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    nav.addEventListener("click", onClickCapture, true);
    return () => {
      cancelPendingSettle();
      nav.removeEventListener("pointerdown", onPointerDown);
      nav.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
      nav.removeEventListener("click", onClickCapture, true);
      nav.removeAttribute("data-scrubbing");
      setDragTarget(null);
    };
  }, [draggable, springs, syncCapsule]);

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const nav = navRef.current;
    if (!nav) return;
    const all = Array.from(nav.querySelectorAll<HTMLElement>('[data-slot="bottom-nav-item"]'));
    const currentIndex = all.indexOf(document.activeElement as HTMLElement);
    if (currentIndex === -1) return;
    const rtl = typeof getComputedStyle === "function" && getComputedStyle(nav).direction === "rtl";
    const disabled = all.map(
      (el) => (el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true",
    );
    const next = nextBottomNavIndex(disabled, currentIndex, e.key, rtl);
    if (next === null) return;
    e.preventDefault();
    all[next]?.focus();
  };

  const isFloating = variant === "floating";
  const isFixed = position === "fixed";

  const surfaceClass = isFloating
    ? cn(
        "rounded-full bg-card/92 px-2 py-1.5 backdrop-blur-md supports-[backdrop-filter]:bg-card/85",
        "shadow-[0_0_0_1px_var(--border),0_8px_24px_rgb(0_0_0/0.10)] dark:shadow-[0_0_0_1px_var(--border),0_10px_28px_rgb(0_0_0/0.35)]",
        isFixed
          ? "fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-[440px]"
          : "relative mx-auto w-full max-w-[440px]",
      )
    : cn(
        "w-full px-2 pt-1.5 shadow-[0_-1px_0_0_var(--border)]",
        isFixed
          ? "fixed inset-x-0 bottom-0 z-40 bg-card/92 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md supports-[backdrop-filter]:bg-card/85"
          : "relative bg-card pb-2",
      );

  return (
    <BottomNavCtx.Provider value={{ tone, variant, measured }}>
      <nav
        ref={navRef}
        aria-label={label}
        data-slot="bottom-nav"
        data-position={position}
        data-variant={variant}
        data-tone={tone}
        data-measured={measured ? "" : undefined}
        data-hidden={hidden ? "true" : undefined}
        data-knu-chrome={isFixed ? "bottom-nav" : undefined}
        hidden={hidden}
        inert={hidden || undefined}
        onKeyDown={onKeyDown}
        className={cn(
          "group/bnav flex min-w-0 gap-0.5 overflow-x-clip select-none",
          draggable && "touch-pan-y",
          surfaceClass,
          mobileOnly && "md:hidden",
          className,
        )}
      >
        <span
          ref={capsuleRef}
          aria-hidden="true"
          data-slot="bottom-nav-capsule"
          className={cn(
            "pointer-events-none absolute top-0 left-0 z-0 origin-center rounded-full will-change-transform",
            CAPSULE_TONE[tone],
            measured ? "opacity-100" : "opacity-0",
          )}
        />
        {children}
      </nav>
    </BottomNavCtx.Provider>
  );
}

export interface BottomNavItemProps {
  /** Icon rendered inside the 56x30px pill slot. */
  icon: ReactNode;
  /** Short 1-word label displayed below the icon. Weight stays `font-medium` across states so width never shifts. */
  label: string;
  /** Optional link destination. Renders an `<a>` when set, otherwise a `<button type="button">`. */
  href?: string;
  /** Convenience active flag; maps to `aria-current="page"` unless `current` is provided. */
  active?: boolean;
  /** Explicit `aria-current` state: `"page"` for the tab's root view, `"true"` for a nested view inside it. */
  current?: "page" | "true";
  /** Unread badge count. Values <= 0 are hidden; values over 99 display as `"99+"`. */
  count?: number | null;
  /** Accessible phrase for the unread count (e.g. "3 unread alerts"), read after the label. */
  countLabel?: string | null;
  /** Subtle unread indicator dot on the icon corner; only shown when no numeric count is displayed. */
  dot?: boolean;
  /** Accessible phrase for the dot (e.g. "New activity"), read after the label. */
  dotLabel?: string | null;
  /** Click handler for client navigation or state-driven tabs. */
  onClick?: MouseEventHandler<HTMLElement>;
  className?: string;
}

/**
 * One destination in a `BottomNav`: a 52px touch target with a shared spring active icon capsule,
 * constant `font-medium` label weight (zero horizontal jitter), and optional `kn-pop` badge counter or dot.
 */
export function BottomNavItem({
  icon,
  label,
  href,
  active,
  current,
  count,
  countLabel,
  dot = false,
  dotLabel,
  onClick,
  className,
}: BottomNavItemProps) {
  const { tone, variant, measured } = useContext(BottomNavCtx);
  const ariaCurrent: "page" | "true" | undefined = current ?? (active ? "page" : undefined);
  const isActive = ariaCurrent !== undefined;
  const shownCount = formatBadgeCount(count);
  const showsCount = shownCount !== null;
  const showsDot = dot && !showsCount;

  const badgeValueRef = useRef<HTMLSpanElement>(null);
  const [badgeMotion, setBadgeMotion] = useState<{
    shown: boolean;
    text: string | null;
    raw: number;
    popTurn: number;
    rollTurn: number;
    dir: 1 | -1;
  }>({
    shown: showsCount,
    text: shownCount,
    raw: typeof count === "number" && Number.isFinite(count) ? count : 0,
    popTurn: 0,
    rollTurn: 0,
    dir: 1,
  });

  const numericCount = typeof count === "number" && Number.isFinite(count) ? count : 0;
  let motionState = badgeMotion;
  if (badgeMotion.text !== shownCount || badgeMotion.shown !== showsCount) {
    const appeared = !badgeMotion.shown && showsCount;
    const changedVisible = badgeMotion.shown && showsCount && badgeMotion.text !== shownCount;
    motionState = {
      shown: showsCount,
      text: shownCount,
      raw: numericCount,
      popTurn: appeared ? badgeMotion.popTurn + 1 : badgeMotion.popTurn,
      rollTurn: changedVisible ? badgeMotion.rollTurn + 1 : badgeMotion.rollTurn,
      dir: numericCount >= badgeMotion.raw ? 1 : -1,
    };
    setBadgeMotion(motionState);
  }

  useLayoutEffect(() => {
    if (motionState.rollTurn === 0 || !showsCount) return;
    const el = badgeValueRef.current;
    if (!el || prefersReducedMotion() || typeof el.animate !== "function") return;
    const anim = el.animate(
      [
        { transform: `translateY(${motionState.dir * 6}px)`, filter: "blur(1.5px)" },
        { transform: "translateY(0px)", filter: "blur(0px)" },
      ],
      { duration: MOTION.base, easing: EASE.out },
    );
    return () => anim.cancel();
  }, [motionState.rollTurn, motionState.dir, showsCount]);

  const dotTurn = useChangeCount(showsDot);

  const sharedClass = cn(
    "group/item relative z-10 flex min-h-13 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 text-[12px] leading-4 font-medium outline-none select-none",
    variant === "floating" ? "rounded-full" : "rounded-[10px]",
    "transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
    INSET_FOCUS_RING,
    isActive
      ? "text-foreground group-data-[scrubbing]/bnav:text-muted-foreground data-[drag-target]:text-foreground"
      : "text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground data-[drag-target]:text-foreground",
    className,
  );

  const inner = (
    <>
      <span
        data-slot="bottom-nav-icon-slot"
        className={cn(
          "relative grid h-7.5 w-14 max-w-full place-items-center rounded-full [&>svg]:size-5",
          "transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
          tone === "accent"
            ? "group-data-[drag-target]/item:text-[color:var(--kn-accent-foreground,var(--primary-foreground))]"
            : "group-data-[drag-target]/item:text-foreground",
          isActive
            ? cn(
                tone === "accent"
                  ? "text-[color:var(--kn-accent-foreground,var(--primary-foreground))] group-data-[scrubbing]/bnav:text-muted-foreground group-data-[drag-target]/item:text-[color:var(--kn-accent-foreground,var(--primary-foreground))]"
                  : "text-foreground group-data-[scrubbing]/bnav:text-muted-foreground group-data-[drag-target]/item:text-foreground",
                // SSR / pre-measure fallback only; removed completely once the shared spring capsule mounts.
                !measured && CAPSULE_TONE[tone],
              )
            : "[@media(hover:hover)_and_(pointer:fine)]:group-hover/item:bg-[color-mix(in_srgb,var(--foreground)_5%,transparent)] group-active/item:bg-[color-mix(in_srgb,var(--foreground)_7%,transparent)] group-data-[scrubbing]/bnav:bg-transparent",
        )}
      >
        <span aria-hidden="true" className="relative z-10 grid place-items-center [&>svg]:size-5">
          {icon}
        </span>
        {showsCount ? (
          <span
            key={motionState.popTurn}
            aria-hidden="true"
            data-slot="bottom-nav-badge"
            className={cn(
              "pointer-events-none absolute -top-1 left-[calc(50%+6px)] z-10 inline-flex h-[18px] min-w-[18px] items-center justify-center overflow-hidden rounded-full bg-[color:var(--kn-accent,var(--primary))] px-1 text-[10.5px] leading-none font-semibold text-[color:var(--kn-accent-foreground,var(--primary-foreground))] tabular-nums ring-2 ring-card",
              motionState.popTurn > 0 && "animate-[kn-pop_var(--kn-dur)_var(--kn-ease-out)_both] motion-reduce:animate-none",
            )}
          >
            <span ref={badgeValueRef} className="inline-block will-change-transform">
              {shownCount}
            </span>
          </span>
        ) : null}
        {showsDot ? (
          <span
            key={dotTurn}
            aria-hidden="true"
            data-slot="bottom-nav-dot"
            className={cn(
              "pointer-events-none absolute top-0.5 left-[calc(50%+9px)] z-10 size-2 rounded-full bg-[color:var(--kn-accent,var(--primary))] ring-2 ring-card",
              dotTurn > 0 && "animate-[kn-pop_var(--kn-dur)_var(--kn-ease-out)_both] motion-reduce:animate-none",
            )}
          />
        ) : null}
      </span>
      <span className="max-w-full truncate px-0.5">{label}</span>
      {showsCount && countLabel ? <span className="sr-only">, {countLabel}</span> : null}
      {showsDot && dotLabel ? <span className="sr-only">, {dotLabel}</span> : null}
    </>
  );

  if (href !== undefined) {
    return (
      <a
        href={href}
        draggable={false}
        onClick={onClick}
        aria-current={ariaCurrent}
        data-slot="bottom-nav-item"
        data-active={isActive ? "" : undefined}
        className={sharedClass}
      >
        {inner}
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={ariaCurrent}
      data-slot="bottom-nav-item"
      data-active={isActive ? "" : undefined}
      className={sharedClass}
    >
      {inner}
    </button>
  );
}
