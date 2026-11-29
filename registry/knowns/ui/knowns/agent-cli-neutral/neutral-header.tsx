"use client";
/** @registry part-of="agent-cli-neutral" */

import { cn } from "@/registry/knowns/lib/knowns/utils";
import { PAD, TERMINAL_GLYPH, headerShell, useCliLook, type HarnessHeaderProps } from "../agent-cli-core/agent-cli-core";

/** The neutral look's header bar: the glyph, the name, the model and the folder. */
export function NeutralHeader({ agent, model, cwd, mark }: HarnessHeaderProps) {
  const look = useCliLook("neutral");
  const name = agent ?? "Agent";
  const shell = headerShell(look);
  const glyph = (
  <span aria-hidden className="grid size-3.5 flex-none place-items-center [&>*]:size-full [&_svg]:size-full">
    {mark ?? TERMINAL_GLYPH}
  </span>
  );
  return shell(
    <header className={cn(PAD, "flex min-h-10 min-w-0 items-center gap-2 border-b border-[var(--cli-border)] bg-[var(--cli-head)] py-2")}>
      {glyph}
      <span className="flex-none font-semibold">{name}</span>
      {model && <span className="min-w-0 truncate text-[var(--cli-muted)]">{model}</span>}
      {cwd && <span className="ml-auto hidden min-w-0 truncate text-[var(--cli-muted)] @[30rem]:block">{cwd}</span>}
    </header>
  );
}
