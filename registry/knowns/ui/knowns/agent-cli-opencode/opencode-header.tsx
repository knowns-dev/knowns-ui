"use client";
/** @registry part-of="agent-cli-opencode" */

import { cn } from "@/registry/knowns/lib/knowns/utils";
import { BlockWordmark, PAD, headerShell, useCliLook, CliPrompt, type HarnessHeaderProps, type CliWelcome } from "../agent-cli-core/agent-cli-core";

type Commands = NonNullable<CliWelcome["commands"]>;

const OPENCODE_WELCOME: { version: string; commands: Commands; provider: string; branch: string } = {
  version: "v0.9.2",
  commands: [],
  provider: "Tallyhouse Cloud",
  branch: "main",
};

/** The opencode-like launch screen: the block wordmark, the prompt box when used alone, folder, MCP and version. */
export function OpencodeHeader({ agent, model, cwd, meta, ...welcome }: HarnessHeaderProps) {
  const look = useCliLook("opencode-like");
  const name = agent ?? "Agent";
  const shell = headerShell(look);
  const w = { ...OPENCODE_WELCOME, ...welcome };
  // The launch screen as the CLI prints it: the wordmark in the middle with the prompt box under it, the keys under
  // the box and the folder, MCP and version along the bottom. Inside a CliFrame the frame's own prompt is the box,
  // so the header leaves it out rather than draw a second one.
  const own = !look.framed;
  return shell(
    <div data-role="welcome" className={cn(PAD, "flex min-w-0 flex-col items-center pt-6 pb-2")}>
      {w.logo ? (
        <span aria-hidden className="grid h-10 place-items-center [&_svg]:h-full [&_svg]:w-auto">
          {w.logo}
        </span>
      ) : (
        <BlockWordmark />
      )}
      {w.commands.length > 0 && (
        <ul aria-label="Start commands" className="m-0 mt-[1.6em] grid max-w-full list-none grid-cols-[auto_minmax(0,1fr)_auto] gap-x-[2ch] p-0">
          {w.commands.map((c) => (
            <li key={c.name} className="col-span-3 grid grid-cols-subgrid">
              <span className="font-semibold">{c.name}</span>
              <span className="min-w-0 truncate text-[var(--cli-muted)]">{c.description}</span>
              <span className="text-[var(--cli-dim)]">{c.keys}</span>
            </li>
          ))}
        </ul>
      )}
      {own && (
        <div className="mt-[1.6em] w-full max-w-[75ch] min-w-0">
          <CliPrompt readOnly placeholder={'Ask anything… "Fix a TODO in the codebase"'} mode="build" model={[model, w.provider].filter(Boolean).join(" ")} />
          <p className="m-0 mt-1 text-right">
            tab <span className="text-[var(--cli-muted)]">agents</span>
            <span className="ml-[2ch]">ctrl+p</span> <span className="text-[var(--cli-muted)]">commands</span>
          </p>
        </div>
      )}
      <p className="m-0 mt-[1.6em] flex w-full min-w-0 flex-wrap items-baseline gap-x-[2ch] text-[var(--cli-muted)]">
        <span className="sr-only">{name} </span>
        {cwd && (
          <span className="min-w-0 truncate">
            {cwd}
            {w.branch && `:${w.branch}`}
          </span>
        )}
        <span className="flex-none">
          {meta ?? (
            <>
              <span className="text-[var(--cli-err)]">⊙</span> <span className="text-[var(--cli-fg)]">1 MCP</span> /status
            </>
          )}
        </span>
        <span className="ml-auto flex-none">{w.version}</span>
      </p>
    </div>
  );
}
