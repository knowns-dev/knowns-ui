"use client";
/** @registry name="related-links" type="ui" title="Related Links" description="Links between items in a side rail: groups such as Blocked by and Related, rows with a status, key and title on a thin guide line, Show N more, remove, and an add slot for a form of your own." */
/**
 * The links of one item to others: issues it blocks or is blocked by, related docs, backlinks. Presentational and
 * controlled: the app keeps the data, the permissions and the search, and supplies its own add form.
 *
 * Groups with no items are hidden. With nothing linked it shows only the add trigger, or nothing when read-only.
 * Keyboard: every row is one link in the tab order; its remove button follows it. "Show N more" is a button with
 * aria-expanded. The add trigger opens the form of the app below it; close(), Escape inside the form or addOpen going false
 * put focus back on the trigger. After a removal, focus moves to the row that took its place.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { Fold, MotionStyle } from "@/registry/knowns/lib/knowns/motion";
import { Button } from "./button";
import { DEFAULT_LIMIT, focusAfterRemove, labelsLikeHeading, removeLabel, splitRows, toggleExpanded, visibleGroups, type RelatedLinksTone } from "./related-links-utils";

export type { RelatedLinksTone } from "./related-links-utils";
export { moveResolved } from "./related-links-utils";

export interface RelatedLinkItem {
  /** Stable id, unique inside its group. */
  id: string;
  /** Cut with an ellipsis to fit the rail. */
  title: string;
  /** The row is a link to it. */
  href: string;
  /** "WEB-128", shown before the title. */
  key?: string;
  /** A status glyph from the app, about 14px. Decorative: give `statusLabel` for the words. */
  status?: ReactNode;
  /** The status in words, read out after the title ("Done"). */
  statusLabel?: string;
  /** A kind icon or small badge at the end of the row. Decorative: give `kindLabel` for the words. */
  kind?: ReactNode;
  /** The kind in words, read out ("Doc"). */
  kindLabel?: string;
  /** Muted row, for a done, canceled or archived target. */
  done?: boolean;
  /** Name of the remove button. Default "Remove <key or title> from <group label>". */
  removeLabel?: string;
  /** False hides the remove button on this row, for links the viewer cannot remove (inbound links, mentions). Default true when onRemove is set. */
  removable?: boolean;
}

export interface RelatedLinksGroup {
  id: string;
  /** "Blocked by", "Related", "Mentioned in". Labels that differ in their first word read best. */
  label: string;
  /** "attention" for blockers, "muted" for done or resolved links. Default "default". */
  tone?: RelatedLinksTone;
  items: RelatedLinkItem[];
  /** Rows before "Show N more" in this group; overrides the limit of the component. */
  limit?: number;
}

export interface RelatedLinksAddApi {
  /** Closes the form and puts focus back on the add trigger. */
  close: () => void;
}

export interface RelatedLinkRenderProps {
  href: string;
  className: string;
  children: ReactNode;
  onClick: (e: MouseEvent<HTMLAnchorElement>) => void;
  "data-related-link": string;
}

export interface RelatedLinksProps {
  groups: RelatedLinksGroup[];
  /** Default "Links". */
  heading?: ReactNode;
  /** Default 3. */
  headingLevel?: 2 | 3 | 4;
  /** End of the header, for example an "Open in graph" icon link. */
  action?: ReactNode;
  /** Rows per group before "Show N more". Default 5. */
  limit?: number;
  /** Controlled ids of the groups that show every row. */
  expanded?: string[];
  onExpandedChange?: (expanded: string[]) => void;
  /** A row was clicked, before the browser follows href: call e.preventDefault() to route in the app. */
  onOpen?: (item: RelatedLinkItem, group: RelatedLinksGroup, e: MouseEvent<HTMLAnchorElement>) => void;
  /** A router link instead of a plain anchor. Pass every prop through. */
  renderLink?: (p: RelatedLinkRenderProps) => ReactNode;
  /** Shows a remove button on each row. */
  onRemove?: (item: RelatedLinkItem, group: RelatedLinksGroup) => void;
  /** The add form of the app. Without it there is no add trigger. */
  renderAdd?: (api: RelatedLinksAddApi) => ReactNode;
  /** Default "Add link". */
  addLabel?: string;
  /** Controlled open state of the add form. */
  addOpen?: boolean;
  onAddOpenChange?: (open: boolean) => void;
  /** No add trigger and no remove buttons; with nothing linked, nothing renders. */
  readOnly?: boolean;
  /** Below the groups: a note such as refs not found yet, a truncation note or a remove error. Shown even when every group is empty. */
  footer?: ReactNode;
  className?: string;
}

const LABEL_INK: Record<RelatedLinksTone, string> = {
  default: "text-muted-foreground",
  attention: "text-amber-700 dark:text-amber-400",
  muted: "text-muted-foreground",
};
const GUIDE: Record<RelatedLinksTone, string> = {
  default: "before:bg-border",
  attention: "before:bg-amber-500/45 dark:before:bg-amber-400/40",
  muted: "before:bg-border",
};

/** The links of one item to others, in groups, with remove and an add slot. */
export function RelatedLinks({
  groups,
  heading = "Links",
  headingLevel = 3,
  action,
  limit = DEFAULT_LIMIT,
  expanded: expandedProp,
  onExpandedChange,
  onOpen,
  renderLink,
  onRemove,
  renderAdd,
  addLabel = "Add link",
  addOpen: addOpenProp,
  onAddOpenChange,
  readOnly = false,
  footer,
  className,
}: RelatedLinksProps) {
  const uid = useId();
  const rootRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [expandedOwn, setExpandedOwn] = useState<string[]>([]);
  const expanded = expandedProp ?? expandedOwn;
  const [addOwn, setAddOwn] = useState(false);
  const canAdd = !readOnly && !!renderAdd;
  const addOpen = canAdd && (addOpenProp ?? addOwn);
  const removable = !readOnly && !!onRemove;
  const shown = visibleGroups(groups);
  const pending = useRef<{ groupId: string; itemId: string; index: number } | null>(null);

  const setAdd = (open: boolean) => {
    if (addOpenProp === undefined) setAddOwn(open);
    onAddOpenChange?.(open);
  };

  // Focus back on the trigger when the form closes, unless the person already put it somewhere else.
  const wasOpen = useRef(addOpen);
  useEffect(() => {
    if (wasOpen.current && !addOpen) {
      const a = document.activeElement;
      if (!a || a === document.body || !a.isConnected || rootRef.current?.contains(a)) triggerRef.current?.focus();
    }
    wasOpen.current = addOpen;
  }, [addOpen]);

  // After a removal, focus the row that took its place (or the next group, the add trigger, the heading).
  useLayoutEffect(() => {
    const p = pending.current;
    if (!p) return;
    const target = focusAfterRemove(groups, p, canAdd);
    if (!target) return;
    pending.current = null;
    const root = rootRef.current;
    if (target.kind === "row") {
      const want = `${target.groupId}:${target.itemId}`;
      const el = Array.from(root?.querySelectorAll<HTMLElement>("[data-related-link]") ?? []).find((n) => n.dataset.relatedLink === want);
      if (el) return el.focus();
    }
    if (target.kind === "add" && triggerRef.current) return triggerRef.current.focus();
    headingRef.current?.focus();
  }, [groups, canAdd]);

  // Development only: a group label equal to the heading gives two names that read the same.
  const alike = labelsLikeHeading(heading, shown).join("|");
  useEffect(() => {
    if (!alike || typeof process === "undefined" || process.env.NODE_ENV === "production") return;
    console.warn(`RelatedLinks: the group label "${alike.split("|")[0]}" is the same as the heading. Use a different heading (the default is "Links") so the two do not read alike.`);
  }, [alike]);

  const H = `h${headingLevel}` as "h2" | "h3" | "h4";

  if (shown.length === 0 && !canAdd && !footer) return null;

  const footerRegion = footer && <div className="mt-2 min-w-0 text-[12.5px] leading-snug break-words text-muted-foreground">{footer}</div>;

  const addRegion = canAdd && (
    <div className={cn(shown.length > 0 && "mt-1.5")}>
      <Button
        ref={triggerRef}
        variant="quiet"
        size="sm"
        aria-expanded={addOpen}
        aria-controls={addOpen ? `${uid}-add` : undefined}
        onClick={() => setAdd(!addOpen)}
        icon={
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <path d="M8 3.5v9M3.5 8h9" />
          </svg>
        }
        className="h-7 px-1 pointer-coarse:h-9"
      >
        {addLabel}
      </Button>
      {addOpen && renderAdd && (
        <div
          id={`${uid}-add`}
          className="mt-1.5 min-w-0"
          onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
            if (e.key === "Escape" && !e.defaultPrevented) {
              e.preventDefault();
              setAdd(false);
            }
          }}
        >
          {renderAdd({ close: () => setAdd(false) })}
        </div>
      )}
    </div>
  );

  if (shown.length === 0)
    return (
      <section ref={rootRef} aria-labelledby={`${uid}-h`} data-related-links="" className={cn("min-w-0 text-[13px]", className)}>
        <H ref={headingRef} id={`${uid}-h`} tabIndex={-1} className="sr-only">
          {heading}
        </H>
        {footerRegion}
        {addRegion}
      </section>
    );

  const row = (item: RelatedLinkItem, group: RelatedLinksGroup, index: number) => {
    const tone = group.tone ?? "default";
    const muted = item.done || tone === "muted";
    const canRemove = removable && item.removable !== false;
    const linkId = `${group.id}:${item.id}`;
    const words = [item.statusLabel, item.kindLabel].filter(Boolean).join(", ");
    const body = (
      <>
        {item.status && (
          <span aria-hidden className="inline-flex size-3.5 flex-none items-center justify-center [&>svg]:size-3.5">
            {item.status}
          </span>
        )}
        {item.key && <span className={cn("max-w-[60%] min-w-0 flex-none truncate text-[12.5px] font-medium tabular-nums", muted ? "text-muted-foreground" : "text-foreground")}>{item.key}</span>}
        <span className={cn("min-w-0 flex-[1_1_auto] truncate", item.key || muted ? "text-muted-foreground" : "text-foreground")}>{item.title}</span>
        {words && <span className="sr-only">{`, ${words}`}</span>}
        {(item.kind || canRemove) && (
          <span
            aria-hidden
            className={cn(
              "ml-auto flex min-w-5 flex-none items-center justify-end text-muted-foreground [&>svg]:size-3.5",
              canRemove && "transition-opacity duration-(--kn-dur-fast) ease-(--kn-ease-out) group-hover/row:opacity-0 group-focus-within/row:opacity-0 pointer-coarse:opacity-0",
            )}
          >
            {item.kind}
          </span>
        )}
      </>
    );
    const linkClass = cn(
      "flex h-7 min-w-0 flex-1 items-center gap-2 rounded-[7px] px-2 leading-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-[color-mix(in_srgb,var(--muted)_70%,transparent)] pointer-coarse:h-9",
      focusRing,
    );
    const onClick = (e: MouseEvent<HTMLAnchorElement>) => onOpen?.(item, group, e);
    return (
      <li key={item.id} className="group/row relative flex min-w-0 items-center">
        {renderLink ? (
          renderLink({ href: item.href, className: linkClass, children: body, onClick, "data-related-link": linkId })
        ) : (
          <a href={item.href} onClick={onClick} data-related-link={linkId} className={linkClass}>
            {body}
          </a>
        )}
        {canRemove && (
          <button
            type="button"
            aria-label={removeLabel(item, group.label)}
            onClick={() => {
              pending.current = { groupId: group.id, itemId: item.id, index };
              onRemove?.(item, group);
            }}
            className={cn(
              "absolute right-1 inline-flex size-5 items-center justify-center rounded-[5px] text-muted-foreground opacity-0 transition-[opacity,color,background-color] duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)] hover:text-foreground focus-visible:opacity-100 group-hover/row:opacity-100 group-focus-within/row:opacity-100 pointer-coarse:size-7 pointer-coarse:opacity-100",
              focusRing,
            )}
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden className="size-3.5">
              <path d="m4.5 4.5 7 7m0-7-7 7" />
            </svg>
          </button>
        )}
      </li>
    );
  };

  return (
    <section ref={rootRef} aria-labelledby={`${uid}-h`} data-related-links="" className={cn("min-w-0 text-[13px]", className)}>
      <MotionStyle />
      <div className="flex min-h-7 items-center justify-between gap-2">
        <H ref={headingRef} id={`${uid}-h`} tabIndex={-1} className="min-w-0 truncate text-[13px] font-semibold tracking-tight text-foreground outline-none">
          {heading}
        </H>
        {action && <div className="flex flex-none items-center gap-1">{action}</div>}
      </div>
      <div className="mt-1 flex flex-col gap-2.5">
        {shown.map((group) => {
          const tone = group.tone ?? "default";
          const { shown: first, hidden } = splitRows(group.items, group.limit ?? limit);
          const open = expanded.includes(group.id);
          const labelId = `${uid}-g-${group.id}`;
          const listClass = "flex min-w-0 flex-col";
          return (
            <div key={group.id} role="group" aria-labelledby={labelId} data-tone={tone} className="min-w-0">
              <p id={labelId} className={cn("h-6 min-w-0 truncate text-[12px] leading-6 font-medium", LABEL_INK[tone])}>
                {group.label}
              </p>
              <div className={cn("relative ml-[6px] min-w-0 pl-1.5 before:absolute before:inset-y-1 before:left-0 before:w-px", GUIDE[tone])}>
                <ul className={listClass}>{first.map((item, i) => row(item, group, i))}</ul>
                {hidden.length > 0 && (
                  <Fold open={open}>
                    <ul id={`${uid}-more-${group.id}`} className={listClass}>
                      {hidden.map((item, i) => row(item, group, first.length + i))}
                    </ul>
                  </Fold>
                )}
              </div>
              {hidden.length > 0 && (
                <Button
                  variant="quiet"
                  size="xs"
                  aria-expanded={open}
                  aria-controls={open ? `${uid}-more-${group.id}` : undefined}
                  onClick={() => {
                    const next = toggleExpanded(expanded, group.id);
                    if (expandedProp === undefined) setExpandedOwn(next);
                    onExpandedChange?.(next);
                  }}
                  className="mt-0.5 ml-[14px] h-6 px-2 pointer-coarse:h-8"
                >
                  {open ? "Show less" : `Show ${hidden.length} more`}
                </Button>
              )}
            </div>
          );
        })}
      </div>
      {footerRegion}
      {addRegion}
    </section>
  );
}

export default RelatedLinks;
