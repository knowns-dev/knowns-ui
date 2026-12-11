"use client";
/** @registry name="site-header" type="block" title="Site header" description="Sticky site header with a blur and hairline on scroll, links, dropdowns and mega panels in one shared box that springs between items, product cards with thumbnails, a featured card, active indicator, search trigger, theme toggle, account or Sign in, and CTA. Includes a mobile drawer: a modal dialog with accordion groups and scroll lock. Marketing and minimal variants." */

/**
 * SiteHeader: the top bar of a marketing site or app. Brand, primary links, dropdowns and a mega panel
 * (grouped links with icons and descriptions plus a featured card), and on the right a search trigger,
 * a theme toggle, the account (UserMenu) or Sign in, and a call to action.
 *
 * - Sticky: transparent at the top, a blurred background and a hairline once the page scrolls.
 * - The link for the current page gets an indicator and aria-current.
 * - Panels follow the disclosure pattern: buttons with aria-expanded, ← → between top items, ↓ into a
 *   panel, ↑ ↓ through its links, Escape closes and returns focus. Hover opens them on a mouse (80ms intent,
 *   150ms grace, and a safe triangle so a diagonal into the panel never flips to the item it crosses).
 * - All panels share one box. It opens from under its item (fade, 0.9 to 1, a 10px rise on a light spring); moving
 *   to another item it stays open and springs to the new content's place and size while the content crossfades with
 *   a short slide in the direction of travel; it closes with a quick fade to 0.96. Reduced motion: instant.
 * - A mega panel can hold product cards (a thumbnail, a title, one line).
 * - The links take only the room between the brand and the actions. When they do not fit, the wide search field
 *   becomes its icon, then the last links fold under More; with no room for even one link and More, the bar keeps only
 *   the menu button. Measured on every resize.
 * - Below 768px the links move into a drawer: a modal <dialog> (focus stays inside, Escape closes),
 *   groups as accordions, page scroll locked.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { EASE, MOTION, createSpring, prefersReducedMotion, type SpringHandle } from "@/registry/knowns/lib/knowns/motion";
import { useHomeLink } from "@/registry/knowns/lib/knowns/home";
import { Button } from "../../button";
import { Kbd } from "../../kbd";
import { ThemeToggle } from "../../theme-toggle";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../../accordion";
import {
  HOVER_GRACE_MS,
  HOVER_OPEN_MS,
  activeEntry,
  entryKind,
  fitNav,
  panelX,
  towardPanel,
  inPageHash,
  isActiveHref,
  isScrolled,
  lockScroll,
  panelStep,
  stepIndex,
  topNavKey,
  type NavCard,
  type NavEntry,
  type NavFit,
  type NavMegaItem,
} from "./site-utils";

export type { NavCard, NavEntry, NavLink, NavMegaFooter, NavMegaGroup, NavMegaItem } from "./site-utils";

export interface SiteHeaderProps {
  /** Before the brand, e.g. a SidebarTrigger that opens the docs navigation on small screens. */
  leading?: ReactNode;
  /** Logo and name. Wrapped in a link to brandHref. */
  brand: ReactNode;
  brandHref?: string;
  /** Go to an in-place home view instead of following brandHref (an app that switches views), e.g. a docs home. */
  onHome?: () => void;
  /** Accessible name of the brand link when the brand is only a mark. */
  brandLabel?: string;
  nav?: NavEntry[];
  /** Label of the menu that holds the links that do not fit the bar. Default "More". */
  moreLabel?: string;
  /** The current path, for the active indicator and aria-current. */
  currentHref?: string;
  /** Called for every link click inside the header; call e.preventDefault() for client-side routing. */
  onNavigate?: (href: string, e: MouseEvent<HTMLAnchorElement>) => void;
  /** Shows a search button (⌘K hint from 1024px) and a Search row in the drawer. Open your CommandMenu here. */
  search?: { onOpen: () => void; label?: string; shortcut?: string[]; /** false: no button in the bar, only the drawer's Search row (the keyboard shortcut is yours to bind). Default true. */ button?: boolean };
  /** Shows a light/dark toggle: our ThemeToggle, revealing the new theme with a circle from the click. */
  theme?: { value: "light" | "dark"; onChange: (value: "light" | "dark") => void };
  /** Extra content at the foot of the mobile menu, above the buttons (a settings row such as an accent picker). */
  drawerExtra?: ReactNode;
  /** Icon buttons after the theme toggle, in its rhythm: a GitHub link, notifications. Give them the ghost icon Button style so they match the toggle. */
  actions?: ReactNode;
  /** Signed in: your UserMenu (or any avatar button). */
  account?: ReactNode;
  /** Signed out: a Sign in link. Ignored when account is set. */
  signIn?: { label?: string; href?: string; onClick?: () => void };
  /** The call to action on the right. */
  cta?: { label: string; href?: string; onClick?: () => void };
  /**
   * "marketing": 64px, links centred, primary CTA. "minimal": 52px, links next to the brand, quieter. "wave": the
   * marketing bar made to sit over a hero whose background is a Dither Wave: transparent at the top, an opaque
   * background and hairline once the page scrolls (never a see-through bar over dots), and the sliding underline by
   * default. Give the hero's wave clearTop={64} when the bar overlaps it.
   */
  variant?: "marketing" | "minimal" | "wave";
  /** @deprecated The header no longer draws a band of its own; give your hero a Dither Wave background instead. Ignored. */
  wave?: object;
  /** A small chip after the brand, e.g. { label: "New", href: "/changelog" }. */
  badge?: { label: string; href?: string; onClick?: () => void };
  /**
   * How the top links show where you are. "active": a bar under the current page's link. "slide": one bar that
   * slides to the link under the pointer (or focus) and back to the current page when it leaves. Default "slide" for
   * the wave variant, "active" otherwise.
   */
  underline?: "active" | "slide";
  /** Stick to the top. Default true. */
  sticky?: boolean;
  /** Always show the background and hairline, not only once the page scrolls (app and docs layouts). */
  solid?: boolean;
  /** The element that scrolls, when it is not the window (an app shell, a docs preview). */
  scrollRoot?: HTMLElement | null;
  /** Content width. Default "max-w-6xl". */
  containerClassName?: string;
  className?: string;
}

/* ── Small parts ── */

const Chevron = ({ open }: { open?: boolean }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={cn("size-3.5 text-muted-foreground transition-transform ease-(--kn-ease-out) duration-(--kn-dur) motion-reduce:transition-none", open && "rotate-180")}
  >
    <path d="M4.5 6.5 8 10l3.5-3.5" />
  </svg>
);

const SearchIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" className="size-4">
    <circle cx="7.25" cy="7.25" r="4.5" />
    <path d="m10.75 10.75 3 3" />
  </svg>
);

const iconButton = cn(
  "grid size-8 flex-none cursor-pointer place-items-center rounded-[9px] text-muted-foreground transition-colors ease-(--kn-ease-out) duration-(--kn-dur-fast) hover:bg-muted hover:text-foreground pointer-coarse:size-11",
  focusRing,
);

function LinkOrButton({
  href,
  onClick,
  onNavigate,
  className,
  children,
}: {
  href?: string;
  onClick?: () => void;
  onNavigate?: SiteHeaderProps["onNavigate"];
  className?: string;
  children: ReactNode;
}) {
  if (href)
    return (
      <a href={href} className={className} onClick={(e) => (onNavigate?.(href, e), onClick?.())}>
        {children}
      </a>
    );
  return (
    <button type="button" className={className} onClick={onClick}>
      {children}
    </button>
  );
}

function SearchButton({ search, wide }: { search: NonNullable<SiteHeaderProps["search"]>; wide?: boolean }) {
  const keys = search.shortcut ?? ["⌘", "K"];
  const label = search.label ?? "Search";
  if (!wide)
    return (
      <button type="button" aria-label={label} onClick={search.onOpen} className={iconButton}>
        <SearchIcon />
      </button>
    );
  return (
    <button
      type="button"
      onClick={search.onOpen}
      className={cn(
        "inline-flex h-8 w-44 cursor-pointer items-center gap-2 rounded-[9px] bg-card px-2.5 text-[13px] text-muted-foreground shadow-[0_0_0_1px_var(--border)] transition-colors ease-(--kn-ease-out) duration-(--kn-dur-fast) hover:text-foreground",
        focusRing,
      )}
    >
      <SearchIcon />
      <span className="flex-1 text-left">{label}</span>
      <span className="flex gap-0.5" aria-hidden="true">
        {keys.map((k) => (
          <Kbd key={k}>{k}</Kbd>
        ))}
      </span>
    </button>
  );
}

/* ── Panels ── */

/** The count and the badge after a label. The count is muted; the badge is the accent. Both are text, so a screen reader reads "Blocks, 77, New". */
function ItemMeta({ item, className }: { item: NavMegaItem; className?: string }) {
  if (item.count === undefined && !item.badge) return null;
  return (
    <span className={cn("inline-flex flex-none items-center gap-1.5", className)}>
      {item.count !== undefined && <span className="rounded-full bg-muted px-1.5 text-[11.5px] leading-[18px] font-medium text-muted-foreground tabular-nums">{item.count}</span>}
      {item.badge && <span className="rounded-full bg-[color-mix(in_srgb,var(--kn-badge,var(--kn-accent,var(--primary)))_14%,transparent)] px-1.5 text-[11px] leading-[18px] font-medium text-[color-mix(in_srgb,var(--kn-badge,var(--kn-accent,var(--primary)))_85%,var(--foreground))]">{item.badge}</span>}
    </span>
  );
}

function MegaLink({ item, onNavigate, current, onPick, compact }: { item: NavMegaItem; onNavigate?: SiteHeaderProps["onNavigate"]; current?: string; onPick: () => void; /** One line: no description, a smaller icon (the More menu). */ compact?: boolean }) {
  const here = isActiveHref(item.href, current) && isActiveHref(current ?? "", item.href);
  return (
    <a
      href={item.href}
      data-panel-link=""
      aria-current={here ? "page" : undefined}
      target={item.external ? "_blank" : undefined}
      rel={item.external ? "noreferrer" : undefined}
      onClick={(e) => {
        onNavigate?.(item.href, e);
        onPick();
      }}
      className={cn("group/link flex gap-3 rounded-[10px] transition-colors ease-(--kn-ease-out) duration-(--kn-dur-fast) hover:bg-muted", compact ? "items-center px-2.5 py-1.5" : "p-2.5", focusRing, here && "bg-muted/60")}
    >
      {item.icon && (
        <span aria-hidden="true" className={cn("grid flex-none place-items-center bg-card text-muted-foreground shadow-[0_0_0_1px_var(--border)] transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) group-hover/link:text-foreground", compact ? "size-6 rounded-[6px] [&_svg]:size-3.5" : "size-8 rounded-[8px] [&_svg]:size-4")}>
          {item.icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-[13.5px] font-medium text-foreground">
          {item.label}
          <ItemMeta item={item} />
        </span>
        {item.description && !compact && <span className="mt-0.5 block text-[12.5px] leading-snug text-muted-foreground">{item.description}</span>}
      </span>
    </a>
  );
}

/** A product card: a thumbnail (light and dark), a title and one line. The thumbnail box keeps its ratio before the image loads, so the panel measures true. */
function NavCardLink({ card, onNavigate, onPick }: { card: NavCard; onNavigate?: SiteHeaderProps["onNavigate"]; onPick: () => void }) {
  return (
    <a
      href={card.href}
      data-panel-link=""
      target={card.external ? "_blank" : undefined}
      rel={card.external ? "noreferrer" : undefined}
      onClick={(e) => {
        onNavigate?.(card.href, e);
        onPick();
      }}
      className={cn("group/card flex flex-col gap-1.5 rounded-[10px] p-1.5 transition-colors ease-(--kn-ease-out) duration-(--kn-dur-fast) hover:bg-muted", focusRing)}
    >
      <span className="block aspect-[16/10] overflow-hidden rounded-[7px] bg-muted shadow-[0_0_0_1px_var(--border)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */}
        <img src={card.image} alt="" loading="lazy" decoding="async" className={cn("size-full object-cover object-top", card.imageDark && "dark:hidden")} />
        {/* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */}
        {card.imageDark && <img src={card.imageDark} alt="" loading="lazy" decoding="async" className="hidden size-full object-cover object-top dark:block" />}
      </span>
      <span className="px-1 text-[13px] leading-tight font-medium text-foreground">{card.label}</span>
      {card.description && <span className="line-clamp-1 px-1 text-[12px] leading-snug text-muted-foreground">{card.description}</span>}
    </a>
  );
}

/* ── Header ── */

type Morph = { x: SpringHandle; w: SpringHandle; h: SpringHandle; p: SpringHandle; phase: "closed" | "open" | "closing"; closing?: Animation };

/** The shared panel's springs, writing straight to the stage and box elements. */
function createMorph(box: () => HTMLDivElement | null, stage: () => HTMLDivElement | null): Morph {
  return {
    x: createSpring(0, { onUpdate: (v) => void (stage() && (stage()!.style.transform = `translate3d(${v}px,0,0)`)) }),
    w: createSpring(0, { onUpdate: (v) => void (box() && (box()!.style.width = `${v}px`)) }),
    h: createSpring(0, { onUpdate: (v) => void (box() && (box()!.style.height = `${v}px`)) }),
    p: createSpring(0, {
      config: { stiffness: 420, damping: 30 },
      onUpdate: (v) => {
        const b = box();
        if (!b) return;
        b.style.opacity = String(Math.min(1, Math.max(0, v * 1.4)));
        b.style.transform = `translateY(${(10 * (1 - v)).toFixed(2)}px) scale(${(0.9 + 0.1 * v).toFixed(4)})`;
      },
    }),
    phase: "closed",
  };
}

export function SiteHeader({
  leading,
  brand,
  brandHref = "/",
  onHome,
  brandLabel,
  nav = [],
  moreLabel = "More",
  currentHref,
  onNavigate,
  search,
  theme,
  account,
  actions,
  drawerExtra,
  signIn,
  cta,
  variant = "marketing",
  badge,
  underline,
  sticky = true,
  solid = false,
  scrollRoot,
  containerClassName = "max-w-6xl",
  className,
}: SiteHeaderProps) {
  const uid = useId();
  const [open, setOpen] = useState(-1);
  const [drawer, setDrawer] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef<HTMLUListElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  // The brand goes home; on the home page itself, or in a preview frame, it scrolls back to the top instead.
  const home = useHomeLink(brandHref, { scrollRoot, onHome });
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wrapRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const contentRefs = useRef<(HTMLDivElement | null)[]>([]);
  // Fitting. The links take the free space between the brand and the actions and never draw over either. A hidden row
  // measures every entry and the More button; when they do not fit, the wide search field becomes its icon first, then
  // the tail folds under More. Below 768px the drawer holds them all, as before. count Infinity = all shown.
  const [fit, setFit] = useState<NavFit>({ count: Infinity, compactSearch: false });
  const fitNow = useRef<NavFit>(fit);
  const measureRef = useRef<HTMLUListElement>(null);
  const wideProbeRef = useRef<HTMLSpanElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const count = Math.min(fit.count, nav.length);
  const folded = count < nav.length ? nav.slice(count) : [];
  const moreAt = folded.length ? count : -1;
  // Not even one link and More fit: the bar keeps only the menu button, at any width, and the drawer holds the links.
  const collapsed = nav.length > 0 && count === 0;
  const entries: NavEntry[] = folded.length ? [...nav.slice(0, count), { kind: "dropdown", label: moreLabel, items: folded.flatMap(foldedItems) }] : nav;
  const active = activeEntry(entries, currentHref);
  const minimal = variant === "minimal";
  const wave = variant === "wave";
  const slide = (underline ?? (wave ? "slide" : "active")) === "slide";
  const barRef = useRef<HTMLSpanElement>(null);
  // Whether the sliding bar has a place yet: its first placement is instant, then it slides.
  const barPlaced = useRef(false);

  useLayoutEffect(() => {
    const navEl = wrapRef.current;
    const row = measureRef.current;
    if (!navEl || !row) return;
    const refit = () => {
      const room = navEl.clientWidth;
      // Hidden below 768px: the drawer holds the links.
      if (!room) return;
      const cells = [...row.children] as HTMLElement[];
      const widths = cells.slice(0, nav.length).map((c) => c.getBoundingClientRect().width);
      const more = cells[nav.length]?.getBoundingClientRect().width ?? 0;
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      const probe = wideProbeRef.current;
      // The wide field (w-44) against its icon button (size-8, size-11 on touch).
      const shrink = probe && getComputedStyle(probe).display !== "none" ? 176 - (window.matchMedia?.("(pointer: coarse)").matches ? 44 : 32) : 0;
      const prev = fitNow.current;
      // While collapsed the menu button stands in the bar; uncollapsing gives its room back to the links.
      const menu = menuRef.current;
      const menuRoom = prev.count === 0 && menu ? menu.getBoundingClientRect().width + (parseFloat(getComputedStyle(menu.parentElement!).columnGap) || 0) : 0;
      const next = fitNav({ widths, gap, avail: room + menuRoom - (prev.compactSearch ? shrink : 0), more, searchShrink: shrink });
      if (next.count === prev.count && next.compactSearch === prev.compactSearch) return;
      fitNow.current = next;
      setFit(next);
      // The items moved: an open panel would point at another entry.
      setOpen(-1);
    };
    refit();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(refit);
    ro.observe(navEl);
    ro.observe(row);
    return () => ro.disconnect();
  }, [nav, moreLabel, search]);

  // Sticky look: blurred background + hairline once scrolled.
  useEffect(() => {
    if (!sticky) return;
    const target: HTMLElement | Window = scrollRoot ?? window;
    const read = () => setScrolled(isScrolled(scrollRoot ? scrollRoot.scrollTop : window.scrollY));
    read();
    target.addEventListener("scroll", read, { passive: true });
    return () => target.removeEventListener("scroll", read);
  }, [sticky, scrollRoot]);

  // In-page links: a click on any link to an id on this page (the header's, a footer's, a CTA's) scrolls there smoothly
  // instead of jumping, updates the address without a jump, and moves focus to the target. The sticky header's height
  // is kept clear with scroll-padding-top on the scroller, so a title never lands under it (a page loaded with a hash
  // too). Reduced motion: an instant scroll. A click a component already handled (defaultPrevented), a modified click
  // or a link to a missing id is left alone.
  useEffect(() => {
    const scroller = scrollRoot ?? document.documentElement;
    const header = headerRef.current;
    // The padding this header set, so cleanup clears only its own value.
    const mine = { pad: "" };
    const pad = () => {
      if (!sticky || !header) return;
      mine.pad = `${header.offsetHeight}px`;
      scroller.style.setProperty("scroll-padding-top", mine.pad);
    };
    pad();
    const ro = typeof ResizeObserver !== "undefined" && header ? new ResizeObserver(pad) : null;
    if (ro && header) ro.observe(header);
    const onClick = (e: globalThis.MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (!link || (link as HTMLAnchorElement).target === "_blank") return;
      const id = inPageHash(link.getAttribute("href") ?? "", window.location);
      const el = id ? document.getElementById(id) : null;
      if (!id || !el) return;
      e.preventDefault();
      // After this frame, so a mobile drawer the click closed has released the page scroll first.
      requestAnimationFrame(() => el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" }));
      if (window.location.hash !== `#${id}`) history.pushState(null, "", `#${encodeURIComponent(id)}`);
      if (!el.hasAttribute("tabindex") && !/^(a|button|input|select|textarea)$/i.test(el.tagName)) el.setAttribute("tabindex", "-1");
      el.focus({ preventScroll: true });
    };
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      ro?.disconnect();
      if (mine.pad && scroller.style.scrollPaddingTop === mine.pad) scroller.style.removeProperty("scroll-padding-top");
    };
  }, [sticky, scrollRoot]);

  // Close an open panel on an outside press.
  useEffect(() => {
    if (open < 0) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(-1);
    };
    // A panel opened by hover has no focus inside the header, so its own key handlers never see Escape. Close it here
    // and leave focus where it is; with focus inside, onTopKey and onPanelKey close it and return focus.
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || wrapRef.current?.contains(document.activeElement)) return;
      clearTimeout(hoverTimer.current);
      setOpen(-1);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  // The shared panel's motion. Three glide springs move its box (x, width, height); a lightly damped one plays the
  // first open (0 to 1: opacity, scale from 0.9, 10px rise, from the top centre of the trigger). Width and height
  // move only on this one absolutely placed panel, so nothing on the page reflows. Styles are written straight to the
  // elements, never through React state.
  // Created once on the client, before the layout effect below first drives it.
  const morph = useRef<Morph | null>(null);
  useLayoutEffect(() => {
    if (!morph.current) morph.current = createMorph(() => boxRef.current, () => stageRef.current);
  }, []);
  const tops = useCallback(() => [...(navRef.current?.querySelectorAll<HTMLElement>("[data-top]") ?? [])], []);
  const focusTop = useCallback((i: number) => tops()[i]?.focus(), [tops]);
  useEffect(() => () => {
    const m = morph.current;
    if (m) for (const s of [m.x, m.w, m.h, m.p]) s.stop();
  }, []);

  useLayoutEffect(() => {
    const m = morph.current;
    const stage = stageRef.current;
    const box = boxRef.current;
    if (!m || !stage || !box) return;
    if (open < 0) {
      if (m.phase !== "open") return;
      // Close: a quick fade, down to 0.96 and 4px lower, then hidden.
      m.phase = "closing";
      m.p.stop();
      const done = () => {
        if (m.phase !== "closing") return;
        m.phase = "closed";
        m.closing?.cancel();
        m.closing = undefined;
        stage.classList.add("invisible");
      };
      if (prefersReducedMotion() || typeof box.animate !== "function") return done();
      m.closing = box.animate([{ opacity: box.style.opacity || "1", transform: box.style.transform || "none" }, { opacity: 0, transform: "translateY(4px) scale(0.96)" }], { duration: MOTION.fast, easing: EASE.out, fill: "forwards" });
      m.closing.onfinish = done;
      m.closing.finished?.catch(() => {});
      return;
    }
    const content = contentRefs.current[open];
    const trigger = tops()[open];
    const container = (stage.offsetParent ?? stage.parentElement) as HTMLElement | null;
    const entry = entries[open];
    if (!content || !trigger || !container || !entry) return;
    const cr = container.getBoundingClientRect();
    const tr = trigger.getBoundingClientRect();
    // The box draws a 1px border around the content (border-box), so it is 2px larger than what it holds.
    const w = content.offsetWidth + 2;
    const h = content.offsetHeight + 2;
    const x = panelX({ kind: entry.kind === "mega" ? "mega" : "dropdown", triggerLeft: tr.left - cr.left, width: w, container: cr.width });
    stage.style.top = `${tr.bottom - cr.top}px`;
    if (m.phase === "open") {
      // Switch: same panel, the box springs to the new content; the content slides in from the side it comes from.
      delete box.dataset.first;
      m.x.set(x);
      m.w.set(w);
      m.h.set(h);
      return;
    }
    // First open (or reopening while it closes): place the box at once, then grow it in from under the trigger.
    m.closing?.cancel();
    m.closing = undefined;
    m.phase = "open";
    box.dataset.first = "";
    m.x.jump(x);
    m.w.jump(w);
    m.h.jump(h);
    box.style.transformOrigin = `${Math.round(tr.left + tr.width / 2 - cr.left - x)}px 0`;
    stage.classList.remove("invisible");
    m.p.jump(0);
    m.p.set(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the open panel changes; nav and the helpers are read fresh then
  }, [open]);

  const panelLinks = (i: number) => [...(wrapRef.current?.querySelectorAll<HTMLElement>(`[data-panel="${i}"] [data-panel-link]`) ?? [])];

  const close = useCallback((focusBack?: number) => {
    setOpen(-1);
    if (focusBack !== undefined && focusBack >= 0) requestAnimationFrame(() => focusTop(focusBack));
  }, [focusTop]);

  const onTopKey = (i: number, hasPanel: boolean) => (e: KeyboardEvent<HTMLElement>) => {
    const k = topNavKey(e.key);
    if (!k) return;
    const n = entries.length;
    if (k === "next" || k === "prev") {
      e.preventDefault();
      const j = stepIndex(i, n, k === "next" ? 1 : -1);
      if (open >= 0) {
        const target = entries[j];
        setOpen(target && entryKind(target) === "link" ? -1 : j);
      }
      focusTop(j);
    } else if (k === "first" || k === "last") {
      e.preventDefault();
      focusTop(k === "first" ? 0 : n - 1);
    } else if (k === "open" && hasPanel) {
      e.preventDefault();
      setOpen(i);
      requestAnimationFrame(() => panelLinks(i)[0]?.focus());
    } else if (k === "close" && open >= 0) {
      e.preventDefault();
      close(i);
    }
  };

  const onPanelKey = (i: number) => (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close(i);
      return;
    }
    const links = panelLinks(i);
    const at = links.indexOf(document.activeElement as HTMLElement);
    const next = panelStep(at, links.length, e.key);
    if (next === null) return;
    e.preventDefault();
    if (next < 0) focusTop(i);
    else links[next]?.focus();
  };

  // Hover intent on a mouse. Resting on an item opens its panel after a short pause; once open, moving to another item
  // switches at once, unless the pointer is on its way into the panel (the safe triangle), so a diagonal toward a link
  // never flips to the item it crosses. Leaving the bar and the panel closes after a grace.
  const pointer = useRef<{ prev: { x: number; y: number } | null; cur: { x: number; y: number } | null; want: number | null }>({ prev: null, cur: null, want: null });
  const track = (e: ReactPointerEvent) => {
    if (e.pointerType !== "mouse") return;
    pointer.current.prev = pointer.current.cur;
    pointer.current.cur = { x: e.clientX, y: e.clientY };
  };
  const heading = () => {
    const { prev, cur } = pointer.current;
    const r = boxRef.current?.getBoundingClientRect();
    return !!(prev && cur && r && open >= 0 && towardPanel(prev, cur, r));
  };
  const hover = (i: number) => (e: ReactPointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(hoverTimer.current);
    pointer.current.want = i;
    if (open < 0) {
      if (i >= 0) hoverTimer.current = setTimeout(() => setOpen(i), HOVER_OPEN_MS);
      return;
    }
    if (i === open) return;
    // On its way into the panel: wait; a still pointer or a turn away switches (see recheck).
    if (heading()) hoverTimer.current = setTimeout(() => pointer.current.want === i && setOpen(i), HOVER_GRACE_MS);
    else setOpen(i);
  };
  const recheck = (i: number) => (e: ReactPointerEvent) => {
    if (e.pointerType !== "mouse" || open < 0 || i === open || pointer.current.want !== i) return;
    if (!heading()) {
      clearTimeout(hoverTimer.current);
      setOpen(i);
    }
  };
  const leave = (e: ReactPointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(hoverTimer.current);
    pointer.current.want = null;
    hoverTimer.current = setTimeout(() => setOpen(-1), HOVER_GRACE_MS);
  };

  // The sliding bar: one span under the links, moved with transform only (a 100px bar scaled to the link's width).
  // It slides from link to link; the first time it shows it is put in place at once and only fades in.
  const moveBar = (target: Element | null | undefined) => {
    const bar = barRef.current;
    const list = navRef.current;
    if (!bar || !list) return;
    if (!(target instanceof HTMLElement)) {
      bar.style.opacity = "0";
      return;
    }
    const x = target.offsetLeft + 12;
    const w = Math.max(8, target.offsetWidth - 24);
    if (!barPlaced.current) {
      bar.style.transition = "none";
      bar.style.transform = `translate3d(${x}px,0,0) scaleX(${w / 100})`;
      void bar.offsetWidth;
      bar.style.transition = "";
      barPlaced.current = true;
    }
    bar.style.transform = `translate3d(${x}px,0,0) scaleX(${w / 100})`;
    bar.style.opacity = "1";
  };
  const topAt = (i: number) => navRef.current?.querySelectorAll("[data-top]")[i];
  const barHome = () => moveBar(active >= 0 ? topAt(active) : null);
  useLayoutEffect(() => {
    if (slide) barHome();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-placed when the current page or the links change
  }, [slide, active, nav.length, count]);

  const topClass = (on: boolean, isActive: boolean) =>
    cn(
      "relative inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] px-3 text-[13.5px] whitespace-nowrap transition-colors ease-(--kn-ease-out) duration-(--kn-dur-fast)",
      on || isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
      on && "bg-muted",
      focusRing,
    );

  const indicator = (isActive: boolean) => slide ? null : (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-x-3 rounded-full bg-foreground transition-[opacity,transform] ease-(--kn-ease-out) duration-(--kn-dur) motion-reduce:transition-none",
        minimal ? "-bottom-[9px] h-0.5" : "-bottom-[15px] h-0.5",
        isActive ? "scale-x-100 opacity-100" : "scale-x-50 opacity-0",
      )}
    />
  );

  // Rhythm: 8px between the icon buttons (search, theme), 12px around the account and before the CTA. Hidden
  // children (e.g. a CTA a paid user doesn't see) take no gap with them, so there is never a hole.
  const right = (
    <div className="flex flex-none items-center gap-0.5 sm:gap-2">
      {search && search.button !== false && (
        <>
          {/* Shows from 1024px, where the wide field would: the fit reads it to know whether shrinking search frees room. */}
          <span ref={wideProbeRef} aria-hidden="true" className="pointer-events-none absolute hidden size-0 lg:block" />
          {!fit.compactSearch && (
            <span className="hidden lg:inline-flex">
              <SearchButton search={search} wide />
            </span>
          )}
          <span className={fit.compactSearch ? undefined : "lg:hidden"}>
            <SearchButton search={search} />
          </span>
        </>
      )}
      {theme && (
        <ThemeToggle theme={theme.value} onThemeChange={(t) => theme.onChange(t === "dark" ? "dark" : "light")} size="md" className="pointer-coarse:min-h-11 pointer-coarse:min-w-11" />
      )}
      {actions}
      {account ? (
        <span className="flex items-center gap-3 sm:ml-1">{account}</span>
      ) : (
        signIn && (
          <LinkOrButton
            href={signIn.href}
            onClick={signIn.onClick}
            onNavigate={onNavigate}
            className={cn("hidden h-8 cursor-pointer items-center rounded-[9px] px-3 text-[13.5px] text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground sm:inline-flex", focusRing)}
          >
            {signIn.label ?? "Sign in"}
          </LinkOrButton>
        )
      )}
      {cta && (
        <span className="hidden sm:ml-1 sm:inline-flex">
          {cta.href ? (
            <a href={cta.href} onClick={(e) => (onNavigate?.(cta.href!, e), cta.onClick?.())} className={cn(buttonLook(minimal ? "secondary" : "primary"))}>
              {cta.label}
            </a>
          ) : (
            <Button size="sm" variant={minimal ? "secondary" : "primary"} onClick={cta.onClick}>
              {cta.label}
            </Button>
          )}
        </span>
      )}
      {nav.length > 0 && (
        <button
          ref={menuRef}
          type="button"
          aria-label="Open menu"
          aria-haspopup="dialog"
          aria-expanded={drawer}
          aria-controls={`${uid}-drawer`}
          onClick={() => setDrawer(true)}
          className={cn(iconButton, !collapsed && "md:hidden")}
        >
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" className="size-4">
            <path d="M2.75 5h10.5M2.75 8h10.5M2.75 11h10.5" />
          </svg>
        </button>
      )}
    </div>
  );

  return (
    <header
      ref={headerRef}
      data-slot="site-header"
      data-scrolled={scrolled || undefined}
      className={cn(
        "z-40 w-full transition-[background-color,box-shadow,backdrop-filter] duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none",
        sticky && "sticky top-0",
        scrolled || !sticky || solid
          ? // Over a wave-backed hero the bar is opaque, so dots never show behind the logo, links or CTA.
            wave
            ? "bg-background shadow-[0_1px_0_var(--border)]"
            : "bg-[color-mix(in_srgb,var(--background)_78%,transparent)] shadow-[0_1px_0_var(--border)] backdrop-blur-md backdrop-saturate-150"
          : "bg-transparent shadow-[0_1px_0_transparent]",
        className,
      )}
    >
      <div className={cn("relative mx-auto flex w-full items-center gap-2 px-4 sm:gap-4 sm:px-6", minimal ? "h-[52px]" : "h-16", containerClassName)}>
        {leading}
        <a
          href={brandHref}
          aria-label={brandLabel ? `${brandLabel} home` : undefined}
          onClick={(e) => (onNavigate?.(brandHref, e), home(e))}
          className={cn("flex flex-none items-center gap-2 rounded-[8px] text-[15px] font-semibold tracking-tight", focusRing)}
        >
          {brand}
        </a>
        {badge && <HeaderBadge badge={badge} onNavigate={onNavigate} />}

        {nav.length > 0 && (
          <nav
            ref={wrapRef}
            aria-label="Main"
            onPointerLeave={(e) => {
              leave(e);
              if (slide) barHome();
            }}
            onPointerMove={track}
            onFocus={(e) => {
              if (slide && e.target instanceof HTMLElement && e.target.hasAttribute("data-top")) moveBar(e.target);
            }}
            onBlur={(e) => {
              if (e.currentTarget.contains(e.relatedTarget as Node)) return;
              setOpen(-1);
              if (slide) barHome();
            }}
            className={cn("hidden min-w-0 flex-1 md:flex", minimal ? "ml-2 justify-start" : "justify-center")}
          >
            {/* The measuring row: every entry and the More button at their own width, never seen or reached. */}
            <ul ref={measureRef} aria-hidden="true" inert className="pointer-events-none invisible absolute top-0 left-0 flex w-max items-center gap-0.5">
              {nav.map((entry, i) => (
                <li key={i}>
                  <span className={topClass(false, false)}>
                    {entry.label}
                    {entryKind(entry) !== "link" && <Chevron />}
                  </span>
                </li>
              ))}
              <li>
                <span className={topClass(false, false)}>
                  {moreLabel}
                  <Chevron />
                </span>
              </li>
            </ul>
            <ul ref={navRef} className={cn("relative flex items-center gap-0.5", collapsed && "hidden")}>
              {slide && (
                <span
                  ref={barRef}
                  aria-hidden="true"
                  data-slot="site-header-bar"
                  className={cn("pointer-events-none absolute left-0 h-0.5 w-[100px]", minimal ? "-bottom-[9px]" : "-bottom-[15px]", " origin-left rounded-full bg-foreground opacity-0 transition-[opacity,transform] duration-(--kn-dur) ease-(--kn-ease-inout) motion-reduce:transition-none")}
                />
              )}
              {entries.map((entry, i) => {
                const isActive = i === active;
                if (entry.kind !== "dropdown" && entry.kind !== "mega") {
                  const here = isActiveHref(entry.href, currentHref) && entry.href === currentHref;
                  return (
                    <li key={entry.label} onPointerEnter={(e) => {
                        if (open >= 0) hover(-1)(e);
                        if (slide) moveBar(e.currentTarget.firstElementChild);
                      }} onPointerMove={recheck(-1)}>
                      <a
                        href={entry.href}
                        data-top=""
                        aria-current={here ? "page" : undefined}
                        target={entry.external ? "_blank" : undefined}
                        rel={entry.external ? "noreferrer" : undefined}
                        onKeyDown={onTopKey(i, false)}
                        onClick={(e) => onNavigate?.(entry.href, e)}
                        className={topClass(false, isActive)}
                      >
                        {entry.label}
                        {indicator(isActive)}
                      </a>
                    </li>
                  );
                }
                const on = open === i;
                const panelId = `${uid}-panel-${i}`;
                return (
                  <li key={i === moreAt ? "__kn-more" : entry.label} onPointerEnter={(e) => {
                      hover(i)(e);
                      if (slide) moveBar(e.currentTarget.firstElementChild);
                    }} onPointerMove={recheck(i)}>
                    <button
                      type="button"
                      data-top=""
                      aria-expanded={on}
                      aria-controls={panelId}
                      onClick={() => setOpen(on ? -1 : i)}
                      onKeyDown={onTopKey(i, true)}
                      className={topClass(on, isActive)}
                    >
                      {entry.label}
                      <Chevron open={on} />
                      {indicator(isActive)}
                    </button>
                  </li>
                );
              })}
            </ul>
            {/* One panel for every dropdown and mega item. It opens from under its trigger and, moving to another item,
                stays open: its box springs to the new content's size and place while the content crossfades with a short
                slide in the direction of travel. Each item's content keeps its own id for aria-controls. */}
            <div
              ref={stageRef}
              data-slot="site-header-panel"
              onPointerEnter={() => clearTimeout(hoverTimer.current)}
              className="invisible absolute top-0 left-0 z-50 pt-3"
            >
              <div ref={boxRef} className="group/box relative overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-[0_18px_48px_-16px_rgb(0_0_0/0.28)]">
                {entries.map((entry, i) => {
                  if (entry.kind !== "dropdown" && entry.kind !== "mega") return null;
                  const on = open === i;
                  return (
                    <div
                      key={i === moreAt ? "__kn-more" : entry.label}
                      ref={(el) => void (contentRefs.current[i] = el)}
                      id={`${uid}-panel-${i}`}
                      data-panel={i}
                      data-pos={on ? "on" : open >= 0 && i > open ? "after" : "before"}
                      inert={!on}
                      onKeyDown={onPanelKey(i)}
                      className={cn(
                        "absolute top-0 left-0 p-2 transition-[opacity,translate] duration-(--kn-dur-fast) ease-(--kn-ease-out) group-data-[first]/box:transition-none motion-reduce:transition-none",
                        "data-[pos=after]:pointer-events-none data-[pos=after]:translate-x-2.5 data-[pos=after]:opacity-0 data-[pos=before]:pointer-events-none data-[pos=before]:-translate-x-2.5 data-[pos=before]:opacity-0",
                        i === moreAt ? "w-64" : entry.kind === "mega" ? (entry.groups.length ? "w-[min(760px,calc(100vw-4rem))]" : "w-[min(600px,calc(100vw-4rem))]") : "w-72",
                      )}
                    >

                        {i === moreAt ? (
                          <MoreList entries={folded} onNavigate={onNavigate} current={currentHref} onPick={() => setOpen(-1)} />
                        ) : entry.kind === "mega" ? (
                          <>
                            {entry.groups.length > 0 && (
                            <div className={cn("grid gap-2", entry.featured ? "grid-cols-[1fr_240px]" : "grid-cols-1")}>
                            <div className={cn("grid gap-x-2 gap-y-3", entry.groups.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
                              {entry.groups.map((g) => (
                                <div key={g.title}>
                                  <p className="px-2.5 pb-1 pt-1.5 text-[11.5px] font-medium tracking-wide text-muted-foreground uppercase">{g.title}</p>
                                  <ul>
                                    {g.items.map((item) => (
                                      <li key={item.href + item.label}>
                                        <MegaLink item={item} onNavigate={onNavigate} current={currentHref} onPick={() => setOpen(-1)} />
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ))}
                            </div>
                            {entry.featured && <div className="min-w-0 rounded-[12px] bg-muted/50 p-1">{entry.featured}</div>}
                          </div>
                            )}
                            {entry.cards && entry.cards.length > 0 && (
                              <ul className={cn("grid gap-1", entry.groups.length > 0 ? "mt-2 grid-cols-4 border-t pt-2" : "grid-cols-3")}>
                                {entry.cards.map((card) => (
                                  <li key={card.href}>
                                    <NavCardLink card={card} onNavigate={onNavigate} onPick={() => setOpen(-1)} />
                                  </li>
                                ))}
                              </ul>
                            )}
                            {entry.footer && (
                          <div className="mt-2 flex items-center justify-between gap-3 border-t px-2.5 pt-2 pb-0.5 text-[12.5px] text-muted-foreground">
                            <span className="min-w-0">{entry.footer.text}</span>
                            {entry.footer.link && (
                              <a
                                href={entry.footer.link.href}
                                data-panel-link=""
                                target={entry.footer.link.external ? "_blank" : undefined}
                                rel={entry.footer.link.external ? "noreferrer" : undefined}
                                onClick={(e) => {
                                  onNavigate?.(entry.footer!.link!.href, e);
                                  setOpen(-1);
                                }}
                                className={cn("flex-none rounded-[6px] px-1 font-medium text-foreground underline-offset-4 transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:underline", focusRing)}
                              >
                                {entry.footer.link.label} <span aria-hidden="true">→</span>
                              </a>
                            )}
                          </div>)}
                          </>
                        ) : (
                          <ul>
                            {entry.items.map((item) => (
                              <li key={item.href + item.label}>
                                <MegaLink item={item} onNavigate={onNavigate} current={currentHref} onPick={() => setOpen(-1)} />
                              </li>
                            ))}
                          </ul>
                        )}
                    </div>
                  );
                })}
              </div>
            </div>
          </nav>
        )}

        <div className={cn(minimal || nav.length === 0 ? "ml-auto" : "ml-auto md:ml-0")}>{right}</div>
      </div>

      {nav.length > 0 && (
        <SiteDrawer
          id={`${uid}-drawer`}
          open={drawer}
          onClose={() => setDrawer(false)}
          wide={collapsed}
          brand={brand}
          nav={nav}
          currentHref={currentHref}
          onNavigate={onNavigate}
          search={search}
          signIn={account ? undefined : signIn}
          extra={drawerExtra}
          cta={cta}
        />
      )}
    </header>
  );
}

/** A folded entry's links, for the More menu and its active matching: a link is itself, a group its items and cards. */
function foldedItems(entry: NavEntry): NavMegaItem[] {
  if (entry.kind === "dropdown") return entry.items;
  if (entry.kind === "mega") return [...entry.groups.flatMap((g) => g.items), ...(entry.cards ?? []).map(({ label, href, description, external }) => ({ label, href, description, external }))];
  return [{ label: entry.label, href: entry.href, external: entry.external }];
}

/** The More menu: the entries that did not fit, in their order. A link is a row; a dropdown or mega is a titled group of one-line rows. */
function MoreList({ entries, onNavigate, current, onPick }: { entries: NavEntry[]; onNavigate?: SiteHeaderProps["onNavigate"]; current?: string; onPick: () => void }) {
  return (
    <ul>
      {entries.map((entry, i) =>
        entryKind(entry) === "link" ? (
          <li key={i} className={cn(i > 0 && entryKind(entries[i - 1]!) !== "link" && "mt-1 border-t pt-1")}>
            <MegaLink compact item={foldedItems(entry)[0]!} onNavigate={onNavigate} current={current} onPick={onPick} />
          </li>
        ) : (
          <li key={i} className={cn(i > 0 && "mt-1 border-t pt-1")}>
            <p className="px-2.5 pt-1.5 pb-1 text-[11.5px] font-medium tracking-wide text-muted-foreground uppercase">{entry.label}</p>
            <ul>
              {foldedItems(entry).map((item) => (
                <li key={item.href + item.label}>
                  <MegaLink compact item={item} onNavigate={onNavigate} current={current} onPick={onPick} />
                </li>
              ))}
            </ul>
          </li>
        ),
      )}
    </ul>
  );
}

function buttonLook(variant: "primary" | "secondary") {
  return cn(
    "inline-flex h-7 items-center rounded-[8px] px-3 text-[12.5px] font-medium whitespace-nowrap transition-[background-color,box-shadow,transform] ease-(--kn-ease-out) duration-(--kn-dur-fast) active:scale-[.97] motion-reduce:transform-none pointer-coarse:h-9",
    variant === "primary" ? "bg-primary text-primary-foreground hover:bg-primary/90" : "bg-card text-foreground shadow-[0_0_0_1px_var(--border)] hover:bg-muted",
    focusRing,
  );
}

/* ── Mobile drawer ── */

export interface SiteDrawerProps {
  id?: string;
  open: boolean;
  onClose: () => void;
  brand: ReactNode;
  nav: NavEntry[];
  currentHref?: string;
  onNavigate?: SiteHeaderProps["onNavigate"];
  search?: SiteHeaderProps["search"];
  signIn?: SiteHeaderProps["signIn"];
  cta?: SiteHeaderProps["cta"];
  extra?: ReactNode;
  /** The bar has no room for its links at any width (SiteHeader collapsed), so growing past 768px keeps the drawer open. */
  wide?: boolean;
}

/** The small-screen menu: a modal side sheet on <dialog>, links grouped in accordions. */
export function SiteDrawer({ id, open, onClose, brand, nav, currentHref, onNavigate, search, signIn, cta, extra, wide }: SiteDrawerProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      d.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const unlock = lockScroll();
    // Growing past the breakpoint (rotation, resize) closes the drawer.
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = () => mq.matches && !wide && onClose();
    mq.addEventListener("change", onChange);
    return () => {
      unlock();
      mq.removeEventListener("change", onChange);
    };
  }, [open, onClose, wide]);

  const pick = (href: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    onNavigate?.(href, e);
    onClose();
  };
  const activeIdx = activeEntry(nav, currentHref);
  const linkClass = (on: boolean) =>
    cn("flex min-h-11 items-center rounded-[10px] px-3 text-[15px] transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted", on ? "font-medium text-foreground" : "text-foreground/85", focusRing);

  return (
    <dialog
      ref={ref}
      id={id}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={cn(
        "fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-[min(360px,100vw)] max-w-none border-l bg-background p-0 text-foreground",
        "backdrop:bg-black/40 backdrop:backdrop-blur-[2px]",
        "transition-[translate,overlay,display] transition-discrete duration-(--kn-dur-slow) ease-(--kn-ease-out) starting:open:translate-x-full not-open:translate-x-full not-open:duration-[calc(var(--kn-dur-slow)*.67)] motion-reduce:transition-none",
      )}
    >
      <div className="flex h-full flex-col">
        <div className="flex h-16 flex-none items-center justify-between border-b px-4">
          <span className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">{brand}</span>
          <h2 id={titleId} className="sr-only">
            Menu
          </h2>
          <button type="button" data-autofocus="" aria-label="Close menu" onClick={onClose} className={iconButton}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" className="size-4">
              <path d="m4 4 8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>

        <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-3">
          {search && (
            <button
              type="button"
              onClick={() => {
                onClose();
                search.onOpen();
              }}
              className={cn("mb-3 flex h-10 w-full items-center gap-2 rounded-[10px] bg-card px-3 text-[14px] text-muted-foreground shadow-[0_0_0_1px_var(--border)]", focusRing)}
            >
              <SearchIcon />
              {search.label ?? "Search"}
            </button>
          )}
          <Accordion type="multiple" defaultValue={activeIdx >= 0 ? [String(activeIdx)] : []}>
            {nav.map((entry, i) => {
              if (entry.kind !== "dropdown" && entry.kind !== "mega") {
                const here = entry.href === currentHref;
                return (
                  <a key={entry.label} href={entry.href} aria-current={here ? "page" : undefined} onClick={pick(entry.href)} className={linkClass(i === activeIdx)}>
                    {entry.label}
                  </a>
                );
              }
              // Cards read as plain items in the drawer: a title and its line.
              const cardGroup = entry.kind === "mega" && entry.cards?.length ? [{ title: entry.groups.length ? "Featured" : entry.label, items: entry.cards.map(({ label, href, description, external }): NavMegaItem => ({ label, href, description, external })) }] : [];
              if (entry.kind === "mega" && entry.drawer === "flat") {
                return (
                  <section key={entry.label} aria-label={entry.label} className="py-1">
                    <p className="px-3 pt-2 pb-1 text-[12px] font-medium tracking-wide text-muted-foreground uppercase">{entry.label}</p>
                    {[...entry.groups, ...cardGroup].map((g) => (
                      <div key={g.title} role="group" aria-label={g.title} className="pb-1">
                        <p className="px-3 pt-1.5 pb-0.5 text-[12.5px] text-muted-foreground">{g.title}</p>
                        <ul>
                          {g.items.map((item) => {
                            const here = item.href === currentHref;
                            return (
                              <li key={item.href + item.label}>
                                <a href={item.href} aria-current={here ? "page" : undefined} onClick={pick(item.href)} className={cn("flex min-h-12 items-center gap-3 rounded-[10px] px-3 text-[15px] transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted", here ? "font-medium text-foreground" : "text-foreground/85", focusRing)}>
                                  {item.icon && (
                                    <span aria-hidden="true" className="grid size-7 flex-none place-items-center rounded-[8px] bg-card text-muted-foreground shadow-[0_0_0_1px_var(--border)] [&_svg]:size-4">
                                      {item.icon}
                                    </span>
                                  )}
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate">{item.label}</span>
                                    {item.description && <span className="block truncate text-[12.5px] leading-snug text-muted-foreground">{item.description}</span>}
                                  </span>
                                  <ItemMeta item={item} />
                                </a>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                    {entry.footer?.link && (
                      <p className="flex items-center justify-between gap-3 px-3 pt-1 text-[13px] text-muted-foreground">
                        <span className="min-w-0">{entry.footer.text}</span>
                        <a href={entry.footer.link.href} onClick={pick(entry.footer.link.href)} className={cn("flex min-h-9 flex-none items-center rounded-[8px] px-1 font-medium text-foreground", focusRing)}>
                          {entry.footer.link.label} <span aria-hidden="true">&nbsp;→</span>
                        </a>
                      </p>
                    )}
                  </section>
                );
              }
              const items = entry.kind === "mega" ? [...entry.groups, ...cardGroup].flatMap((g) => g.items) : entry.items;
              return (
                <AccordionItem key={entry.label} value={String(i)} className="border-b-0">
                  <AccordionTrigger className="min-h-11 rounded-[10px] px-3 py-0 text-[15px] font-normal hover:bg-muted">{entry.label}</AccordionTrigger>
                  <AccordionContent className="pb-2 text-[14px]">
                    <ul className="ml-3 border-l pl-2">
                      {items.map((item) => (
                        <li key={item.href + item.label}>
                          <a
                            href={item.href}
                            aria-current={item.href === currentHref ? "page" : undefined}
                            onClick={pick(item.href)}
                            className={cn("flex min-h-10 flex-col justify-center rounded-[8px] px-3 py-1.5 transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted", focusRing)}
                          >
                            <span className={cn("flex items-center gap-2", item.href === currentHref ? "font-medium text-foreground" : "text-foreground/85")}>
                              {item.label}
                              <ItemMeta item={item} />
                            </span>
                            {item.description && <span className="text-[12.5px] leading-snug text-muted-foreground">{item.description}</span>}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        </nav>

        {extra && <div className="flex-none border-t px-4 py-3">{extra}</div>}
        {(signIn || cta) && (
          <div className="flex flex-none flex-col gap-2 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {cta &&
              (cta.href ? (
                <a href={cta.href} onClick={(e) => (pick(cta.href!)(e), cta.onClick?.())} className={cn(buttonLook("primary"), "h-10 justify-center text-[14px]")}>
                  {cta.label}
                </a>
              ) : (
                <Button onClick={() => (onClose(), cta.onClick?.())} className="h-10 w-full">
                  {cta.label}
                </Button>
              ))}
            {signIn &&
              (signIn.href ? (
                <a href={signIn.href} onClick={(e) => (pick(signIn.href!)(e), signIn.onClick?.())} className={cn(buttonLook("secondary"), "h-10 justify-center text-[14px]")}>
                  {signIn.label ?? "Sign in"}
                </a>
              ) : (
                <Button variant="secondary" onClick={() => (onClose(), signIn.onClick?.())} className="h-10 w-full">
                  {signIn.label ?? "Sign in"}
                </Button>
              ))}
          </div>
        )}
      </div>
    </dialog>
  );
}


/** The small chip after the brand ("New"): a link when it has an href, a button with onClick, else a label. */
function HeaderBadge({ badge, onNavigate }: { badge: NonNullable<SiteHeaderProps["badge"]>; onNavigate?: SiteHeaderProps["onNavigate"] }) {
  const look = "hidden h-5 flex-none items-center rounded-full bg-primary/10 px-2 text-[11px] leading-none font-medium text-primary sm:inline-flex";
  if (badge.href)
    return (
      <a href={badge.href} onClick={(e) => (onNavigate?.(badge.href!, e), badge.onClick?.())} className={cn(look, "transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-primary/15", focusRing)}>
        {badge.label}
      </a>
    );
  if (badge.onClick)
    return (
      <button type="button" onClick={badge.onClick} className={cn(look, "cursor-pointer transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-primary/15", focusRing)}>
        {badge.label}
      </button>
    );
  return <span className={look}>{badge.label}</span>;
}
