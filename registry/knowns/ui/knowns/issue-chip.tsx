"use client";
/** @registry name="issue-chip" type="ui" title="Issue Chip" description="An issue as a small chip: status glyph, id and title, truncated to fit. Empty, it is a Create issue action that shows on hover or focus of its row." */
/**
 * The issue a line of text became, at the end of a row: an action item in meeting notes, a checklist line, a comment.
 * With an issue it is a chip (status ring, id, title) that opens it; without one it is a Create action that stays out
 * of the way until the row is hovered or focused, or `active` says the row has the caret.
 *
 * Inside a rich editor, render it outside the editable text (a widget after the row's paragraph, contenteditable off),
 * so an empty row still takes a caret.
 */
import type { ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { Kbd } from "./kbd";

export type IssueStatus = "backlog" | "todo" | "in-progress" | "in-review" | "blocked" | "done" | "canceled";

export const ISSUE_STATUSES: readonly IssueStatus[] = ["backlog", "todo", "in-progress", "in-review", "blocked", "done", "canceled"];

export const ISSUE_STATUS_LABEL: Record<IssueStatus, string> = {
  backlog: "Backlog",
  todo: "Todo",
  "in-progress": "In progress",
  "in-review": "In review",
  blocked: "Blocked",
  done: "Done",
  canceled: "Canceled",
};

const INK: Record<IssueStatus, string> = {
  backlog: "text-muted-foreground",
  todo: "text-muted-foreground",
  "in-progress": "text-sky-600 dark:text-sky-400",
  "in-review": "text-amber-600 dark:text-amber-400",
  blocked: "text-red-600 dark:text-red-400",
  done: "text-emerald-600 dark:text-emerald-400",
  canceled: "text-muted-foreground",
};

/**
 * The status as a 14px ring: dashed for backlog, hollow for todo, half for in progress, three quarters for in review,
 * a filled check for done, a cross for canceled and blocked. Decorative unless `label` is given.
 */
export function IssueStatusGlyph({ status, label, className }: { status: IssueStatus; label?: string; className?: string }) {
  const aria = label ? ({ role: "img", "aria-label": label } as const) : ({ "aria-hidden": true } as const);
  const c = cn("size-3.5 flex-none", INK[status], className);
  if (status === "done")
    return (
      <svg viewBox="0 0 16 16" fill="none" data-status={status} {...aria} className={c}>
        <circle cx="8" cy="8" r="6.5" fill="currentColor" />
        <path d="m5.2 8.2 1.9 1.9 3.7-4" stroke="var(--background)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  if (status === "canceled" || status === "blocked")
    return (
      <svg viewBox="0 0 16 16" fill="none" data-status={status} {...aria} className={c}>
        <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
        {status === "canceled" ? <path d="m5.8 5.8 4.4 4.4m0-4.4-4.4 4.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /> : <path d="M5 8h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
      </svg>
    );
  const fill = status === "in-progress" ? "M8 4a4 4 0 0 1 0 8Z" : status === "in-review" ? "M8 4a4 4 0 1 1-4 4h4Z" : undefined;
  return (
    <svg viewBox="0 0 16 16" fill="none" data-status={status} {...aria} className={c}>
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" strokeDasharray={status === "backlog" ? "2.4 2.2" : undefined} />
      {fill && <path d={fill} fill="currentColor" />}
    </svg>
  );
}

export interface IssueChipIssue {
  /** "WEB-128". */
  id: string;
  title?: string;
  status?: IssueStatus;
  /** A label for a status of your own; default the built-in label. */
  statusLabel?: string;
  /** Your own glyph instead of the status ring. */
  icon?: ReactNode;
  /** Who has it, read out and shown after the title when `showAssignee` is on. */
  assignee?: string;
}

export interface IssueChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className" | "onClick" | "type"> {
  /** The issue; null or left out shows the Create action. */
  issue?: IssueChipIssue | null;
  /** Opens the issue. With `href` the chip is a link. */
  onOpen?: (e: MouseEvent<HTMLElement>) => void;
  href?: string;
  /** Show the title after the id. Default true. */
  showTitle?: boolean;
  showAssignee?: boolean;
  /** Empty: creates an issue from the row. Leave out to render nothing. */
  onCreate?: () => void;
  /** Default "Create issue". */
  createLabel?: string;
  /** A key hint inside the Create action, such as "⌘ Enter" (split on spaces into keys). */
  shortcut?: string;
  /**
   * Empty: the row has the caret or the pointer, so the Create action shows. Without it the action shows when its
   * parent, or an ancestor marked `data-issue-row`, is hovered, and when it has focus.
   */
  active?: boolean;
  /** "sm" 20px, "md" 24px. Default "md". */
  size?: "sm" | "md";
  className?: string;
  /** Also called on a click, after onOpen or onCreate: a Popover trigger passes its own. */
  onClick?: (e: MouseEvent<HTMLElement>) => void;
  ref?: Ref<HTMLButtonElement>;
}

const SIZE = { sm: "h-5 gap-1 px-1.5 text-[11.5px]", md: "h-6 gap-1.5 px-2 text-[12px]" };

/** An issue as a chip, or a Create issue action while the row has none. */
export function IssueChip({ issue, onOpen, href, showTitle = true, showAssignee = false, onCreate, createLabel = "Create issue", shortcut, active, size = "md", className, onClick, ref, ...rest }: IssueChipProps) {
  if (issue) {
    const status = issue.status;
    const statusText = issue.statusLabel ?? (status ? ISSUE_STATUS_LABEL[status] : undefined);
    const name = [issue.id, issue.title, statusText, issue.assignee].filter(Boolean).join(", ");
    const body = (
      <>
        {issue.icon ?? (status ? <IssueStatusGlyph status={status} /> : null)}
        <span className="flex-none font-medium tabular-nums">{issue.id}</span>
        {showTitle && issue.title && <span className="min-w-0 truncate text-muted-foreground">{issue.title}</span>}
        {showAssignee && issue.assignee && <span className="flex-none text-muted-foreground">{`· ${issue.assignee}`}</span>}
      </>
    );
    const cls = cn(
      "inline-flex max-w-full min-w-0 items-center rounded-full bg-muted/70 align-middle leading-none text-foreground shadow-[0_0_0_1px_color-mix(in_srgb,var(--border)_70%,transparent)] transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)",
      (href || onOpen) && "hover:bg-[color-mix(in_srgb,var(--foreground)_8%,var(--muted))]",
      SIZE[size],
      focusRing,
      className,
    );
    if (href)
      return (
        <a href={href} onClick={onOpen} aria-label={name} title={issue.title} data-issue={issue.id} contentEditable={false} className={cls}>
          {body}
        </a>
      );
    if (onOpen || onClick)
      return (
        <button
          {...rest}
          ref={ref}
          type="button"
          onClick={(e) => {
            onOpen?.(e);
            onClick?.(e);
          }}
          aria-label={name}
          title={issue.title}
          data-issue={issue.id}
          contentEditable={false}
          className={cls}
        >
          {body}
        </button>
      );
    return (
      <span role="group" aria-label={name} title={issue.title} data-issue={issue.id} contentEditable={false} className={cls}>
        {body}
      </span>
    );
  }
  if (!onCreate) return null;
  const keys = shortcut?.split(/\s+/).filter(Boolean) ?? [];
  return (
    <button
      {...rest}
      ref={ref}
      type="button"
      data-issue-create=""
      data-active={active || undefined}
      contentEditable={false}
      onClick={(e) => {
        onCreate();
        onClick?.(e);
      }}
      title={shortcut ? `${createLabel} (${shortcut})` : createLabel}
      className={cn(
        "inline-flex flex-none items-center rounded-[7px] bg-card align-middle leading-none font-medium text-foreground shadow-[0_0_0_1px_var(--border)] transition-[opacity,background-color] duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-[color-mix(in_srgb,var(--foreground)_5%,var(--card))]",
        SIZE[size],
        active === undefined ? "opacity-0 focus-visible:opacity-100 pointer-coarse:opacity-100 [:hover>&]:opacity-100 [[data-issue-row]:hover_&]:opacity-100 [[data-issue-row]:focus-within_&]:opacity-100" : active ? "opacity-100" : "opacity-0 focus-visible:opacity-100",
        focusRing,
        className,
      )}
    >
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden className="size-3.5 flex-none">
        <path d="M8 3.5v9M3.5 8h9" />
      </svg>
      {createLabel}
      {keys.length > 0 && (
        <span aria-hidden className="ml-0.5 flex items-center gap-0.5 max-sm:hidden">
          {keys.map((k) => (
            <Kbd key={k} size="sm">
              {k}
            </Kbd>
          ))}
        </span>
      )}
    </button>
  );
}

export default IssueChip;
