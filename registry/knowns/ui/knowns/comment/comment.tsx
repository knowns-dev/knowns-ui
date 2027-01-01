"use client";
/** @registry name="comment" type="ui" title="Comment" description="Comments for any page: a comment with @mentions, links and an edited mark, hover actions (react, reply, more), a reactions row, a thread that folds older replies and marks what is new, resolve and reopen, and a composer with an @mention picker for people and agents, attachments, Cmd+Enter to send and edit in place." */

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Fold, MOTION, MotionStyle, RowShell, prefersReducedMotion, useMotionList } from "@/registry/knowns/lib/knowns/motion";
import { Avatar } from "../avatar";
import { Button } from "../button";
import { Empty } from "../empty";
import { Menu, type MenuItem } from "../menu";
import { Skeleton } from "../skeleton";
import { Tooltip } from "../tooltip";
import { useAutosize } from "../chat-composer/use-autosize";
import { EmojiPicker } from "../emoji-picker/emoji-picker";
import { FLOAT_FADE, FLOAT_SURFACE, useFloating } from "../use-floating";
import {
  QUICK_REACTIONS,
  cast,
  countLabel,
  deleteStep,
  filterMentions,
  foldReplies,
  fromBody,
  insertMention,
  isSendKey,
  isThenable,
  mentionAt,
  moreLabel,
  parseBody,
  plainBody,
  reactionLabel,
  toBody,
  unreadFrom,
  whoWrote,
  type CommentAuthor,
  type CommentData,
  type CommentReaction,
  type DeleteStep,
} from "./comment-utils";

export * from "./comment-utils";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const Glyph = ({ d, className }: { d: string; className?: string }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className={cn("size-4", className)}>
    <path d={d} {...stroke} />
  </svg>
);
const G = {
  smile: "M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12zM5.75 9.5c.5.75 1.3 1.25 2.25 1.25s1.75-.5 2.25-1.25M6 6.5v.25M10 6.5v.25",
  smilePlus: "M13.9 7.1A6 6 0 1 1 8.9 2.1M5.75 9.5c.5.75 1.3 1.25 2.25 1.25s1.75-.5 2.25-1.25M6 6.5v.25M10 6.5v.25M12.5 1.5v4M10.5 3.5h4",
  reply: "M6.5 4L3 7.5 6.5 11M3.5 7.5H9a4 4 0 0 1 4 4v.5",
  dots: "M3.5 8h.01M8 8h.01M12.5 8h.01",
  clip: "M10.5 5.5l-4.25 4.25a1.25 1.25 0 0 0 1.75 1.75l4.5-4.5a2.5 2.5 0 0 0-3.5-3.5L4.5 8a3.75 3.75 0 0 0 5.25 5.25L13 10",
  at: "M10.5 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM10.5 8v1a1.75 1.75 0 0 0 3.5 0V8a6 6 0 1 0-2.5 4.9",
  check: "M3.5 8.5l3 3 6-7",
  x: "M4.5 4.5l7 7M11.5 4.5l-7 7",
  chevron: "M6 4l4 4-4 4",
};

/** An icon action's touch target: 44px under a finger, while the icon keeps its size. */
const TOUCH = "pointer-coarse:size-11 pointer-coarse:[&_svg]:size-[18px]";

/* ── Author ── */

/** The face or mark for an author: a photo for a person, the model logo for an agent, initials as the fallback. Both take the same box, so names and text line up under each other. */
export function CommentAvatar({ author, size = "sm", className }: { author: CommentAuthor; size?: "xs" | "sm" | "md"; className?: string }) {
  if (author.kind === "agent")
    return (
      <span aria-hidden="true" className={cn("flex flex-none items-center justify-center rounded-full bg-background ring-1 ring-foreground/10", size === "xs" ? "size-5" : size === "md" ? "size-8" : "size-6", className)}>
        {author.icon ? <span className="flex size-[60%] items-center justify-center [&>*]:size-full">{author.icon}</span> : <Avatar label={author.name} size="xs" decorative />}
      </span>
    );
  return <Avatar label={author.name} src={author.avatar} size={size} decorative className={className} />;
}

/** "Claude · Planner": the name, then the role muted. */
export function AuthorName({ author, className }: { author: CommentAuthor; className?: string }) {
  return (
    <span className={cn("min-w-0 truncate text-[13px] leading-5", className)}>
      <span className="font-semibold text-foreground">{author.name}</span>
      {author.role && <span className="text-muted-foreground"> · {author.role}</span>}
    </span>
  );
}

/* ── Body ── */

export interface CommentBodyProps {
  body: string;
  /** Called when a mention is clicked (open a profile, a hover card). Without it mentions are plain text. */
  onMention?: (id: string) => void;
  /** Draws a citation marker `[1]`. Without it the marker shows as small muted text. */
  renderCite?: (n: number) => ReactNode;
  /** Inline after the last word, e.g. a typing caret. */
  after?: ReactNode;
  className?: string;
}

/** The body with mentions as accent text, links underlined and citation markers. Line breaks are kept. */
export function CommentBody({ body, onMention, renderCite, after, className }: CommentBodyProps) {
  return (
    <p className={cn("text-[13.5px] leading-5 break-words whitespace-pre-wrap text-foreground", className)}>
      {parseBody(body).map((p, i) => {
        if (p.type === "text") return <span key={i}>{p.text}</span>;
        if (p.type === "mention")
          return onMention ? (
            <button key={i} type="button" onClick={() => onMention(p.id)} className="rounded-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring">
              @{p.name}
            </button>
          ) : (
            <span key={i} className="font-medium text-primary">
              @{p.name}
            </span>
          );
        if (p.type === "link")
          return (
            <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary">
              {p.text}
            </a>
          );
        return renderCite ? <span key={i}>{renderCite(p.n)}</span> : <sup key={i} className="text-[10.5px] text-muted-foreground">[{p.n}]</sup>;
      })}
      {after}
    </p>
  );
}

/* ── Reactions ── */

export interface CommentReactionsProps {
  reactions: CommentReaction[];
  /** Toggle the viewer's reaction. Without it the row is read-only. */
  onToggle?: (emoji: string) => void;
  /** Show the add button with the quick set. Default true when onToggle is set. */
  add?: boolean;
  /** The emoji just picked elsewhere (the hover bar): its pill pops once. */
  pop?: string | null;
  className?: string;
}

/** Emoji counts as pills; yours is highlighted. Click to add or take back. */
export function CommentReactions({ reactions, onToggle, add = !!onToggle, pop: popProp, className }: CommentReactionsProps) {
  const [own, setOwn] = useState<string | null>(null);
  const pop = popProp ?? own;
  if (!reactions.length && !add) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {reactions.map((r) => (
        <Tooltip key={r.emoji} content={reactionLabel(r)}>
          <button
            type="button"
            disabled={!onToggle}
            aria-pressed={!!r.mine}
            aria-label={reactionLabel(r)}
            onClick={() => onToggle?.(r.emoji)}
            className={cn(
              "inline-flex h-6 items-center gap-1 rounded-full px-2 text-[12px] font-medium tabular-nums ring-1 transition-colors pointer-coarse:h-8 pointer-coarse:px-2.5 duration-(--kn-dur-fast) ease-(--kn-ease-out) ring-inset motion-reduce:transition-none",
              r.mine ? "bg-primary/10 text-primary ring-primary/40" : "bg-card text-foreground ring-foreground/12 hover:bg-muted",
              // The confirm beat after a pick from the quick set: one pop, never on first render.
              pop === r.emoji && r.mine && "kn-pop [animation-duration:var(--kn-dur)] [animation-timing-function:var(--kn-ease-out)]",
            )}
          >
            <span aria-hidden="true">{r.emoji}</span>
            <span>{r.count}</span>
          </button>
        </Tooltip>
      ))}
      {add && onToggle && (
        <ReactionPicker
          small
          onPick={(e) => {
            setOwn(e);
            onToggle(e);
          }}
        />
      )}
    </div>
  );
}

/**
 * The quick set of reactions, in a floating row that opens from a smile button, with a last button that opens the full
 * emoji picker in the same panel. It is portaled out of any clipping container, prefers the space above and flips
 * below when there is none, and anchors to the whole hover bar so it never covers the bar it came from. Esc or a click
 * outside closes it and focus goes back to the button.
 */
function ReactionPicker({ onPick, small }: { onPick: (emoji: string) => void; small?: boolean }) {
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(false);
  const btn = useRef<HTMLElement | null>(null);
  const { floatingRef, style, placement, portalHost, closing, ready } = useFloating<HTMLElement, HTMLDivElement>({
    open,
    side: "top",
    align: "end",
    offset: 6,
    // In the hover bar, anchor to the whole bar so the row opens beside it, not over it.
    anchor: () => btn.current?.closest<HTMLElement>('[role="toolbar"]') ?? btn.current,
  });
  const toggle = () => {
    setFull(false);
    setOpen((o) => !o);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) requestAnimationFrame(() => btn.current?.querySelector<HTMLElement>("button")?.focus());
  };
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!btn.current?.contains(t) && !floatingRef.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open, floatingRef]);
  useEffect(() => {
    if (ready) floatingRef.current?.querySelector<HTMLElement>("button")?.focus();
  }, [ready, floatingRef]);
  const trigger = small ? (
    <button type="button" aria-label="Add a reaction" aria-expanded={open} aria-haspopup="true" onClick={toggle} className="inline-flex h-6 items-center rounded-full px-2 text-muted-foreground pointer-coarse:h-8 pointer-coarse:px-2.5 ring-1 ring-foreground/12 ring-inset hover:bg-muted hover:text-foreground">
      <Glyph d={G.smile} className="size-3.5" />
      <span aria-hidden="true" className="ml-0.5 text-[12px] leading-none">+</span>
    </button>
  ) : (
    <Button variant="ghost" size="xs" aria-label="Add a reaction" aria-expanded={open} aria-haspopup="true" icon={<Glyph d={G.smile} className="size-3.5" />} onClick={toggle} className={TOUCH} />
  );
  return (
    <span
      ref={btn}
      className="inline-flex"
    >
      {small ? trigger : <Tooltip content="React">{trigger}</Tooltip>}
      {portalHost &&
        createPortal(
          <div
            ref={floatingRef}
            role={full ? "dialog" : "group"}
            aria-label={full ? "Pick a reaction" : "Reactions"}
            data-state={closing ? "closed" : "open"}
            data-placement={placement}
            style={style}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                close();
              } else if (!full && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
                const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
                const at = all.indexOf(document.activeElement as HTMLButtonElement);
                all[(at + (e.key === "ArrowRight" ? 1 : -1) + all.length) % all.length]?.focus();
                e.preventDefault();
              }
            }}
            className={cn("z-50", full ? "overflow-hidden p-0" : "flex gap-0.5 p-1", FLOAT_SURFACE, FLOAT_FADE)}
          >
            {full ? (
              <EmojiPicker
                autoFocus
                frame={false}
                aria-label="Pick a reaction"
                onClose={() => close()}
                onSelect={(p) => {
                  onPick(p.emoji);
                  close();
                }}
              />
            ) : (
              <>
                {QUICK_REACTIONS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    aria-label={`React with ${e}`}
                    onClick={() => {
                      onPick(e);
                      close();
                    }}
                    className="flex size-8 items-center justify-center rounded-lg text-[17px] hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                  >
                    {e}
                  </button>
                ))}
                <span aria-hidden="true" className="mx-0.5 my-1.5 w-px bg-border" />
                <button
                  type="button"
                  aria-label="More reactions"
                  title="More reactions"
                  onClick={() => setFull(true)}
                  className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:text-foreground focus-visible:outline-none"
                >
                  <Glyph d={G.smilePlus} />
                </button>
              </>
            )}
          </div>,
          portalHost,
        )}
    </span>
  );
}

/* ── One comment ── */

export interface CommentItemProps {
  comment: CommentData;
  /** The viewer's id: Edit and Delete show on their own comments. */
  me?: string;
  onReact?: (emoji: string) => void;
  onReply?: () => void;
  /**
   * Saves an edit made in place. With it, Edit shows in the menu on the comments canEdit allows. Return a promise to
   * keep Save busy until it resolves; if it rejects, the error shows and the draft stays.
   */
  onEdit?: (body: string) => void | Promise<unknown>;
  /**
   * Deletes the comment. Return a promise to show it pending until it resolves; if it rejects, the error shows and the
   * comment stays.
   */
  onDelete?: () => void | Promise<unknown>;
  /** Who may edit this comment. Default: the viewer wrote it (author.id === me). */
  canEdit?: (comment: CommentData) => boolean;
  /** Who may delete this comment. Default: the viewer wrote it. */
  canDelete?: (comment: CommentData) => boolean;
  /** Ask "Delete this comment?" inline before onDelete runs. Default false. */
  confirmDelete?: boolean;
  /** Your own confirm step instead of the inline one: resolve true to delete. */
  onConfirmDelete?: (comment: CommentData) => boolean | Promise<boolean>;
  /** Draws the body yourself (Markdown, chips, images, code). Replaces the default body; the accessible name still comes from the comment's text. */
  renderBody?: (comment: CommentData) => ReactNode;
  /** The article's accessible name. Default: "author, time: the comment's text". */
  ariaLabel?: string;
  /** Extra rows in the "more" menu (Copy link, Mark unread, ...). */
  more?: MenuItem[];
  onMore?: (item: MenuItem) => void;
  /** People and agents the edit composer can mention. */
  people?: CommentAuthor[];
  onMention?: (id: string) => void;
  renderCite?: (n: number) => ReactNode;
  /** Extra content under the body: sources, a diff, a status. */
  children?: ReactNode;
  /** Inline after the body's last word, e.g. a typing caret. */
  bodyAfter?: ReactNode;
  /** A badge after the time, e.g. "Agent". */
  badge?: ReactNode;
  /** Highlighted, e.g. the comment a link points at. */
  active?: boolean;
  className?: string;
}

/** One comment: face, name and time, the body, reactions and a hover bar with React, Reply and More. Edits in place. */
export function CommentItem({
  comment,
  me,
  onReact,
  onReply,
  onEdit,
  onDelete,
  canEdit,
  canDelete,
  confirmDelete = false,
  onConfirmDelete,
  renderBody,
  ariaLabel,
  more = [],
  onMore,
  people = [],
  onMention,
  renderCite,
  children,
  bodyAfter,
  badge,
  active,
  className,
}: CommentItemProps) {
  const [editing, setEditing] = useState(false);
  const [pop, setPop] = useState<string | null>(null);
  const [del, setDel] = useState<DeleteStep>("idle");
  const mine = !!me && comment.author.id === me;
  const editable = canEdit ? canEdit(comment) : mine;
  const deletable = canDelete ? canDelete(comment) : mine;
  const items: MenuItem[] = [...(editable && onEdit ? [{ id: "edit", label: "Edit" }] : []), ...more, ...(deletable && onDelete ? [{ id: "delete", label: "Delete", danger: true }] : [])];
  const hasBar = !!(onReact || onReply || items.length);
  const pending = del === "pending";

  const runDelete = () => {
    if (!onDelete) return;
    setDel("pending");
    let r: void | Promise<unknown>;
    try {
      r = onDelete();
    } catch {
      setDel((d) => deleteStep(d, "fail"));
      return;
    }
    if (isThenable(r))
      r.then(
        () => setDel((d) => deleteStep(d, "done")),
        () => setDel((d) => deleteStep(d, "fail")),
      );
    else setDel("idle");
  };
  const askDelete = async () => {
    if (onConfirmDelete) {
      if (await onConfirmDelete(comment)) runDelete();
      return;
    }
    const next = deleteStep(del, "ask", confirmDelete);
    if (next === "pending") runDelete();
    else setDel(next);
  };

  return (
    <article
      data-slot="comment"
      data-pending={pending || undefined}
      aria-busy={pending || undefined}
      aria-label={ariaLabel ?? `${comment.author.name}, ${comment.time}: ${plainBody(comment.body)}`}
      className={cn(
        "group/comment relative flex gap-2.5 rounded-xl px-2.5 py-2 transition-[background-color,opacity] duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-foreground/[0.025] focus-within:bg-foreground/[0.025] has-[[aria-expanded=true]]:bg-foreground/[0.025] motion-reduce:transition-none",
        active && "bg-primary/[0.06] hover:bg-primary/[0.06]",
        pending && "opacity-60",
        className,
      )}
    >
      <CommentAvatar author={comment.author} className="mt-0.5" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-baseline gap-1.5">
          <AuthorName author={comment.author} />
          {badge}
          <span className="flex-none text-[12px] text-muted-foreground tabular-nums">{comment.time}</span>
          {comment.edited && <span className="flex-none text-[12px] text-muted-foreground">· edited</span>}
        </div>
        {editing && onEdit ? (
          <CommentComposer
            initial={comment.body}
            people={people}
            submitLabel="Save"
            placeholder="Edit the comment"
            autoFocus
            failedText={EDIT_FAILED}
            onSubmit={(body) => {
              const r = onEdit(body);
              if (isThenable(r)) return Promise.resolve(r).then(() => setEditing(false));
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        ) : renderBody ? (
          // Your own body; no empty paragraph is left when it draws nothing.
          <div data-slot="comment-body" className="min-w-0 text-[13.5px] leading-5 break-words text-foreground">
            {renderBody(comment)}
            {bodyAfter}
          </div>
        ) : (
          <CommentBody body={comment.body} onMention={onMention} renderCite={renderCite} after={bodyAfter} />
        )}
        {children}
        <Fold open={del === "confirm" || del === "failed"}>
          {del === "failed" ? (
            <p role="alert" className="flex flex-wrap items-center gap-x-2 pt-1 text-[12.5px] text-red-700 dark:text-red-300">
              {DELETE_FAILED}
              <button type="button" onClick={runDelete} className="font-medium underline underline-offset-2 hover:no-underline focus-visible:outline-2 focus-visible:outline-ring">
                Try again
              </button>
              <button type="button" onClick={() => setDel("idle")} className="text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                Dismiss
              </button>
            </p>
          ) : (
            <div role="group" aria-label="Delete this comment?" className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[12.5px] text-foreground">Delete this comment?</span>
              <Button size="xs" variant="secondary" onClick={() => setDel((d) => deleteStep(d, "no"))}>
                Cancel
              </Button>
              <Button size="xs" variant="destructive" onClick={runDelete}>
                Delete
              </Button>
            </div>
          )}
        </Fold>
        {/* Under a finger the reactions and the actions share one wrapping row; with a mouse this wrapper is not there and the bar floats. */}
        <div className={cn("contents pointer-coarse:flex pointer-coarse:flex-wrap pointer-coarse:items-center pointer-coarse:gap-1.5 pointer-coarse:empty:hidden", !!comment.reactions?.length && "pointer-coarse:mt-0.5")}>
          {!!comment.reactions?.length && !editing && <CommentReactions reactions={comment.reactions} onToggle={onReact} add={false} pop={pop} className="mt-0.5 pointer-coarse:contents pointer-coarse:[&>*:last-child]:mr-1.5" />}
          {hasBar && !editing && !pending && (
            <div
              role="toolbar"
              aria-label="Comment actions"
              className={cn(
                "absolute top-1.5 right-1.5 z-[1] flex items-center gap-0.5 rounded-lg bg-card p-0.5 opacity-0 shadow-xs ring-1 ring-foreground/10 transition-opacity duration-(--kn-dur-fast) ease-(--kn-ease-out) group-focus-within/comment:opacity-100 group-hover/comment:opacity-100 has-[[aria-expanded=true]]:opacity-100 motion-reduce:transition-none",
                // Under a finger there is no hover: the actions are always there, so they get their own place after the text
                // instead of covering it. The row takes 32px; the 44px targets reach a little past it.
                "pointer-coarse:static pointer-coarse:-my-1.5 pointer-coarse:-ml-3 pointer-coarse:gap-0 pointer-coarse:bg-transparent pointer-coarse:p-0 pointer-coarse:opacity-100 pointer-coarse:shadow-none pointer-coarse:ring-0",
              )}
            >
              {onReact && (
                <ReactionPicker
                  onPick={(e) => {
                    setPop(e);
                    onReact(e);
                  }}
                />
              )}
              {onReply && (
                <Tooltip content="Reply">
                  <Button variant="ghost" size="xs" aria-label="Reply" icon={<Glyph d={G.reply} className="size-3.5" />} onClick={onReply} className={TOUCH} />
                </Tooltip>
              )}
              {!!items.length && (
                <Menu
                  aria-label="More actions"
                  align="end"
                  items={items}
                  onSelect={(it) => {
                    if (it.id === "edit") setEditing(true);
                    else if (it.id === "delete") void askDelete();
                    else onMore?.(it);
                  }}
                  trigger={<Button variant="ghost" size="xs" aria-label="More actions" icon={<Glyph d={G.dots} className="size-3.5" />} className={TOUCH} />}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

const DELETE_FAILED = "Couldn't delete the comment.";
const EDIT_FAILED = "Couldn't save. Your edit is kept, try again.";

/* ── Composer ── */

export interface CommentAttachment {
  id: string;
  name: string;
  /** "12 KB", "PNG". */
  meta?: string;
}

export interface CommentComposerProps {
  /** Called with the body (mentions as `@[Name](id)`) on Send or Cmd+Enter. Return a promise to show a busy Send until it settles. */
  onSubmit: (body: string, attachments: CommentAttachment[]) => void | Promise<unknown>;
  /** Shows Cancel and makes Esc cancel (edit in place, a reply box that can close). */
  onCancel?: () => void;
  /** People and agents for the @ picker. */
  people?: CommentAuthor[];
  /** Starting body, e.g. the comment being edited. */
  initial?: string;
  placeholder?: string;
  submitLabel?: string;
  /** Shows the attach button; called with the files picked. Return the attachments to list. */
  onAttach?: (files: File[]) => CommentAttachment[] | Promise<CommentAttachment[]>;
  autoFocus?: boolean;
  disabled?: boolean;
  /** Growth limit before the box scrolls. Default 8 lines. */
  maxRows?: number;
  /** Shown under the box when the promise onSubmit returned rejects; the text stays. */
  failedText?: string;
  className?: string;
}

/** A comment box: @ opens a picker of people and agents, Cmd+Enter sends, Esc cancels an edit. */
export function CommentComposer({ onSubmit, onCancel, people = [], initial = "", placeholder = "Reply, @ to mention", submitLabel = "Send", onAttach, autoFocus, disabled, maxRows = 8, failedText = "Couldn't send. Your text is kept, try again.", className }: CommentComposerProps) {
  const start = fromBody(initial, people);
  const [text, setText] = useState(start.text);
  const [picked, setPicked] = useState<CommentAuthor[]>(start.picked);
  const [files, setFiles] = useState<CommentAttachment[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState<{ start: number; query: string } | null>(null);
  const [hi, setHi] = useState(0);
  const ta = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  useAutosize(ta, text, maxRows);
  useEffect(() => {
    if (!autoFocus) return;
    const el = ta.current;
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
  }, [autoFocus]);

  const hits = query ? filterMentions(people, query.query) : [];
  const open = !!query && hits.length > 0;
  const empty = !text.trim() && !files.length;

  const readCaret = (value: string) => {
    const caret = ta.current?.selectionStart ?? value.length;
    const q = people.length ? mentionAt(value, caret) : null;
    setQuery(q);
    if (q?.query !== query?.query) setHi(0);
  };
  const pick = (who: CommentAuthor) => {
    if (!query) return;
    const caret = ta.current?.selectionStart ?? text.length;
    const next = insertMention(text, query.start, caret, who);
    setText(next.text);
    setPicked((p) => (p.some((a) => a.id === who.id) ? p : [...p, who]));
    setQuery(null);
    requestAnimationFrame(() => {
      ta.current?.focus();
      ta.current?.setSelectionRange(next.caret, next.caret);
    });
  };
  const send = async () => {
    if (empty || busy || disabled) return;
    setFailed(false);
    const r = onSubmit(toBody(text, picked), files);
    if (isThenable(r)) {
      setBusy(true);
      try {
        await r;
      } catch {
        // Keep the text and say so; the person tries again.
        setFailed(true);
        return;
      } finally {
        setBusy(false);
      }
    }
    if (!onCancel) {
      setText("");
      setPicked([]);
      setFiles([]);
    }
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setHi((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        pick(hits[hi]!);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setQuery(null);
        return;
      }
    }
    if (isSendKey(e)) {
      e.preventDefault();
      void send();
    } else if (e.key === "Escape" && onCancel) {
      e.preventDefault();
      e.stopPropagation();
      onCancel();
    }
  };

  return (
    <div data-slot="comment-composer" className={cn("relative", className)}>
      {open && (
        <ul id={listId} role="listbox" aria-label="Mention someone" className="absolute bottom-full left-0 z-30 mb-1.5 w-72 max-w-full overflow-hidden rounded-xl bg-popover p-1 shadow-lg ring-1 ring-foreground/10">
          {hits.map((a, i) => (
            <li
              key={a.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === hi}
              onPointerDown={(e) => {
                e.preventDefault();
                pick(a);
              }}
              onPointerMove={() => setHi(i)}
              className={cn("flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5", i === hi && "bg-muted")}
            >
              <CommentAvatar author={a} size="sm" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[13px] leading-5 font-medium">{a.name}</span>
                <span className="truncate text-[12px] leading-4 text-muted-foreground">{[a.note ?? a.role, a.kind === "agent" ? "agent" : null].filter(Boolean).join(" · ")}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-1.5 rounded-xl bg-card px-3 pt-2.5 pb-2 ring-1 ring-foreground/12 transition-shadow duration-(--kn-dur-fast) ease-(--kn-ease-out) focus-within:ring-foreground/40 motion-reduce:transition-none">
        <textarea
          ref={ta}
          rows={1}
          value={text}
          disabled={disabled}
          placeholder={placeholder}
          aria-label={placeholder}
          aria-controls={open ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={open ? `${listId}-${hi}` : undefined}
          onChange={(e) => {
            setText(e.target.value);
            readCaret(e.target.value);
          }}
          aria-invalid={failed || undefined}
          onKeyDown={onKey}
          onClick={() => readCaret(text)}
          onBlur={() => setQuery(null)}
          className="w-full resize-none bg-transparent text-[13.5px] leading-5 text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60 pointer-coarse:text-[16px] pointer-coarse:leading-6"
        />
        {!!files.length && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Attachments">
            {files.map((f) => (
              <li key={f.id} className="flex h-7 items-center gap-1.5 rounded-lg bg-muted pr-1 pl-2 text-[12px]">
                <Glyph d={G.clip} className="size-3.5 text-muted-foreground" />
                <span className="max-w-40 truncate font-medium">{f.name}</span>
                {f.meta && <span className="text-muted-foreground">{f.meta}</span>}
                <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((x) => x.filter((y) => y.id !== f.id))} className="rounded p-0.5 text-muted-foreground hover:bg-foreground/8 hover:text-foreground">
                  <Glyph d={G.x} className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center gap-1">
          {onAttach && (
            <>
              <input
                ref={fileRef}
                type="file"
                multiple
                hidden
                onChange={async (e) => {
                  const list = [...(e.target.files ?? [])];
                  e.target.value = "";
                  if (list.length) {
                    const added = await onAttach(list);
                    setFiles((x) => [...x, ...added]);
                  }
                }}
              />
              <Tooltip content="Attach a file">
                <Button variant="ghost" size="xs" aria-label="Attach a file" icon={<Glyph d={G.clip} className="size-3.5" />} onClick={() => fileRef.current?.click()} disabled={disabled} className={cn(TOUCH, "pointer-coarse:-my-1 pointer-coarse:-ml-2.5")} />
              </Tooltip>
            </>
          )}
          {!!people.length && (
            <Tooltip content="Mention someone">
              <Button
                variant="ghost"
                size="xs"
                aria-label="Mention someone"
                icon={<Glyph d={G.at} className="size-3.5" />}
                className={cn(TOUCH, "pointer-coarse:-my-1 pointer-coarse:-ml-2.5")}
                disabled={disabled}
                onClick={() => {
                  const el = ta.current;
                  if (!el) return;
                  const caret = el.selectionStart ?? text.length;
                  const pad = caret > 0 && !/\s/.test(text[caret - 1]!) ? " @" : "@";
                  const next = text.slice(0, caret) + pad + text.slice(caret);
                  setText(next);
                  setQuery({ start: caret + pad.length - 1, query: "" });
                  setHi(0);
                  requestAnimationFrame(() => {
                    el.focus();
                    el.setSelectionRange(caret + pad.length, caret + pad.length);
                  });
                }}
              />
            </Tooltip>
          )}
          <span className="mr-1.5 ml-auto hidden text-[11.5px] text-muted-foreground sm:inline pointer-coarse:hidden">{onCancel ? "Esc to cancel" : "⌘ Enter"}</span>
          {onCancel && (
            <Button variant="secondary" size="sm" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button size="sm" className={cn(!onCancel && "max-sm:ml-auto pointer-coarse:ml-auto")} onClick={() => void send()} disabled={empty || disabled} loading={busy}>
            {submitLabel}
          </Button>
        </div>
      </div>
      <Fold open={failed}>
        <p role="alert" className="pt-1.5 text-[12.5px] text-red-700 dark:text-red-300">
          {failed ? failedText : null}
        </p>
      </Fold>
    </div>
  );
}

/* ── Thread ── */

export interface CommentThreadProps {
  /** The first comment, then the replies, oldest first. */
  comments: CommentData[];
  /** A line on top, e.g. what the thread is about. */
  title?: ReactNode;
  /** The viewer's id. */
  me?: string;
  /** Comments after this time (ms), by others, sit under a "N new" divider and never fold away. */
  lastReadAt?: number;
  /** Replies that show before older ones fold into "Show N more replies". Default 3. */
  keep?: number;
  resolved?: boolean;
  /** Shows Resolve (and Reopen when resolved). */
  onResolve?: (resolved: boolean) => void;
  /** Who resolved it and when, for the collapsed line: "by Ines, Jan 20". */
  resolvedBy?: string;
  /** What shows under the resolved line, e.g. a summary. */
  resolvedNote?: ReactNode;
  /** Shows the reply box. */
  onReply?: (body: string, attachments: CommentAttachment[]) => void | Promise<unknown>;
  onReact?: (commentId: string, emoji: string) => void;
  /** Saves an edit. Return a promise to keep Save busy; a rejection shows the error and keeps the draft. */
  onEdit?: (commentId: string, body: string) => void | Promise<unknown>;
  /** Deletes a comment. Return a promise to show it pending; a rejection shows the error and keeps the comment. */
  onDelete?: (commentId: string) => void | Promise<unknown>;
  /** Who may edit a comment. Default: the viewer wrote it. */
  canEdit?: (comment: CommentData) => boolean;
  /** Who may delete a comment, e.g. an admin any. Default: the viewer wrote it. */
  canDelete?: (comment: CommentData) => boolean;
  /** Ask "Delete this comment?" inline first. Default false. */
  confirmDelete?: boolean;
  /** Your own confirm step instead: resolve true to delete. */
  onConfirmDelete?: (comment: CommentData) => boolean | Promise<boolean>;
  /** Draws every comment's body yourself (Markdown, chips, images). */
  renderBody?: (comment: CommentData) => ReactNode;
  /** Each comment's accessible name, when its text alone does not read well. */
  commentLabel?: (comment: CommentData) => string;
  /** With no comments: the one line that says why. Default "No comments yet." */
  emptyText?: ReactNode;
  /** Your own reply box. It gets the props the built-in composer would; render CommentComposer with them, or anything else. */
  renderComposer?: (props: CommentComposerProps) => ReactNode;
  /** People and agents for mentions. */
  people?: CommentAuthor[];
  onMention?: (id: string) => void;
  onAttach?: CommentComposerProps["onAttach"];
  /** Draws one comment yourself, e.g. an agent reply with sources. Return undefined to use the default. */
  renderComment?: (comment: CommentData, item: (extra?: Partial<CommentItemProps>) => ReactNode) => ReactNode;
  /** Something under the last comment, before the reply box: a streaming reply, a suggestion. */
  footer?: ReactNode;
  /** Header actions next to Resolve. */
  actions?: ReactNode;
  /** No card around it (inside a panel that already has one). */
  bare?: boolean;
  className?: string;
}

/** A thread: the first comment, folded older replies, a "N new" divider, a reply box, and resolve and reopen. */
export function CommentThread({
  comments,
  title,
  me,
  lastReadAt,
  keep = 3,
  resolved,
  onResolve,
  resolvedBy,
  resolvedNote,
  onReply,
  onReact,
  onEdit,
  onDelete,
  canEdit,
  canDelete,
  confirmDelete,
  onConfirmDelete,
  renderBody,
  commentLabel,
  emptyText = "No comments yet.",
  renderComposer,
  people,
  onMention,
  onAttach,
  renderComment,
  footer,
  actions,
  bare,
  className,
}: CommentThreadProps) {
  const [expanded, setExpanded] = useState(false);
  const [peek, setPeek] = useState(false);
  const [replying, setReplying] = useState(false);
  const replyRef = useRef<HTMLDivElement>(null);
  const [head, ...replies] = comments;
  const unread = unreadFrom(comments, lastReadAt, me);
  const unreadReply = unread > 0 ? unread - 1 : -1;
  const fold = foldReplies(replies.length, { keep, expanded, unread: unreadReply });
  const hiddenAuthors = replies.slice(0, fold.hidden).map((c) => c.author);
  const rows = useMotionList(
    fold.shown.map((i) => replies[i]!),
    (c) => c.id,
  );
  useEffect(() => {
    if (replying) replyRef.current?.querySelector("textarea")?.focus();
  }, [replying]);
  // Resolve and reopen fold one part away while the other opens. `moving` is on while the comments unfold: the fold clips
  // them only then, so the mention picker can reach over the thread's edge the rest of the time.
  const root = useRef<HTMLElement>(null);
  const [was, setWas] = useState(!!resolved);
  const [moving, setMoving] = useState(false);
  if (was !== !!resolved) {
    setWas(!!resolved);
    setMoving(true);
  }
  // A caller often drops the note in the same render that reopens. The last one stays until the comments are back, or the
  // card would fall to nothing first.
  const [note, setNote] = useState(resolvedNote);
  if (resolved && note !== resolvedNote) setNote(resolvedNote);
  useEffect(() => {
    if (!moving) return;
    const t = setTimeout(() => setMoving(false), prefersReducedMotion() ? 0 : MOTION.glide);
    return () => clearTimeout(t);
  }, [moving, resolved]);
  // The button that was pressed goes away with its row: keyboard focus moves on to the one that undoes it.
  useLayoutEffect(() => {
    const on = document.activeElement;
    if (on?.closest('[data-slot="comment-thread"]') !== root.current) return;
    if (resolved && on?.hasAttribute("data-comment-resolve")) root.current?.querySelector<HTMLElement>("[data-comment-reopen]")?.focus({ preventScroll: true });
    else if (!resolved && on?.hasAttribute("data-comment-reopen")) root.current?.querySelector<HTMLElement>("[data-comment-resolve]")?.focus({ preventScroll: true });
  }, [resolved]);
  const composerProps: CommentComposerProps | null = onReply ? { people, onAttach, onSubmit: (b, a) => onReply(b, a) } : null;
  const composer = composerProps && (
    <div ref={replyRef} className="px-3.5 pb-3.5">
      {renderComposer ? renderComposer(composerProps) : <CommentComposer {...composerProps} />}
    </div>
  );

  // No comments: one line that says so, and the reply box so the first one can be written.
  if (!head)
    return (
      <section data-slot="comment-thread" data-empty="" aria-label={typeof title === "string" ? title : "Comment thread"} className={cn(!bare && "rounded-2xl bg-card ring-1 ring-foreground/10", className)}>
        {(title || actions) && (
          <header className="flex items-start gap-2 px-3.5 pt-3 pb-1">
            <div className="min-w-0 flex-1">{title && <h3 className="truncate text-[13.5px] leading-5 font-semibold">{title}</h3>}</div>
            {actions}
          </header>
        )}
        <p className={cn("px-3.5 text-[13px] leading-5 text-muted-foreground", title || actions ? "pt-1 pb-3" : "py-3")}>{emptyText}</p>
        {footer}
        {composer}
      </section>
    );

  const item = (c: CommentData) =>
    function DefaultItem(extra: Partial<CommentItemProps> = {}) {
      return (
    <CommentItem
      comment={c}
      me={me}
      people={people}
      onMention={onMention}
      onReact={onReact ? (e) => onReact(c.id, e) : undefined}
      onReply={onReply ? () => setReplying(true) : undefined}
      onEdit={onEdit ? (b) => onEdit(c.id, b) : undefined}
      onDelete={onDelete ? () => onDelete(c.id) : undefined}
      canEdit={canEdit}
      canDelete={canDelete}
      confirmDelete={confirmDelete}
      onConfirmDelete={onConfirmDelete}
      renderBody={renderBody}
      ariaLabel={commentLabel?.(c)}
      {...extra}
    />
      );
    };
  const draw = (c: CommentData) => renderComment?.(c, item(c)) ?? item(c)();
  const newCount = unread >= 0 ? comments.length - unread : 0;

  const hasHeader = !!(title || onResolve || actions);
  return (
    <section
      data-slot="comment-thread"
      data-resolved={resolved ? "" : undefined}
      aria-label={resolved ? (typeof title === "string" ? `${title}, resolved` : "Resolved thread") : typeof title === "string" ? title : "Comment thread"}
      className={cn(!bare && "rounded-2xl bg-card ring-1 ring-foreground/10", className)}
      ref={root}
    >
      <MotionStyle />
      {/* The open header and the resolved line share one cell, so the row goes from one height to the other and never adds them up. */}
      <div className={cn("grid grid-cols-[minmax(0,1fr)] items-start [&>*]:col-start-1 [&>*]:row-start-1", title && hasHeader && "min-h-12 pointer-coarse:min-h-14")}>
        {hasHeader && (
          <Fold open={!resolved}>
            <header inert={resolved || undefined} className="flex items-start gap-2 px-3.5 pt-3 pb-1">
              <div className="min-w-0 flex-1">
                {title && <h3 className="truncate text-[13.5px] leading-5 font-semibold">{title}</h3>}
                <p className="text-[12px] leading-4 text-muted-foreground">
                  {countLabel(comments.length)}
                  {cast(comments) && ` · ${cast(comments)}`}
                </p>
              </div>
              {actions}
              {onResolve && (
                <Button data-comment-resolve="" variant="secondary" size="sm" icon={<Glyph d={G.check} className="size-3.5" />} onClick={() => onResolve(true)}>
                  Resolve
                </Button>
              )}
            </header>
          </Fold>
        )}
        <Fold open={!!resolved}>
          <div inert={!resolved || undefined} className="flex min-w-0 items-center gap-2.5 px-3.5 py-2.5">
            <span className="inline-flex h-5 flex-none items-center gap-1 rounded-md bg-emerald-500/12 px-1.5 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-300">
              <Glyph d={G.check} className="size-3" />
              Resolved
            </span>
            <span className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
              {title && <span className="font-medium text-foreground">{title} · </span>}
              {countLabel(comments.length)}
              {resolvedBy && ` · ${resolvedBy}`}
            </span>
            {onResolve && (
              <Button data-comment-reopen="" variant="ghost" size="sm" onClick={() => onResolve(false)}>
                Reopen
              </Button>
            )}
          </div>
        </Fold>
      </div>
      {/* The comments and what is left of them share one cell too, so the height is that of the taller one. The resolved part
          takes its full height at once and gives it up only after the comments are back: the card shrinks or grows, never both. */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start [&>*]:col-start-1 [&>*]:row-start-1">
        {/* The comments fold away over a longer beat than a normal exit: it is the largest thing here, and seeing it go is the point. */}
        <Fold open={!resolved} ms={MOTION.slow} className={cn("[transition-duration:var(--kn-dur-slow)]!", !resolved && !moving && "[&>*]:overflow-visible!")}>
          <div inert={resolved || undefined}>
            <div className="flex flex-col gap-0.5 px-1.5 pt-2 pb-1.5">
              {draw(head)}
              {fold.hidden > 0 && (
                <button
                  type="button"
                  onClick={() => setExpanded(true)}
                  className="ml-10 flex items-center gap-1.5 self-start rounded-md px-1 py-1 text-left text-[12.5px] focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-10"
                >
                  <span className="font-medium text-primary hover:underline">{moreLabel(fold.hidden)}</span>
                  <span className="text-muted-foreground">{whoWrote(hiddenAuthors)}</span>
                </button>
              )}
              <ul className="flex flex-col gap-0.5">
                {rows.map((r) => {
                  const idx = replies.indexOf(r.item) + 1;
                  return (
                    <RowShell key={r.key} row={r}>
                      {idx === unread && (
                        <div role="separator" aria-label={`${newCount} new`} className="flex items-center gap-2 px-2.5 py-1.5">
                          <span className="h-px flex-1 bg-red-500/40" />
                          <span className="text-[11.5px] font-medium text-red-600 dark:text-red-400">{newCount} new</span>
                          <span className="h-px flex-1 bg-red-500/40" />
                        </div>
                      )}
                      {draw(r.item)}
                    </RowShell>
                  );
                })}
              </ul>
              {footer}
            </div>
            {composer}
          </div>
        </Fold>
        <Fold open={!!resolved || moving} className={cn(resolved && "transition-none!")}>
          <div inert={!resolved || undefined} data-kn-m={resolved && moving ? "arrive" : undefined} className={cn("transition-opacity duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none", !resolved && "opacity-0")}>
            {note && <div className="px-3.5 pb-3">{note}</div>}
            <div className="px-3.5 pb-3">
              <button type="button" aria-expanded={peek} onClick={() => setPeek((p) => !p)} className="inline-flex items-center gap-1 rounded-sm text-[12.5px] font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-10">
                <Glyph d={G.chevron} className={cn("size-3 transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none", peek && "rotate-90")} />
                {peek ? "Hide comments" : `Show ${countLabel(comments.length)}`}
              </button>
              <Fold open={peek}>
                <div className="mt-2 flex flex-col gap-0.5">
                  {comments.map((c) => (
                    <CommentItem key={c.id} comment={c} renderBody={renderBody} ariaLabel={commentLabel?.(c)} />
                  ))}
                </div>
              </Fold>
            </div>
          </div>
        </Fold>
      </div>
    </section>
  );
}

/* ── Empty and loading ── */

/** No comments yet, and how to start one. */
export function CommentEmpty({ title = "No comments yet", description = "Select text or press C to start a thread.", action, className }: { title?: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) {
  return <Empty bordered size="sm" title={title} description={description} actions={action} className={cn("py-8", className)} />;
}

/** Placeholder rows while comments load. */
export function CommentSkeleton({ rows = 2, className }: { rows?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading comments" className={cn("flex flex-col gap-4 p-3", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex gap-2.5">
          <Skeleton className="size-6 flex-none rounded-full" />
          <div className="flex flex-1 flex-col gap-2 pt-1">
            <Skeleton className="h-2.5 w-28" />
            <Skeleton className="h-2.5 w-[85%]" />
            <Skeleton className="h-2.5 w-[60%]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default CommentThread;
