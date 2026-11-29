"use client";
/** @registry part-of="agent-cli-grok" */

import { GlyphRail, Own, useCliLook } from "../agent-cli-core/agent-cli-core";
import { grokTime } from "./grok-time";


export interface GrokThoughtProps {
  /** Ms thought so far, or in all. */
  elapsed: number;
  /** Still thinking: "Thinking…" behind the rail. */
  streaming?: boolean;
  /** The thought itself, under the line. */
  text?: string;
}

/**
 * A thought in the grok-like transcript. Done, one quiet line: ◆ Thought for 3.3s. While it streams, or with its text,
 * the same line behind a ┃ rail with the text under it.
 */
export function GrokThought({ elapsed, streaming, text }: GrokThoughtProps) {
  const look = useCliLook("grok-like");
  const line = (
    <p className="m-0 text-[var(--cli-dim)]">
      <span aria-hidden className="select-none">◆ </span>
      {streaming ? (
        <span className="font-bold">Thinking…</span>
      ) : (
        <>
          <span className="font-bold">Thought</span> for {grokTime(elapsed)}
        </>
      )}
    </p>
  );
  if (!streaming && !text)
    return (
      <Own look={look}>
        <div data-role="think">{line}</div>
      </Own>
    );
  return (
    <Own look={look}>
      <div data-role="think" className="relative pl-[3ch]" role={streaming ? "status" : undefined}>
        {/* The rail is the ┃ the CLI prints down the block, one per line. */}
        <GlyphRail className="text-[var(--cli-border)]" />
        {line}
        {text && <p className="m-0 mt-[1.6em] break-words text-[var(--cli-muted)]">{text}</p>}
      </div>
    </Own>
  );
}
