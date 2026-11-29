"use client";
/** @registry name="agent-cli-claude-session" type="block" title="Claude-like CLI Session" description="A terminal session in the claude-like look: the surface and ClaudeHeader, then the Claude parts you put in it, in any order." */

import { CliShell, type HarnessSessionProps } from "../agent-cli-core/agent-cli-core";
import { ClaudeHeader } from "./agent-cli-claude";

/** A claude-like session: the surface and the ClaudeHeader, then the parts you put in it, in any order. */
export function ClaudeSession({ agent, model, cwd, mark, meta, welcome, ...shell }: HarnessSessionProps) {
  const name = agent ?? "Agent";
  return <CliShell {...shell} preset="claude-like" agent={name} header={<ClaudeHeader agent={name} model={model} cwd={cwd} mark={mark} meta={meta} {...welcome} />} />;
}
