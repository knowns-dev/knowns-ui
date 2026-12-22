"use client";
/** @registry name="floating-scroller" type="ui" title="Floating Scroller" description="Horizontal scroll container with a synced bottom scrollbar that stays reachable while tall wide tables extend below the fold." */

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type Ref,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { computeFloatingBarState, isSameBarFrame, type BarState } from "./floating-scroller-utils";

export { computeFloatingBarState, isSameBarFrame, MIN_VISIBLE_PX, type BarFrame, type BarState } from "./floating-scroller-utils";

export interface FloatingScrollbarProps {
  /** Ref to the horizontal scroll container whose `scrollLeft` this bar mirrors. */
  scrollerRef: RefObject<HTMLElement | null>;
  /**
   * When true (default), portals fixed to the viewport bottom (respecting `--app-bottom-nav`)
   * while the scroller extends below the fold. Set to false to render sticky at the bottom of
   * the enclosing container (useful in embedded frames and docs demos).
   */
  portal?: boolean;
  /** Optional portal target element when `portal` is true. Defaults to `document.body`. */
  portalContainer?: HTMLElement | null;
  className?: string;
}

/**
 * A synced scrollbar pinned to the viewport bottom (or container bottom when `portal={false}`)
 * while a tall wide scroller extends past the fold. Measurements are `rAF`-throttled, reveal
 * and hide use `--kn-dur-fast` / `--kn-ease-out`, and the bar only activates on `(pointer: fine)`
 * outside modal dialogs.
 */
export function FloatingScrollbar({
  scrollerRef,
  portal = true,
  portalContainer,
  className,
}: FloatingScrollbarProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const [barState, setBarState] = useState<BarState>({ frame: null, visible: false });

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || typeof window === "undefined") return;

    const pointerQuery =
      typeof window.matchMedia === "function" ? window.matchMedia("(pointer: fine)") : null;
    let rafId = 0;
    let scheduled = false;

    const measure = () => {
      const finePointer = pointerQuery ? pointerQuery.matches : true;
      const rect = scroller.getBoundingClientRect();
      const next = computeFloatingBarState({
        finePointer,
        scrollWidth: scroller.scrollWidth,
        clientWidth: scroller.clientWidth,
        clientLeft: scroller.clientLeft,
        inDialog: Boolean(scroller.closest("[role='dialog'], [role='alertdialog']")),
        rect: { left: rect.left, top: rect.top, bottom: rect.bottom },
        viewportHeight: window.innerHeight,
        portal,
      });
      setBarState((current) => {
        if (current.visible === next.visible && isSameBarFrame(current.frame, next.frame)) {
          return current;
        }
        return next;
      });
    };

    const scheduleMeasure = () => {
      if (scheduled) return;
      scheduled = true;
      rafId = window.requestAnimationFrame(() => {
        scheduled = false;
        rafId = 0;
        measure();
      });
    };

    const syncBar = () => {
      const bar = barRef.current;
      if (bar && Math.abs(bar.scrollLeft - scroller.scrollLeft) > 0.5) {
        bar.scrollLeft = scroller.scrollLeft;
      }
    };

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleMeasure) : null;
    const observe = () => {
      if (!ro) return;
      ro.disconnect();
      ro.observe(scroller);
      for (const child of Array.from(scroller.children)) ro.observe(child);
    };

    const mo =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(() => {
            observe();
            scheduleMeasure();
          })
        : null;

    observe();
    scheduleMeasure();
    mo?.observe(scroller, { childList: true });
    window.addEventListener("scroll", scheduleMeasure, { capture: true, passive: true });
    window.addEventListener("resize", scheduleMeasure, { passive: true });
    scroller.addEventListener("scroll", syncBar, { passive: true });
    pointerQuery?.addEventListener("change", scheduleMeasure);

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      mo?.disconnect();
      window.removeEventListener("scroll", scheduleMeasure, { capture: true });
      window.removeEventListener("resize", scheduleMeasure);
      scroller.removeEventListener("scroll", syncBar);
      pointerQuery?.removeEventListener("change", scheduleMeasure);
    };
  }, [scrollerRef, portal]);

  const { frame, visible } = barState;
  useLayoutEffect(() => {
    const bar = barRef.current;
    const scroller = scrollerRef.current;
    if (visible && bar && scroller) bar.scrollLeft = scroller.scrollLeft;
  }, [visible, scrollerRef]);

  if (!frame) return null;

  const barNode = (
    <div
      data-slot="floating-scrollbar"
      data-visible={visible ? "true" : "false"}
      data-mode={portal ? "portal" : "inline"}
      aria-hidden="true"
      inert={!visible || undefined}
      className={cn(
        "border-t border-border bg-background/85 backdrop-blur-sm transition-[opacity,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
        portal ? "fixed bottom-[var(--app-bottom-nav,0px)] z-20" : "sticky bottom-0 z-10 w-full",
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-1 opacity-0",
        className,
      )}
      style={portal ? { left: frame.left, width: frame.width } : undefined}
    >
      <div
        ref={barRef}
        tabIndex={-1}
        className="kn-scroll overflow-x-auto overflow-y-hidden"
        onScroll={(event) => {
          const scroller = scrollerRef.current;
          const scrollLeft = event.currentTarget.scrollLeft;
          if (scroller && Math.abs(scroller.scrollLeft - scrollLeft) > 0.5) {
            scroller.scrollLeft = scrollLeft;
          }
        }}
      >
        <div className="h-px" style={{ width: frame.contentWidth }} />
      </div>
    </div>
  );

  if (!portal) return barNode;
  const host = portalContainer ?? (typeof document !== "undefined" ? document.body : null);
  if (!host) return null;
  return createPortal(barNode, host);
}

export interface FloatingScrollerProps extends ComponentPropsWithoutRef<"div"> {
  /** Portals the floating bar fixed to the viewport bottom (default true). Set false for container-bottom sticky mode. */
  portal?: boolean;
  /** Optional portal host element when `portal` is true. */
  portalContainer?: HTMLElement | null;
  /** Extra classes for the floating scrollbar bar wrapper. */
  barClassName?: string;
  ref?: Ref<HTMLDivElement>;
}

/**
 * Horizontal scroll container whose scrollbar stays reachable even when tall wide tables
 * extend past the bottom of the screen. Give the inner content its natural width (`min-w-*`);
 * `FloatingScroller` fills its parent and keeps the synced bottom scrollbar aligned.
 */
export function FloatingScroller({
  className,
  portal = true,
  portalContainer,
  barClassName,
  ref,
  children,
  ...props
}: FloatingScrollerProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const assignRef = (node: HTMLDivElement | null) => {
    scrollerRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref && typeof ref === "object") (ref as { current: HTMLDivElement | null }).current = node;
  };

  return (
    <div data-slot="floating-scroller-root" className="relative min-w-0 w-full">
      <div
        ref={assignRef}
        data-slot="floating-scroller"
        className={cn("kn-scroll relative w-full overflow-x-auto", className)}
        {...props}
      >
        {children}
      </div>
      <FloatingScrollbar
        scrollerRef={scrollerRef}
        portal={portal}
        portalContainer={portalContainer}
        className={barClassName}
      />
    </div>
  );
}
