"use client";
/** @registry name="agent-cli-grok-session" type="block" title="Grok-like CLI Session" description="A terminal session in the grok-like look: the surface and GrokHeader, then the Grok parts you put in it, in any order." */

import { CliShell, type HarnessSessionProps } from "../agent-cli-core/agent-cli-core";
import { GrokHeader } from "./agent-cli-grok";

/** A grok-like session: the surface and the GrokHeader, then the parts you put in it, in any order. */
export function GrokSession({ agent, model, cwd, mark, meta, welcome, ...shell }: HarnessSessionProps) {
  const name = agent ?? "Agent";
  return <CliShell {...shell} preset="grok-like" agent={name} header={<GrokHeader agent={name} model={model} cwd={cwd} mark={mark} meta={meta} {...welcome} />} />;
}
