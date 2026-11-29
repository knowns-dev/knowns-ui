"use client";
/** @registry name="agent-cli-codex-session" type="block" title="Codex-like CLI Session" description="A terminal session in the codex-like look: the surface and CodexHeader, then the Codex parts you put in it, in any order." */

import { CliShell, type HarnessSessionProps } from "../agent-cli-core/agent-cli-core";
import { CodexHeader } from "./agent-cli-codex";

/** A codex-like session: the surface and the CodexHeader, then the parts you put in it, in any order. */
export function CodexSession({ agent, model, cwd, mark, meta, welcome, ...shell }: HarnessSessionProps) {
  const name = agent ?? "Agent";
  return <CliShell {...shell} preset="codex-like" agent={name} header={<CodexHeader agent={name} model={model} cwd={cwd} mark={mark} meta={meta} {...welcome} />} />;
}
