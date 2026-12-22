"use client";
/** @registry name="bottom-nav" type="ui" title="Bottom Nav" description="Mobile bottom navigation bar with active icon capsule, capped unread badges and virtual keyboard auto-hide." */

import { useEffect, useState, type MouseEventHandler, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { formatBadgeCount, isTextEntryElement, shouldHideBottomNav, type BottomNavPosition } from "./bottom-nav-utils";

export { formatBadgeCount, isTextEntryElement, shouldHideBottomNav, type BottomNavPosition } from "./bottom-nav-utils";

/**
 * Tracks whether a text input, textarea or contentEditable element currently has focus,
 * so fixed mobile bottom navigation can step aside while the virtual keyboard is open.
 */
export function useTextEntryFocus(): boolean {
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const update = () => setEditing(isTextEntryElement(document.activeElement));
    update();
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    return () => {
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
    };
  }, []);

  return editing;
}

export interface BottomNavProps {
  /** Accessible name for the navigation landmark, e.g. "Workspace navigation". */
  label: string;
  /** "fixed" pins to the viewport bottom with safe-area padding; "static" renders inline inside a container or preview frame. Default "fixed". */
  position?: BottomNavPosition;
  /** Hide the bar while a text input has focus so virtual keyboards never collide with it. Defaults to true when position="fixed". */
  hideOnTextFocus?: boolean;
  /** Only display below the `md` breakpoint (`md:hidden`). Default false. */
  mobileOnly?: boolean;
  className?: string;
  children?: ReactNode;
}

/**
 * Mobile bottom navigation bar (3-5 items, 52px touch targets, safe-area inset padding).
 * Pair with `BottomNavItem` children; fixed bars automatically step aside while a text
 * field has focus via `useTextEntryFocus`.
 */
export function BottomNav({
  label,
  position = "fixed",
  hideOnTextFocus,
  mobileOnly = false,
  className,
  children,
}: BottomNavProps) {
  const textEntryFocused = useTextEntryFocus();
  const hidden = shouldHideBottomNav(position, hideOnTextFocus, textEntryFocused);

  return (
    <nav
      aria-label={label}
      data-slot="bottom-nav"
      data-position={position}
      data-hidden={hidden ? "true" : undefined}
      hidden={hidden}
      className={cn(
        "flex w-full gap-0.5 bg-card px-2 pt-1.5 shadow-[0_-1px_0_0_var(--border)]",
        position === "fixed"
          ? "fixed inset-x-0 bottom-0 z-40 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
          : "relative pb-2",
        mobileOnly && "md:hidden",
        className,
      )}
    >
      {children}
    </nav>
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
 * One destination in a `BottomNav`: a 52px touch target with an animated active icon capsule,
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
  const ariaCurrent: "page" | "true" | undefined = current ?? (active ? "page" : undefined);
  const isActive = ariaCurrent !== undefined;
  const shownCount = formatBadgeCount(count);
  const showsCount = shownCount !== null;
  const showsDot = dot && !showsCount;

  const [badgeChange, setBadgeChange] = useState<{ count: string | null; n: number }>({
    count: shownCount,
    n: 0,
  });
  let badgeTurn = badgeChange.n;
  if (badgeChange.count !== shownCount) {
    badgeTurn = badgeChange.n + 1;
    setBadgeChange({ count: shownCount, n: badgeTurn });
  }

  const sharedClass = cn(
    "flex min-h-13 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl text-[12px] leading-4 font-medium outline-none select-none",
    "transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
    focusRing,
    isActive
      ? "text-foreground"
      : "text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground",
    className,
  );

  const inner = (
    <>
      <span
        className={cn(
          "relative grid h-7.5 w-14 place-items-center rounded-full transition-colors duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none [&>svg]:size-5",
          isActive && "text-accent-foreground",
        )}
      >
        <span
          aria-hidden="true"
          data-slot="bottom-nav-capsule"
          className={cn(
            "pointer-events-none absolute inset-0 rounded-full bg-accent transition-[transform,opacity] duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none",
            isActive ? "scale-100 opacity-100" : "scale-x-[0.86] opacity-0",
          )}
        />
        <span aria-hidden="true" className="relative z-10 grid place-items-center [&>svg]:size-5">
          {icon}
        </span>
        {showsCount ? (
          <span
            key={badgeTurn}
            aria-hidden="true"
            data-slot="bottom-nav-badge"
            className={cn(
              "absolute -top-1 right-0.5 z-10 grid h-5 min-w-5 place-items-center rounded-full bg-[color:var(--kn-accent,var(--primary))] px-1.5 text-[11px] leading-none font-semibold text-[color:var(--kn-accent-foreground,var(--primary-foreground))] tabular-nums ring-2 ring-card",
              badgeTurn > 0 && "animate-[kn-pop_var(--kn-dur)_var(--kn-ease-out)_both] motion-reduce:animate-none",
            )}
          >
            {shownCount}
          </span>
        ) : null}
        {showsDot ? (
          <span
            aria-hidden="true"
            data-slot="bottom-nav-dot"
            className="absolute top-0.5 right-3 z-10 size-2.5 rounded-full bg-[color:var(--kn-accent,var(--primary))] ring-2 ring-card"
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
