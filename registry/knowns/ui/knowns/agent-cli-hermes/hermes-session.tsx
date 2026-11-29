"use client";
/** @registry name="agent-cli-hermes-session" type="block" title="Hermes-like CLI Session" description="A terminal session in the hermes-like look: the surface and HermesHeader, then the Hermes parts you put in it, in any order." */

import { CliShell, type HarnessSessionProps } from "../agent-cli-core/agent-cli-core";
import { HermesHeader } from "./agent-cli-hermes";

/** A hermes-like session: the surface and the HermesHeader, then the parts you put in it, in any order. */
export function HermesSession({ agent, model, cwd, mark, meta, welcome, ...shell }: HarnessSessionProps) {
  const name = agent ?? "Agent";
  return <CliShell {...shell} preset="hermes-like" agent={name} header={<HermesHeader agent={name} model={model} cwd={cwd} mark={mark} meta={meta} {...welcome} />} />;
}
