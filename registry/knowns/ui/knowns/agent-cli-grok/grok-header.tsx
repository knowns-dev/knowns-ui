"use client";
/** @registry part-of="agent-cli-grok" */

import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { GrokStatus } from "./grok-status";
import { DotMark, PAD, headerShell, useCliLook, type HarnessHeaderProps, type CliWelcome } from "../agent-cli-core/agent-cli-core";

const GROK_WELCOME: { version: string; branch: string; headline: string; subhead: string; tips: string[]; menu: NonNullable<CliWelcome["menu"]> } = {
  version: "0.3.12",
  branch: "main",
  headline: "grok-code-fast-1 is now the default",
  subhead: "Pick another model any time from the /model picker.",
  tips: ["Ctrl+Enter sends a message while it works; Enter queues it."],
  menu: [
    { label: "Resume session", keys: "ctrl+r" },
    { label: "New worktree", keys: "ctrl+w" },
    { label: "Changelog" },
    { label: "Quit", keys: "ctrl+q" },
  ],
};

/** The grok-like opening: branch and folder, then a card with the dot mark, news and a menu, and a tip. */
export function GrokHeader({ agent, cwd, meta, ...welcome }: HarnessHeaderProps) {
  const look = useCliLook("grok-like");
  const name = agent ?? "Agent";
  const shell = headerShell(look);
  const w = { ...GROK_WELCOME, ...welcome };
  return shell(
    <>
      {(cwd || meta) && <GrokStatus branch={w.branch} cwd={cwd} meta={meta} />}
      <div className={cn(PAD, "pt-3 pb-1")}>
        <div data-role="welcome" className="flex min-w-0 items-start gap-[3ch] rounded-[6px] border border-[var(--cli-border)] px-3 py-[1.6em] @[34rem]:px-[2ch]">
          {w.logo ? (
            <span aria-hidden className="hidden size-24 flex-none place-items-center text-[var(--cli-muted)] @[34rem]:grid [&>*]:size-full [&_svg]:size-full">
              {w.logo}
            </span>
          ) : (
            <DotMark scale={3.4} shimmer={w.shimmer} className="hidden @[34rem]:block" />
          )}
          <div className="min-w-0 flex-1">
            <p className="m-0 break-words">
              <span className="font-bold">{w.product ?? name}</span> <span className="ml-[1ch] text-[var(--cli-dim)]">{w.version}</span>
            </p>
            {w.headline && <p className="m-0 mt-[1.6em] font-bold break-words text-[var(--cli-news,var(--cli-warn))]">{w.headline}</p>}
            {w.subhead && <p className="m-0 break-words text-[var(--cli-dim)]">{w.subhead}</p>}
            {w.menu.length > 0 && (
              <ul className="m-0 mt-[1.6em] list-none p-0">
                {w.menu.map((m) => (
                  <li key={m.label}>
                    <button type="button" onClick={m.onSelect} className={cn("flex w-full min-w-0 items-center justify-between gap-4 rounded-[2px] text-left font-bold hover:bg-[var(--cli-fg)]/5", focusRing)}>
                      <span className="min-w-0 truncate">{m.label}</span>
                      {m.keys && <span className="flex-none text-[var(--cli-muted)]">{m.keys}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {w.tips[0] && (
          <p className="m-0 mt-[1.6em] break-words text-[var(--cli-dim)]">
            <span className="font-bold">Tip:</span> {w.tips[0]}
          </p>
        )}
      </div>
    </>
  );
}
