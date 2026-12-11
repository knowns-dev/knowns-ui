"use client";
/** @registry part-of="agent-cli-antigravity" */

import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Own, SlashOptions, useCliLook, type CliSlashMenuProps } from "../agent-cli-core/agent-cli-core";

/**
 * The antigravity-like slash menu, under the input: the highlighted row in the accent with >, the descriptions dim,
 * "↓ N more" when the list runs on, and the keys under it.
 */
export function AntigravitySlashMenu(props: Omit<CliSlashMenuProps, "preset" | "floating">) {
  const look = useCliLook("antigravity-like");
  return (
    <Own look={look}>
      <SlashOptions
        {...props}
        className="mt-1.5 border-t border-[var(--cli-border)]/70 pt-1.5"
        listClassName="flex flex-col gap-0.5 overscroll-contain"
        row={(c, on) => ({
          className: cn(
            "items-baseline gap-x-[2ch] rounded-[4px] px-1 py-0.5 outline-none transition-[color,background-color,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
            "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color-mix(in_srgb,var(--cli-menu)_10%,transparent)] [@media(hover:hover)_and_(pointer:fine)]:hover:text-[var(--cli-menu)]",
            "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--cli-menu)]/60 active:scale-[.97]",
            on && "bg-[color-mix(in_srgb,var(--cli-menu)_12%,transparent)] font-medium text-[var(--cli-menu)]",
          ),
          children: (
            <>
              <span className="w-[min(30ch,45%)] min-w-0 flex-none truncate">
                <span aria-hidden className="select-none">{on ? "> " : "  "}</span>/{c.name}
              </span>
              {c.description && <span className="min-w-0 flex-1 truncate text-[var(--cli-dim)]">{c.description}</span>}
            </>
          ),
        })}
        footer={({ end, count }) => (
          <>
            {end < count && <p className="m-0 pl-[3ch] tabular-nums text-[var(--cli-dim)]">↓ {count - end} more</p>}
            <p className="m-0 mt-[1.6em] border-t border-[var(--cli-border)]/50 pt-1.5 pl-[2ch] [overflow-wrap:anywhere] text-[var(--cli-dim)]">
              <span className="font-bold text-[var(--cli-menu)]">↑/↓</span> Navigate · <span className="font-bold text-[var(--cli-menu)]">enter</span> Select ·{" "}
              <span className="font-bold text-[var(--cli-menu)]">tab</span> Complete
            </p>
          </>
        )}
      />
    </Own>
  );
}
