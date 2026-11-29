"use client";
/** @registry part-of="agent-cli-hermes" */

import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Own, SlashOptions, useCliLook, type CliSlashMenuProps } from "../agent-cli-core/agent-cli-core";

/**
 * The hermes-like slash menu, under the input on a panel: the names in a column, the highlighted one in the menu
 * colour, every description in the accent.
 */
export function HermesSlashMenu(props: Omit<CliSlashMenuProps, "preset" | "floating">) {
  const look = useCliLook("hermes-like");
  return (
    <Own look={look}>
      <SlashOptions
        {...props}
        className="mt-1.5 bg-[var(--cli-panel)] py-0.5"
        row={(c, on) => ({
          className: "gap-x-[2ch] px-[1ch]",
          children: (
            <>
              <span className={cn("w-[min(30ch,40%)] flex-none truncate", on && "text-[var(--cli-menu)]")}>/{c.name}</span>
              {c.description && <span className="min-w-0 truncate text-[var(--cli-accent)]">{c.description}</span>}
            </>
          ),
        })}
      />
    </Own>
  );
}
