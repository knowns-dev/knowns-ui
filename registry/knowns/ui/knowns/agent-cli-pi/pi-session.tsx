"use client";
/** @registry name="agent-cli-pi-session" type="block" title="Pi-like CLI Session" description="A terminal session in the pi-like look: the surface and PiHeader, then the Pi parts you put in it, in any order." */

import { CliShell, type HarnessSessionProps } from "../agent-cli-core/agent-cli-core";
import { PiHeader } from "./agent-cli-pi";

/** A pi-like session: the surface and the PiHeader, then the parts you put in it, in any order. */
export function PiSession({ agent, model, cwd, mark, meta, welcome, ...shell }: HarnessSessionProps) {
  const name = agent ?? "Agent";
  return <CliShell {...shell} preset="pi-like" agent={name} header={<PiHeader agent={name} model={model} cwd={cwd} mark={mark} meta={meta} {...welcome} />} />;
}
