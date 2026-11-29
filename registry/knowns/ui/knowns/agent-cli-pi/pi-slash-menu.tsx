"use client";
/** @registry part-of="agent-cli-pi" */

import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Own, SlashOptions, useCliLook, type CliSlashMenuProps } from "../agent-cli-core/agent-cli-core";

/**
 * The pi-like slash menu, under the input: names without the slash, the highlighted row in the accent with →, the
 * descriptions muted, and where you are in the list under it.
 */
export function PiSlashMenu(props: Omit<CliSlashMenuProps, "preset" | "floating">) {
  const look = useCliLook("pi-like");
  return (
    <Own look={look}>
      <SlashOptions
        {...props}
        className="mt-1.5"
        row={(c, on) => ({
          className: cn("gap-x-[2ch]", on && "text-[var(--cli-menu)]"),
          children: (
            <>
              <span className="w-[min(30ch,45%)] flex-none truncate">
                <span aria-hidden className="select-none">{on ? "→ " : "  "}</span>
                {c.name}
              </span>
              {c.description && <span className={cn("min-w-0 truncate", !on && "text-[var(--cli-muted)]")}>{c.description}</span>}
            </>
          ),
        })}
        footer={({ count, selected }) => count > 0 && <p className="m-0 pl-[2ch] text-[var(--cli-muted)] tabular-nums">({selected + 1}/{count})</p>}
      />
    </Own>
  );
}
