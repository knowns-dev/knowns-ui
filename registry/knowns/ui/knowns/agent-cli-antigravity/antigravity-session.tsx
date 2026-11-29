"use client";
/** @registry name="agent-cli-antigravity-session" type="block" title="Antigravity-like CLI Session" description="A terminal session in the antigravity-like look: the surface and AntigravityHeader, then the Antigravity parts you put in it, in any order." */

import { CliShell, type HarnessSessionProps } from "../agent-cli-core/agent-cli-core";
import { AntigravityHeader } from "./agent-cli-antigravity";

/** An antigravity-like session: the surface and the AntigravityHeader, then the parts you put in it, in any order. */
export function AntigravitySession({ agent, model, cwd, mark, meta, welcome, ...shell }: HarnessSessionProps) {
  const name = agent ?? "Agent";
  return <CliShell {...shell} preset="antigravity-like" agent={name} header={<AntigravityHeader agent={name} model={model} cwd={cwd} mark={mark} meta={meta} {...welcome} />} />;
}
