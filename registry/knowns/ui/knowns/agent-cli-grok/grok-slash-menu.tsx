"use client";
/** @registry part-of="agent-cli-grok" */

import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Own, SlashOptions, useCliLook, type CliSlashMenuProps } from "../agent-cli-core/agent-cli-core";

/**
 * The grok-like slash menu, over the input box between two rules: the count of commands in the top rule, each row on a
 * panel, the highlighted one darker and bold with ❯, what a command takes in grey after its name.
 */
export function GrokSlashMenu(props: Omit<CliSlashMenuProps, "preset" | "floating">) {
  const look = useCliLook("grok-like");
  return (
    <Own look={look}>
      <div className="mb-1.5">
        <div aria-hidden className="flex items-center gap-[1ch] text-[var(--cli-dim)]">
          <span className="h-px flex-1 bg-[var(--cli-border)]" />
          <span className="tabular-nums">{props.commands.length}</span>
          <span className="h-px w-[1ch] bg-[var(--cli-border)]" />
        </div>
        <SlashOptions
          {...props}
          listClassName="py-1"
          row={(c, on) => ({
            className: cn("gap-x-[2ch] px-[2ch]", on ? "bg-[color-mix(in_oklab,var(--cli-fg)_12%,var(--cli-panel))] font-bold" : "bg-[var(--cli-panel)]"),
            children: (
              <>
                <span className="flex-none truncate @[34rem]:w-[36ch]">
                  <span aria-hidden className="select-none">{on ? "❯ " : "  "}</span>/{c.name}
                  {c.args && <span className="font-normal text-[var(--cli-dim)]"> {c.args}</span>}
                </span>
                {c.description && <span className="hidden min-w-0 truncate font-normal text-[var(--cli-dim)] @[34rem]:block">{c.description}</span>}
              </>
            ),
          })}
        />
        <div aria-hidden className="h-px bg-[var(--cli-border)]" />
      </div>
    </Own>
  );
}
