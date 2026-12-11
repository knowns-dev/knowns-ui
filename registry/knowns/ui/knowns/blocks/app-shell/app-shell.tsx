"use client";
/** @registry name="app-shell" type="block" title="App Shell" description="The frame of a signed-in app: a sidebar with a workspace switcher, nav, pinned groups and a footer slot that folds to an icon rail (Cmd or Ctrl+B), and a sticky topbar with breadcrumb, search, notifications and the account menu. A modal sheet on mobile." */

/**
 * App Shell: the frame of a signed-in app. The Sidebar block (workspace switcher, nav tree with counts
 * and badges, pinned groups, a bottom slot for a usage meter or an upgrade card; an icon rail with
 * tooltips, remembered; a sheet on mobile) beside a topbar (sidebar toggle, breadcrumb, search for your
 * Command Menu, a notifications slot, your UserMenu) and the page. ⌘B / Ctrl+B toggles the sidebar.
 */
import { useEffect, useState, type ReactNode } from "react";
import { goToTop } from "@/registry/knowns/lib/knowns/home";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Breadcrumb, type BreadcrumbItem } from "../../breadcrumb";
import { Kbd } from "../../kbd";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarNav,
  SidebarProvider,
  SidebarSwitcher,
  SidebarTrigger,
  type SidebarNavProps,
  type SidebarNode,
  type SidebarWorkspace,
} from "../sidebar/sidebar";

export type { SidebarNode, SidebarWorkspace } from "../sidebar/sidebar";

export interface AppShellGroup {
  id: string;
  /** "Pinned", "Favorites"... */
  label: string;
  items: SidebarNode[];
  /** The label folds the group. Default true. */
  collapsible?: boolean;
  /** "caps": a small uppercase label, for a sidebar of grouped sections. Default "default". */
  labelStyle?: "default" | "caps";
}

export interface AppShellProps {
  children: ReactNode;
  /** Accessible name of the sidebar. Default "Main". */
  label?: string;

  /* Sidebar */
  /** The workspace switcher at the top. Leave out for a single workspace. */
  workspaces?: SidebarWorkspace[];
  workspace?: string;
  onWorkspaceChange?: (id: string) => void;
  /** Adds "Create workspace" to the switcher. */
  onCreateWorkspace?: () => void;
  /** The main nav tree. */
  nav: SidebarNode[];
  /** The current row id (in nav or any group). */
  active?: string;
  onSelect?: (node: SidebarNode) => void;
  linkAs?: SidebarNavProps["linkAs"];
  /** Pinned items, favourites: labelled groups under the main nav. */
  groups?: AppShellGroup[];
  /** The bottom of the sidebar: a usage meter, an upgrade card. Hidden in the rail. */
  sidebarFooter?: ReactNode;
  /** Expanded sidebar width in px. Default 256. */
  sidebarWidth?: number;
  /** Extra classes on the sidebar panel, e.g. to tighten its rows. */
  sidebarClassName?: string;

  /* Topbar */
  breadcrumb?: BreadcrumbItem[];
  /** Go to the app's home view. The breadcrumb's first crumb (the workspace) becomes the home control and calls it, then the page scrolls to the top. */
  onHome?: () => void;
  /** A search button (⌘K hint from 768px). Open your Command Menu in onOpen. */
  search?: { onOpen: () => void; label?: string };
  /** A notifications button or popover. */
  notifications?: ReactNode;
  /** Extra controls before the user, e.g. a "New" button. */
  actions?: ReactNode;
  /** Your UserMenu. */
  user?: ReactNode;

  /* State */
  /** Remembers the rail and the open branches under this localStorage key. */
  storageKey?: string;
  defaultCollapsed?: boolean;
  /** ⌘B / Ctrl+B toggles the sidebar. Default true. */
  hotkey?: boolean;
  /** Below this width the sidebar is a sheet. Default 768. */
  mobileBelow?: number;
  /**
   * "page" (default): the window scrolls; the sidebar and topbar stick. "fill": the shell fills its
   * parent and the main column scrolls, for an app that owns the whole viewport or a preview frame.
   */
  layout?: "page" | "fill";
  /**
   * Inside another page (a docs demo, a preview card): no main or complementary landmark of its own, so the host
   * page keeps one main. Pair with `labelPrefix` when a page shows more than one shell.
   */
  embedded?: boolean;
  /** Prefixes the shell's nav and breadcrumb names (e.g. "Demo" gives "Demo Main") so several shells on a page stay unique. */
  labelPrefix?: string;
  className?: string;
}

const SearchGlyph = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" className="size-4 shrink-0">
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.5 10.5L13.5 13.5" />
  </svg>
);

function TopbarSearch({ onOpen, label = "Search" }: { onOpen: () => void; label?: string }) {
  // Read after mount so the server and the first client render agree.
  const [mac, setMac] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the platform is read after mount so the server and first client render agree
  useEffect(() => setMac(/mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent)), []);
  return (
    <>
      <button
        type="button"
        onClick={onOpen}
        className="hidden h-8 w-56 min-w-0 items-center gap-2 rounded-[10px] bg-[color-mix(in_srgb,var(--foreground)_6%,transparent)] px-2.5 text-[13px] text-muted-foreground outline-none transition-[color,background-color,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color-mix(in_srgb,var(--foreground)_10%,transparent)] [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50 active:scale-[.97] md:flex"
      >
        <SearchGlyph />
        <span className="flex-1 truncate text-left">{label}</span>
        <span className="flex shrink-0 gap-0.5">
          <Kbd size="sm">{mac ? "⌘" : "Ctrl"}</Kbd>
          <Kbd size="sm">K</Kbd>
        </span>
      </button>
      <button
        type="button"
        onClick={onOpen}
        aria-label={label}
        className="grid size-8 shrink-0 place-items-center rounded-[9px] text-muted-foreground outline-none transition-[color,background-color,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50 active:scale-[.97] pointer-coarse:size-11 md:hidden"
      >
        <SearchGlyph />
      </button>
    </>
  );
}

export function AppShell({
  children,
  label = "Main",
  workspaces,
  workspace,
  onWorkspaceChange,
  onCreateWorkspace,
  nav,
  active,
  onSelect,
  linkAs,
  groups = [],
  sidebarFooter,
  sidebarWidth,
  sidebarClassName,
  breadcrumb,
  onHome,
  search,
  notifications,
  actions,
  user,
  storageKey,
  defaultCollapsed,
  hotkey = true,
  mobileBelow = 768,
  layout = "page",
  embedded = false,
  labelPrefix,
  className,
}: AppShellProps) {
  const fill = layout === "fill";
  const named = (name: string) => (labelPrefix ? `${labelPrefix} ${name}` : name);
  const Main = embedded ? "div" : "main";
  return (
    <SidebarProvider storageKey={storageKey} defaultCollapsed={defaultCollapsed} hotkey={hotkey} mobileBelow={mobileBelow} className={cn(fill ? "h-full min-h-0" : "min-h-dvh", className)}>
      {/* Without a switcher the sheet needs its own top row for the close button. */}
      <Sidebar label={named(label)} width={sidebarWidth} className={sidebarClassName} landmark={!embedded} sticky={!fill} sheetHeader={workspaces && workspaces.length > 0 ? undefined : label}>
        {workspaces && workspaces.length > 0 && (
          <SidebarHeader>
            <SidebarSwitcher workspaces={workspaces} value={workspace ?? workspaces[0]?.id ?? ""} onChange={onWorkspaceChange} onCreate={onCreateWorkspace} />
          </SidebarHeader>
        )}
        <SidebarContent className={cn(!workspaces?.length && "pt-3")}>
          <SidebarNav items={nav} active={active} onSelect={onSelect} linkAs={linkAs} label={named(label)} storageKey={storageKey && `${storageKey}:nav`} />
          {groups.map((g) => (
            <SidebarGroup key={g.id} label={g.label} collapsible={g.collapsible ?? true} labelStyle={g.labelStyle}>
              <SidebarNav items={g.items} active={active} onSelect={onSelect} linkAs={linkAs} label={named(g.label)} storageKey={storageKey && `${storageKey}:${g.id}`} />
            </SidebarGroup>
          ))}
        </SidebarContent>
        {sidebarFooter && (
          // The slot is hidden in the rail, its hairline and padding with it.
          <SidebarFooter className="group-data-[rail]/sb:hidden">{sidebarFooter}</SidebarFooter>
        )}
      </Sidebar>
      <SidebarInset className={cn(fill && "relative min-h-0 overflow-y-auto overscroll-contain")}>
        <header className="sticky top-0 z-30 flex h-14 min-w-0 shrink-0 items-center gap-2 border-b border-border/80 bg-background/90 px-3 backdrop-blur-md sm:px-4">
          <SidebarTrigger className="-ml-1" />
          {breadcrumb && breadcrumb.length > 0 && (
            <>
              <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-border/80" />
              {/* One line in the topbar; below 640px only the current page shows. */}
              <Breadcrumb
                items={onHome ? breadcrumb.map((item, i) => (i === 0 ? { ...item, href: undefined, onClick: () => (item.onClick?.(), onHome(), goToTop()) } : item)) : breadcrumb}
                aria-label={named("Breadcrumb")}
                size="sm"
                maxItems={3}
                className="min-w-0 flex-1 overflow-hidden [&_ol]:min-w-0 [&_ol]:flex-nowrap [&_li]:min-w-0 [&_li:last-child]:truncate max-sm:[&_li:not(:last-child)]:hidden max-sm:[&_li:last-child>span[aria-hidden]]:hidden"
              />
            </>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
            {search && <TopbarSearch {...search} />}
            {actions}
            {notifications}
            {user}
          </div>
        </header>
        <Main className="min-w-0 flex-1">{children}</Main>
      </SidebarInset>
    </SidebarProvider>
  );
}
