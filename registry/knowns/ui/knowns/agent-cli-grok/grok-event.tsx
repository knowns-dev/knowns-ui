"use client";
/** @registry part-of="agent-cli-grok" */

import { Own, useCliLook } from "../agent-cli-core/agent-cli-core";

export interface GrokEventProps {
  /** What happened: a hook point (user_prompt_submit, stop) or a step. */
  name: string;
  /** Hooks that ran on it, shown as [hooks: N]. */
  hooks?: number;
  /** Of how many, shown as [hooks: N/M]. */
  hooksOf?: number;
}

/** An event line in the grok-like transcript: ◆ and its name, with a [hooks: N/M] badge when hooks ran on it. */
export function GrokEvent({ name, hooks, hooksOf }: GrokEventProps) {
  const look = useCliLook("grok-like");
  return (
    <Own look={look}>
      <p data-role="event" className="m-0 flex min-w-0 flex-wrap items-baseline gap-x-[2ch]">
        <span className="min-w-0 break-words">
          <span aria-hidden className="text-[var(--cli-muted)] select-none">◆ </span>
          {name}
        </span>
        {hooks !== undefined && (
          <span className="flex-none text-[var(--cli-dim)]">
            [hooks: <span className="text-[var(--cli-ok)]">{hooks}</span>
            {hooksOf !== undefined && `/${hooksOf}`}]
          </span>
        )}
      </p>
    </Own>
  );
}
