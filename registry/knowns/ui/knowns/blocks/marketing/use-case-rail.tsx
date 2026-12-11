"use client";
/** @registry name="use-case-rail" type="block" title="Use case rail" description="A scrolling rail of use case chips that drives a screen: each chip shows what the product does in that case. Steps by itself with a progress line on the active chip until the visitor touches it, with a visible Pause button; arrow keys, Home and End move along the rail." */

/**
 * UseCaseRail: chips in one scrolling row (faded at the edges when it overflows) above a panel that `children`
 * draws for the active case. Built for a landing section where one screen (a phone, a window) plays a different
 * story per case.
 *
 * - Tabs: `role="tablist"` with automatic activation. Left and Right move and select, Home and End jump, focus
 *   stays on the chip; the panel is `role="tabpanel"` labelled by its chip. The active chip is kept in view by
 *   scrolling the rail only, never the page.
 * - Autoplay (`autoplay` ms, 0 for none): steps to the next case and loops while the rail is in view and the tab
 *   visible. A hairline under the active chip fills linearly over the step (a bar that follows a clock). The first
 *   press, key or touch inside stops it for good, and a Pause button is shown while it runs (WCAG 2.2.2). Reduced
 *   motion: no autoplay.
 * - Panel swap: the new panel rises 6px and fades in on MOTION.base; the old one goes at once. Nothing on the first
 *   render.
 *
 * Controlled with `value` and `onValueChange` (the id), or uncontrolled from `defaultValue`.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { useLive } from "../../illustrations/use-in-view";
import { MarqueeToggle } from "../../marquee/marquee";
import { railKeyTarget, railScrollLeft } from "./use-case-rail-utils";

export interface UseCase {
  id: string;
  label: string;
  /** A 16px glyph before the label. */
  icon?: ReactNode;
}

export interface UseCaseRailProps {
  items: UseCase[];
  /** Draws the panel for the active case. */
  children: (item: UseCase, index: number) => ReactNode;
  value?: string;
  defaultValue?: string;
  onValueChange?: (id: string) => void;
  /** Ms per case while it plays by itself. Default 5200; 0 for no autoplay. */
  autoplay?: number;
  /** Accessible name of the rail. */
  label?: string;
  /** Chip look: "soft" (default, filled when active) or "outline". */
  variant?: "soft" | "outline";
  /** Centre the chips when they fit (default) or start them at the left. */
  align?: "center" | "start";
  className?: string;
  panelClassName?: string;
}

export function UseCaseRail({ items, children, value, defaultValue, onValueChange, autoplay = 5200, label = "Use cases", variant = "soft", align = "center", className, panelClassName }: UseCaseRailProps) {
  const root = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const [own, setOwn] = useState(defaultValue ?? items[0]?.id ?? "");
  const current = value ?? own;
  const index = Math.max(0, items.findIndex((i) => i.id === current));
  const item = items[index];
  const [touched, setTouched] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const plays = autoplay > 0 && items.length > 1 && !touched;
  const { live, reduced } = useLive(root, !plays || userPaused);
  const [overflow, setOverflow] = useState({ start: false, end: false });
  // The first panel is there from the first render; any other panel rises in.
  const [firstId] = useState(item?.id);

  const select = (next: number) => {
    const target = items[(next + items.length) % items.length];
    if (!target) return;
    if (value === undefined) setOwn(target.id);
    onValueChange?.(target.id);
  };
  const selectRef = useRef(select);
  useEffect(() => {
    selectRef.current = select;
  });

  // Autoplay: one timeout per step, restarted when the case changes.
  useEffect(() => {
    if (!live) return;
    const t = window.setTimeout(() => selectRef.current(index + 1), autoplay);
    return () => window.clearTimeout(t);
  }, [live, index, autoplay]);

  // Keep the active chip in view inside the rail (never scroll the page).
  useEffect(() => {
    const r = rail.current;
    const tab = tabs.current[index];
    if (!r || !tab) return;
    const left = railScrollLeft(r.scrollLeft, r.clientWidth, tab.offsetLeft, tab.offsetWidth);
    if (left !== r.scrollLeft) r.scrollTo({ left, behavior: reduced ? "auto" : "smooth" });
  }, [index, reduced]);

  // Faded edges only where there is more to scroll.
  useEffect(() => {
    const r = rail.current;
    if (!r) return;
    const read = () => setOverflow({ start: r.scrollLeft > 2, end: r.scrollLeft + r.clientWidth < r.scrollWidth - 2 });
    // The ResizeObserver calls `read` once as soon as it observes, so there is no direct call here.
    r.addEventListener("scroll", read, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(read) : null;
    ro?.observe(r);
    return () => {
      r.removeEventListener("scroll", read);
      ro?.disconnect();
    };
  }, []);

  const onKey = (e: KeyboardEvent) => {
    const next = railKeyTarget(e.key, index, items.length);
    if (next === null) return;
    e.preventDefault();
    setTouched(true);
    select(next);
    tabs.current[next]?.focus();
  };

  const mask = overflow.start && overflow.end ? "[mask-image:linear-gradient(to_right,transparent,#000_32px,#000_calc(100%-32px),transparent)]" : overflow.end ? "[mask-image:linear-gradient(to_right,#000_calc(100%-32px),transparent)]" : overflow.start ? "[mask-image:linear-gradient(to_right,transparent,#000_32px)]" : "";

  return (
    <div ref={root} data-slot="use-case-rail" className={cn("flex w-full flex-col gap-6", className)} onPointerDownCapture={() => setTouched(true)}>
      <div className="flex items-center gap-2">
        <div ref={rail} className={cn("min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", mask)}>
          <div role="tablist" aria-label={label} onKeyDown={onKey} className={cn("flex w-max min-w-full gap-2 px-1 py-1", align === "center" && "justify-center")}>
            {items.map((it, i) => {
              const on = i === index;
              return (
                <button
                  key={it.id}
                  ref={(el) => {
                    tabs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`${id}-tab-${it.id}`}
                  aria-selected={on}
                  aria-controls={`${id}-panel`}
                  tabIndex={on ? 0 : -1}
                  onClick={() => {
                    setTouched(true);
                    select(i);
                  }}
                  className={cn(
                    "relative inline-flex h-9 flex-none items-center gap-1.5 overflow-hidden rounded-full px-3.5 text-[14px] font-medium whitespace-nowrap transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) [&_svg]:size-4",
                    variant === "soft" ? (on ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:text-foreground") : on ? "border border-foreground text-foreground" : "border border-transparent text-muted-foreground hover:text-foreground",
                    focusRing,
                  )}
                >
                  {it.icon && <span aria-hidden="true" className="grid place-items-center">{it.icon}</span>}
                  {it.label}
                  {on && plays && !reduced && (
                    <span aria-hidden="true" className="absolute inset-x-3 bottom-1 h-px overflow-hidden rounded-full bg-current/20">
                      <span
                        key={`${it.id}-${live ? "on" : "off"}`}
                        className="block h-full w-full origin-left bg-current/70"
                        style={{ animation: `knucr-fill ${autoplay}ms linear both`, animationPlayState: live ? "running" : "paused" }}
                      />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        {plays && !reduced && <MarqueeToggle playing={!userPaused} onToggle={() => setUserPaused((p) => !p)} label="use cases" className="flex-none" />}
      </div>
      {plays && !reduced && <style>{`@keyframes knucr-fill { from { transform: scaleX(0); } }`}</style>}
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={item ? `${id}-tab-${item.id}` : undefined} className={panelClassName}>
        {item && (
          <Panel key={item.id} enter={item.id !== firstId}>
            {children(item, index)}
          </Panel>
        )}
      </div>
    </div>
  );
}

/** The panel of one case, keyed by it: with `enter` it rises in as it replaces another. */
function Panel({ enter, children }: { enter: boolean; children: ReactNode }) {
  return <div className={cn(enter && "animate-[kn-rise_var(--kn-dur)_var(--kn-ease-out)_both,kn-fade-in_var(--kn-dur)_var(--kn-ease-out)_both] motion-reduce:animate-none")}>{children}</div>;
}
