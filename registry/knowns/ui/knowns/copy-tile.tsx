"use client";
/** @registry name="copy-tile" type="ui" title="Copy Tile" description="A bordered key-value tile with inline click-to-copy feedback, link mode, compact layout and empty state." */

import { cva, type VariantProps } from "class-variance-authority";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn, focusRing, writeClipboard } from "@/registry/knowns/lib/knowns/utils";
import { COPIED_RESET_MS, resolveCopyText, resolveTileInteraction } from "./copy-tile-utils";

export type CopyTileVariant = "default" | "compact";

/** Visual variants for CopyTile (13px Knowns visual language, fine-pointer hover guard, .97 press scale). */
export const copyTileVariants = cva("flex min-w-0 items-center justify-center rounded-xl border px-3.5", {
  variants: {
    variant: {
      default: "gap-3 py-3",
      compact: "gap-2 py-2.5 text-[13px]",
    },
    empty: {
      true: "border-dashed border-border bg-muted/30",
      false: "border-border bg-muted/40",
    },
    interactive: {
      true: [
        "cursor-pointer outline-none transition-[background-color,border-color,color,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out)",
        "active:scale-[.97] motion-reduce:transition-none motion-reduce:transform-none",
        "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted/80",
        focusRing,
      ].join(" "),
      false: "",
    },
  },
  defaultVariants: {
    variant: "default",
    empty: false,
    interactive: false,
  },
});

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-4", className)}
    >
      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
    </svg>
  );
}

function CopyGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-3.5", className)}
    >
      <rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.5" />
      <path d="M10.5 5.5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5" />
    </svg>
  );
}

export interface CopyTileProps extends Omit<VariantProps<typeof copyTileVariants>, "interactive"> {
  /** Leading 16px icon slot. */
  icon?: ReactNode;
  /** Short muted caption above the value (shown in the default variant). */
  label?: ReactNode;
  /** Primary value displayed inside the tile. */
  value?: ReactNode;
  /** Turns the tile into a link when not empty. */
  href?: string;
  /** Link target when `href` is set, e.g. "_blank". */
  target?: string;
  /** Link rel attribute when `href` is set. */
  rel?: string;
  /** Truncate long values with an ellipsis. */
  truncate?: boolean;
  /** Render the dashed empty state with `emptyText`. */
  empty?: boolean;
  /** Text displayed while `empty` is true. Default "Not provided". */
  emptyText?: string;
  /** Click the tile to copy its value to the clipboard with inline confirmation. */
  copyable?: boolean;
  /** Explicit plain-text string to copy when `value` is formatted or JSX. */
  copyValue?: string;
  /** Inline confirmation label shown after copying. Default "Copied". */
  copiedLabel?: string;
  /** Called with the copied string after clicking a copyable tile. */
  onCopy?: (text: string) => void;
  className?: string;
}

/**
 * A quiet key-value tile for API keys, workspace IDs, contact endpoints and links.
 * Clicking a copyable tile writes to the clipboard via `writeClipboard` and confirms
 * inline with a crisp pop check and `"Copied"` text (no toast spam).
 */
export function CopyTile({
  icon,
  label,
  value,
  href,
  target,
  rel,
  variant = "default",
  empty = false,
  truncate = false,
  emptyText = "Not provided",
  copyable = false,
  copyValue,
  copiedLabel = "Copied",
  onCopy,
  className,
}: CopyTileProps) {
  const [copied, setCopied] = useState(false);
  const [copyTurn, setCopyTurn] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, []);

  const { isLink, isCopyable, isInteractive } = resolveTileInteraction({ empty, href, copyable });

  const handleCopy = async () => {
    if (!isCopyable) return;
    const text = resolveCopyText(value, copyValue);
    try {
      await writeClipboard(text);
    } catch {
      // Clipboard writes can be blocked in restricted contexts; still confirm the attempt gracefully.
    }
    onCopy?.(text);
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    setCopied(true);
    setCopyTurn((n) => n + 1);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setCopied(false);
    }, COPIED_RESET_MS);
  };

  const hasLeading = icon !== undefined && icon !== null;
  const content = (
    <>
      {hasLeading || copied ? (
        <span className="relative grid size-4 shrink-0 place-items-center [&>svg]:size-4">
          {copied ? (
            <CheckIcon
              key={`check-${copyTurn}`}
              className="animate-[kn-pop_var(--kn-dur)_var(--kn-ease-out)_both] text-emerald-700 motion-reduce:animate-none dark:text-emerald-400"
            />
          ) : (
            <span
              aria-hidden="true"
              className={cn(
                "grid place-items-center transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
                empty ? "text-muted-foreground/50" : "text-muted-foreground",
              )}
            >
              {icon}
            </span>
          )}
        </span>
      ) : null}

      {variant === "default" ? (
        <span className="min-w-0 flex-1 text-left">
          {label ? (
            <span className="flex items-baseline gap-1.5 text-[11.5px] leading-4 text-muted-foreground">
              <span className="truncate">{label}</span>
              {copied ? (
                <span
                  key={`copied-${copyTurn}`}
                  data-slot="copy-tile-copied"
                  className="shrink-0 animate-[kn-pop_var(--kn-dur)_var(--kn-ease-out)_both] font-medium text-emerald-700 motion-reduce:animate-none dark:text-emerald-400"
                >
                  {copiedLabel}
                </span>
              ) : null}
            </span>
          ) : null}
          <span
            className={cn(
              "block text-[13px] leading-5 font-medium tabular-nums",
              truncate && "truncate",
              empty ? "text-muted-foreground" : "text-foreground",
            )}
          >
            {empty ? emptyText : value}
          </span>
        </span>
      ) : (
        <span className={cn("min-w-0 flex-1 text-left text-[13px] leading-5 font-medium tabular-nums", truncate && "truncate", empty ? "text-muted-foreground" : "text-foreground")}>
          {copied ? (
            <span
              key={`copied-compact-${copyTurn}`}
              data-slot="copy-tile-copied"
              className="inline-block animate-[kn-pop_var(--kn-dur)_var(--kn-ease-out)_both] text-emerald-700 motion-reduce:animate-none dark:text-emerald-400"
            >
              {copiedLabel}
            </span>
          ) : (
            <span>{empty ? emptyText : value}</span>
          )}
        </span>
      )}

      {isCopyable && !copied ? (
        <CopyGlyph className="shrink-0 text-muted-foreground/70 transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) group-hover:text-foreground motion-reduce:transition-none" />
      ) : null}

      {isCopyable ? (
        <span className="sr-only" aria-live="polite">
          {copied ? `${copiedLabel} to clipboard` : ""}
        </span>
      ) : null}
    </>
  );

  const classes = cn("group", copyTileVariants({ variant, empty, interactive: isInteractive }), className);

  if (isLink && href) {
    return (
      <a
        href={href}
        target={target}
        rel={rel ?? (target === "_blank" ? "noopener noreferrer" : undefined)}
        data-slot="copy-tile"
        className={cn("w-full", classes)}
      >
        {content}
      </a>
    );
  }

  if (isCopyable) {
    return (
      <button
        type="button"
        data-slot="copy-tile"
        data-copied={copied ? "true" : undefined}
        onClick={() => void handleCopy()}
        className={cn("w-full", classes)}
      >
        {content}
      </button>
    );
  }

  return (
    <div data-slot="copy-tile" className={classes}>
      {content}
    </div>
  );
}

export interface CopyTileGroupProps {
  /** Number of columns at medium viewports and above. Default 2. */
  columns?: 1 | 2 | 3;
  /** Gap between tiles. Default "md" (12px). */
  gap?: "sm" | "md";
  children?: ReactNode;
  className?: string;
}

const GROUP_COLS: Record<1 | 2 | 3, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
};

/** Responsive grid container for pairing related CopyTile items. */
export function CopyTileGroup({ columns = 2, gap = "md", children, className }: CopyTileGroupProps) {
  return (
    <div data-slot="copy-tile-group" className={cn("grid min-w-0", GROUP_COLS[columns], gap === "sm" ? "gap-2" : "gap-3", className)}>
      {children}
    </div>
  );
}
