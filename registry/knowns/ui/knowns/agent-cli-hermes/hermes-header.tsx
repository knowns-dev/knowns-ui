"use client";
/** @registry part-of="agent-cli-hermes" */

import { cn } from "@/registry/knowns/lib/knowns/utils";
import { HermesHero, HermesWordmark, PAD, headerShell, useCliLook, type HarnessHeaderProps, type CliWelcome } from "../agent-cli-core/agent-cli-core";

type Commands = NonNullable<CliWelcome["commands"]>;

const HERMES_WELCOME: { version: string; org: string; provider: string; tips: string[]; commands: Commands; servers: Commands; skills: Commands } = {
  version: "v0.9.2 (2026.11.20) · stable · local 6f2c81a",
  org: "Session: 6f2c81",
  provider: "Tallyhouse Cloud",
  tips: ["/resume picks up the last session in this folder, with its tools and memory."],
  commands: [
    { name: "file", description: "patch, read_file, search_files, write_file" },
    { name: "terminal", description: "terminal, process" },
    { name: "web", description: "web_extract, web_search" },
    { name: "memory", description: "memory, session_search" },
    { name: "delegation", description: "delegate_task" },
    { name: "clarify", description: "clarify" },
  ],
  servers: [
    { name: "runbooks", description: "stdio" },
    { name: "tracker", description: "stdio" },
  ],
  skills: [
    { name: "code-review", description: "diff-review, test-gaps, +2 more" },
    { name: "debugging", description: "bisect, flaky-tests, +1 more" },
    { name: "docs", description: "api-docs, changelog, +3 more" },
    { name: "data", description: "csv-clean, sql-explain" },
    { name: "devops", description: "ci-triage, deploy-check, +2 more" },
    { name: "frontend", description: "a11y-audit, css-audit, +4 more" },
    { name: "planning", description: "task-split, estimate" },
    { name: "writing", description: "release-notes, +1 more" },
  ],
};

/** The hermes-like opening: the block-letter banner, then the toolset panel with the braille hero. */
export function HermesHeader({ agent, model, cwd, ...welcome }: HarnessHeaderProps) {
  const look = useCliLook("hermes-like");
  const name = agent ?? "Agent";
  const shell = headerShell(look);
  const w = { ...HERMES_WELCOME, ...welcome };
  const product = w.product ?? name;
  // "+3 more" counts three; every other comma-separated name counts one.
  const count = (rows: Commands) =>
    rows.reduce((n, r) => n + (r.description ?? "").split(",").reduce((m, part) => m + (Number(/^\s*\+(\d+) more/.exec(part)?.[1]) || (part.trim() ? 1 : 0)), 0), 0);
  const group = (title: string, rows: Commands, label: string) =>
    rows.length > 0 && (
      <div className="min-w-0">
        <p className="m-0 font-bold text-[var(--cli-accent)]">{title}</p>
        <ul aria-label={label} className="m-0 list-none p-0">
          {rows.map((c) => (
            <li key={c.name} className="truncate">
              <span className="text-[var(--cli-muted)]">{c.name}:</span> {c.description}
            </li>
          ))}
        </ul>
      </div>
    );
  return shell(
    <div className={cn(PAD, "pt-2.5 pb-1")}>
      {!w.logo && <HermesWordmark className="mb-2" />}
      <fieldset data-role="welcome" className="m-0 min-w-0 rounded-[8px] border border-[var(--cli-frame)] px-3 pt-1 pb-3 @[34rem]:px-4">
        <legend className="mx-auto max-w-full truncate px-2 font-bold text-[var(--cli-model)]">
          {product} <span className="font-normal text-[var(--cli-muted)]">{w.version}</span>
        </legend>
        <div className="grid min-w-0 gap-x-[3ch] gap-y-3 @[34rem]:grid-cols-[auto_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-0.5">
            {w.logo ? (
              <span aria-hidden className="mb-2 grid size-8 place-items-center text-[var(--cli-accent)] [&>*]:size-full [&_svg]:size-full">
                {w.logo}
              </span>
            ) : (
              <HermesHero className="mb-[1.6em] hidden @[34rem]:block" />
            )}
            {model && <p className="m-0 break-words text-[var(--cli-accent)]">{[model, w.provider].filter(Boolean).join(" · ")}</p>}
            {cwd && <p className="m-0 truncate text-[var(--cli-muted)]">{cwd}</p>}
            {w.org && <p className="m-0 truncate text-[var(--cli-dim)]">{w.org}</p>}
          </div>
          <div className="flex min-w-0 flex-col gap-[1.6em]">
            {group("Available Tools", w.commands, "Available tools")}
            {w.servers.length > 0 && (
              <div className="min-w-0">
                <p className="m-0 font-bold text-[var(--cli-accent)]">MCP Servers</p>
                <ul aria-label="MCP servers" className="m-0 list-none p-0">
                  {w.servers.map((m) => (
                    <li key={m.name} className="truncate">
                      {m.name} <span className="text-[var(--cli-muted)]">({m.description ?? "stdio"}) · configured</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {group("Available Skills", w.skills, "Available skills")}
            <p className="m-0 text-[var(--cli-muted)]">
              {count(w.commands)} tools · {count(w.skills)} skills · /help for commands
            </p>
          </div>
        </div>
      </fieldset>
      <p className="m-0 mt-2 break-words">Welcome to {product}! Type your message or /help for commands.</p>
      {w.tips[0] && <p className="m-0 break-words text-[var(--cli-muted)]">✦ Tip: {w.tips[0]}</p>}
    </div>
  );
}
