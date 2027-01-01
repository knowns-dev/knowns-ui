"use client";
/** @registry name="sidebar-docs" type="block" title="Docs sidebar" description="A docs sidebar built on Sidebar: search, filter chips, sections, categories, folds and pages with counts, New and Pro marks, upcoming pages marked Soon, remembered folds and the current page scrolled into view." */

/**
 * DocsSidebar: a docs library sidebar. A search button, filter chips (with an overflow "More" menu),
 * small-caps sections of categories of pages with quiet counts, a New dot and Pro stars per page, and a
 * footer slot. The current page's section and category open on their own and scroll into view; what
 * the reader opens or closes is remembered.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { AnimatedNumber } from "../../animated-number";
import { Kbd } from "../../kbd";
import { SegmentedControl } from "../../segmented-control";
import { loadJSON, saveJSON } from "./sidebar-utils";

export interface DocsPage {
  id: string;
  label: string;
  href: string;
  /** A green dot. */
  isNew?: boolean;
  /** A filled star (true) or an outline star ("variants": free, with Pro variants). */
  pro?: boolean | "variants";
  /**
   * Coming soon: listed muted after the live pages of its category with a "Soon" badge, and left out of the
   * counts. Still a link (to a placeholder page), so the keyboard reaches it. Filters decide whether it shows.
   */
  soon?: boolean;
}

export interface DocsCategory {
  id: string;
  label: string;
  /** The category's own page (its name links there). */
  href?: string;
  pages: DocsPage[];
  /** Folds of pages under the category's own pages (e.g. one per product). Closed unless they hold the current page. */
  groups?: DocsGroup[];
}

/** A fold inside a category: a label and its pages. */
export interface DocsGroup {
  id: string;
  label: string;
  pages: DocsPage[];
}

export interface DocsSection {
  id: string;
  label: string;
  icon?: ReactNode;
  href?: string;
  /** Pages straight under the section (e.g. Getting started)... */
  pages?: DocsPage[];
  /** ...or categories of pages. */
  categories?: DocsCategory[];
  /** Show the page count next to the label. Default true when the section has categories. */
  count?: boolean;
}

export interface DocsFilter {
  id: string;
  label: string;
  match: (page: DocsPage) => boolean;
  /** Open every section and category while this filter is on (short lists such as "New"). */
  expand?: boolean;
  /** A colour dot in the More menu. */
  dot?: string;
  /** "all" shows every matching section stacked (flat layout) instead of only the picked section. Default "section". */
  scope?: "section" | "all";
}

// The server has no layout to measure, and React warns about useLayoutEffect there.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

type LinkComponent = ComponentType<{ href: string; className?: string; children?: ReactNode; "aria-current"?: "page" }>;

export interface DocsSidebarProps {
  sections: DocsSection[];
  /** The current page, section or category id. */
  current: string;
  /** Filter chips. The first `chips` show as a segmented control, the rest in a "More" menu. */
  filters?: DocsFilter[];
  chips?: number;
  /** Controlled filter id. */
  filter?: string;
  onFilterChange?: (id: string) => void;
  /** Shows the search button. */
  onSearch?: () => void;
  /** Above everything else, e.g. the site's own links in a phone menu. */
  top?: ReactNode;
  /** Before the search button on its row, e.g. a SidebarTrigger (look="field") that hides the sidebar. */
  searchLeading?: ReactNode;
  /** Shows ⌘ instead of Ctrl on the search button. */
  isMac?: boolean;
  /** Replace the default New dot and Pro stars after a page's name. */
  renderMark?: (page: DocsPage) => ReactNode;
  /** Remember the open sections and categories under this localStorage key. */
  storageKey?: string;
  /** Under the list, e.g. a "What's new" button. */
  footer?: ReactNode;
  linkAs?: LinkComponent | "a";
  label?: string;
  emptyText?: ReactNode;
  /**
   * "folds" (default): every section, category and group folds. "flat": one section at a time behind a row of
   * section tabs, categories as small caps headings with their count, pages as a flat list, and groups as a
   * row whose pages hang off it on a tree line.
   */
  layout?: "folds" | "flat";
  className?: string;
}

/** A category's pages, its groups' included. */
export const categoryPages = (c: DocsCategory) => [...c.pages, ...(c.groups ?? []).flatMap((g) => g.pages)];
const pagesOf = (s: DocsSection) => [...(s.pages ?? []), ...(s.categories ?? []).flatMap(categoryPages)];
/** Pages that count: everything but the upcoming ones. */
export const liveCount = (pages: DocsPage[]) => pages.filter((p) => !p.soon).length;
/** Live pages first, then the upcoming ones, each in the given order. */
export const soonLast = (pages: DocsPage[]) => [...pages.filter((p) => !p.soon), ...pages.filter((p) => p.soon)];

/** Open keys: "<section>", "<section>/<category>" and "<section>/<category>/<group>". */
export function docsOpenKeys(sections: DocsSection[], current: string): string[] {
  for (const s of sections) {
    if (s.id === current) return [s.id];
    if (s.pages?.some((p) => p.id === current)) return [s.id];
    for (const c of s.categories ?? []) {
      if (c.id === current || c.pages.some((p) => p.id === current)) return [s.id, `${s.id}/${c.id}`];
      const g = c.groups?.find((x) => x.pages.some((p) => p.id === current));
      if (g) return [s.id, `${s.id}/${c.id}`, `${s.id}/${c.id}/${g.id}`];
    }
  }
  return [];
}

/** The sections a filter leaves: pages that match, categories and sections that still have one. */
export function filterSections(sections: DocsSection[], match: (p: DocsPage) => boolean): DocsSection[] {
  return sections
    .map((s) => ({
      ...s,
      pages: s.pages?.filter(match),
      categories: s.categories
        ?.map((c) => ({ ...c, pages: c.pages.filter(match), groups: c.groups?.map((g) => ({ ...g, pages: g.pages.filter(match) })).filter((g) => g.pages.length > 0) }))
        .filter((c) => categoryPages(c).length > 0),
    }))
    .filter((s) => pagesOf(s).length > 0);
}

const STAR = "M8 1.6l1.9 4.1 4.5.5-3.3 3.1.9 4.4L8 11.5l-4 2.2.9-4.4-3.3-3.1 4.5-.5z";

/** The default marks: a New dot, then a Pro star (filled) or a Pro-variants star (outline). */
export function DocsMark({ page }: { page: DocsPage }) {
  return (
    <>
      {page.isNew && (
        <span title="New" className="size-1.5 shrink-0 rounded-full bg-emerald-500">
          <span className="sr-only">New</span>
        </span>
      )}
      {page.pro && (
        <svg viewBox="0 0 16 16" role="img" aria-label={page.pro === "variants" ? "Free, with Pro variants" : "Pro"} className="ml-auto size-3 shrink-0 text-[color:var(--kn-accent,var(--primary))]">
          <path d={STAR} fill={page.pro === true ? "currentColor" : "none"} stroke="currentColor" strokeWidth={page.pro === true ? 0 : 1.3} strokeLinejoin="round" />
        </svg>
      )}
    </>
  );
}

function Chevron({ open, className }: { open: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={cn("size-3.5 shrink-0 text-muted-foreground/55 transition-transform ease-(--kn-ease-out) duration-(--kn-dur) motion-reduce:transition-none", open && "rotate-90", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 4l4 4-4 4" />
    </svg>
  );
}

/** The neutral "Soon" tag on an upcoming page; its link name reads "<title>, coming soon". */
function SoonBadge() {
  return (
    <span className="ml-auto shrink-0 rounded-md border border-border px-1.5 text-[11px] font-medium leading-[16px] text-muted-foreground">
      <span aria-hidden="true">Soon</span>
      <span className="sr-only">, coming soon</span>
    </span>
  );
}

function Count({ n }: { n: number }) {
  // A category with only upcoming pages has no count.
  if (n === 0) return null;
  // The digits roll when a filter changes the count; the first render and an unchanged count play nothing.
  return (
    <span className="inline-flex h-[18px] shrink-0 items-center px-0.5 text-[11px] font-medium tabular-nums text-muted-foreground/70">
      <AnimatedNumber value={n} />
    </span>
  );
}

function Collapse({ id, open, children }: { id: string; open: boolean; children: ReactNode }) {
  return (
    <div
      id={id}
      className={cn("grid transition-[grid-template-rows,opacity] ease-(--kn-ease-out) duration-(--kn-dur) motion-reduce:transition-none", open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}
      inert={!open}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

function FoldButton({ open, label, controls, onToggle, className }: { open: boolean; label: string; controls: string; onToggle: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      aria-label={`${open ? "Collapse" : "Expand"} ${label}`}
      onClick={onToggle}
      className={cn("grid size-6 shrink-0 place-items-center rounded-[7px] outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50 pointer-coarse:size-9", className)}
    >
      <Chevron open={open} />
    </button>
  );
}

const ON = "bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)]";
const idFor = (key: string) => `kn-docs-nav-${key.toLowerCase().replace(/\W+/g, "-")}`;

function Pages({ pages, current, mark, LinkAs }: { pages: DocsPage[]; current: string; mark: (p: DocsPage) => ReactNode; LinkAs: LinkComponent | "a" }) {
  return (
    <ul className="ml-6 flex flex-col gap-px py-0.5">
      {soonLast(pages).map((p) => (
        <li key={p.id}>
          <LinkAs
            href={p.href}
            aria-current={current === p.id ? "page" : undefined}
            className={cn(
              "flex h-[30px] items-center gap-1.5 rounded-lg px-2 text-[13px] outline-none pointer-coarse:h-10",
              "text-muted-foreground hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
              "aria-[current=page]:bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)] aria-[current=page]:font-medium aria-[current=page]:text-foreground",
              "forced-colors:aria-[current=page]:outline forced-colors:aria-[current=page]:outline-1",
            )}
          >
            <span className="min-w-0 truncate">{p.label}</span>
            {p.soon ? <SoonBadge /> : mark(p)}
          </LinkAs>
        </li>
      ))}
    </ul>
  );
}

function MoreFilter({ filters, value, onPick }: { filters: DocsFilter[]; value: string; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const picked = filters.find((f) => f.id === value);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
    };
  }, [open]);
  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex h-7 items-center justify-center gap-0.5 rounded-[10px] bg-muted px-2.5 text-xs font-medium outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) focus-visible:ring-2 focus-visible:ring-ring/50 pointer-coarse:h-9",
          picked ? "text-foreground shadow-[inset_0_0_0_1px_var(--border)]" : "text-muted-foreground hover:text-foreground",
        )}
      >
        {picked ? picked.label : "More"}
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-3">
          <path d="M4.5 6.5 8 10l3.5-3.5" />
        </svg>
      </button>
      {open && (
        <div role="menu" aria-label="More filters" className="absolute right-0 top-full z-20 mt-1.5 flex w-40 flex-col rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              role="menuitemradio"
              aria-checked={value === f.id}
              onClick={() => {
                onPick(f.id);
                setOpen(false);
              }}
              className="flex h-8 items-center gap-2 rounded-[9px] px-2 text-left text-[13px] outline-none hover:bg-muted focus-visible:bg-muted"
            >
              {f.dot && <span className="size-1.5 rounded-full" style={{ background: f.dot }} aria-hidden="true" />}
              {f.label}
              {value === f.id && (
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="ml-auto size-3.5">
                  <path d="m3.5 8.5 3 3 6-7" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Pill({ n }: { n: number }) {
  if (n === 0) return null;
  return (
    <span className="inline-flex h-[17px] shrink-0 items-center rounded-full bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)] px-1.5 text-[10.5px] font-medium tabular-nums text-muted-foreground">
      <AnimatedNumber value={n} />
    </span>
  );
}

const FLAT_ROW =
  "flex h-7 min-w-0 items-center gap-1.5 rounded-[8px] px-3 text-[13px] text-muted-foreground outline-none hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 aria-[current=page]:bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)] aria-[current=page]:font-medium aria-[current=page]:text-foreground forced-colors:aria-[current=page]:outline forced-colors:aria-[current=page]:outline-1 pointer-coarse:h-9";

function FlatPage({ p, current, mark, LinkAs, className }: { p: DocsPage; current: string; mark: (p: DocsPage) => ReactNode; LinkAs: LinkComponent | "a"; className?: string }) {
  return (
    <LinkAs href={p.href} aria-current={current === p.id ? "page" : undefined} className={cn(FLAT_ROW, className)}>
      <span className="min-w-0 truncate" title={p.label}>
        {p.label}
      </span>
      {p.soon ? <SoonBadge /> : mark(p)}
    </LinkAs>
  );
}

/** A group in the flat layout: its row, then its pages on a tree line while open. */
function FlatGroup({ group, gkey, open, onToggle, current, mark, LinkAs, className }: { group: DocsGroup; gkey: string; open: boolean; onToggle: () => void; current: string; mark: (p: DocsPage) => ReactNode; LinkAs: LinkComponent | "a"; className?: string }) {
  const id = idFor(gkey);
  const pages = soonLast(group.pages);
  return (
    <li data-group={group.id}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} className={cn(FLAT_ROW, "w-full text-left", className)}>
        <Chevron open={open} className="-ml-0.5" />
        <span className="min-w-0 flex-1 truncate">{group.label}</span>
        <Pill n={liveCount(group.pages)} />
      </button>
      <Collapse id={id} open={open}>
        <ul className="ml-[18px] flex flex-col gap-px pt-px">
          {pages.map((p, i) => (
            <li key={p.id} className="relative pl-3">
              {/* The tree line: an elbow into this row, and the trunk on to the next one. */}
              <span aria-hidden="true" className="absolute top-0 left-0 h-1/2 w-2 rounded-bl-[6px] border-b border-l [border-color:color-mix(in_srgb,var(--foreground)_14%,transparent)]" />
              {i < pages.length - 1 && <span aria-hidden="true" className="absolute top-1/2 bottom-0 left-0 border-l [border-color:color-mix(in_srgb,var(--foreground)_14%,transparent)]" />}
              <FlatPage
                p={p}
                current={current}
                mark={mark}
                LinkAs={LinkAs}
                className="px-2 aria-[current=page]:bg-transparent aria-[current=page]:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_28%,transparent)]"
              />
            </li>
          ))}
        </ul>
      </Collapse>
    </li>
  );
}

/** Filtered results in the flat layout: every matching section as a collapsible tree of categories and pages. */
function FlatTree({
  sections,
  current,
  mark,
  LinkAs,
  isOpen,
  onToggle,
}: {
  sections: DocsSection[];
  current: string;
  mark: (p: DocsPage) => ReactNode;
  LinkAs: LinkComponent | "a";
  isOpen: (key: string) => boolean;
  onToggle: (key: string) => void;
}) {
  const sectionClass =
    "flex h-7 min-w-0 flex-1 items-center gap-2 rounded-[8px] px-1.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-foreground outline-none hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] focus-visible:ring-2 focus-visible:ring-ring/50 aria-[current=page]:bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)]";
  const categoryClass =
    "flex h-7 min-w-0 flex-1 items-center gap-2 rounded-[8px] px-1.5 text-[12.5px] font-medium text-muted-foreground outline-none hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 aria-[current=page]:bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)] aria-[current=page]:text-foreground";
  const branch = "ml-3 flex flex-col gap-2 border-l pl-2 pt-1 [border-color:color-mix(in_srgb,var(--foreground)_12%,transparent)]";
  return (
    <div className="flex flex-col gap-3 pt-0.5">
      {sections.map((s) => {
        const sid = idFor(s.id);
        const sOpen = isOpen(s.id);
        const sHead = (
          <>
            <span className="min-w-0 flex-1 truncate">{s.label}</span>
            <Pill n={liveCount(pagesOf(s))} />
          </>
        );
        return (
          <div key={s.id} className="flex flex-col">
            <div className="flex items-center gap-0.5">
              <FoldButton open={sOpen} label={s.label} controls={sid} onToggle={() => onToggle(s.id)} />
              {s.href ? (
                <LinkAs href={s.href} aria-current={current === s.id ? "page" : undefined} className={sectionClass}>
                  {sHead}
                </LinkAs>
              ) : (
                <span className={sectionClass}>{sHead}</span>
              )}
            </div>
            <Collapse id={sid} open={sOpen}>
              <div className={branch}>
                {s.pages && s.pages.length > 0 && (
                  <ul className="flex flex-col gap-px">
                    {soonLast(s.pages).map((p) => (
                      <li key={p.id}>
                        <FlatPage p={p} current={current} mark={mark} LinkAs={LinkAs} className="px-2" />
                      </li>
                    ))}
                  </ul>
                )}
                {s.categories?.map((c) => {
                  const key = `${s.id}/${c.id}`;
                  const cid = idFor(key);
                  const cOpen = isOpen(key);
                  const cHead = (
                    <>
                      <span className="min-w-0 flex-1 truncate">{c.label}</span>
                      <Pill n={liveCount(categoryPages(c))} />
                    </>
                  );
                  return (
                    <div key={c.id} className="flex flex-col">
                      <div className="flex items-center gap-0.5">
                        <FoldButton open={cOpen} label={c.label} controls={cid} onToggle={() => onToggle(key)} />
                        {c.href ? (
                          <LinkAs href={c.href} aria-current={current === c.id ? "page" : undefined} className={categoryClass}>
                            {cHead}
                          </LinkAs>
                        ) : (
                          <span className={categoryClass}>{cHead}</span>
                        )}
                      </div>
                      <Collapse id={cid} open={cOpen}>
                        <ul className="ml-3 flex flex-col gap-px border-l pl-2 pt-1 [border-color:color-mix(in_srgb,var(--foreground)_12%,transparent)]">
                          {soonLast(c.pages).map((p) => (
                            <li key={p.id}>
                              <FlatPage p={p} current={current} mark={mark} LinkAs={LinkAs} className="px-2" />
                            </li>
                          ))}
                          {c.groups?.map((g) => {
                            const gkey = `${key}/${g.id}`;
                            return <FlatGroup key={g.id} group={g} gkey={gkey} open={isOpen(gkey)} onToggle={() => onToggle(gkey)} current={current} mark={mark} LinkAs={LinkAs} className="px-2" />;
                          })}
                        </ul>
                      </Collapse>
                    </div>
                  );
                })}
              </div>
            </Collapse>
          </div>
        );
      })}
    </div>
  );
}

/** A docs library sidebar. Sticky inside its column; give the column a height (e.g. h-[calc(100dvh-4rem)]). */
export function DocsSidebar({
  sections,
  current,
  filters = [],
  chips = 3,
  filter: filterProp,
  onFilterChange,
  onSearch,
  searchLeading,
  isMac,
  renderMark,
  storageKey,
  footer,
  linkAs: LinkAs = "a",
  label = "Library",
  emptyText = "Nothing in this filter.",
  layout = "folds",
  top,
  className,
}: DocsSidebarProps) {
  const flat = layout === "flat";
  // Flat layout: the section on show. The current page's section, until the reader picks another tab.
  const currentSection = docsOpenKeys(sections, current)[0] ?? sections[0]?.id ?? "";
  const [pickedSection, setPickedSection] = useState<{ id: string; for: string } | null>(null);
  const shownSection = pickedSection && pickedSection.for === current ? pickedSection.id : currentSection;
  const [ownFilter, setOwnFilter] = useState(filters[0]?.id ?? "");
  const filterId = filterProp ?? ownFilter;
  const navRef = useRef<HTMLElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const pick = (id: string) => {
    if (filterProp === undefined) setOwnFilter(id);
    onFilterChange?.(id);
    navRef.current?.scrollTo({ top: 0 });
  };

  const [open, setOpen] = useState<Set<string>>(() => new Set(loadJSON<string[] | null>(storageKey, null) ?? docsOpenKeys(sections, current)));
  // The current page opens its section and category.
  const auto = docsOpenKeys(sections, current).join("|");
  const [autoFor, setAutoFor] = useState("");
  if (autoFor !== auto) {
    setAutoFor(auto);
    if (auto) setOpen((o) => (auto.split("|").every((k) => o.has(k)) ? o : new Set([...o, ...auto.split("|")])));
  }
  useEffect(() => saveJSON(storageKey, [...open]), [open, storageKey]);

  // Keep the current page in view: at once, also after a filter change, and again when its category has finished opening.
  useIsoLayoutEffect(() => {
    const reveal = () => {
      // The list scrolls on its own, or (flat layout on a phone) the whole sidebar does.
      const list = navRef.current;
      const nav = list && list.scrollHeight > list.clientHeight ? list : rootRef.current;
      const row = list?.querySelector<HTMLElement>('a[aria-current="page"]');
      if (!nav || !row) return;
      const a = row.getBoundingClientRect();
      const b = nav.getBoundingClientRect();
      if (a.top < b.top || a.bottom > b.bottom) nav.scrollTop += a.top - b.top - b.height / 3;
    };
    reveal();
    const t = window.setTimeout(reveal, 260);
    return () => window.clearTimeout(t);
  }, [current, filterId]);

  const toggle = (key: string) =>
    setOpen((o) => {
      const n = new Set(o);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });

  const active = filters.find((f) => f.id === filterId);
  const visible = active ? filterSections(sections, active.match) : sections;
  // A filter can search every section at once; the flat section tabs only browse one section.
  const globalFilter = flat && active?.scope === "all";
  const shown = globalFilter ? visible : visible.filter((s) => s.id === shownSection);
  const isOpen = (key: string) => Boolean(active?.expand) || open.has(key);
  // Filtered results are a tree: every branch starts open, changing the filter starts fresh, and closed branches are remembered.
  const treeKey = storageKey ? `${storageKey}:filter-tree` : undefined;
  const [treeClosed, setTreeClosed] = useState<Set<string>>(() => new Set(loadJSON<string[] | null>(treeKey, null) ?? []));
  const [treeFor, setTreeFor] = useState(filterId);
  if (treeFor !== filterId) {
    setTreeFor(filterId);
    setTreeClosed(new Set());
  }
  // A branch the reader closed opens again when it holds the page they went to.
  const [treeAuto, setTreeAuto] = useState("");
  if (treeAuto !== auto) {
    setTreeAuto(auto);
    const keys = auto.split("|");
    if (keys.some((k) => treeClosed.has(k))) setTreeClosed(new Set([...treeClosed].filter((k) => !keys.includes(k))));
  }
  useEffect(() => saveJSON(treeKey, [...treeClosed]), [treeClosed, treeKey]);
  const treeOpen = (key: string) => !treeClosed.has(key);
  const toggleTree = (key: string) =>
    setTreeClosed((cur) => {
      const n = new Set(cur);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
  const mark = renderMark ?? ((p: DocsPage) => <DocsMark page={p} />);
  const chipList = filters.slice(0, chips);
  const more = filters.slice(chips);

  return (
    <div ref={rootRef} className={cn("flex h-full min-h-0 flex-1 flex-col overflow-hidden", flat && "max-md:overflow-y-auto max-md:overscroll-contain", className)}>
      {(onSearch || searchLeading || filters.length > 0 || flat || top) && (
        <div className="flex shrink-0 flex-col gap-2 pb-3 pr-3.5">
          {top}
          {(onSearch || searchLeading) && (
            <div className="flex items-center gap-1.5">
              {searchLeading}
              {onSearch && (
                <button
                  type="button"
                  onClick={onSearch}
                  className="flex h-9 w-full min-w-0 flex-1 items-center gap-2 rounded-[10px] bg-[color-mix(in_srgb,var(--foreground)_6%,transparent)] px-2.5 text-[13px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 pointer-coarse:h-10"
                >
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" className="size-3.5">
                    <circle cx="7" cy="7" r="4.5" />
                    <path d="M10.5 10.5L13.5 13.5" />
                  </svg>
                  Search
                  <span className="ml-auto flex gap-0.5">
                    <Kbd size="sm">{isMac ? "⌘" : "Ctrl"}</Kbd>
                    <Kbd size="sm">K</Kbd>
                  </span>
                </button>
              )}
            </div>
          )}
          {flat && !globalFilter && sections.length > 1 && (
            <SegmentedControl
              role="tablist"
              aria-label="Sections"
              size="sm"
              className="w-full"
              value={shownSection}
              onValueChange={(id) => {
                setPickedSection({ id, for: current });
                navRef.current?.scrollTo({ top: 0 });
              }}
              options={sections.map((s) => ({
                value: s.id,
                id: `${idFor(s.id)}-tab`,
                controls: `${idFor(s.id)}-panel`,
                icon: s.icon,
                label: s.icon ? <span className="sr-only">{s.label}</span> : s.label,
              }))}
            />
          )}
          {filters.length > 1 && (
            <div className="flex items-center gap-1">
              <SegmentedControl
                aria-label="Show"
                size="sm"
                className="min-w-0 flex-1"
                value={chipList.some((f) => f.id === filterId) ? filterId : ""}
                onValueChange={pick}
                options={chipList.map((f) => ({ value: f.id, label: f.label }))}
              />
              {more.length > 0 && <MoreFilter filters={more} value={filterId} onPick={pick} />}
            </div>
          )}
        </div>
      )}

      <nav ref={navRef} aria-label={label} className={cn("kn-scroll-auto min-h-0 flex-1 overflow-y-auto overscroll-contain pr-2 pb-3", flat && "max-md:flex-none max-md:overflow-visible")}>
        {flat ? (
          globalFilter ? (
            shown.length ? (
              <FlatTree sections={shown} current={current} mark={mark} LinkAs={LinkAs} isOpen={treeOpen} onToggle={toggleTree} />
            ) : (
              <p className="px-3 py-6 text-center text-[12.5px] text-muted-foreground">{emptyText}</p>
            )
          ) : (
            <div className="flex flex-col gap-4 pt-0.5">
              {shown.map((s) => (
                <div key={s.id} role="tabpanel" id={`${idFor(s.id)}-panel`} aria-labelledby={`${idFor(s.id)}-tab`} className="flex flex-col gap-4">
                  {s.pages && s.pages.length > 0 && (
                    <ul className="flex flex-col gap-px">
                      {soonLast(s.pages).map((p) => (
                        <li key={p.id}>
                          <FlatPage p={p} current={current} mark={mark} LinkAs={LinkAs} />
                        </li>
                      ))}
                    </ul>
                  )}
                  {s.categories?.map((c) => {
                    const key = `${s.id}/${c.id}`;
                    const head = (
                      <>
                        <span className="truncate">{c.label}</span>
                        <Pill n={liveCount(categoryPages(c))} />
                      </>
                    );
                    const headClass = "flex h-6 items-center gap-2 px-3 text-[11px] font-medium uppercase tracking-[0.07em] text-muted-foreground/80 outline-none focus-visible:ring-2 focus-visible:ring-ring/50";
                    return (
                      <section key={c.id} aria-label={c.label}>
                        {c.href ? (
                          <LinkAs href={c.href} aria-current={current === c.id ? "page" : undefined} className={cn(headClass, "rounded-md hover:text-foreground aria-[current=page]:text-foreground")}>
                            {head}
                          </LinkAs>
                        ) : (
                          <h3 className={headClass}>{head}</h3>
                        )}
                        <ul className="mt-1 flex flex-col gap-px">
                          {soonLast(c.pages).map((p) => (
                            <li key={p.id}>
                              <FlatPage p={p} current={current} mark={mark} LinkAs={LinkAs} />
                            </li>
                          ))}
                          {c.groups?.map((g) => {
                            const gkey = `${key}/${g.id}`;
                            return <FlatGroup key={g.id} group={g} gkey={gkey} open={isOpen(gkey)} onToggle={() => toggle(gkey)} current={current} mark={mark} LinkAs={LinkAs} />;
                          })}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              ))}
              {!shown.length && <p className="px-3 py-6 text-center text-[12.5px] text-muted-foreground">{emptyText}</p>}
            </div>
          )
        ) : (
        <div className="flex flex-col gap-3">
          {visible.map((s) => {
            const id = idFor(s.id);
            const sOpen = isOpen(s.id);
            const on = current === s.id;
            const head = (
              <>
                {s.icon && <span className="grid size-4 place-items-center text-muted-foreground/80 [&>svg]:size-3.5">{s.icon}</span>}
                <span className="min-w-0 flex-1 truncate">{s.label}</span>
                {(s.count ?? Boolean(s.categories)) && <Count n={liveCount(pagesOf(s))} />}
              </>
            );
            const headClass = "flex h-8 min-w-0 flex-1 items-center gap-2 rounded-[9px] px-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 pointer-coarse:h-10";
            return (
              <div key={s.id}>
                <div className={cn("flex items-center gap-0.5 rounded-lg", on && ON)}>
                  {s.href ? (
                    <LinkAs href={s.href} aria-current={on ? "page" : undefined} className={headClass}>
                      {head}
                    </LinkAs>
                  ) : (
                    <span className={headClass}>{head}</span>
                  )}
                  <FoldButton open={sOpen} label={s.label} controls={id} onToggle={() => toggle(s.id)} />
                </div>
                <Collapse id={id} open={sOpen}>
                  <div className={cn("flex flex-col gap-px pl-1", s.categories?.length && "py-0.5")}>
                    {s.pages && s.pages.length > 0 && <Pages pages={s.pages} current={current} mark={mark} LinkAs={LinkAs} />}
                    {s.categories?.map((c) => {
                      const key = `${s.id}/${c.id}`;
                      const cid = idFor(key);
                      const cOpen = isOpen(key);
                      const cOn = current === c.id;
                      const inner = (
                        <>
                          <span className="min-w-0 flex-1 truncate">{c.label}</span>
                          <Count n={liveCount(categoryPages(c))} />
                        </>
                      );
                      const cClass = "flex h-[30px] min-w-0 flex-1 items-center gap-2 rounded-[8px] px-1 text-[13px] font-medium text-foreground/85 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 pointer-coarse:h-10";
                      return (
                        <div key={c.id}>
                          <div className={cn("flex h-[30px] items-center gap-0.5 rounded-lg pointer-coarse:h-10", cOn && ON)}>
                            <FoldButton open={cOpen} label={c.label} controls={cid} onToggle={() => toggle(key)} className="ml-0.5" />
                            {c.href ? (
                              <LinkAs href={c.href} aria-current={cOn ? "page" : undefined} className={cClass}>
                                {inner}
                              </LinkAs>
                            ) : (
                              <span className={cClass}>{inner}</span>
                            )}
                          </div>
                          <Collapse id={cid} open={cOpen}>
                            {c.pages.length > 0 && <Pages pages={c.pages} current={current} mark={mark} LinkAs={LinkAs} />}
                            {c.groups && c.groups.length > 0 && (
                              <div className="ml-[22px] flex flex-col gap-px py-0.5">
                                {c.groups.map((g) => {
                                  const gkey = `${key}/${g.id}`;
                                  const gid = idFor(gkey);
                                  const gOpen = isOpen(gkey);
                                  return (
                                    <div key={g.id} data-group={g.id}>
                                      <div className="flex h-7 items-center gap-0.5 pointer-coarse:h-10">
                                        <FoldButton open={gOpen} label={g.label} controls={gid} onToggle={() => toggle(gkey)} />
                                        <button
                                          type="button"
                                          tabIndex={-1}
                                          aria-hidden="true"
                                          onClick={() => toggle(gkey)}
                                          className="flex h-7 min-w-0 flex-1 items-center gap-2 rounded-[8px] px-1 text-left text-[12.5px] text-foreground/80 outline-none hover:text-foreground pointer-coarse:h-10"
                                        >
                                          <span className="min-w-0 flex-1 truncate">{g.label}</span>
                                          <Count n={liveCount(g.pages)} />
                                        </button>
                                      </div>
                                      <Collapse id={gid} open={gOpen}>
                                        <Pages pages={g.pages} current={current} mark={mark} LinkAs={LinkAs} />
                                      </Collapse>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </Collapse>
                        </div>
                      );
                    })}
                  </div>
                </Collapse>
              </div>
            );
          })}
          {visible.length === 0 && <p className="px-2 py-6 text-center text-[12.5px] text-muted-foreground">{emptyText}</p>}
        </div>
        )}
      </nav>

      {footer && <div className="mt-1 mr-3.5 shrink-0">{footer}</div>}
    </div>
  );
}
