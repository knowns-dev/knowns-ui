"use client";
/** @registry part-of="agent-cli-grok" */

import { formatTokens, Own, spinnerFrame, useCliLook } from "../agent-cli-core/agent-cli-core";
import { grokTime } from "./grok-time";

export interface GrokWorkingProps {
  /** What it is doing now. Default "Waiting for response…". */
  label?: string;
  /** Ms on this step. */
  elapsed: number;
  /** Ms the whole turn has run, on the right. */
  total?: number;
  /** Tokens streamed in so far, after ⇣. */
  tokens?: number;
  /** Show [stop]. Default true. */
  stop?: boolean;
}

/** The grok-like busy line under the transcript: a braille spinner, the step and its time, then the turn's time, the tokens in and [stop]. */
export function GrokWorking({ label = "Waiting for response…", elapsed, total, tokens, stop = true }: GrokWorkingProps) {
  const look = useCliLook("grok-like");
  const { skin, t } = look;
  return (
    <Own look={look}>
      <p data-role="working" role="status" className="m-0 flex min-w-0 items-baseline gap-[1ch]">
        <span aria-hidden className="w-[1ch] flex-none select-none">
          {spinnerFrame(t, skin.spinner)}
        </span>
        <span className="min-w-0 truncate">
          {label} <span className="text-[var(--cli-dim)] tabular-nums">{grokTime(elapsed)}</span>
        </span>
        <span className="ml-auto flex flex-none gap-[1ch] pl-4 text-[var(--cli-dim)] tabular-nums">
          {total !== undefined && <span>{grokTime(total)}</span>}
          {tokens !== undefined && <span>⇣{formatTokens(tokens)}</span>}
          {stop && (
            <span>
              [<span className="text-[var(--cli-fg)]">stop</span>]
            </span>
          )}
        </span>
      </p>
    </Own>
  );
}

/** The busy line while the model thinks: GrokWorking with "Thinking…". */
export function GrokThinking(props: Omit<GrokWorkingProps, "label">) {
  return <GrokWorking {...props} label="Thinking…" />;
}
