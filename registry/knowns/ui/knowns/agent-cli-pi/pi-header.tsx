"use client";
/** @registry part-of="agent-cli-pi" */

import { cn } from "@/registry/knowns/lib/knowns/utils";
import { PAD, PiBlockMark, headerShell, useCliLook, type HarnessHeaderProps, type CliWelcome } from "../agent-cli-core/agent-cli-core";

type Commands = NonNullable<CliWelcome["commands"]>;

const PI_WELCOME: { version: string; subhead: string; tips: string[]; commands: Commands } = {
  version: "v0.9.2",
  subhead: "Press ctrl+o to show full startup help and loaded resources.",
  tips: ["Pi can explain its own features and look up its docs. Ask it how to use or extend Pi."],
  commands: [
    { name: "escape", description: "interrupt" },
    { name: "ctrl+c/ctrl+d", description: "clear/exit" },
    { name: "/", description: "commands" },
    { name: "!", description: "bash" },
    { name: "ctrl+o", description: "more" },
  ],
};

/** The pi-like opening lines: the block mark with the version and the keys beside it, then the startup hints. */
export function PiHeader({ agent, ...welcome }: HarnessHeaderProps) {
  const look = useCliLook("pi-like");
  const name = agent ?? "Agent";
  const shell = headerShell(look);
  const w = { ...PI_WELCOME, ...welcome };
  // As the CLI prints it: the two-line mark, the version beside its first line and the keys beside its second, then
  // the startup hint, a blank line and the tip. The name is in the mark, so it is only read out.
  return shell(
    <div data-role="welcome" className={cn(PAD, "min-w-0 pt-3 pb-1")}>
      <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-[1ch]">
        {w.logo ? (
          <span aria-hidden className="row-span-2 grid h-[3.2em] w-[4ch] flex-none place-items-center text-[var(--cli-accent)] [&>*]:size-full [&_svg]:size-full">
            {w.logo}
          </span>
        ) : (
          <PiBlockMark className="row-span-2" />
        )}
        <p className="m-0 min-w-0 truncate text-[var(--cli-dim)]">
          <span className="sr-only">{w.product ?? name} </span>
          {w.version}
        </p>
        {w.commands.length > 0 ? (
          <ul aria-label="Keys" className="m-0 min-w-0 list-none p-0 text-[var(--cli-muted)]">
            {w.commands.map((c, i) => (
              <li key={c.name} className="inline">
                {i > 0 && <span aria-hidden className="whitespace-pre"> · </span>}
                <span className="text-[var(--cli-dim)]">{c.keys ?? c.name}</span> {c.description}
              </li>
            ))}
          </ul>
        ) : (
          <span />
        )}
      </div>
      {w.subhead && <p className="m-0 break-words text-[var(--cli-dim)]">{w.subhead}</p>}
      {w.tips[0] && <p className="m-0 mt-[1.6em] break-words text-[var(--cli-dim)]">{w.tips[0]}</p>}
    </div>
  );
}
