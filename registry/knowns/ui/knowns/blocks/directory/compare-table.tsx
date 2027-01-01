"use client";
/** @registry name="compare-table" type="block" title="Compare table" description="Several apps side by side: one row per app with its icon and name, and your columns across, such as best for, price and needs. Under 640px of its own width each app becomes a short block of label and value, so nothing scrolls sideways. No scores or ranks." */
/**
 * CompareTable: a quiet comparison of a handful of items, for a collection page or an alternatives page.
 *
 * - Items go down, your columns go across. Cells are plain text or your own nodes; nothing is scored, ranked or numbered.
 * - The name links to the item when it has `href` (or is a button with `onSelect`); the rest of the row is text, so a
 *   row never holds two links.
 * - Under 640px of its own width the table is swapped for a list: each item is its name and a small list of label and
 *   value, in column order. Both are real markup (a table and a list of description lists); only one shows.
 * - Colours, radius and type come from the theme tokens and the --kn-dir-* variables shared with AppCard.
 */
import type { ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { AppIcon } from "./app-card";
import { DIR_META, DIR_RADIUS, DIR_TEXT } from "./directory-theme";

export interface CompareColumn {
  id: string;
  /** Column heading, e.g. "Best for". */
  label: string;
  /** "muted" for a secondary column such as requirements. Default "normal". */
  tone?: "normal" | "muted";
  /** Width of the column in the wide table, a CSS width such as "34%". Default: an equal share of what is left after the names (22%). */
  width?: string;
}

export interface CompareItem {
  id: string;
  name: string;
  /** An image URL or your own element; initials when missing. */
  icon?: string | ReactNode;
  href?: string;
  onSelect?: () => void;
  /** Per column id. Missing values show a dash, read as "Not listed". */
  values: Record<string, ReactNode>;
}

export interface CompareTableProps {
  items: CompareItem[];
  columns: CompareColumn[];
  /** Heading of the first column. Default "App". */
  itemLabel?: string;
  /** What the table compares, for screen readers (a visible heading is yours). Default "Compare". */
  caption?: string;
  /** Hide the icons. Default false. */
  hideIcons?: boolean;
  className?: string;
}

function Value({ v }: { v: ReactNode }) {
  if (v === undefined || v === null || v === "" || v === false)
    return (
      <>
        <span aria-hidden="true">-</span>
        <span className="sr-only">Not listed</span>
      </>
    );
  return <>{v}</>;
}

function ItemName({ item, hideIcons, size }: { item: CompareItem; hideIcons: boolean; size: "sm" | "md" }) {
  const icon = !hideIcons && <AppIcon name={item.name} icon={item.icon} size="row" className={size === "sm" ? "size-6" : "size-8"} />;
  const label = <span className="min-w-0 truncate font-medium text-foreground">{item.name}</span>;
  const cls = cn("inline-flex max-w-full min-w-0 items-center gap-2.5 rounded-sm text-left", focusRing);
  if (item.href)
    return (
      <a href={item.href} onClick={item.onSelect} className={cn(cls, "hover:underline hover:decoration-[color-mix(in_srgb,currentColor_35%,transparent)] hover:underline-offset-2")}>
        {icon}
        {label}
      </a>
    );
  if (item.onSelect)
    return (
      <button type="button" onClick={item.onSelect} className={cn(cls, "cursor-pointer hover:underline hover:decoration-[color-mix(in_srgb,currentColor_35%,transparent)] hover:underline-offset-2")}>
        {icon}
        {label}
      </button>
    );
  return (
    <span className={cn(cls, "rounded-none")}>
      {icon}
      {label}
    </span>
  );
}

/** Items down, your columns across; a list of label and value on a phone. */
export function CompareTable({ items, columns, itemLabel = "App", caption = "Compare", hideIcons = false, className }: CompareTableProps) {
  return (
    <div className={cn("@container w-full min-w-0", className)}>
      {/* Wide: a real table. */}
      <div className={cn("hidden overflow-hidden border border-border bg-card @[640px]:block", DIR_RADIUS)}>
        <table className={cn(DIR_TEXT, "w-full table-fixed border-collapse text-left leading-5")}>
          <caption className="sr-only">{caption}</caption>
          <colgroup>
            <col className="w-[22%]" />
            {columns.map((c) => (
              <col key={c.id} style={c.width ? { width: c.width } : undefined} />
            ))}
          </colgroup>
          <thead>
            <tr className={cn(DIR_META, "text-muted-foreground")}>
              <th scope="col" className="px-4 py-2.5 font-medium">
                {itemLabel}
              </th>
              {columns.map((c) => (
                <th key={c.id} scope="col" className="px-4 py-2.5 font-medium">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t border-border transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-[color-mix(in_srgb,var(--foreground)_2.5%,transparent)]">
                <th scope="row" className="px-4 py-2.5 font-normal">
                  <ItemName item={item} hideIcons={hideIcons} size="sm" />
                </th>
                {columns.map((c) => (
                  <td key={c.id} className={cn("px-4 py-2.5 align-middle break-words", c.tone === "muted" ? "text-muted-foreground" : "text-foreground/85")}>
                    <Value v={item.values[c.id]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Narrow: one short block per item. */}
      <ul aria-label={caption} className={cn("flex flex-col border border-border bg-card @[640px]:hidden", DIR_RADIUS)}>
        {items.map((item, i) => (
          <li key={item.id} className={cn("px-4 py-3.5", i > 0 && "border-t border-border")}>
            <ItemName item={item} hideIcons={hideIcons} size="md" />
            <dl className={cn(DIR_TEXT, "mt-2.5 grid grid-cols-[minmax(5.5rem,auto)_minmax(0,1fr)] gap-x-4 gap-y-1.5 leading-5")}>
              {columns.map((c) => (
                <div key={c.id} className="contents">
                  <dt className={cn(DIR_META, "leading-5 text-muted-foreground")}>{c.label}</dt>
                  <dd className={cn("m-0 min-w-0 break-words", c.tone === "muted" ? "text-muted-foreground" : "text-foreground/85")}>
                    <Value v={item.values[c.id]} />
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default CompareTable;
