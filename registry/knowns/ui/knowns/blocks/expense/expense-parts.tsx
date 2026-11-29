"use client";
/** @registry name="expense-core" type="ui" title="Expense core" description="Shared pieces for the expense blocks (transactions-list, category-budget, subscriptions, receipt-capture, expense-report, spend-insights): categories with their colour and glyph, a category tile, a money figure, a pace meter, a swipe row with a keyboard path, a bar that sticks to the bottom of a narrow screen, and pure helpers for money, days, filters, budget pace, report policy and subscription dates." */
/* Categories, tiles, money, the swipe row (with a keyboard path) and the bar that sticks to the bottom of a narrow screen. */

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { formatMoney, swipeOffset, swipeSettles } from "./expense-utils";

const S = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/** Line glyphs used across the expense blocks. */
export const Glyph = {
  meals: <svg {...S}><path d="M5 9h11v4a5 5 0 01-5 5h-1a5 5 0 01-5-5V9z" /><path d="M16 10h1.5a2.5 2.5 0 010 5H16M8 3v3M11 3v3" /></svg>,
  travel: <svg {...S}><path d="M21 3L3 10.5l7 2.5 2.5 7L21 3z" /><path d="M10 13l4-4" /></svg>,
  software: <svg {...S}><path d="M7 18a4 4 0 01-.8-7.9A6 6 0 0117.6 9 4.5 4.5 0 0117 18H7z" /></svg>,
  transport: <svg {...S}><rect x="5" y="4" width="14" height="12" rx="3" /><path d="M5 11h14M8 19l-1 2M16 19l1 2M8.5 14h.01M15.5 14h.01" /></svg>,
  office: <svg {...S}><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" /><path d="M4 7.5l8 4.5 8-4.5M12 12v9" /></svg>,
  utilities: <svg {...S}><path d="M13 3L5 13.5h6L10 21l8-10.5h-6L13 3z" /></svg>,
  other: <svg {...S}><path d="M3 12V5a2 2 0 012-2h7l9 9-9 9-9-9z" /><circle cx="8" cy="8" r="1.5" /></svg>,
  search: <svg {...S}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4-4" /></svg>,
  filter: <svg {...S}><path d="M4 6h16M7 12h10M10 18h4" /></svg>,
  receipt: <svg {...S}><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" /><path d="M9 8h6M9 12h6" /></svg>,
  camera: <svg {...S}><path d="M4 8h3l2-3h6l2 3h3v11H4V8z" /><circle cx="12" cy="13" r="3.5" /></svg>,
  upload: <svg {...S}><path d="M12 16V4M7 9l5-5 5 5M5 20h14" /></svg>,
  tag: <svg {...S}><path d="M3 12V5a2 2 0 012-2h7l9 9-9 9-9-9z" /><circle cx="8" cy="8" r="1.5" /></svg>,
  check: <svg {...S}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
  alert: <svg {...S}><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5M12 16h.01" /></svg>,
  x: <svg {...S}><path d="M6 6l12 12M18 6L6 18" /></svg>,
  dots: <svg {...S}><path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth={2.6} /></svg>,
  chevron: <svg {...S}><path d="M9 6l6 6-6 6" /></svg>,
  plus: <svg {...S}><path d="M12 5v14M5 12h14" /></svg>,
  minus: <svg {...S}><path d="M5 12h14" /></svg>,
  edit: <svg {...S}><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>,
  bell: <svg {...S}><path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15L6 16z" /><path d="M10 20.5a2 2 0 004 0" /></svg>,
  repeat: <svg {...S}><path d="M4 11V9a3 3 0 013-3h12l-3-3M20 13v2a3 3 0 01-3 3H5l3 3" /></svg>,
  up: <svg {...S}><path d="M12 19V5M6 11l6-6 6 6" /></svg>,
  send: <svg {...S}><path d="M4 12l16-8-6 16-2.5-6.5L4 12z" /></svg>,
  message: <svg {...S}><path d="M4 5h16v11H9l-5 4V5z" /></svg>,
  card: <svg {...S}><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="M3 10h18M7 15h3" /></svg>,
  spark: <svg {...S}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" /><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7L19 16z" /></svg>,
};

export type GlyphName = keyof typeof Glyph;

export interface ExpenseCategory {
  id: string;
  label: string;
  /** Any CSS colour: the tile's tint and the bar's fill. */
  color: string;
  /** A glyph name or your own icon. */
  icon?: GlyphName | ReactNode;
}

/** A neutral starting set; pass your own `categories` to any block. */
export const DEFAULT_CATEGORIES: ExpenseCategory[] = [
  { id: "meals", label: "Meals", color: "#f97316", icon: "meals" },
  { id: "travel", label: "Travel", color: "#0ea5e9", icon: "travel" },
  { id: "software", label: "Software", color: "#ec4899", icon: "software" },
  { id: "transport", label: "Transport", color: "#a855f7", icon: "transport" },
  { id: "office", label: "Office", color: "#10b981", icon: "office" },
  { id: "utilities", label: "Utilities", color: "#eab308", icon: "utilities" },
];

const FALLBACK: ExpenseCategory = { id: "other", label: "Other", color: "#64748b", icon: "other" };

export function categoryOf(categories: ExpenseCategory[], id: string): ExpenseCategory {
  return categories.find((c) => c.id === id) ?? { ...FALLBACK, id, label: id };
}

function iconOf(c: ExpenseCategory): ReactNode {
  if (typeof c.icon === "string" && c.icon in Glyph) return Glyph[c.icon as GlyphName];
  return c.icon ?? Glyph.other;
}

/** The category's glyph on a soft tint of its colour. */
export function CategoryTile({ category, size = "md", className }: { category: ExpenseCategory; size?: "sm" | "md" | "lg"; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex flex-none items-center justify-center rounded-[10px] bg-[color-mix(in_srgb,var(--cat)_14%,transparent)] text-(--cat) dark:bg-[color-mix(in_srgb,var(--cat)_22%,transparent)]",
        size === "sm" && "size-7 rounded-lg [&_svg]:size-3.5",
        size === "md" && "size-9 [&_svg]:size-4.5",
        size === "lg" && "size-11 rounded-xl [&_svg]:size-5",
        className,
      )}
      style={{ "--cat": category.color } as CSSProperties}
    >
      {iconOf(category)}
    </span>
  );
}

/** A small tinted chip with the category's glyph and name. */
export function CategoryChip({ category, className }: { category: ExpenseCategory; className?: string }) {
  return (
    <span
      className={cn("inline-flex h-6 flex-none items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--cat)_12%,transparent)] px-2 text-[12px] font-medium text-foreground dark:bg-[color-mix(in_srgb,var(--cat)_20%,transparent)] [&_svg]:size-3.5 [&_svg]:text-(--cat)", className)}
      style={{ "--cat": category.color } as CSSProperties}
    >
      {iconOf(category)}
      {category.label}
    </span>
  );
}

/** A money figure in tabular digits. Money in (a positive amount with `signed`) reads green. */
export function Money({ amount, currency = "USD", locale, signed, className }: { amount: number; currency?: string; locale?: string; signed?: boolean; className?: string }) {
  return <span className={cn("whitespace-nowrap tabular-nums", signed && amount > 0 && "text-emerald-600 dark:text-emerald-400", className)}>{formatMoney(amount, currency, { locale, signed })}</span>;
}

/** The AI mark beside an agent's line. */
export function AiMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("flex size-6 flex-none items-center justify-center rounded-full bg-foreground text-background [&_svg]:size-3.5", className)}>
      {Glyph.spark}
    </span>
  );
}

/** A thin progress bar with an optional pace marker (0 to 1). */
export function Meter({ value, marker, color, label, className }: { value: number; marker?: number; color: string; label: string; className?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} className={cn("relative h-1.5 w-full rounded-full bg-muted", className)}>
      {/* A new amount fills on the slow token, sliding a full-width bar in a clipped track (transform only, so no layout
          work per frame); crossing a threshold turns the colour on the way. Still on first render. */}
      <div className="h-full overflow-hidden rounded-full">
        <div className="h-full w-full rounded-full transition-[translate,background-color] duration-(--kn-dur-slow) ease-(--kn-ease-out) motion-reduce:transition-none" style={{ translate: `${pct - 100}% 0`, background: color }} />
      </div>
      {marker != null && <span aria-hidden className="absolute -top-1 h-3.5 w-0.5 -translate-x-1/2 rounded-full bg-foreground" style={{ left: `${Math.max(0, Math.min(1, marker)) * 100}%` }} />}
    </div>
  );
}

/* ── Swipe row ── */

export interface SwipeAction {
  id: string;
  label: string;
  icon?: ReactNode;
  /** Background of the action. Any CSS colour. */
  color: string;
  onAction: () => void;
}

export interface SwipeRowProps {
  actions: SwipeAction[];
  children: ReactNode;
  /** Name of the row for the actions button, "Pinewire Cloud". */
  label: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Width of each action in px. Default 76. */
  actionWidth?: number;
  className?: string;
}

/**
 * A row that slides left to show its actions. With a finger: drag past half the actions or flick. With a mouse or keyboard:
 * the dots button at the end (hidden on touch screens) opens them, ArrowLeft and ArrowRight on the row open and close them,
 * Escape closes them and puts focus back. Closed actions are inert, so Tab skips them.
 */
export function SwipeRow({ actions, children, label, open: openProp, onOpenChange, actionWidth = 76, className }: SwipeRowProps) {
  const [own, setOwn] = useState(false);
  const open = openProp ?? own;
  const setOpen = (v: boolean) => {
    setOwn(v);
    onOpenChange?.(v);
  };
  const width = actions.length * actionWidth;
  const [drag, setDrag] = useState<number | null>(null);
  const g = useRef<{ x: number; y: number; t: number; start: number; axis: "x" | "y" | null; last: number; lastT: number } | null>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const focusFirst = useRef(false);

  useEffect(() => {
    if (open && focusFirst.current) actionsRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    focusFirst.current = false;
  }, [open]);

  const down = (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse" || e.button !== 0) return;
    g.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, start: open ? -width : 0, axis: null, last: e.clientX, lastT: e.timeStamp };
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = g.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      s.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (s.axis === "x") e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (s.axis !== "x") return;
    s.last = e.clientX;
    s.lastT = e.timeStamp;
    setDrag(swipeOffset(s.start, dx, width));
  };
  const up = (e: ReactPointerEvent) => {
    const s = g.current;
    g.current = null;
    if (!s || s.axis !== "x" || drag == null) return setDrag(null);
    const dt = Math.max(1, e.timeStamp - s.lastT + 16);
    const vx = (e.clientX - s.last) / dt;
    setOpen(swipeSettles(drag, vx, width));
    setDrag(null);
  };
  const key = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).closest("[data-swipe-front]")) return;
    if (e.key === "ArrowLeft" && !open) {
      e.preventDefault();
      focusFirst.current = true;
      setOpen(true);
    } else if ((e.key === "ArrowRight" || e.key === "Escape") && open) {
      e.preventDefault();
      setOpen(false);
      toggleRef.current?.focus();
    }
  };

  const x = drag ?? (open ? -width : 0);
  return (
    <div className={cn("group/row relative overflow-hidden", className)} onKeyDown={key}>
      <div ref={actionsRef} className="absolute inset-y-0 right-0 flex" style={{ width }} inert={!open && drag == null}>
        {actions.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => {
              setOpen(false);
              a.onAction();
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                setOpen(false);
                toggleRef.current?.focus();
              }
            }}
            className={cn("flex h-full flex-col items-center justify-center gap-1 text-[11.5px] font-medium text-white [&_svg]:size-4.5", focusRing, "focus-visible:-outline-offset-4 focus-visible:outline-white")}
            style={{ width: actionWidth, background: a.color }}
          >
            {a.icon}
            {a.label}
          </button>
        ))}
      </div>
      <div
        data-swipe-front
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        className={cn("relative flex items-center bg-card touch-pan-y", drag == null && "transition-transform duration-(--kn-dur-base) ease-(--kn-ease-out) motion-reduce:transition-none")}
        style={{ transform: `translateX(${x}px)` }}
      >
        <div className="min-w-0 flex-1">{children}</div>
        <button
          ref={toggleRef}
          type="button"
          aria-label={`Actions for ${label}`}
          aria-expanded={open}
          onClick={() => {
            focusFirst.current = !open;
            setOpen(!open);
          }}
          className={cn("mr-2 flex size-8 flex-none cursor-pointer items-center justify-center rounded-lg text-muted-foreground opacity-0 transition-opacity duration-(--kn-dur-fast) ease-(--kn-ease-out) group-hover/row:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100 max-sm:sr-only pointer-coarse:sr-only focus-visible:not-sr-only [&_svg]:size-4", open && "opacity-100", focusRing)}
        >
          {Glyph.dots}
        </button>
      </div>
    </div>
  );
}

/** Actions pinned to the bottom of a narrow screen (with the safe area), and an ordinary row from `sm` up. Set --kn-sticky-bottom on a parent to sit above a tab bar. */
export function StickyBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "sticky bottom-[var(--kn-sticky-bottom,0px)] z-10 -mx-4 mt-auto flex items-center gap-2.5 border-t bg-card/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur supports-[backdrop-filter]:bg-card/85 sm:static sm:mx-0 sm:border-t-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** The 44px touch height buttons take on a touch screen. */
export const TOUCH = "pointer-coarse:h-11 pointer-coarse:px-4 pointer-coarse:text-[14px]";

/** True under 640px: sheets come up from the bottom there and from the right above it. False on the server. */
export function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    if (typeof matchMedia === "undefined") return;
    const mq = matchMedia("(max-width: 639px)");
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return narrow;
}

/** A 48px list row in a sheet: icon, label, a check when picked. */
export function SheetOption({ icon, label, detail, picked, onClick }: { icon?: ReactNode; label: ReactNode; detail?: ReactNode; picked?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={picked}
      onClick={onClick}
      className={cn("flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-2 text-left text-[14px] transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted", focusRing)}
    >
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{label}</span>
        {detail && <span className="block truncate text-[12.5px] text-muted-foreground">{detail}</span>}
      </span>
      {picked && <span className="text-foreground [&_svg]:size-4">{Glyph.check}</span>}
    </button>
  );
}
