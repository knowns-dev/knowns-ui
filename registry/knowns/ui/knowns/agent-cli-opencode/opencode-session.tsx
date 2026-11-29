"use client";
/** @registry name="agent-cli-opencode-session" type="block" title="Opencode-like CLI Session" description="A terminal session in the opencode-like look: the surface and OpencodeHeader, then the Opencode parts you put in it, in any order." */

import { CliShell, type HarnessSessionProps } from "../agent-cli-core/agent-cli-core";
import { OpencodeHeader } from "./agent-cli-opencode";

/** A opencode-like session: the surface and the OpencodeHeader, then the parts you put in it, in any order. */
export function OpencodeSession({ agent, model, cwd, mark, meta, welcome, ...shell }: HarnessSessionProps) {
  const name = agent ?? "Agent";
  return <CliShell {...shell} preset="opencode-like" agent={name} header={<OpencodeHeader agent={name} model={model} cwd={cwd} mark={mark} meta={meta} {...welcome} />} />;
}
